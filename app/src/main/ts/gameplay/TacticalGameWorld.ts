import { GeoPrivacySystem } from '../geo/GeoPrivacySystem';
import { P2PConsensusMesh } from '../network/P2PConsensusMesh';
import { DynamicQuadtreeShard, ShardNodeRef } from '../sharding/DynamicQuadtreeShard';
import {
  BaseStructure,
  HudSnapshot,
  LootDrop,
  OperatorEntity,
  QuadCellSnapshot,
  SignedItem,
  SqmCoord,
  WeaponKind,
  WEAPON_CATALOG
} from '../types/core';
import { PathfindingAStar } from './PathfindingAStar';

export interface CombatVisualEvent {
  type: 'SHOT' | 'HIT' | 'LOOT_SPAWN' | 'BASE_BUILD' | 'PLAYER_DEATH' | 'AOE_RING' | 'CONE_WAVE';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  colorHex: number;
  radius?: number;
  label?: string;
}

/**
 * Decoupled Tactical MMORPG World State:
 * Coordinates GeoPrivacy, Dynamic Quadtree Sharding, P2P WebRTC Consensus,
 * A* SQM movement, Defensive Base Shielding, Line-of-Sight modern combat,
 * and Inventory + Physical Loot Drop on Death.
 */
export class TacticalGameWorld {
  public readonly mapHalfExtent = 56;
  public readonly geo: GeoPrivacySystem;
  public readonly shard: DynamicQuadtreeShard;
  public readonly mesh: P2PConsensusMesh;

  private obstacles = new Set<string>();
  private localPlayer: OperatorEntity;
  private virtualPeers = new Map<string, OperatorEntity>();
  private bases = new Map<string, BaseStructure>();
  private worldDrops = new Map<string, LootDrop>();
  private inventory: SignedItem[] = [];
  private cells: QuadCellSnapshot[] = [];

  private moveQueue: SqmCoord[] = [];
  private moveProgress = 0;
  private moveFrom: SqmCoord = { x: 0, y: 0 };
  private moveTo: SqmCoord = { x: 0, y: 0 };
  private isMoving = false;
  private lastShotMs = 0;

  private targetSqm: SqmCoord | null = null;
  private shieldDurationSec = 30;
  private vulnerabilityWindowSec = 20;
  private localBaseId: string | null = null;

  private onSnapshotListeners = new Set<(snap: HudSnapshot) => void>();
  private onCombatVisualListeners = new Set<(ev: CombatVisualEvent) => void>();

  constructor() {
    this.geo = new GeoPrivacySystem();
    this.shard = new DynamicQuadtreeShard(64, 16, 3);
    this.mesh = new P2PConsensusMesh();

    const startSqm = this.geo.getPublicSqm();
    this.localPlayer = {
      id: this.mesh.localNodeId,
      label: `Op-${this.mesh.localNodeId.slice(-4)}`,
      isLocal: true,
      isVirtualPeer: false,
      sqmX: startSqm.x,
      sqmY: startSqm.y,
      facingX: 0,
      facingY: 1,
      hp: 120,
      maxHp: 120,
      mp: 100,
      maxMp: 100,
      equippedWeapon: WEAPON_CATALOG.ASSAULT_RIFLE,
      cellId: 'Q',
      lastUpdated: Date.now()
    };

    this.generateTacticalMapTerrain();
    this.seedInitialInventory();
    this.deployLocalBaseCore(startSqm.x, startSqm.y);
    this.seedAmbientWorldDrops(startSqm.x, startSqm.y);
    this.rebuildShards();

    this.mesh.onRemoteUpdate(() => {
      this.mergeRemoteState();
      this.rebuildShards();
      this.emitSnapshot();
    });
  }

  public async bootstrapGeoLocation(): Promise<void> {
    await this.geo.acquireInitialLocation(3000);
    const pub = this.geo.getPublicSqm();
    this.relocatePlayerAndBase(pub.x, pub.y);
  }

  public onSnapshot(cb: (snap: HudSnapshot) => void): () => void {
    this.onSnapshotListeners.add(cb);
    cb(this.buildSnapshot());
    return () => this.onSnapshotListeners.delete(cb);
  }

  public onCombatVisual(cb: (ev: CombatVisualEvent) => void): () => void {
    this.onCombatVisualListeners.add(cb);
    return () => this.onCombatVisualListeners.delete(cb);
  }

  private generateTacticalMapTerrain(): void {
    this.obstacles.clear();
    // Deterministic urban-tactical cover blocks across the macro-region
    for (let x = -52; x <= 52; x++) {
      for (let y = -52; y <= 52; y++) {
        if (Math.abs(x) === 52 || Math.abs(y) === 52) {
          this.obstacles.add(`${x},${y}`);
          continue;
        }
        // Tactical concrete pillars / cover clusters every 9 SQMs
        const gx = ((x % 9) + 9) % 9;
        const gy = ((y % 9) + 9) % 9;
        if ((gx === 3 && (gy === 3 || gy === 4)) || (gx === 6 && gy === 6)) {
          const hash = Math.abs(x * 73856093 ^ y * 19349663) % 10;
          if (hash < 6) {
            this.obstacles.add(`${x},${y}`);
          }
        }
      }
    }
  }

