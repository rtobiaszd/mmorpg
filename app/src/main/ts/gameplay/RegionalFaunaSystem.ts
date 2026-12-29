import {
  BiomeType,
  CreatureArchetype,
  CreatureEntity,
  SignedItem,
  TileTerrainKind,
  WeaponKind,
  WEAPON_CATALOG
} from '../types/core';
import { PathfindingAStar } from './PathfindingAStar';

interface SpeciesTemplate {
  speciesId: string;
  name: string;
  archetype: CreatureArchetype;
  attackMode: 'melee' | 'ranged';
  maxHp: number;
  damage: number;
  rangeSqm: number;
  aggroRadius: number;
  colorHex: number;
  accentHex: number;
  preferredTile?: TileTerrainKind;
  lootTable: Array<{ templateId: string; name: string; category: SignedItem['category']; weaponKind?: WeaponKind }>;
}

const BIOME_FAUNA_TABLE: Record<BiomeType, SpeciesTemplate[]> = {
  COASTAL: [
    {
      speciesId: 'crab_armored',
      name: 'Caranguejo Blindado',
      archetype: 'crab',
      attackMode: 'melee',
      maxHp: 95,
      damage: 11,
      rangeSqm: 1.6,
      aggroRadius: 6,
      colorHex: 0xd97706,
      accentHex: 0xfef08a,
      preferredTile: 'water',
      lootTable: [
        { templateId: 'alloy_crab_shell', name: 'Quitina Marinha', category: 'alloy' },
        { templateId: 'med_coastal', name: 'IFAK Marinho (+45 HP)', category: 'medkit' }
      ]
    },
    {
      speciesId: 'gull_acid',
      name: 'Gaivota Ácida',
      archetype: 'avian',
      attackMode: 'ranged',
      maxHp: 75,
      damage: 10,
      rangeSqm: 5.5,
      aggroRadius: 8,
      colorHex: 0xe2e8f0,
      accentHex: 0x38bdf8,
      lootTable: [
        { templateId: 'wpn_glock', name: 'Glock-19 Costeira', category: 'weapon', weaponKind: 'COMBAT_PISTOL' },
        { templateId: 'alloy_feather', name: 'Pena Salina', category: 'alloy' }
      ]
    },
    {
      speciesId: 'iguana_restinga',
      name: 'Iguana da Restinga',
      archetype: 'serpent',
      attackMode: 'melee',
      maxHp: 115,
      damage: 14,
      rangeSqm: 1.6,
      aggroRadius: 6.5,
      colorHex: 0x16a34a,
      accentHex: 0xf97316,
      preferredTile: 'green',
      lootTable: [
        { templateId: 'wpn_spas', name: 'SPAS-12 Breacher', category: 'weapon', weaponKind: 'TACTICAL_SHOTGUN' },
        { templateId: 'med_ifak', name: 'IFAK Medkit (+45 HP)', category: 'medkit' }
      ]
    }
  ],
  ATLANTIC_FOREST: [
    {
      speciesId: 'jaguar_tactical',
      name: 'Onça-Pintada',
      archetype: 'quadruped',
      attackMode: 'melee',
      maxHp: 135,
      damage: 17,
      rangeSqm: 1.6,
      aggroRadius: 7.5,
      colorHex: 0xeab308,
      accentHex: 0x1e293b,
      preferredTile: 'green',
      lootTable: [
        { templateId: 'wpn_m4', name: 'M4 Camo Atlântica', category: 'weapon', weaponKind: 'ASSAULT_RIFLE' },
        { templateId: 'alloy_jaguar', name: 'Couro de Onça', category: 'alloy' }
      ]
    },
    {
      speciesId: 'cobra_coral',
      name: 'Cobra-Coral',
      archetype: 'serpent',
      attackMode: 'ranged',
      maxHp: 80,
      damage: 12,
      rangeSqm: 4.5,
      aggroRadius: 6.5,
      colorHex: 0xef4444,
      accentHex: 0xfef08a,
      preferredTile: 'green',
      lootTable: [
        { templateId: 'med_antidote', name: 'Antídoto Bio (+45 HP)', category: 'medkit' },
        { templateId: 'alloy_venom', name: 'Peçonha Tática', category: 'alloy' }
      ]
    },
    {
      speciesId: 'capybara_alpha',
      name: 'Capivara Alfa',
      archetype: 'quadruped',
      attackMode: 'melee',
      maxHp: 150,
      damage: 13,
      rangeSqm: 1.6,
      aggroRadius: 5.5,
      colorHex: 0x92400e,
      accentHex: 0x4ade80,
      preferredTile: 'water',
      lootTable: [
        { templateId: 'wpn_spas', name: 'SPAS-12 da Mata', category: 'weapon', weaponKind: 'TACTICAL_SHOTGUN' },
        { templateId: 'med_ifak', name: 'IFAK Medkit (+45 HP)', category: 'medkit' }
      ]
    }
  ],
  URBAN_DENSE: [
    {
      speciesId: 'rat_mutant',
      name: 'Rato Mutante',
      archetype: 'rodent',
      attackMode: 'melee',
      maxHp: 85,
      damage: 11,
      rangeSqm: 1.6,
      aggroRadius: 6.5,
      colorHex: 0x64748b,
      accentHex: 0xf43f5e,
      lootTable: [
        { templateId: 'alloy_scrap', name: 'Sucata Tática', category: 'alloy' },
        { templateId: 'med_ifak', name: 'IFAK Urbano (+45 HP)', category: 'medkit' }
      ]
    },
    {
      speciesId: 'drone_rogue',
      name: 'Drone Selvagem',
      archetype: 'drone',
      attackMode: 'ranged',
      maxHp: 105,
      damage: 13,
      rangeSqm: 6.0,
      aggroRadius: 8.5,
      colorHex: 0x334155,
      accentHex: 0x38bdf8,
      lootTable: [
        { templateId: 'wpn_awp', name: 'AWP Longshot', category: 'weapon', weaponKind: 'SNIPER_RIFLE' },
        { templateId: 'alloy_cell', name: 'Bateria de Plasma', category: 'alloy' }
      ]
    },
    {
      speciesId: 'hound_cyber',
      name: 'Cão Errante',
      archetype: 'quadruped',
      attackMode: 'melee',
      maxHp: 120,
      damage: 15,
      rangeSqm: 1.6,
      aggroRadius: 7.5,
      colorHex: 0x475569,
      accentHex: 0xf97316,
      lootTable: [
        { templateId: 'wpn_m4', name: 'M4 Tactical', category: 'weapon', weaponKind: 'ASSAULT_RIFLE' },
        { templateId: 'alloy_chip', name: 'Chip de Mira', category: 'alloy' }
      ]
    }
  ],
  RURAL_FIELD: [
    {
      speciesId: 'boar_armored',
      name: 'Javali Blindado',
      archetype: 'quadruped',
      attackMode: 'melee',
      maxHp: 145,
      damage: 16,
      rangeSqm: 1.6,
      aggroRadius: 7.0,
      colorHex: 0x78350f,
      accentHex: 0xfde68a,
      lootTable: [
        { templateId: 'wpn_spas', name: 'SPAS-12 Breacher', category: 'weapon', weaponKind: 'TACTICAL_SHOTGUN' },
        { templateId: 'med_ifak', name: 'IFAK Medkit (+45 HP)', category: 'medkit' }
      ]
    },
    {
      speciesId: 'hawk_hunter',
      name: 'Gavião-Real',
      archetype: 'avian',
      attackMode: 'ranged',
      maxHp: 85,
      damage: 12,
      rangeSqm: 6.5,
      aggroRadius: 9.0,
      colorHex: 0x9ca3af,
      accentHex: 0xf59e0b,
      lootTable: [
        { templateId: 'wpn_awp', name: 'AWP Longshot', category: 'weapon', weaponKind: 'SNIPER_RIFLE' },
        { templateId: 'alloy_quill', name: 'Pena Balística', category: 'alloy' }
      ]
    },
    {
      speciesId: 'wolf_guara',
      name: 'Lobo-Guará',
      archetype: 'quadruped',
      attackMode: 'melee',
      maxHp: 115,
      damage: 14,
      rangeSqm: 1.6,
      aggroRadius: 7.5,
      colorHex: 0xc2410c,
      accentHex: 0x0f172a,
      preferredTile: 'green',
      lootTable: [
        { templateId: 'wpn_glock', name: 'Glock-19 Sidearm', category: 'weapon', weaponKind: 'COMBAT_PISTOL' },
        { templateId: 'alloy_pelt', name: 'Pele do Cerrado', category: 'alloy' }
      ]
    }
  ]
};

