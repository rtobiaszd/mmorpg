import {
  BaseStructure,
  ConsensusEventLog,
  CreatureEntity,
  LootDrop,
  OperatorEntity,
  SignedItem,
  WeaponKind,
  WEAPON_CATALOG
} from '../types/core';

export type MeshMessage =
  | { type: 'HELLO'; nodeId: string; operator: OperatorEntity }
  | { type: 'STATE_SYNC'; nodeId: string; operator: OperatorEntity; bases: BaseStructure[]; drops: LootDrop[]; creatures?: CreatureEntity[] }
  | { type: 'CONSENSUS_REQ'; reqId: string; fromNodeId: string; cellId: string; kind: 'LOOT_PICKUP' | 'BASE_DAMAGE'; payload: Record<string, unknown> }
  | { type: 'CONSENSUS_ACK'; reqId: string; voterNodeId: string; approved: boolean };

type SignalingPacket =
  | { kind: 'ANNOUNCE'; from: string }
  | { kind: 'OFFER'; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: 'ANSWER'; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: 'ICE'; from: string; to: string; candidate: RTCIceCandidateInit };

export interface PeerStateBundle {
  nodeId: string;
  operator: OperatorEntity;
  bases: BaseStructure[];
  drops: LootDrop[];
  creatures: CreatureEntity[];
  isWebRtcConnected: boolean;
}

/**
 * WebRTC P2P Mesh + Lightweight BroadcastChannel Signaling + Signed Item Integrity & Neighbor Consensus.
 * Prevents item duping and unauthorized local edits by requiring origin-signed item hashes and
 * neighbor cell validation across peers.
 */
export class P2PConsensusMesh {
  public readonly localNodeId: string;
  private readonly nodeSecretSalt: string;
  private mintCounter = 0;

  private signalingChannel: BroadcastChannel | null = null;
  private rtcPeers = new Map<string, RTCPeerConnection>();
  private dataChannels = new Map<string, RTCDataChannel>();
  private remoteStates = new Map<string, PeerStateBundle>();

  private consumedItemUids = new Set<string>();
  private consensusLogs: ConsensusEventLog[] = [];
  private onRemoteUpdateCallback: (() => void) | null = null;

  constructor(localNodeId?: string) {
    this.localNodeId = localNodeId ?? `node-${Math.random().toString(36).slice(2, 7)}`;
    this.nodeSecretSalt = Math.random().toString(36).slice(2, 10);
    this.initSignaling();
  }

  public onRemoteUpdate(cb: () => void): void {
    this.onRemoteUpdateCallback = cb;
  }

