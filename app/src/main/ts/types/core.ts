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

export type BiomeType = 'COASTAL' | 'ATLANTIC_FOREST' | 'URBAN_DENSE' | 'RURAL_FIELD';

export type TileTerrainKind = 'ground' | 'road' | 'sidewalk' | 'green' | 'water' | 'building';

export interface OsmBuilding {
  id: string;
  footprintSqm: SqmCoord[];
  centerSqm: SqmCoord;
  heightM: number;
  levels: number;
  name?: string;
}

export interface OsmRoad {
  id: string;
  pointsSqm: SqmCoord[];
  widthSqm: number;
  kind: string;
}

export interface OsmZone {
  id: string;
  kind: 'green' | 'water' | 'coastline';
  pointsSqm: SqmCoord[];
  centerSqm: SqmCoord;
}

export interface ElevationProfile {
  biome: BiomeType;
  regionLabel: string;
  source: 'overpass' | 'cache' | 'procedural';
  baseSeaLevelM: number;
  hillAmplitudeM: number;
  roadCount: number;
  buildingCount: number;
  waterCount: number;
  greenCount: number;
}

export type CreatureArchetype = 'crab' | 'avian' | 'serpent' | 'quadruped' | 'rodent' | 'drone';

export interface CreatureEntity {
  id: string;
  speciesId: string;
  name: string;
  biome: BiomeType;
  archetype: CreatureArchetype;
  attackMode: 'melee' | 'ranged';
  sqmX: number;
  sqmY: number;
  homeX: number;
  homeY: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  damage: number;
  rangeSqm: number;
  aggroRadius: number;
  colorHex: number;
  accentHex: number;
  cellId: string;
  lastAttackMs: number;
  respawnAtMs: number;
  lootTable: string[];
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

export type HeroClassId = 'PALADIN' | 'WARDEN' | 'ARCHMAGE' | 'BLADEMASTER';

export interface HeroClassSpec {
  id: HeroClassId;
  name: string;
  faction: string;
  role: string;
  maxHp: number;
  maxMp: number;
  defaultWeapon: WeaponKind;
  bonusRange: number;
  bonusDamage: number;
  primaryColorHex: number;
  accentColorHex: number;
  spellNames: [string, string, string];
  tutorialSteps: [string, string, string];
}

export const HERO_CATALOG: Record<HeroClassId, HeroClassSpec> = {
  PALADIN: {
    id: 'PALADIN',
    name: 'Paladino da Guarda',
    faction: 'Aliança · Punho de Prata',
    role: 'Tanque / Curandeiro',
    maxHp: 165,
    maxMp: 110,
    defaultWeapon: 'ASSAULT_RIFLE',
    bonusRange: 0,
    bonusDamage: 4,
    primaryColorHex: 0x1d4ed8,
    accentColorHex: 0xfacc15,
    spellNames: ['Golpe Sagrado', 'Onda da Luz', 'Luz Sagrada'],
    tutorialSteps: [
      'Use o D-Pad circular ou toque no mapa para avançar na linha de frente.',
      'Golpe Sagrado explode em área 3x3; Luz Sagrada cura automaticamente abaixo de 68% HP.',
      'Construa muros (+Muro) ao redor do seu Castelo Base para segurar cercos.'
    ]
  },
  WARDEN: {
    id: 'WARDEN',
    name: 'Caçadora Lunar',
    faction: 'Sentinelas · Floresta Ancestral',
    role: 'Atiradora de Longo Alcance',
    maxHp: 120,
    maxMp: 125,
    defaultWeapon: 'SNIPER_RIFLE',
    bonusRange: 2,
    bonusDamage: 6,
    primaryColorHex: 0x581c87,
    accentColorHex: 0x34d399,
    spellNames: ['Lâmina Sombria', 'Salva Lunar', 'Brisa Curativa'],
    tutorialSteps: [
      'Aproveite +2 SQMs de alcance extra para abater inimigos antes que cheguem perto.',
      'Mantenha linha de visão limpa fora de prédios e rochas para disparo crítico.',
      'O modo AUTO coleta drops assinados e dispara contra Malvados e fauna hostil.'
    ]
  },
  ARCHMAGE: {
    id: 'ARCHMAGE',
    name: 'Arquimago de Dalaran',
    faction: 'Kirin Tor · Cidadela Arcana',
    role: 'Mago de Área / Alto MP',
    maxHp: 105,
    maxMp: 180,
    defaultWeapon: 'COMBAT_PISTOL',
    bonusRange: 1,
    bonusDamage: 2,
    primaryColorHex: 0x1e40af,
    accentColorHex: 0x38bdf8,
    spellNames: ['Nevasca Arcana', 'Cone Gélido', 'Escudo Vital'],
    tutorialSteps: [
      'Sua reserva de 180 MP permite disparar Nevasca Arcana e Cone Gélido em sequência.',
      'Use Cone Gélido na direção em que o herói olha para atingir vários alvos.',
      'Fique próximo ao seu Castelo Base para regenerar e proteger seu loot.'
    ]
  },
  BLADEMASTER: {
    id: 'BLADEMASTER',
    name: 'Mestre das Lâminas',
    faction: 'Horda · Clã Olhos Ardentes',
    role: 'Dano Explosivo / Incursão',
    maxHp: 145,
    maxMp: 105,
    defaultWeapon: 'TACTICAL_SHOTGUN',
    bonusRange: 0,
    bonusDamage: 10,
    primaryColorHex: 0x991b1b,
    accentColorHex: 0xf97316,
    spellNames: ['Redemoinho', 'Fenda Flamejante', 'Fúria Regenerativa'],
    tutorialSteps: [
      'Aproxime-se rapidamente pelo D-Pad para maximizar o dano explosivo (+10 bônus).',
      'Redemoinho destrói grupos inteiros de criaturas e muros inimigos sem escudo.',
      'Derrote a fauna regional e Malvados para dropar armas assinadas e placas.'
    ]
  }
};

export interface SavedGameState {
  heroClass: HeroClassId;
  hp: number;
  mp: number;
  sqmX: number;
  sqmY: number;
  geoLat: number;
  geoLng: number;
  sqmMeters: number;
  equippedWeapon: WeaponKind;
  inventory: SignedItem[];
  biomeLabel: string;
  savedAtMs: number;
}

export interface OperatorEntity {
  id: string;
  label: string;
  isLocal: boolean;
  isVirtualPeer: boolean;
  isHostile?: boolean;
  heroClass?: HeroClassId;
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
  heroSpec: HeroClassSpec;
  geoRaw: GeoCoord;
  geoOffset: PrivacyOffsetConfig;
  rawSqm: SqmCoord;
  publicSqm: SqmCoord;
  sqmMeters: number;
  geoProfile: ElevationProfile;
  creatures: CreatureEntity[];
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
  autoEnabled: boolean;
  consensusLogs: ConsensusEventLog[];
}

export const WEAPON_CATALOG: Record<WeaponKind, WeaponSpec> = {
  ASSAULT_RIFLE: {
    id: 'ASSAULT_RIFLE',
    name: 'Carabina Rúnica',
    damage: 28,
    rangeSqm: 7,
    cooldownMs: 360,
    colorHex: 0xf59e0b,
    pellets: 1
  },
  TACTICAL_SHOTGUN: {
    id: 'TACTICAL_SHOTGUN',
    name: 'Canhão de Cerco',
    damage: 44,
    rangeSqm: 4,
    cooldownMs: 650,
    colorHex: 0xef4444,
    pellets: 3
  },
  SNIPER_RIFLE: {
    id: 'SNIPER_RIFLE',
    name: 'Arco Longo Élfico',
    damage: 68,
    rangeSqm: 11,
    cooldownMs: 1100,
    colorHex: 0x38bdf8,
    pellets: 1
  },
  COMBAT_PISTOL: {
    id: 'COMBAT_PISTOL',
    name: 'Cajado Arcano',
    damage: 22,
    rangeSqm: 6,
    cooldownMs: 280,
    colorHex: 0x4ade80,
    pellets: 1
  }
};