export class RegionalFaunaSystem {
  private creatures = new Map<string, CreatureEntity>();

  public spawnForBiome(
    biome: BiomeType,
    centerX: number,
    centerY: number,
    cellId: string,
    getTileKind: (x: number, y: number) => TileTerrainKind,
    isWalkable: (x: number, y: number) => boolean
  ): void {
    this.creatures.clear();
    const templates = BIOME_FAUNA_TABLE[biome];
    const anchors: Array<[number, number]> = [
      [6, 5],
      [-7, -5],
      [8, -7],
      [-8, 7],
      [11, 2],
      [-11, -3]
    ];

    anchors.forEach(([ox, oy], idx) => {
      const tpl = templates[idx % templates.length];
      let spawnX = centerX + ox;
      let spawnY = centerY + oy;

      // Search small spiral to find walkable tile matching preferred terrain if possible
      let foundPreferred = false;
      for (let r = 0; r <= 6 && !foundPreferred; r++) {
        for (let dx = -r; dx <= r && !foundPreferred; dx++) {
          for (let dy = -r; dy <= r && !foundPreferred; dy++) {
            const tx = centerX + ox + dx;
            const ty = centerY + oy + dy;
            if (!isWalkable(tx, ty)) continue;
            if (!tpl.preferredTile || getTileKind(tx, ty) === tpl.preferredTile) {
              spawnX = tx;
              spawnY = ty;
              foundPreferred = true;
            }
          }
        }
      }
      if (!isWalkable(spawnX, spawnY)) {
        for (let r = 1; r <= 8; r++) {
          const tx = centerX + ox + r;
          const ty = centerY + oy;
          if (isWalkable(tx, ty)) {
            spawnX = tx;
            spawnY = ty;
            break;
          }
        }
      }

      const id = `fauna-${biome.toLowerCase()}-${idx + 1}`;
      this.creatures.set(id, {
        id,
        speciesId: tpl.speciesId,
        name: tpl.name,
        biome,
        archetype: tpl.archetype,
        attackMode: tpl.attackMode,
        sqmX: spawnX,
        sqmY: spawnY,
        homeX: spawnX,
        homeY: spawnY,
        facingX: -Math.sign(ox) || 0,
        facingY: -Math.sign(oy) || 1,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        damage: tpl.damage,
        rangeSqm: tpl.rangeSqm,
        aggroRadius: tpl.aggroRadius,
        colorHex: tpl.colorHex,
        accentHex: tpl.accentHex,
        cellId,
        lastAttackMs: 0,
        respawnAtMs: 0,
        lootTable: tpl.lootTable.map((l) => l.name)
      });
    });
  }

