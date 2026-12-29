import { GeoPrivacySystem } from '../geo/GeoPrivacySystem';
import { OsmMapProvider, OsmWorldData } from '../geo/OsmMapProvider';
import { P2PConsensusMesh } from '../network/P2PConsensusMesh';
import { DynamicQuadtreeShard, ShardNodeRef } from '../sharding/DynamicQuadtreeShard';
import {
  BaseStructure,
  BiomeType,
  CreatureEntity,
  HERO_CATALOG,
  HeroClassId,
  HudSnapshot,
  LootDrop,
  OperatorEntity,
  QuadCellSnapshot,
  SavedGameState,
  SignedItem,
  SqmCoord,
  TileTerrainKind,
  WeaponKind,
  WEAPON_CATALOG
} from '../types/core';
import { PathfindingAStar } from './PathfindingAStar';
import { RegionalFaunaSystem } from './RegionalFaunaSystem';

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

const SAVE_STORAGE_KEY = 'wc3_geotibia_save_v1';

/**
 * Decoupled Tactical MMORPG World State:
 * Coordinates GeoPrivacy, OpenStreetMap Overpass Map Extraction + Biome Elevation,
 * Regional Fauna AI + Loot Tables, Dynamic Quadtree Sharding, P2P WebRTC Consensus,
 * A* SQM movement, Hero Classes + Save/Load, and Auto-Combat / Auto-Loot / Auto-Heal.
 */
export class TacticalGameWorld {
  public readonly mapHalfExtent = 52;
  public readonly geo: GeoPrivacySystem;
  public readonly osm: OsmMapProvider;
  public readonly fauna: RegionalFaunaSystem;
  public readonly shard: DynamicQuadtreeShard;
  public readonly mesh: P2PConsensusMesh;

  private osmData!: OsmWorldData;
  private localPlayer: OperatorEntity;
  private heroClass: HeroClassId = 'PALADIN';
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
  private readonly spellCooldownMs: [number, number, number] = [2400, 3000, 2200];
  private lastSpellMs: [number, number, number] = [0, 0, 0];

  private targetSqm: SqmCoord | null = null;
  private shieldDurationSec = 30;
  private vulnerabilityWindowSec = 20;
  private localBaseId: string | null = null;

  private autoEnabled = true;
  private gameActive = false; // Starts in Start/Hero menu diorama mode until player starts/loads
  private lastAutoHealMs = 0;
  private lastAutoLootMs = 0;
  private enemyAiAccum = 0;
  private faunaAiAccum = 0;
  private saveAccum = 0;

  private onSnapshotListeners = new Set<(snap: HudSnapshot) => void>();
  private onCombatVisualListeners = new Set<(ev: CombatVisualEvent) => void>();
  private onMapRebuiltListeners = new Set<(data: OsmWorldData) => void>();

  constructor() {
    this.geo = new GeoPrivacySystem();
    this.osm = new OsmMapProvider();
    this.fauna = new RegionalFaunaSystem();
    this.shard = new DynamicQuadtreeShard(64, 16, 3);
    this.mesh = new P2PConsensusMesh();

    const spec = HERO_CATALOG[this.heroClass];
    const startSqm = this.geo.getPublicSqm();
    this.localPlayer = {
      id: this.mesh.localNodeId,
      label: spec.name,
      isLocal: true,
      isVirtualPeer: false,
      heroClass: this.heroClass,
      sqmX: startSqm.x,
      sqmY: startSqm.y,
      facingX: 0,
      facingY: 1,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      mp: spec.maxMp,
      maxMp: spec.maxMp,
      equippedWeapon: WEAPON_CATALOG[spec.defaultWeapon],
      cellId: 'Q',
      lastUpdated: Date.now()
    };

    // Synchronous initial map build for instant zero-lag Start Screen 3D diorama
    const anchor = this.geo.getAnchor();
    this.osmData = (this.osm as unknown as {
      buildRegionalProceduralFallback: (lat: number, lng: number) => OsmWorldData;
    }).buildRegionalProceduralFallback(anchor.lat, anchor.lng);

    this.applyMapLayoutToEntities(startSqm.x, startSqm.y);
    this.seedInitialInventory();
    this.deployLocalBaseCore(this.localPlayer.sqmX, this.localPlayer.sqmY);
    this.seedAmbientWorldDrops(this.localPlayer.sqmX, this.localPlayer.sqmY);
    this.seedInitialHostiles(this.localPlayer.sqmX, this.localPlayer.sqmY);
    this.spawnBiomeFauna();
    this.rebuildShards();

    this.mesh.onRemoteUpdate(() => {
      this.mergeRemoteState();
      this.rebuildShards();
      this.emitSnapshot();
    });
  }

  public getOsmData(): OsmWorldData {
    return this.osmData;
  }

  public getTileKindAt = (x: number, y: number): TileTerrainKind => {
    return this.osm.getTileKindAt(x, y);
  };

  public getElevationAt = (x: number, y: number): number => {
    return this.osm.getElevationAt(x, y);
  };

  public onMapRebuilt(cb: (data: OsmWorldData) => void): () => void {
    this.onMapRebuiltListeners.add(cb);
    cb(this.osmData);
    return () => this.onMapRebuiltListeners.delete(cb);
  }

