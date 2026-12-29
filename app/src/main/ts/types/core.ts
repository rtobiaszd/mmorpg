export interface GeoCoord {
  lat: number;
  lng: number;
  source: 'gps' | 'simulator';
}

export interface SqmCoord {
  x: number;
  y: number;
}

export interface PrivacyOffsetConfig {
  offsetX: number;
  offsetY: number;
  enabled: boolean;
}

export interface QuadBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type WeaponKind = 'ASSAULT_RIFLE' | 'TACTICAL_SHOTGUN' | 'SNIPER_RIFLE' | 'COMBAT_PISTOL';

export interface WeaponSpec {
  id: WeaponKind;
  name: string;
  damage: number;
  rangeSqm: number;
  cooldownMs: number;
  colorHex: number;
  pellets: number;
}

export interface SignedItem {
  uid: string;
  templateId: string;
  name: string;
  category: 'weapon' | 'medkit' | 'ammo_crate' | 'alloy';
  weaponKind?: WeaponKind;
  damage?: number;
  rangeSqm?: number;
  originNodeId: string;
  mintSeq: number;
  signatureHash: string;
}

export interface LootDrop {
  dropId: string;
  sqmX: number;
  sqmY: number;
  cellId: string;
  item: SignedItem;
  droppedAt: number;
}

export interface BaseStructure {
  id: string;
  ownerId: string;
  kind: 'core' | 'wall' | 'turret';
  sqmX: number;
  sqmY: number;
  cellId: string;
  hp: number;
  maxHp: number;
  shieldActive: boolean;
  shieldUntilMs: number;
  vulnerabilityWindowSec: number;
}

export interface OperatorEntity {
  id: string;
  label: string;
  isLocal: boolean;
  isVirtualPeer: boolean;
  sqmX: number;
  sqmY: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  equippedWeapon: WeaponSpec;
  cellId: string;
  lastUpdated: number;
}

export interface QuadCellSnapshot {
  cellId: string;
  depth: number;
  bounds: QuadBounds;
  centerSqm: SqmCoord;
  radiusSqm: number;
  authorityNodeId: string | null;
  replicaNodeIds: string[];
  nodeCount: number;
}

export interface ConsensusEventLog {
  id: string;
  timestamp: number;
  action: 'LOOT_PICKUP' | 'LOOT_DROP' | 'BASE_DAMAGE' | 'SHARD_HANDOFF' | 'DUPING_REJECTED';
  approved: boolean;
  cellId: string;
  votes: number;
  requiredVotes: number;
  summary: string;
}

export interface HudSnapshot {
  localPlayer: OperatorEntity;
  geoRaw: GeoCoord;
  geoOffset: PrivacyOffsetConfig;
  rawSqm: SqmCoord;
  publicSqm: SqmCoord;
  localCell: QuadCellSnapshot | null;
  allCells: QuadCellSnapshot[];
  peerCount: number;
  webrtcConnectedCount: number;
  inventory: SignedItem[];
  worldDrops: LootDrop[];
  bases: BaseStructure[];
  targetSqm: SqmCoord | null;
  losClear: boolean;
  shieldRemainingSec: number;
  vulnerabilityRemainingSec: number;
  consensusLogs: ConsensusEventLog[];
}

export const WEAPON_CATALOG: Record<WeaponKind, WeaponSpec> = {
  ASSAULT_RIFLE: {
    id: 'ASSAULT_RIFLE',
    name: 'M4 Tactical',
    damage: 28,
    rangeSqm: 7,
    cooldownMs: 360,
    colorHex: 0xf59e0b,
    pellets: 1
  },
  TACTICAL_SHOTGUN: {
    id: 'TACTICAL_SHOTGUN',
    name: 'SPAS-12 Breacher',
    damage: 44,
    rangeSqm: 4,
    cooldownMs: 650,
    colorHex: 0xef4444,
    pellets: 3
  },
  SNIPER_RIFLE: {
    id: 'SNIPER_RIFLE',
    name: 'AWP Longshot',
    damage: 68,
    rangeSqm: 11,
    cooldownMs: 1100,
    colorHex: 0x38bdf8,
    pellets: 1
  },
  COMBAT_PISTOL: {
    id: 'COMBAT_PISTOL',
    name: 'Glock-19 Sidearm',
    damage: 19,
    rangeSqm: 5,
    cooldownMs: 260,
    colorHex: 0x4ade80,
    pellets: 1
  }
};