  public rollLootForCreature(
    creature: CreatureEntity,
    mintFn: (
      templateId: string,
      name: string,
      category: SignedItem['category'],
      weaponKind?: WeaponKind,
      originNodeId?: string
    ) => SignedItem
  ): SignedItem {
    const templates = BIOME_FAUNA_TABLE[creature.biome];
    const tpl = templates.find((t) => t.speciesId === creature.speciesId) ?? templates[0];
    const pick = tpl.lootTable[Math.floor(Math.random() * tpl.lootTable.length)];
    return mintFn(pick.templateId, pick.name, pick.category, pick.weaponKind, creature.id);
  }

  public getAliveCreatures(): CreatureEntity[] {
    return Array.from(this.creatures.values()).filter((c) => c.hp > 0);
  }

  public getAllCreatures(): CreatureEntity[] {
    return Array.from(this.creatures.values());
  }

  public getCreature(id: string): CreatureEntity | undefined {
    return this.creatures.get(id);
  }

  public findCreatureAt(x: number, y: number): CreatureEntity | null {
    for (const c of this.creatures.values()) {
      if (c.hp > 0 && Math.abs(c.sqmX - x) <= 1 && Math.abs(c.sqmY - y) <= 1) {
        return c;
      }
    }
    return null;
  }

  public mergeRemoteCreatures(remote: CreatureEntity[]): void {
    for (const rc of remote) {
      const local = this.creatures.get(rc.id);
      if (!local) {
        this.creatures.set(rc.id, { ...rc });
      } else if (rc.lastAttackMs > local.lastAttackMs || rc.hp < local.hp) {
        local.hp = rc.hp;
        local.sqmX = rc.sqmX;
        local.sqmY = rc.sqmY;
        local.cellId = rc.cellId;
      }
    }
  }