  private ensureClearArea(cx: number, cy: number, radius: number): void {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        this.obstacles.delete(`${cx + dx},${cy + dy}`);
      }
    }
  }

  private seedInitialInventory(): void {
    this.inventory = [
      this.mesh.mintSignedItem('wpn_m4', 'M4 Tactical', 'weapon', 'ASSAULT_RIFLE'),
      this.mesh.mintSignedItem('wpn_spas', 'SPAS-12 Breacher', 'weapon', 'TACTICAL_SHOTGUN'),
      this.mesh.mintSignedItem('wpn_awp', 'AWP Longshot', 'weapon', 'SNIPER_RIFLE'),
      this.mesh.mintSignedItem('med_ifak', 'IFAK Medkit (+45 HP)', 'medkit'),
      this.mesh.mintSignedItem('mat_alloy', 'Placa Balística', 'alloy')
    ];
  }

  private seedAmbientWorldDrops(cx: number, cy: number): void {
    const offsets: Array<[number, number, WeaponKind]> = [
      [3, -2, 'TACTICAL_SHOTGUN'],
      [-4, 3, 'SNIPER_RIFLE'],
      [5, 4, 'COMBAT_PISTOL']
    ];
    for (const [dx, dy, wKind] of offsets) {
      const sx = cx + dx;
      const sy = cy + dy;
      this.obstacles.delete(`${sx},${sy}`);
      const spec = WEAPON_CATALOG[wKind];
      const item = this.mesh.mintSignedItem(`wpn_${wKind.toLowerCase()}`, spec.name, 'weapon', wKind);
      const drop: LootDrop = {
        dropId: `drop-${sx}-${sy}-${Date.now()}`,
        sqmX: sx,
        sqmY: sy,
        cellId: this.localPlayer.cellId,
        item,
        droppedAt: Date.now()
      };
      this.worldDrops.set(drop.dropId, drop);
    }
  }

  public deployLocalBaseCore(sqmX: number, sqmY: number): void {
    this.ensureClearArea(sqmX, sqmY, 3);
    const id = `base-core-${this.mesh.localNodeId}`;
    this.localBaseId = id;
    const now = Date.now();
    this.bases.set(id, {
      id,
      ownerId: this.mesh.localNodeId,
      kind: 'core',
      sqmX,
      sqmY,
      cellId: this.localPlayer.cellId,
      hp: 500,
      maxHp: 500,
      shieldActive: true,
      shieldUntilMs: now + this.shieldDurationSec * 1000,
      vulnerabilityWindowSec: this.vulnerabilityWindowSec
    });
  }

  public buildBaseWallNearPlayer(): boolean {
    const wallX = this.localPlayer.sqmX + (this.localPlayer.facingX || 1);
    const wallY = this.localPlayer.sqmY + (this.localPlayer.facingY || 0);
    if (!this.isWalkable(wallX, wallY)) return false;

    const id = `base-wall-${this.mesh.localNodeId}-${wallX}-${wallY}`;
    const core = this.localBaseId ? this.bases.get(this.localBaseId) : null;
    this.bases.set(id, {
      id,
      ownerId: this.mesh.localNodeId,
      kind: 'wall',
      sqmX: wallX,
      sqmY: wallY,
      cellId: this.localPlayer.cellId,
      hp: 200,
      maxHp: 200,
      shieldActive: core?.shieldActive ?? true,
      shieldUntilMs: core?.shieldUntilMs ?? Date.now() + this.shieldDurationSec * 1000,
      vulnerabilityWindowSec: this.vulnerabilityWindowSec
    });
    this.emitCombatVisual({
      type: 'BASE_BUILD',
      fromX: wallX,
      fromY: wallY,
      toX: wallX,
      toY: wallY,
      colorHex: 0x38bdf8,
      label: 'Muro Tático'
    });
    this.broadcastLocalState();
    this.emitSnapshot();
    return true;
  }

  public setBaseShieldWindow(shieldSec: number, vulnSec: number): void {
    this.shieldDurationSec = Math.max(5, shieldSec);
    this.vulnerabilityWindowSec = Math.max(5, vulnSec);
    const now = Date.now();
    for (const b of this.bases.values()) {
      if (b.ownerId === this.mesh.localNodeId) {
        b.shieldActive = true;
        b.shieldUntilMs = now + this.shieldDurationSec * 1000;
        b.vulnerabilityWindowSec = this.vulnerabilityWindowSec;
      }
    }
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  public toggleBaseVulnerabilityForTest(): void {
    const now = Date.now();
    for (const b of this.bases.values()) {
      if (b.ownerId === this.mesh.localNodeId) {
        b.shieldActive = !b.shieldActive;
        b.shieldUntilMs = b.shieldActive
          ? now + this.shieldDurationSec * 1000
          : now - 1000;
      }
    }
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  public relocatePlayerAndBase(publicX: number, publicY: number): void {
    this.ensureClearArea(publicX, publicY, 3);
    this.localPlayer.sqmX = publicX;
    this.localPlayer.sqmY = publicY;
    this.moveQueue = [];
    this.isMoving = false;
    if (this.localBaseId && this.bases.has(this.localBaseId)) {
      const core = this.bases.get(this.localBaseId)!;
      core.sqmX = publicX;
      core.sqmY = publicY;
    }
    this.rebuildShards();
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  public updatePrivacyOffset(offsetX: number, offsetY: number, enabled: boolean): void {
    this.geo.setOffsetConfig({ offsetX, offsetY, enabled });
    const pub = this.geo.getPublicSqm();
    this.relocatePlayerAndBase(pub.x, pub.y);
  }

  public simulateGeoShift(dxMeters: number, dyMeters: number): void {
    this.geo.nudgeSimulatorMeters(dxMeters, dyMeters);
    const pub = this.geo.getPublicSqm();
    this.relocatePlayerAndBase(pub.x, pub.y);
  }

  public isWalkable = (x: number, y: number): boolean => {
    if (Math.abs(x) > this.mapHalfExtent || Math.abs(y) > this.mapHalfExtent) return false;
    if (this.obstacles.has(`${x},${y}`)) return false;
    for (const b of this.bases.values()) {
      if (b.kind === 'wall' && b.hp > 0 && b.sqmX === x && b.sqmY === y) return false;
    }
    return true;
  };

  public isOpaqueForLos = (x: number, y: number): boolean => {
    if (this.obstacles.has(`${x},${y}`)) return true;
    for (const b of this.bases.values()) {
      if (b.kind === 'wall' && b.hp > 0 && b.sqmX === x && b.sqmY === y) return true;
    }
    return false;
  };

  public getObstacles(): SqmCoord[] {
    const out: SqmCoord[] = [];
    for (const k of this.obstacles) {
      const [x, y] = k.split(',').map(Number);
      out.push({ x, y });
    }
    return out;
  }

  /**
   * Instant 1-SQM directional step from on-screen D-Pad or WASD/Arrow keys.
   */
  public stepDirection(dx: number, dy: number): void {
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    if (sx === 0 && sy === 0) return;

    this.localPlayer.facingX = sx;
    this.localPlayer.facingY = sy;

    // If currently mid-step, allow queuing one step cleanly without fighting A*
    if (this.isMoving) {
      this.moveQueue = [];
      return;
    }

    const nx = this.localPlayer.sqmX + sx;
    const ny = this.localPlayer.sqmY + sy;
    if (this.isWalkable(nx, ny)) {
      this.moveQueue = [{ x: nx, y: ny }];
      this.startNextMoveStep();
    } else {
      this.emitSnapshot();
    }
  }

  /**
   * Easy-click tactical spells:
   * 0 = Granade / Exori AoE (3x3 explosive blast at target or 3 SQM ahead)
   * 1 = Energy Wave / Vis Hur (4-SQM directional cone in facing direction)
   * 2 = Nano Heal / Exura Gran (+50 HP self-heal)
   */
  public castTacticalSpell(slot: 0 | 1 | 2): void {
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;

    if (slot === 0) {
      const cost = 25;
      if (this.localPlayer.mp < cost) {
        this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x60a5fa, label: 'Sem MP!' });
        return;
      }
      this.localPlayer.mp -= cost;
      const tx = this.targetSqm ? this.targetSqm.x : px + (this.localPlayer.facingX || 0) * 3;
      const ty = this.targetSqm ? this.targetSqm.y : py + (this.localPlayer.facingY || 1) * 3;
      this.emitCombatVisual({ type: 'SHOT', fromX: px, fromY: py, toX: tx, toY: ty, colorHex: 0xf97316 });
      this.emitCombatVisual({ type: 'AOE_RING', fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 0xf97316, radius: 1.8 });
      this.applyAoeDamage(tx, ty, 1, 38, 'Exori Blast');
    } else if (slot === 1) {
      const cost = 30;
      if (this.localPlayer.mp < cost) {
        this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x60a5fa, label: 'Sem MP!' });
        return;
      }
      this.localPlayer.mp -= cost;
      const fx = this.localPlayer.facingX || 0;
      const fy = this.localPlayer.facingY || 1;
      this.emitCombatVisual({
        type: 'CONE_WAVE',
        fromX: px,
        fromY: py,
        toX: px + fx * 4,
        toY: py + fy * 4,
        colorHex: 0x38bdf8,
        radius: 4
      });
      this.applyConeDamage(px, py, fx, fy, 45);
    } else {
      const cost = 20;
      if (this.localPlayer.mp < cost) {
        this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x60a5fa, label: 'Sem MP!' });
        return;
      }
      this.localPlayer.mp -= cost;
      this.localPlayer.hp = Math.min(this.localPlayer.maxHp, this.localPlayer.hp + 50);
      this.emitCombatVisual({ type: 'AOE_RING', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x4ade80, radius: 1.3 });
      this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x4ade80, label: '+50 HP' });
    }

    this.broadcastLocalState();
    this.emitSnapshot();
  }

  private applyAoeDamage(cx: number, cy: number, radiusSqm: number, damage: number, tag: string): void {
    const now = Date.now();
    for (const vp of this.virtualPeers.values()) {
      if (Math.abs(vp.sqmX - cx) <= radiusSqm && Math.abs(vp.sqmY - cy) <= radiusSqm) {
        vp.hp = Math.max(0, vp.hp - damage);
        this.emitCombatVisual({ type: 'HIT', fromX: vp.sqmX, fromY: vp.sqmY, toX: vp.sqmX, toY: vp.sqmY, colorHex: 0xf97316, label: `-${damage}` });
        if (vp.hp <= 0) {
          this.dropLootForOperator(vp);
          vp.hp = vp.maxHp;
          vp.sqmX += 6;
        }
      }
    }
    for (const b of this.bases.values()) {
      if (b.ownerId !== this.mesh.localNodeId && Math.abs(b.sqmX - cx) <= radiusSqm && Math.abs(b.sqmY - cy) <= radiusSqm) {
        const neighbors = this.getNeighborsInCell(b.cellId);
        const res = this.mesh.validateBaseDamageWithConsensus(b, damage, this.localPlayer, neighbors, now);
        if (res.approved) {
          b.hp = Math.max(0, b.hp - damage);
          this.emitCombatVisual({ type: 'HIT', fromX: b.sqmX, fromY: b.sqmY, toX: b.sqmX, toY: b.sqmY, colorHex: 0xfb923c, label: `${tag} -${damage}` });
          if (b.hp <= 0) this.bases.delete(b.id);
        }
      }
    }
  }

  private applyConeDamage(px: number, py: number, fx: number, fy: number, damage: number): void {
    const dirX = fx === 0 && fy === 0 ? 0 : Math.sign(fx);
    const dirY = fx === 0 && fy === 0 ? 1 : Math.sign(fy);
    const perpX = -dirY;
    const perpY = dirX;
    const hitTiles = new Set<string>();
    for (let step = 1; step <= 4; step++) {
      const hw = step <= 1 ? 0 : step <= 3 ? 1 : 2;
      for (let w = -hw; w <= hw; w++) {
        hitTiles.add(`${px + dirX * step + perpX * w},${py + dirY * step + perpY * w}`);
      }
    }
    for (const vp of this.virtualPeers.values()) {
      if (hitTiles.has(`${vp.sqmX},${vp.sqmY}`)) {
        vp.hp = Math.max(0, vp.hp - damage);
        this.emitCombatVisual({ type: 'HIT', fromX: vp.sqmX, fromY: vp.sqmY, toX: vp.sqmX, toY: vp.sqmY, colorHex: 0x38bdf8, label: `-${damage}` });
        if (vp.hp <= 0) {
          this.dropLootForOperator(vp);
          vp.hp = vp.maxHp;
          vp.sqmY += 6;
        }
      }
    }
  }

  public handleSqmTap(tx: number, ty: number): void {
    this.targetSqm = { x: tx, y: ty };

    // 1. Check if user tapped a nearby Loot Drop within 1.5 SQMs -> attempt consensus pickup
    for (const drop of this.worldDrops.values()) {
      if (drop.sqmX === tx && drop.sqmY === ty) {
        const dist = Math.hypot(this.localPlayer.sqmX - tx, this.localPlayer.sqmY - ty);
        if (dist <= 1.8) {
          this.tryPickupDrop(drop.dropId);
          return;
        }
      }
    }

    // 2. Check if user tapped an enemy / virtual peer -> set aim and fire if in range & LOS clear
    const enemy = this.findOperatorAt(tx, ty);
    if (enemy && !enemy.isLocal) {
      this.fireAtSqm(tx, ty);
      return;
    }

    // 3. Check if user tapped an enemy base structure -> attack base
    const enemyBase = this.findEnemyBaseAt(tx, ty);
    if (enemyBase) {
      this.fireAtSqm(tx, ty);
      return;
    }

    // 4. Otherwise A* move to tapped walkable SQM
    if (this.isWalkable(tx, ty)) {
      const path = PathfindingAStar.findPath(
        { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY },
        { x: tx, y: ty },
        this.isWalkable
      );
      if (path.length > 0) {
        this.moveQueue = path;
        if (!this.isMoving) this.startNextMoveStep();
      }
    }
    this.emitSnapshot();
  }

  private startNextMoveStep(): void {
    if (this.moveQueue.length === 0) {
      this.isMoving = false;
      return;
    }
    const next = this.moveQueue.shift()!;
    this.moveFrom = { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY };
    this.moveTo = next;
    this.moveProgress = 0;
    this.isMoving = true;

    const dx = next.x - this.moveFrom.x;
    const dy = next.y - this.moveFrom.y;
    if (dx !== 0 || dy !== 0) {
      this.localPlayer.facingX = Math.sign(dx);
      this.localPlayer.facingY = Math.sign(dy);
    }
  }

  public selectWeapon(kind: WeaponKind): void {
    this.localPlayer.equippedWeapon = WEAPON_CATALOG[kind];
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  public useMedkitOrEquipItem(uid: string): void {
    const idx = this.inventory.findIndex((it) => it.uid === uid);
    if (idx < 0) return;
    const item = this.inventory[idx];
    if (item.category === 'weapon' && item.weaponKind) {
      this.localPlayer.equippedWeapon = WEAPON_CATALOG[item.weaponKind];
    } else if (item.category === 'medkit') {
      this.localPlayer.hp = Math.min(this.localPlayer.maxHp, this.localPlayer.hp + 45);
      this.inventory.splice(idx, 1);
      this.emitCombatVisual({
        type: 'HIT',
        fromX: this.localPlayer.sqmX,
        fromY: this.localPlayer.sqmY,
        toX: this.localPlayer.sqmX,
        toY: this.localPlayer.sqmY,
        colorHex: 0x4ade80,
        label: '+45 HP'
      });
    }
    this.emitSnapshot();
  }

  public fireAtTargetOrFacing(): void {
    if (this.targetSqm) {
      this.fireAtSqm(this.targetSqm.x, this.targetSqm.y);
      return;
    }
    const tx = this.localPlayer.sqmX + (this.localPlayer.facingX || 0) * 4;
    const ty = this.localPlayer.sqmY + (this.localPlayer.facingY || 1) * 4;
    this.fireAtSqm(tx, ty);
  }

  public fireAtSqm(tx: number, ty: number): void {
    const now = Date.now();
    const wpn = this.localPlayer.equippedWeapon;
    if (now - this.lastShotMs < wpn.cooldownMs) return;

    const from = { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY };
    const dist = Math.hypot(tx - from.x, ty - from.y);
    if (dist > wpn.rangeSqm + 0.5) {
      this.emitCombatVisual({
        type: 'HIT',
        fromX: tx,
        fromY: ty,
        toX: tx,
        toY: ty,
        colorHex: 0xfbbf24,
        label: 'Fora de Alcance'
      });
      return;
    }

    const los = PathfindingAStar.traceLineOfSight(from, { x: tx, y: ty }, this.isOpaqueForLos);
    this.lastShotMs = now;
    this.localPlayer.facingX = Math.sign(tx - from.x);
    this.localPlayer.facingY = Math.sign(ty - from.y);

    const endSqm = los.clear ? { x: tx, y: ty } : (los.blockedAt ?? { x: tx, y: ty });
    this.emitCombatVisual({
      type: 'SHOT',
      fromX: from.x,
      fromY: from.y,
      toX: endSqm.x,
      toY: endSqm.y,
      colorHex: wpn.colorHex
    });

    if (!los.clear) {
      this.emitCombatVisual({
        type: 'HIT',
        fromX: endSqm.x,
        fromY: endSqm.y,
        toX: endSqm.x,
        toY: endSqm.y,
        colorHex: 0x94a3b8,
        label: 'LOS Bloqueada'
      });
      this.emitSnapshot();
      return;
    }

    // Check enemy operator hit
    const enemy = this.findOperatorAt(tx, ty);
    if (enemy && !enemy.isLocal) {
      enemy.hp = Math.max(0, enemy.hp - wpn.damage);
      this.emitCombatVisual({
        type: 'HIT',
        fromX: tx,
        fromY: ty,
        toX: tx,
        toY: ty,
        colorHex: 0xef4444,
        label: `-${wpn.damage}`
      });
      if (enemy.hp <= 0) {
        this.dropLootForOperator(enemy);
        enemy.hp = enemy.maxHp;
        enemy.sqmX += (Math.random() > 0.5 ? 6 : -6);
        enemy.sqmY += (Math.random() > 0.5 ? 6 : -6);
      }
      this.emitSnapshot();
      return;
    }

    // Check enemy base hit -> validate via Neighbor Consensus!
    const enemyBase = this.findEnemyBaseAt(tx, ty);
    if (enemyBase) {
      const neighbors = this.getNeighborsInCell(enemyBase.cellId);
      const res = this.mesh.validateBaseDamageWithConsensus(
        enemyBase,
        wpn.damage,
        this.localPlayer,
        neighbors,
        now
      );
      if (res.approved) {
        enemyBase.hp = Math.max(0, enemyBase.hp - wpn.damage);
        this.emitCombatVisual({
          type: 'HIT',
          fromX: tx,
          fromY: ty,
          toX: tx,
          toY: ty,
          colorHex: 0xf97316,
          label: `Base -${wpn.damage}`
        });
        if (enemyBase.hp <= 0) {
          this.bases.delete(enemyBase.id);
        }
      } else {
        this.emitCombatVisual({
          type: 'HIT',
          fromX: tx,
          fromY: ty,
          toX: tx,
          toY: ty,
          colorHex: 0x38bdf8,
          label: res.reason
        });
      }
      this.broadcastLocalState();
      this.emitSnapshot();
    }
  }

  public tryPickupDrop(dropId: string): void {
    const drop = this.worldDrops.get(dropId);
    if (!drop) return;
    const neighbors = this.getNeighborsInCell(drop.cellId);
    const res = this.mesh.validateLootPickupWithConsensus(drop, neighbors, this.localPlayer.label);
    if (res.approved) {
      this.worldDrops.delete(dropId);
      this.inventory.push(drop.item);
      this.emitCombatVisual({
        type: 'HIT',
        fromX: drop.sqmX,
        fromY: drop.sqmY,
        toX: drop.sqmX,
        toY: drop.sqmY,
        colorHex: 0x4ade80,
        label: `+${drop.item.name}`
      });
      this.broadcastLocalState();
    }
    this.emitSnapshot();
  }

  public simulateLocalDeathAndDropLoot(): void {
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;
    const droppedItems = [...this.inventory];
    this.inventory = [];

    const ringOffsets = [
      [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]
    ];
    droppedItems.forEach((item, idx) => {
      const [dx, dy] = ringOffsets[idx % ringOffsets.length];
      const sx = px + dx;
      const sy = py + dy;
      this.mesh.releaseConsumedUid(item.uid);
      const drop: LootDrop = {
        dropId: `death-drop-${Date.now()}-${idx}`,
        sqmX: sx,
        sqmY: sy,
        cellId: this.localPlayer.cellId,
        item,
        droppedAt: Date.now()
      };
      this.worldDrops.set(drop.dropId, drop);
    });

    this.mesh.recordLootDrop(this.localPlayer.cellId, droppedItems.length);
    this.emitCombatVisual({
      type: 'PLAYER_DEATH',
      fromX: px,
      fromY: py,
      toX: px,
      toY: py,
      colorHex: 0xef4444,
      label: `Morte! ${droppedItems.length} itens no chão`
    });

    // Respawn player at base core with sidearm
    const core = this.localBaseId ? this.bases.get(this.localBaseId) : null;
    this.localPlayer.hp = this.localPlayer.maxHp;
    this.localPlayer.equippedWeapon = WEAPON_CATALOG.COMBAT_PISTOL;
    if (core) {
      this.localPlayer.sqmX = core.sqmX;
      this.localPlayer.sqmY = core.sqmY;
    }
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  private dropLootForOperator(op: OperatorEntity): void {
    const spec = op.equippedWeapon;
    const item = this.mesh.mintSignedItem(
      `wpn_${spec.id.toLowerCase()}`,
      spec.name,
      'weapon',
      spec.id,
      op.id
    );
    const drop: LootDrop = {
      dropId: `peer-drop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sqmX: op.sqmX,
      sqmY: op.sqmY,
      cellId: op.cellId,
      item,
      droppedAt: Date.now()
    };
    this.worldDrops.set(drop.dropId, drop);
    this.mesh.recordLootDrop(op.cellId, 1);
  }

  /**
   * Spawns a nearby virtual peer node (with its own base & weapon) to demonstrate
   * Dynamic Quadtree Subdivision ("Shrinking Radius"), Authority Transfer, and Neighbor Consensus.
   */
  public spawnNearbyVirtualPeer(): void {
    const idx = this.virtualPeers.size + 1;
    const angle = idx * 1.45;
    const dist = 5 + (idx % 3) * 3;
    const px = Math.max(-44, Math.min(44, this.localPlayer.sqmX + Math.round(Math.cos(angle) * dist)));
    const py = Math.max(-44, Math.min(44, this.localPlayer.sqmY + Math.round(Math.sin(angle) * dist)));
    this.ensureClearArea(px, py, 2);

    const peerId = `peer-sim-${idx}`;
    const weapons: WeaponKind[] = ['TACTICAL_SHOTGUN', 'SNIPER_RIFLE', 'ASSAULT_RIFLE'];
    const wpn = WEAPON_CATALOG[weapons[idx % weapons.length]];

    const peerOp: OperatorEntity = {
      id: peerId,
      label: `Rival #${idx}`,
      isLocal: false,
      isVirtualPeer: true,
      sqmX: px,
      sqmY: py,
      facingX: -Math.sign(px - this.localPlayer.sqmX),
      facingY: -Math.sign(py - this.localPlayer.sqmY),
      hp: 100,
      maxHp: 100,
      mp: 100,
      maxMp: 100,
      equippedWeapon: wpn,
      cellId: 'Q',
      lastUpdated: Date.now()
    };
    this.virtualPeers.set(peerId, peerOp);

    const baseId = `base-core-${peerId}`;
    this.bases.set(baseId, {
      id: baseId,
      ownerId: peerId,
      kind: 'core',
      sqmX: px + 2,
      sqmY: py,
      cellId: 'Q',
      hp: 320,
      maxHp: 320,
      shieldActive: false,
      shieldUntilMs: Date.now() - 1000,
      vulnerabilityWindowSec: 20
    });

    this.rebuildShards();
    this.emitSnapshot();
  }

  public clearVirtualPeers(): void {
    for (const peerId of this.virtualPeers.keys()) {
      for (const [bId, b] of this.bases.entries()) {
        if (b.ownerId === peerId) this.bases.delete(bId);
      }
    }
    this.virtualPeers.clear();
    this.rebuildShards();
    this.emitSnapshot();
  }

  private mergeRemoteState(): void {
    for (const bundle of this.mesh.getRemoteBundles()) {
      for (const b of bundle.bases) {
        if (b.ownerId !== this.mesh.localNodeId) {
          this.bases.set(b.id, b);
        }
      }
      for (const d of bundle.drops) {
        this.worldDrops.set(d.dropId, d);
      }
    }
  }

  private rebuildShards(): void {
    const refs: ShardNodeRef[] = [
      { nodeId: this.localPlayer.id, sqmX: this.localPlayer.sqmX, sqmY: this.localPlayer.sqmY }
    ];
    for (const vp of this.virtualPeers.values()) {
      refs.push({ nodeId: vp.id, sqmX: vp.sqmX, sqmY: vp.sqmY });
    }
    for (const rb of this.mesh.getRemoteBundles()) {
      refs.push({ nodeId: rb.nodeId, sqmX: rb.operator.sqmX, sqmY: rb.operator.sqmY });
    }

    const { cells, handoffs } = this.shard.rebuild(refs);
    this.cells = cells;

    const myCell = this.shard.getCellAt(this.localPlayer.sqmX, this.localPlayer.sqmY);
    if (myCell) this.localPlayer.cellId = myCell.cellId;

    for (const vp of this.virtualPeers.values()) {
      const vc = this.shard.getCellAt(vp.sqmX, vp.sqmY);
      if (vc) vp.cellId = vc.cellId;
    }
    for (const b of this.bases.values()) {
      const bc = this.shard.getCellAt(b.sqmX, b.sqmY);
      if (bc) b.cellId = bc.cellId;
    }
    for (const d of this.worldDrops.values()) {
      const dc = this.shard.getCellAt(d.sqmX, d.sqmY);
      if (dc) d.cellId = dc.cellId;
    }

    for (const h of handoffs) {
      this.mesh.recordShardHandoff(h.cellId, h.fromNodeId, h.toNodeId);
    }
  }

  private getNeighborsInCell(cellId: string): OperatorEntity[] {
    const res: OperatorEntity[] = [];
    for (const vp of this.virtualPeers.values()) {
      if (vp.cellId === cellId || cellId.startsWith(vp.cellId.slice(0, 2))) res.push(vp);
    }
    for (const rb of this.mesh.getRemoteBundles()) {
      if (rb.operator.cellId === cellId || cellId.startsWith(rb.operator.cellId.slice(0, 2))) {
        res.push(rb.operator);
      }
    }
    return res;
  }

  private findOperatorAt(x: number, y: number): OperatorEntity | null {
    for (const vp of this.virtualPeers.values()) {
      if (Math.abs(vp.sqmX - x) <= 1 && Math.abs(vp.sqmY - y) <= 1) return vp;
    }
    for (const rb of this.mesh.getRemoteBundles()) {
      if (Math.abs(rb.operator.sqmX - x) <= 1 && Math.abs(rb.operator.sqmY - y) <= 1) return rb.operator;
    }
    return null;
  }

  private findEnemyBaseAt(x: number, y: number): BaseStructure | null {
    for (const b of this.bases.values()) {
      if (b.ownerId !== this.mesh.localNodeId && Math.abs(b.sqmX - x) <= 1 && Math.abs(b.sqmY - y) <= 1) {
        return b;
      }
    }
    return null;
  }

  private broadcastLocalState(): void {
    const myBases = Array.from(this.bases.values()).filter((b) => b.ownerId === this.mesh.localNodeId);
    const myDrops = Array.from(this.worldDrops.values());
    this.mesh.broadcastState(this.localPlayer, myBases, myDrops);
  }

  private mpRegenAccum = 0;

  public tick(dt: number): { interpolatedPlayerPos: { x: number; y: number } } {
    const now = Date.now();

    // Passive MP regeneration (+5 MP / sec)
    this.mpRegenAccum += dt;
    if (this.mpRegenAccum >= 1.0) {
      this.mpRegenAccum -= 1.0;
      if (this.localPlayer.mp < this.localPlayer.maxMp) {
        this.localPlayer.mp = Math.min(this.localPlayer.maxMp, this.localPlayer.mp + 6);
        this.emitSnapshot();
      }
    }

    // Update base shield timers (cycle shield -> vulnerability window)
    let shieldChanged = false;
    for (const b of this.bases.values()) {
      if (b.ownerId === this.mesh.localNodeId && b.shieldActive && now >= b.shieldUntilMs) {
        b.shieldActive = false;
        shieldChanged = true;
      }
    }
    if (shieldChanged) {
      this.emitSnapshot();
    }

    // Player step movement along A* path
    if (this.isMoving) {
      this.moveProgress += dt * 4.8;
      if (this.moveProgress >= 1) {
        this.localPlayer.sqmX = this.moveTo.x;
        this.localPlayer.sqmY = this.moveTo.y;
        this.localPlayer.lastUpdated = now;
        this.rebuildShards();
        this.broadcastLocalState();
        this.emitSnapshot();
        this.startNextMoveStep();
      } else {
        const ix = this.moveFrom.x + (this.moveTo.x - this.moveFrom.x) * this.moveProgress;
        const iy = this.moveFrom.y + (this.moveTo.y - this.moveFrom.y) * this.moveProgress;
        return { interpolatedPlayerPos: { x: ix, y: iy } };
      }
    }

    return {
      interpolatedPlayerPos: { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY }
    };
  }

  public getAllOperators(): OperatorEntity[] {
    const list: OperatorEntity[] = [this.localPlayer];
    for (const vp of this.virtualPeers.values()) list.push(vp);
    for (const rb of this.mesh.getRemoteBundles()) list.push(rb.operator);
    return list;
  }

  public getBases(): BaseStructure[] {
    return Array.from(this.bases.values());
  }

  public getDrops(): LootDrop[] {
    return Array.from(this.worldDrops.values());
  }

  public getCells(): QuadCellSnapshot[] {
    return this.cells;
  }

  public getTargetSqm(): SqmCoord | null {
    return this.targetSqm;
  }

  public buildSnapshot(): HudSnapshot {
    const now = Date.now();
    const core = this.localBaseId ? this.bases.get(this.localBaseId) : null;
    const shieldRemainingSec = core && core.shieldActive
      ? Math.max(0, Math.ceil((core.shieldUntilMs - now) / 1000))
      : 0;
    const vulnerabilityRemainingSec = core && !core.shieldActive
      ? Math.max(0, core.vulnerabilityWindowSec)
      : 0;

    const losClear = this.targetSqm
      ? PathfindingAStar.traceLineOfSight(
          { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY },
          this.targetSqm,
          this.isOpaqueForLos
        ).clear
      : true;

    return {
      localPlayer: { ...this.localPlayer },
      geoRaw: this.geo.getRawGeo(),
      geoOffset: this.geo.getOffsetConfig(),
      rawSqm: this.geo.getRawSqm(),
      publicSqm: this.geo.getPublicSqm(),
      localCell: this.shard.getCellAt(this.localPlayer.sqmX, this.localPlayer.sqmY),
      allCells: this.cells,
      peerCount: this.virtualPeers.size + this.mesh.getRemoteBundles().length,
      webrtcConnectedCount: this.mesh.getWebRtcConnectedCount(),
      inventory: [...this.inventory],
      worldDrops: Array.from(this.worldDrops.values()),
      bases: Array.from(this.bases.values()),
      targetSqm: this.targetSqm,
      losClear,
      shieldRemainingSec,
      vulnerabilityRemainingSec,
      consensusLogs: this.mesh.getLogs()
    };
  }

  public emitSnapshot(): void {
    const snap = this.buildSnapshot();
    for (const cb of this.onSnapshotListeners) {
      cb(snap);
    }
  }

  private emitCombatVisual(ev: CombatVisualEvent): void {
    for (const cb of this.onCombatVisualListeners) {
      cb(ev);
    }
  }

  public dispose(): void {
    this.mesh.dispose();
  }
}