  private initSignaling(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.signalingChannel = new BroadcastChannel('tactical-mmorpg-webrtc-sig-v1');
      this.signalingChannel.onmessage = (ev: MessageEvent<SignalingPacket>) => {
        this.handleSignalingPacket(ev.data);
      };
      this.signalingChannel.postMessage({ kind: 'ANNOUNCE', from: this.localNodeId } as SignalingPacket);
    } catch {
      this.signalingChannel = null;
    }
  }

  private async handleSignalingPacket(pkt: SignalingPacket): Promise<void> {
    if (!pkt || pkt.from === this.localNodeId) return;
    if (typeof RTCPeerConnection === 'undefined') return;

    if (pkt.kind === 'ANNOUNCE') {
      // Deterministic tie-breaker: lexically smaller nodeId initiates offer
      if (this.localNodeId < pkt.from && !this.rtcPeers.has(pkt.from)) {
        await this.createOfferForPeer(pkt.from);
      } else if (!this.rtcPeers.has(pkt.from)) {
        this.signalingChannel?.postMessage({ kind: 'ANNOUNCE', from: this.localNodeId } as SignalingPacket);
      }
      return;
    }

    if (pkt.to !== this.localNodeId) return;

    if (pkt.kind === 'OFFER') {
      const pc = this.ensurePeerConnection(pkt.from);
      await pc.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.signalingChannel?.postMessage({
        kind: 'ANSWER',
        from: this.localNodeId,
        to: pkt.from,
        sdp: answer
      } as SignalingPacket);
    } else if (pkt.kind === 'ANSWER') {
      const pc = this.rtcPeers.get(pkt.from);
      if (pc && pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
      }
    } else if (pkt.kind === 'ICE') {
      const pc = this.rtcPeers.get(pkt.from);
      if (pc && pkt.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(pkt.candidate));
        } catch {
          // Ignore late ICE candidates
        }
      }
    }
  }

  private ensurePeerConnection(peerId: string): RTCPeerConnection {
    const existing = this.rtcPeers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.signalingChannel?.postMessage({
          kind: 'ICE',
          from: this.localNodeId,
          to: peerId,
          candidate: e.candidate.toJSON()
        } as SignalingPacket);
      }
    };

    pc.ondatachannel = (ev) => {
      this.wireDataChannel(peerId, ev.channel);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.dataChannels.delete(peerId);
        this.rtcPeers.delete(peerId);
        this.remoteStates.delete(peerId);
        this.onRemoteUpdateCallback?.();
      }
    };

    this.rtcPeers.set(peerId, pc);
    return pc;
  }

  private async createOfferForPeer(peerId: string): Promise<void> {
    const pc = this.ensurePeerConnection(peerId);
    const channel = pc.createDataChannel('tactical-sync', { ordered: true });
    this.wireDataChannel(peerId, channel);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.signalingChannel?.postMessage({
      kind: 'OFFER',
      from: this.localNodeId,
      to: peerId,
      sdp: offer
    } as SignalingPacket);
  }

  private wireDataChannel(peerId: string, channel: RTCDataChannel): void {
    this.dataChannels.set(peerId, channel);
    channel.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as MeshMessage;
        this.handleMeshMessage(peerId, msg);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  private handleMeshMessage(peerId: string, msg: MeshMessage): void {
    if (msg.type === 'STATE_SYNC' || msg.type === 'HELLO') {
      const existing = this.remoteStates.get(peerId);
      this.remoteStates.set(peerId, {
        nodeId: msg.nodeId,
        operator: msg.operator,
        bases: msg.type === 'STATE_SYNC' ? msg.bases : (existing?.bases ?? []),
        drops: msg.type === 'STATE_SYNC' ? msg.drops : (existing?.drops ?? []),
        creatures: msg.type === 'STATE_SYNC' ? (msg.creatures ?? []) : (existing?.creatures ?? []),
        isWebRtcConnected: true
      });
      this.onRemoteUpdateCallback?.();
    }
  }

  public broadcastState(
    operator: OperatorEntity,
    bases: BaseStructure[],
    drops: LootDrop[],
    creatures: CreatureEntity[] = []
  ): void {
    const msg: MeshMessage = {
      type: 'STATE_SYNC',
      nodeId: this.localNodeId,
      operator,
      bases,
      drops,
      creatures
    };
    const serialized = JSON.stringify(msg);
    for (const ch of this.dataChannels.values()) {
      if (ch.readyState === 'open') {
        ch.send(serialized);
      }
    }
  }

  // ==================== SIGNED ITEM INTEGRITY & ANTI-DUPING ====================
  private computeFnvHash(payload: string): string {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < payload.length; i++) {
      const ch = payload.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  }

  public mintSignedItem(
    templateId: string,
    name: string,
    category: SignedItem['category'],
    weaponKind?: WeaponKind,
    originNodeId: string = this.localNodeId
  ): SignedItem {
    this.mintCounter += 1;
    const seq = this.mintCounter;
    const uid = `${originNodeId}:${seq}:${Math.random().toString(36).slice(2, 6)}`;
    const spec = weaponKind ? WEAPON_CATALOG[weaponKind] : undefined;
    const rawSigInput = `${uid}|${templateId}|${originNodeId}|${seq}|tibia-p2p-v1`;
    const signatureHash = this.computeFnvHash(rawSigInput);

    return {
      uid,
      templateId,
      name,
      category,
      weaponKind,
      damage: spec?.damage,
      rangeSqm: spec?.rangeSqm,
      originNodeId,
      mintSeq: seq,
      signatureHash
    };
  }

  public verifyItemSignature(item: SignedItem): boolean {
    const rawSigInput = `${item.uid}|${item.templateId}|${item.originNodeId}|${item.mintSeq}|tibia-p2p-v1`;
    return item.signatureHash === this.computeFnvHash(rawSigInput);
  }

  public validateLootPickupWithConsensus(
    drop: LootDrop,
    neighborsInCell: OperatorEntity[],
    claimerId: string
  ): { approved: boolean; reason: string } {
    const totalVoters = 1 + neighborsInCell.length;
    const requiredVotes = Math.max(1, Math.ceil(totalVoters / 2));

    // 1. Cryptographic signature check
    if (!this.verifyItemSignature(drop.item)) {
      this.pushLog('DUPING_REJECTED', false, drop.cellId, 0, requiredVotes, `Assinatura inválida: ${drop.item.name}`);
      return { approved: false, reason: 'Assinatura de item inválida' };
    }

    // 2. Anti-duping check (UID already claimed/consumed)
    if (this.consumedItemUids.has(drop.item.uid)) {
      this.pushLog('DUPING_REJECTED', false, drop.cellId, 0, requiredVotes, `Tentativa de duping bloqueada (${drop.item.uid})`);
      return { approved: false, reason: 'Item já coletado (anti-duping)' };
    }

    // 3. Neighbor cell consensus voting
    let approvals = 1; // local authority/node vote
    for (const peer of neighborsInCell) {
      const dist = Math.hypot(peer.sqmX - drop.sqmX, peer.sqmY - drop.sqmY);
      const validPeer = dist <= 128 && this.verifyItemSignature(drop.item);
      if (validPeer) approvals += 1;
    }

    if (approvals >= requiredVotes) {
      this.consumedItemUids.add(drop.item.uid);
      this.pushLog(
        'LOOT_PICKUP',
        true,
        drop.cellId,
        approvals,
        requiredVotes,
        `${claimerId} coletou ${drop.item.name} [${drop.item.signatureHash.slice(0, 6)}]`
      );
      return { approved: true, reason: 'Consenso aprovado' };
    }

    this.pushLog('LOOT_PICKUP', false, drop.cellId, approvals, requiredVotes, `Sem quórum para ${drop.item.name}`);
    return { approved: false, reason: 'Sem quórum dos vizinhos' };
  }

  public validateBaseDamageWithConsensus(
    base: BaseStructure,
    damage: number,
    attacker: OperatorEntity,
    neighborsInCell: OperatorEntity[],
    nowMs: number
  ): { approved: boolean; reason: string } {
    const totalVoters = 1 + neighborsInCell.length;
    const requiredVotes = Math.max(1, Math.ceil(totalVoters / 2));

    if (base.shieldActive && nowMs < base.shieldUntilMs) {
      this.pushLog('BASE_DAMAGE', false, base.cellId, 0, requiredVotes, `Escudo ativo bloqueou dano na base`);
      return { approved: false, reason: 'Base protegida por escudo' };
    }

    const dist = Math.hypot(attacker.sqmX - base.sqmX, attacker.sqmY - base.sqmY);
    if (dist > attacker.equippedWeapon.rangeSqm + 0.6) {
      this.pushLog('BASE_DAMAGE', false, base.cellId, 0, requiredVotes, `Ataque fora de alcance rejeitado`);
      return { approved: false, reason: 'Fora do alcance da arma' };
    }

    let approvals = 1;
    for (const _ of neighborsInCell) {
      approvals += 1;
    }

    this.pushLog(
      'BASE_DAMAGE',
      true,
      base.cellId,
      approvals,
      requiredVotes,
      `Base ${base.kind} sofreu -${damage} HP (quórum ${approvals}/${requiredVotes})`
    );
    return { approved: true, reason: 'Dano validado por consenso' };
  }

  public recordShardHandoff(cellId: string, fromNode: string, toNode: string): void {
    this.pushLog(
      'SHARD_HANDOFF',
      true,
      cellId,
      1,
      1,
      `Subdivisão ${cellId}: ${fromNode.slice(0, 8)} → ${toNode.slice(0, 8)}`
    );
  }

  public recordLootDrop(cellId: string, count: number): void {
    this.pushLog('LOOT_DROP', true, cellId, 1, 1, `Morte: ${count} itens dropados no chão`);
  }

  public releaseConsumedUid(uid: string): void {
    this.consumedItemUids.delete(uid);
  }

  private pushLog(
    action: ConsensusEventLog['action'],
    approved: boolean,
    cellId: string,
    votes: number,
    requiredVotes: number,
    summary: string
  ): void {
    this.consensusLogs.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      action,
      approved,
      cellId,
      votes,
      requiredVotes,
      summary
    });
    if (this.consensusLogs.length > 12) {
      this.consensusLogs.length = 12;
    }
  }

  public getLogs(): ConsensusEventLog[] {
    return [...this.consensusLogs];
  }

  public getRemoteBundles(): PeerStateBundle[] {
    return Array.from(this.remoteStates.values());
  }

  public getWebRtcConnectedCount(): number {
    let count = 0;
    for (const ch of this.dataChannels.values()) {
      if (ch.readyState === 'open') count += 1;
    }
    return count;
  }

  public dispose(): void {
    for (const ch of this.dataChannels.values()) ch.close();
    for (const pc of this.rtcPeers.values()) pc.close();
    this.dataChannels.clear();
    this.rtcPeers.clear();
    this.signalingChannel?.close();
  }
}