  public updateAi(
    nowMs: number,
    playerX: number,
    playerY: number,
    isWalkable: (x: number, y: number) => boolean,
    isOpaqueForLos: (x: number, y: number) => boolean,
    onAttackPlayer: (c: CreatureEntity) => void
  ): boolean {
    let changed = false;

    for (const c of this.creatures.values()) {
      // Handle respawn
      if (c.hp <= 0) {
        if (c.respawnAtMs > 0 && nowMs >= c.respawnAtMs) {
          c.hp = c.maxHp;
          c.sqmX = c.homeX;
          c.sqmY = c.homeY;
          c.respawnAtMs = 0;
          changed = true;
        }
        continue;
      }

      const dx = playerX - c.sqmX;
      const dy = playerY - c.sqmY;
      const dist = Math.hypot(dx, dy);

      if (dist <= c.aggroRadius) {
        c.facingX = Math.sign(dx);
        c.facingY = Math.sign(dy);

        // Attack if in melee/ranged range and clear LOS
        if (dist <= c.rangeSqm) {
          const losOk =
            c.attackMode === 'melee' ||
            PathfindingAStar.traceLineOfSight({ x: c.sqmX, y: c.sqmY }, { x: playerX, y: playerY }, isOpaqueForLos).clear;
          if (losOk && nowMs - c.lastAttackMs >= 1800) {
            c.lastAttackMs = nowMs;
            onAttackPlayer(c);
            changed = true;
          }
        } else {
          // Chase player 1 SQM
          const stepX = c.sqmX + Math.sign(dx);
          const stepY = c.sqmY + Math.sign(dy);
          if (isWalkable(stepX, stepY) && (stepX !== playerX || stepY !== playerY)) {
            c.sqmX = stepX;
            c.sqmY = stepY;
            changed = true;
          } else if (isWalkable(stepX, c.sqmY) && (stepX !== playerX || c.sqmY !== playerY)) {
            c.sqmX = stepX;
            changed = true;
          } else if (isWalkable(c.sqmX, stepY) && (c.sqmX !== playerX || stepY !== playerY)) {
            c.sqmY = stepY;
            changed = true;
          }
        }
      } else {
        // Gentle patrol around home anchor
        if (Math.random() < 0.45) {
          const rx = c.homeX + Math.floor(Math.random() * 5) - 2;
          const ry = c.homeY + Math.floor(Math.random() * 5) - 2;
          const nx = c.sqmX + Math.sign(rx - c.sqmX);
          const ny = c.sqmY + Math.sign(ry - c.sqmY);
          if (isWalkable(nx, ny) && (nx !== playerX || ny !== playerY)) {
            c.facingX = Math.sign(nx - c.sqmX);
            c.facingY = Math.sign(ny - c.sqmY);
            c.sqmX = nx;
            c.sqmY = ny;
            changed = true;
          }
        }
      }
    }

    return changed;
  }
}

export { WEAPON_CATALOG };