  public setGameActive(active: boolean): void {
    this.gameActive = active;
    if (active) this.saveGameProgress();
    this.emitSnapshot();
  }

  public getSavedGameSummary(): SavedGameState | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SavedGameState;
      if (!parsed || !HERO_CATALOG[parsed.heroClass]) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public saveGameProgress(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const rawGeo = this.geo.getRawGeo();
      const save: SavedGameState = {
        heroClass: this.heroClass,
        hp: this.localPlayer.hp,
        mp: this.localPlayer.mp,
        sqmX: this.localPlayer.sqmX,
        sqmY: this.localPlayer.sqmY,
        geoLat: rawGeo.lat,
        geoLng: rawGeo.lng,
        sqmMeters: this.geo.getSqmMeters(),
        equippedWeapon: this.localPlayer.equippedWeapon.id,
        inventory: this.inventory,
        biomeLabel: this.osmData.profile.regionLabel,
        savedAtMs: Date.now()
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota errors
    }
  }

  public startNewGame(selectedHero: HeroClassId): void {
    this.heroClass = selectedHero;
    const spec = HERO_CATALOG[selectedHero];
    this.localPlayer.heroClass = selectedHero;
    this.localPlayer.label = spec.name;
    this.localPlayer.maxHp = spec.maxHp;
    this.localPlayer.hp = spec.maxHp;
    this.localPlayer.maxMp = spec.maxMp;
    this.localPlayer.mp = spec.maxMp;
    this.localPlayer.equippedWeapon = WEAPON_CATALOG[spec.defaultWeapon];

    this.seedInitialInventory();
    this.worldDrops.clear();
    this.seedAmbientWorldDrops(this.localPlayer.sqmX, this.localPlayer.sqmY);
    this.virtualPeers.clear();
    this.seedInitialHostiles(this.localPlayer.sqmX, this.localPlayer.sqmY);
    this.spawnBiomeFauna();
    this.gameActive = true;
    this.rebuildShards();
    this.saveGameProgress();
    this.emitSnapshot();
  }

  public loadSavedGame(): boolean {
    const saved = this.getSavedGameSummary();
    if (!saved) return false;

    this.heroClass = saved.heroClass;
    const spec = HERO_CATALOG[saved.heroClass];
    this.geo.setSqmMeters(saved.sqmMeters || 1.5);
    this.geo.setRawGeo(saved.geoLat, saved.geoLng, 'simulator');

    this.localPlayer.heroClass = saved.heroClass;
    this.localPlayer.label = spec.name;
    this.localPlayer.maxHp = spec.maxHp;
    this.localPlayer.maxMp = spec.maxMp;
    this.localPlayer.hp = Math.max(20, Math.min(spec.maxHp, saved.hp));
    this.localPlayer.mp = Math.max(0, Math.min(spec.maxMp, saved.mp));
    this.localPlayer.equippedWeapon = WEAPON_CATALOG[saved.equippedWeapon] ?? WEAPON_CATALOG[spec.defaultWeapon];
    this.inventory = Array.isArray(saved.inventory) && saved.inventory.length > 0 ? saved.inventory : [];
    if (this.inventory.length === 0) this.seedInitialInventory();

    this.gameActive = true;
    void this.loadOsmRegionMap();
    this.emitSnapshot();
    return true;
  }

  public async bootstrapGeoLocation(): Promise<void> {
    await this.geo.acquireInitialLocation(3000);
    await this.loadOsmRegionMap();
  }

  public async selectRegionalPreset(biome: BiomeType): Promise<void> {
    const coords: Record<BiomeType, [number, number]> = {
      COASTAL: [-22.9711, -43.1825],          // Praia de Copacabana, RJ
      ATLANTIC_FOREST: [-22.9519, -43.2856],  // Floresta da Tijuca, RJ
      URBAN_DENSE: [-23.5614, -46.6558],      // Av. Paulista, SP
      RURAL_FIELD: [-15.7942, -47.8825]       // Cerrado / Campo, DF
    };
    const [lat, lng] = coords[biome];
    this.geo.setRawGeo(lat, lng, 'simulator');
    await this.loadOsmRegionMap();
  }

  public async setSqmScale(meters: number): Promise<void> {
    this.geo.setSqmMeters(meters);
    await this.loadOsmRegionMap();
  }

  public async loadOsmRegionMap(): Promise<void> {
    const anchor = this.geo.getAnchor();
    const data = await this.osm.loadRegionMap(
      anchor.lat,
      anchor.lng,
      this.geo.getSqmMeters(),
      135,
      (lat, lng) => this.geo.latLngToSqm(lat, lng)
    );
    this.osmData = data;
    const pub = this.geo.getPublicSqm();
    this.applyMapLayoutToEntities(pub.x, pub.y);
    this.spawnBiomeFauna();
    this.rebuildShards();
    for (const cb of this.onMapRebuiltListeners) cb(data);
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  private applyMapLayoutToEntities(targetX: number, targetY: number): void {
    const spot = this.findNearestWalkable(targetX, targetY);
    this.localPlayer.sqmX = spot.x;
    this.localPlayer.sqmY = spot.y;
    this.moveQueue = [];
    this.isMoving = false;

    if (this.localBaseId && this.bases.has(this.localBaseId)) {
      const core = this.bases.get(this.localBaseId)!;
      core.sqmX = spot.x;
      core.sqmY = spot.y;
    }
  }

  private findNearestWalkable(cx: number, cy: number): SqmCoord {
    if (this.isWalkable(cx, cy)) return { x: cx, y: cy };
    for (let r = 1; r <= 18; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (this.isWalkable(cx + dx, cy + dy)) return { x: cx + dx, y: cy + dy };
        }
      }
    }
    return { x: 0, y: 0 };
  }

  private spawnBiomeFauna(): void {
    this.fauna.spawnForBiome(
      this.osmData.profile.biome,
      this.localPlayer.sqmX,
      this.localPlayer.sqmY,
      this.localPlayer.cellId,
      this.getTileKindAt,
      this.isWalkable
    );
  }

  public toggleAutoMode(): void {
    this.autoEnabled = !this.autoEnabled;
    this.emitCombatVisual({
      type: 'HIT',
      fromX: this.localPlayer.sqmX,
      fromY: this.localPlayer.sqmY,
      toX: this.localPlayer.sqmX,
      toY: this.localPlayer.sqmY,
      colorHex: this.autoEnabled ? 0x38bdf8 : 0x94a3b8,
      label: this.autoEnabled ? 'Auto ON' : 'Auto OFF'
    });
    this.emitSnapshot();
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

  private seedInitialInventory(): void {
    const spec = HERO_CATALOG[this.heroClass];
    this.inventory = [
      this.mesh.mintSignedItem(`wpn_${spec.defaultWeapon.toLowerCase()}`, WEAPON_CATALOG[spec.defaultWeapon].name, 'weapon', spec.defaultWeapon),
      this.mesh.mintSignedItem('wpn_spas', WEAPON_CATALOG.TACTICAL_SHOTGUN.name, 'weapon', 'TACTICAL_SHOTGUN'),
      this.mesh.mintSignedItem('wpn_awp', WEAPON_CATALOG.SNIPER_RIFLE.name, 'weapon', 'SNIPER_RIFLE'),
      this.mesh.mintSignedItem('med_ifak', 'Poção Vital (+45 HP)', 'medkit'),
      this.mesh.mintSignedItem('mat_alloy', 'Liga Rúnica', 'alloy')
    ];
  }

  private seedAmbientWorldDrops(cx: number, cy: number): void {
    const offsets: Array<[number, number, WeaponKind]> = [
      [3, -2, 'TACTICAL_SHOTGUN'],
      [-4, 3, 'SNIPER_RIFLE'],
      [4, 3, 'COMBAT_PISTOL']
    ];
    for (const [dx, dy, wKind] of offsets) {
      const spot = this.findNearestWalkable(cx + dx, cy + dy);
      const spec = WEAPON_CATALOG[wKind];
      const item = this.mesh.mintSignedItem(`wpn_${wKind.toLowerCase()}`, spec.name, 'weapon', wKind);
      const drop: LootDrop = {
        dropId: `drop-${spot.x}-${spot.y}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        sqmX: spot.x,
        sqmY: spot.y,
        cellId: this.localPlayer.cellId,
        item,
        droppedAt: Date.now()
      };
      this.worldDrops.set(drop.dropId, drop);
    }
  }

  private seedInitialHostiles(cx: number, cy: number): void {
    const spawns: Array<[number, number, WeaponKind, HeroClassId]> = [
      [5, -5, 'COMBAT_PISTOL', 'ARCHMAGE'],
      [-6, 4, 'TACTICAL_SHOTGUN', 'BLADEMASTER']
    ];
    spawns.forEach(([dx, dy, wKind, hc], idx) => {
      const spot = this.findNearestWalkable(cx + dx, cy + dy);
      const peerId = `rogue-${idx + 1}`;
      this.virtualPeers.set(peerId, {
        id: peerId,
        label: `Malvado #${idx + 1}`,
        isLocal: false,
        isVirtualPeer: true,
        isHostile: true,
        heroClass: hc,
        sqmX: spot.x,
        sqmY: spot.y,
        facingX: -Math.sign(dx),
        facingY: -Math.sign(dy),
        hp: 115,
        maxHp: 115,
        mp: 100,
        maxMp: 100,
        equippedWeapon: WEAPON_CATALOG[wKind],
        cellId: 'Q',
        lastUpdated: Date.now()
      });
    });
  }

  public deployLocalBaseCore(sqmX: number, sqmY: number): void {
    const spot = this.findNearestWalkable(sqmX, sqmY);
    const id = `base-core-${this.mesh.localNodeId}`;
    this.localBaseId = id;
    const now = Date.now();
    this.bases.set(id, {
      id,
      ownerId: this.mesh.localNodeId,
      kind: 'core',
      sqmX: spot.x,
      sqmY: spot.y,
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
      label: 'Torre/Muro'
    });
    this.broadcastLocalState();
    this.emitSnapshot();
    return true;
  }

  public toggleBaseVulnerabilityForTest(): void {
    const now = Date.now();
    for (const b of this.bases.values()) {
      if (b.ownerId === this.mesh.localNodeId) {
        b.shieldActive = !b.shieldActive;
        b.shieldUntilMs = b.shieldActive ? now + this.shieldDurationSec * 1000 : now - 1000;
      }
    }
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  public relocatePlayerAndBase(publicX: number, publicY: number): void {
    this.applyMapLayoutToEntities(publicX, publicY);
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
    if (Math.abs(x) >= this.mapHalfExtent || Math.abs(y) >= this.mapHalfExtent) return false;
    if (this.osmData?.blockedTiles.has(`${x},${y}`)) return false;
    for (const b of this.bases.values()) {
      if (b.kind === 'wall' && b.hp > 0 && b.sqmX === x && b.sqmY === y) return false;
    }
    return true;
  };

  public isOpaqueForLos = (x: number, y: number): boolean => {
    if (this.osmData?.opaqueTiles.has(`${x},${y}`)) return true;
    for (const b of this.bases.values()) {
      if (b.kind === 'wall' && b.hp > 0 && b.sqmX === x && b.sqmY === y) return true;
    }
    return false;
  };

  public stepDirection(dx: number, dy: number): void {
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    if (sx === 0 && sy === 0) return;

    this.localPlayer.facingX = sx;
    this.localPlayer.facingY = sy;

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

  public castTacticalSpell(slot: 0 | 1 | 2): void {
    const now = Date.now();
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;
    const heroSpec = HERO_CATALOG[this.heroClass];
    const spellLabel = heroSpec.spellNames[slot];

    if (now - this.lastSpellMs[slot] < this.spellCooldownMs[slot]) {
      return;
    }

    if (slot === 0) {
      const cost = 25;
      if (this.localPlayer.mp < cost) {
        this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x60a5fa, label: 'Sem Mana!' });
        return;
      }
      this.localPlayer.mp -= cost;
      this.lastSpellMs[0] = now;
      const tx = this.targetSqm ? this.targetSqm.x : px + (this.localPlayer.facingX || 0) * 3;
      const ty = this.targetSqm ? this.targetSqm.y : py + (this.localPlayer.facingY || 1) * 3;
      this.emitCombatVisual({ type: 'SHOT', fromX: px, fromY: py, toX: tx, toY: ty, colorHex: heroSpec.accentColorHex });
      this.emitCombatVisual({ type: 'AOE_RING', fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: heroSpec.accentColorHex, radius: 1.9 });
      this.applyAoeDamage(tx, ty, 1, 38 + heroSpec.bonusDamage, spellLabel);
    } else if (slot === 1) {
      const cost = 30;
      if (this.localPlayer.mp < cost) {
        this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x60a5fa, label: 'Sem Mana!' });
        return;
      }
      this.localPlayer.mp -= cost;
      this.lastSpellMs[1] = now;
      const fx = this.localPlayer.facingX || 0;
      const fy = this.localPlayer.facingY || 1;
      this.emitCombatVisual({
        type: 'CONE_WAVE',
        fromX: px,
        fromY: py,
        toX: px + fx * 4,
        toY: py + fy * 4,
        colorHex: heroSpec.accentColorHex,
        radius: 4
      });
      this.applyConeDamage(px, py, fx, fy, 45 + heroSpec.bonusDamage);
    } else {
      const cost = 20;
      if (this.localPlayer.mp < cost) {
        this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x60a5fa, label: 'Sem Mana!' });
        return;
      }
      this.localPlayer.mp -= cost;
      this.lastSpellMs[2] = now;
      this.localPlayer.hp = Math.min(this.localPlayer.maxHp, this.localPlayer.hp + 50);
      this.emitCombatVisual({ type: 'AOE_RING', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x4ade80, radius: 1.4 });
      this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0x4ade80, label: `${spellLabel} +50` });
    }

    this.broadcastLocalState();
    this.emitSnapshot();
  }

  private damageCreature(c: CreatureEntity, dmg: number, colorHex: number): void {
    c.hp = Math.max(0, c.hp - dmg);
    this.emitCombatVisual({ type: 'HIT', fromX: c.sqmX, fromY: c.sqmY, toX: c.sqmX, toY: c.sqmY, colorHex, label: `-${dmg}` });
    if (c.hp <= 0) {
      c.respawnAtMs = Date.now() + 14000;
      const item = this.fauna.rollLootForCreature(c, (tid, name, cat, wk, origin) =>
        this.mesh.mintSignedItem(tid, name, cat, wk, origin)
      );
      const drop: LootDrop = {
        dropId: `fauna-drop-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        sqmX: c.sqmX,
        sqmY: c.sqmY,
        cellId: c.cellId,
        item,
        droppedAt: Date.now()
      };
      this.worldDrops.set(drop.dropId, drop);
      this.mesh.recordLootDrop(c.cellId, 1);
    }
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
          const resp = this.findNearestWalkable(vp.sqmX + 7, vp.sqmY - 5);
          vp.sqmX = resp.x;
          vp.sqmY = resp.y;
        }
      }
    }
    for (const c of this.fauna.getAliveCreatures()) {
      if (Math.abs(c.sqmX - cx) <= radiusSqm && Math.abs(c.sqmY - cy) <= radiusSqm) {
        this.damageCreature(c, damage, 0xf97316);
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
          const resp = this.findNearestWalkable(vp.sqmX - 6, vp.sqmY + 6);
          vp.sqmX = resp.x;
          vp.sqmY = resp.y;
        }
      }
    }
    for (const c of this.fauna.getAliveCreatures()) {
      if (hitTiles.has(`${c.sqmX},${c.sqmY}`)) {
        this.damageCreature(c, damage, 0x38bdf8);
      }
    }
  }

  public handleSqmTap(tx: number, ty: number): void {
    this.targetSqm = { x: tx, y: ty };

    for (const drop of this.worldDrops.values()) {
      if (drop.sqmX === tx && drop.sqmY === ty) {
        if (Math.hypot(this.localPlayer.sqmX - tx, this.localPlayer.sqmY - ty) <= 2.0) {
          this.tryPickupDrop(drop.dropId);
          return;
        }
      }
    }

    const creature = this.fauna.findCreatureAt(tx, ty);
    if (creature) {
      this.fireAtSqm(creature.sqmX, creature.sqmY);
      return;
    }

    const enemy = this.findOperatorAt(tx, ty);
    if (enemy && !enemy.isLocal) {
      this.fireAtSqm(enemy.sqmX, enemy.sqmY);
      return;
    }

    const enemyBase = this.findEnemyBaseAt(tx, ty);
    if (enemyBase) {
      this.fireAtSqm(tx, ty);
      return;
    }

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

  public cycleWeapon(): WeaponKind {
    const order: WeaponKind[] = ['ASSAULT_RIFLE', 'TACTICAL_SHOTGUN', 'SNIPER_RIFLE', 'COMBAT_PISTOL'];
    const idx = order.indexOf(this.localPlayer.equippedWeapon.id);
    const next = order[(idx + 1) % order.length];
    this.selectWeapon(next);
    this.emitCombatVisual({
      type: 'HIT',
      fromX: this.localPlayer.sqmX,
      fromY: this.localPlayer.sqmY,
      toX: this.localPlayer.sqmX,
      toY: this.localPlayer.sqmY,
      colorHex: WEAPON_CATALOG[next].colorHex,
      label: WEAPON_CATALOG[next].name
    });
    return next;
  }

  public interactOrBuild(): void {
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;
    let nearest: LootDrop | null = null;
    let bestDist = 2.6;
    for (const drop of this.worldDrops.values()) {
      const d = Math.hypot(drop.sqmX - px, drop.sqmY - py);
      if (d <= bestDist) {
        bestDist = d;
        nearest = drop;
      }
    }
    if (nearest) {
      this.tryPickupDrop(nearest.dropId);
    } else {
      this.buildBaseWallNearPlayer();
    }
  }

  public getCombatCooldowns(now = Date.now()): {
    fireRatio: number;
    spellRatios: [number, number, number];
    nearbyDrop: boolean;
  } {
    const fireCd = Math.max(1, this.localPlayer.equippedWeapon.cooldownMs);
    const fireRatio = Math.max(0, Math.min(1, 1 - (now - this.lastShotMs) / fireCd));
    const spellRatios: [number, number, number] = [
      Math.max(0, Math.min(1, 1 - (now - this.lastSpellMs[0]) / this.spellCooldownMs[0])),
      Math.max(0, Math.min(1, 1 - (now - this.lastSpellMs[1]) / this.spellCooldownMs[1])),
      Math.max(0, Math.min(1, 1 - (now - this.lastSpellMs[2]) / this.spellCooldownMs[2]))
    ];
    let nearbyDrop = false;
    for (const drop of this.worldDrops.values()) {
      if (Math.hypot(drop.sqmX - this.localPlayer.sqmX, drop.sqmY - this.localPlayer.sqmY) <= 2.6) {
        nearbyDrop = true;
        break;
      }
    }
    return { fireRatio, spellRatios, nearbyDrop };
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
    const heroSpec = HERO_CATALOG[this.heroClass];
    const effectiveRange = wpn.rangeSqm + heroSpec.bonusRange;
    const effectiveDmg = wpn.damage + heroSpec.bonusDamage;
    if (now - this.lastShotMs < wpn.cooldownMs) return;

    const from = { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY };
    const dist = Math.hypot(tx - from.x, ty - from.y);
    if (dist > effectiveRange + 0.6) {
      this.emitCombatVisual({ type: 'HIT', fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 0xfbbf24, label: 'Fora de Alcance' });
      return;
    }

    const los = PathfindingAStar.traceLineOfSight(from, { x: tx, y: ty }, this.isOpaqueForLos);
    this.lastShotMs = now;
    this.localPlayer.facingX = Math.sign(tx - from.x);
    this.localPlayer.facingY = Math.sign(ty - from.y);

    const endSqm = los.clear ? { x: tx, y: ty } : (los.blockedAt ?? { x: tx, y: ty });
    this.emitCombatVisual({ type: 'SHOT', fromX: from.x, fromY: from.y, toX: endSqm.x, toY: endSqm.y, colorHex: wpn.colorHex });

    if (!los.clear) {
      this.emitCombatVisual({ type: 'HIT', fromX: endSqm.x, fromY: endSqm.y, toX: endSqm.x, toY: endSqm.y, colorHex: 0x94a3b8, label: 'LOS Bloqueada' });
      this.emitSnapshot();
      return;
    }

    // Check Regional Fauna hit
    const creature = this.fauna.findCreatureAt(tx, ty);
    if (creature) {
      this.damageCreature(creature, effectiveDmg, 0xfbbf24);
      this.broadcastLocalState();
      this.emitSnapshot();
      return;
    }

    // Check Hostile / Peer Operator hit
    const enemy = this.findOperatorAt(tx, ty);
    if (enemy && !enemy.isLocal) {
      enemy.hp = Math.max(0, enemy.hp - effectiveDmg);
      this.emitCombatVisual({ type: 'HIT', fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 0xef4444, label: `-${effectiveDmg}` });
      if (enemy.hp <= 0) {
        this.dropLootForOperator(enemy);
        enemy.hp = enemy.maxHp;
        const resp = this.findNearestWalkable(enemy.sqmX + 6, enemy.sqmY - 6);
        enemy.sqmX = resp.x;
        enemy.sqmY = resp.y;
      }
      this.emitSnapshot();
      return;
    }

    // Check Enemy Base hit -> Neighbor Consensus
    const enemyBase = this.findEnemyBaseAt(tx, ty);
    if (enemyBase) {
      const neighbors = this.getNeighborsInCell(enemyBase.cellId);
      const res = this.mesh.validateBaseDamageWithConsensus(enemyBase, effectiveDmg, this.localPlayer, neighbors, now);
      if (res.approved) {
        enemyBase.hp = Math.max(0, enemyBase.hp - effectiveDmg);
        this.emitCombatVisual({ type: 'HIT', fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 0xf97316, label: `Base -${effectiveDmg}` });
        if (enemyBase.hp <= 0) this.bases.delete(enemyBase.id);
      } else {
        this.emitCombatVisual({ type: 'HIT', fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 0x38bdf8, label: res.reason });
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
      this.emitCombatVisual({ type: 'HIT', fromX: drop.sqmX, fromY: drop.sqmY, toX: drop.sqmX, toY: drop.sqmY, colorHex: 0x4ade80, label: `+${drop.item.name}` });
      this.saveGameProgress();
      this.broadcastLocalState();
    }
    this.emitSnapshot();
  }

  public simulateLocalDeathAndDropLoot(): void {
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;
    const droppedItems = [...this.inventory];
    this.inventory = [];

    const ringOffsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
    droppedItems.forEach((item, idx) => {
      const [dx, dy] = ringOffsets[idx % ringOffsets.length];
      const spot = this.findNearestWalkable(px + dx, py + dy);
      this.mesh.releaseConsumedUid(item.uid);
      const drop: LootDrop = {
        dropId: `death-drop-${Date.now()}-${idx}`,
        sqmX: spot.x,
        sqmY: spot.y,
        cellId: this.localPlayer.cellId,
        item,
        droppedAt: Date.now()
      };
      this.worldDrops.set(drop.dropId, drop);
    });

    this.mesh.recordLootDrop(this.localPlayer.cellId, droppedItems.length);
    this.emitCombatVisual({ type: 'PLAYER_DEATH', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0xef4444, label: `Morte! ${droppedItems.length} itens` });

    const core = this.localBaseId ? this.bases.get(this.localBaseId) : null;
    this.localPlayer.hp = this.localPlayer.maxHp;
    this.localPlayer.equippedWeapon = WEAPON_CATALOG[HERO_CATALOG[this.heroClass].defaultWeapon];
    if (core) {
      this.localPlayer.sqmX = core.sqmX;
      this.localPlayer.sqmY = core.sqmY;
    }
    this.saveGameProgress();
    this.broadcastLocalState();
    this.emitSnapshot();
  }

  private dropLootForOperator(op: OperatorEntity): void {
    const spec = op.equippedWeapon;
    const item = this.mesh.mintSignedItem(`wpn_${spec.id.toLowerCase()}`, spec.name, 'weapon', spec.id, op.id);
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

  public spawnNearbyVirtualPeer(): void {
    const idx = this.virtualPeers.size + 1;
    const angle = idx * 1.45;
    const dist = 5 + (idx % 3) * 3;
    const spot = this.findNearestWalkable(
      this.localPlayer.sqmX + Math.round(Math.cos(angle) * dist),
      this.localPlayer.sqmY + Math.round(Math.sin(angle) * dist)
    );
    const peerId = `peer-sim-${idx}`;
    const weapons: WeaponKind[] = ['TACTICAL_SHOTGUN', 'SNIPER_RIFLE', 'ASSAULT_RIFLE'];
    const classes: HeroClassId[] = ['BLADEMASTER', 'WARDEN', 'PALADIN', 'ARCHMAGE'];

    this.virtualPeers.set(peerId, {
      id: peerId,
      label: `Malvado #${idx}`,
      isLocal: false,
      isVirtualPeer: true,
      isHostile: true,
      heroClass: classes[idx % classes.length],
      sqmX: spot.x,
      sqmY: spot.y,
      facingX: -Math.sign(spot.x - this.localPlayer.sqmX),
      facingY: -Math.sign(spot.y - this.localPlayer.sqmY),
      hp: 115,
      maxHp: 115,
      mp: 100,
      maxMp: 100,
      equippedWeapon: WEAPON_CATALOG[weapons[idx % weapons.length]],
      cellId: 'Q',
      lastUpdated: Date.now()
    });

    const baseSpot = this.findNearestWalkable(spot.x + 2, spot.y);
    const baseId = `base-core-${peerId}`;
    this.bases.set(baseId, {
      id: baseId,
      ownerId: peerId,
      kind: 'core',
      sqmX: baseSpot.x,
      sqmY: baseSpot.y,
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
        if (b.ownerId !== this.mesh.localNodeId) this.bases.set(b.id, b);
      }
      for (const d of bundle.drops) {
        this.worldDrops.set(d.dropId, d);
      }
      if (bundle.creatures && bundle.creatures.length > 0) {
        this.fauna.mergeRemoteCreatures(bundle.creatures);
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
    for (const c of this.fauna.getAllCreatures()) {
      const cc = this.shard.getCellAt(c.sqmX, c.sqmY);
      if (cc) c.cellId = cc.cellId;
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
      if (b.ownerId !== this.mesh.localNodeId && Math.abs(b.sqmX - x) <= 1 && Math.abs(b.sqmY - y) <= 1) return b;
    }
    return null;
  }

  private broadcastLocalState(): void {
    const myBases = Array.from(this.bases.values()).filter((b) => b.ownerId === this.mesh.localNodeId);
    const myDrops = Array.from(this.worldDrops.values());
    const myCreatures = this.fauna.getAllCreatures();
    this.mesh.broadcastState(this.localPlayer, myBases, myDrops, myCreatures);
  }

  private mpRegenAccum = 0;

  public tick(dt: number): { interpolatedPlayerPos: { x: number; y: number } } {
    if (!this.gameActive) {
      return { interpolatedPlayerPos: { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY } };
    }

    const now = Date.now();
    this.mpRegenAccum += dt;
    if (this.mpRegenAccum >= 1.0) {
      this.mpRegenAccum -= 1.0;
      if (this.localPlayer.mp < this.localPlayer.maxMp) {
        this.localPlayer.mp = Math.min(this.localPlayer.maxMp, this.localPlayer.mp + 7);
        this.emitSnapshot();
      }
    }

    this.saveAccum += dt;
    if (this.saveAccum >= 5.0) {
      this.saveAccum = 0;
      this.saveGameProgress();
    }

    let shieldChanged = false;
    for (const b of this.bases.values()) {
      if (b.ownerId === this.mesh.localNodeId && b.shieldActive && now >= b.shieldUntilMs) {
        b.shieldActive = false;
        shieldChanged = true;
      }
    }
    if (shieldChanged) this.emitSnapshot();

    // Hostile ("Malvado") patrol & retaliation
    this.enemyAiAccum += dt;
    if (this.enemyAiAccum >= 1.6) {
      this.enemyAiAccum = 0;
      this.stepHostileOperators();
    }

    // Regional Fauna patrol, agro & combat
    this.faunaAiAccum += dt;
    if (this.faunaAiAccum >= 1.1) {
      this.faunaAiAccum = 0;
      const changed = this.fauna.updateAi(
        now,
        this.localPlayer.sqmX,
        this.localPlayer.sqmY,
        this.isWalkable,
        this.isOpaqueForLos,
        (c) => {
          this.localPlayer.hp = Math.max(0, this.localPlayer.hp - c.damage);
          if (c.attackMode === 'ranged') {
            this.emitCombatVisual({ type: 'SHOT', fromX: c.sqmX, fromY: c.sqmY, toX: this.localPlayer.sqmX, toY: this.localPlayer.sqmY, colorHex: c.accentHex });
          }
          this.emitCombatVisual({ type: 'HIT', fromX: this.localPlayer.sqmX, fromY: this.localPlayer.sqmY, toX: this.localPlayer.sqmX, toY: this.localPlayer.sqmY, colorHex: 0xf87171, label: `-${c.damage}` });
          if (this.localPlayer.hp <= 0) this.simulateLocalDeathAndDropLoot();
        }
      );
      if (changed) {
        this.broadcastLocalState();
        this.emitSnapshot();
      }
    }

    if (this.autoEnabled) {
      this.runAutomationSystems(now);
    }

    if (this.isMoving) {
      this.moveProgress += dt * 5.2;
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

    return { interpolatedPlayerPos: { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY } };
  }

  private runAutomationSystems(now: number): void {
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;

    // 1. Auto-Loot
    if (now - this.lastAutoLootMs >= 420) {
      for (const drop of this.worldDrops.values()) {
        if (Math.hypot(px - drop.sqmX, py - drop.sqmY) <= 1.95) {
          this.lastAutoLootMs = now;
          this.tryPickupDrop(drop.dropId);
          break;
        }
      }
    }

    // 2. Auto-Heal
    if (this.localPlayer.hp <= this.localPlayer.maxHp * 0.68 && now - this.lastAutoHealMs >= 1800) {
      if (this.localPlayer.mp >= 20) {
        this.lastAutoHealMs = now;
        this.castTacticalSpell(2);
      } else {
        const medkit = this.inventory.find((it) => it.category === 'medkit');
        if (medkit) {
          this.lastAutoHealMs = now;
          this.useMedkitOrEquipItem(medkit.uid);
        }
      }
    }

    // 3. Auto-Attack against nearest Hostile ("Malvado") or Agro Creature
    const wpn = this.localPlayer.equippedWeapon;
    const effectiveRange = wpn.rangeSqm + HERO_CATALOG[this.heroClass].bonusRange;
    if (now - this.lastShotMs >= wpn.cooldownMs) {
      let bestTarget: { x: number; y: number } | null = null;
      let bestDist = Infinity;

      for (const op of this.getAllOperators()) {
        if (op.isLocal || op.hp <= 0 || !op.isHostile) continue;
        const d = Math.hypot(op.sqmX - px, op.sqmY - py);
        if (d <= effectiveRange + 0.5 && d < bestDist) {
          if (PathfindingAStar.traceLineOfSight({ x: px, y: py }, { x: op.sqmX, y: op.sqmY }, this.isOpaqueForLos).clear) {
            bestDist = d;
            bestTarget = { x: op.sqmX, y: op.sqmY };
          }
        }
      }

      for (const c of this.fauna.getAliveCreatures()) {
        const d = Math.hypot(c.sqmX - px, c.sqmY - py);
        if (d <= effectiveRange + 0.5 && d < bestDist) {
          if (PathfindingAStar.traceLineOfSight({ x: px, y: py }, { x: c.sqmX, y: c.sqmY }, this.isOpaqueForLos).clear) {
            bestDist = d;
            bestTarget = { x: c.sqmX, y: c.sqmY };
          }
        }
      }

      if (bestTarget) {
        this.targetSqm = bestTarget;
        this.fireAtSqm(bestTarget.x, bestTarget.y);
      }
    }
  }

  private stepHostileOperators(): void {
    const px = this.localPlayer.sqmX;
    const py = this.localPlayer.sqmY;
    let changed = false;

    for (const vp of this.virtualPeers.values()) {
      if (!vp.isHostile || vp.hp <= 0) continue;
      const dx = px - vp.sqmX;
      const dy = py - vp.sqmY;
      const dist = Math.hypot(dx, dy);

      vp.facingX = Math.sign(dx);
      vp.facingY = Math.sign(dy);

      if (dist > 4.8 && dist < 16) {
        const nx = vp.sqmX + Math.sign(dx);
        const ny = vp.sqmY + Math.sign(dy);
        if (this.isWalkable(nx, ny) && (nx !== px || ny !== py)) {
          vp.sqmX = nx;
          vp.sqmY = ny;
          changed = true;
        }
      }

      if (dist <= 6.2) {
        if (PathfindingAStar.traceLineOfSight({ x: vp.sqmX, y: vp.sqmY }, { x: px, y: py }, this.isOpaqueForLos).clear) {
          const dmg = 11;
          this.localPlayer.hp = Math.max(0, this.localPlayer.hp - dmg);
          this.emitCombatVisual({ type: 'SHOT', fromX: vp.sqmX, fromY: vp.sqmY, toX: px, toY: py, colorHex: 0xef4444 });
          this.emitCombatVisual({ type: 'HIT', fromX: px, fromY: py, toX: px, toY: py, colorHex: 0xf87171, label: `-${dmg}` });
          if (this.localPlayer.hp <= 0) this.simulateLocalDeathAndDropLoot();
          changed = true;
        }
      }
    }

    if (changed) {
      this.rebuildShards();
      this.emitSnapshot();
    }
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
    const shieldRemainingSec = core && core.shieldActive ? Math.max(0, Math.ceil((core.shieldUntilMs - now) / 1000)) : 0;
    const vulnerabilityRemainingSec = core && !core.shieldActive ? Math.max(0, core.vulnerabilityWindowSec) : 0;
    const losClear = this.targetSqm
      ? PathfindingAStar.traceLineOfSight({ x: this.localPlayer.sqmX, y: this.localPlayer.sqmY }, this.targetSqm, this.isOpaqueForLos).clear
      : true;

    return {
      localPlayer: { ...this.localPlayer },
      heroSpec: HERO_CATALOG[this.heroClass],
      geoRaw: this.geo.getRawGeo(),
      geoOffset: this.geo.getOffsetConfig(),
      rawSqm: this.geo.getRawSqm(),
      publicSqm: this.geo.getPublicSqm(),
      sqmMeters: this.geo.getSqmMeters(),
      geoProfile: this.osmData.profile,
      creatures: this.fauna.getAliveCreatures(),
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
      autoEnabled: this.autoEnabled,
      consensusLogs: this.mesh.getLogs()
    };
  }

  public emitSnapshot(): void {
    const snap = this.buildSnapshot();
    for (const cb of this.onSnapshotListeners) cb(snap);
  }

  private emitCombatVisual(ev: CombatVisualEvent): void {
    for (const cb of this.onCombatVisualListeners) cb(ev);
  }

  public dispose(): void {
    this.mesh.dispose();
  }
}
