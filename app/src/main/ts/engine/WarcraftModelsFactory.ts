import type * as THREE_NS from 'three';
import {
  BaseStructure,
  BiomeType,
  CreatureEntity,
  HERO_CATALOG,
  HeroClassId,
  LootDrop,
  OperatorEntity,
  OsmBuilding,
  TileTerrainKind,
  WeaponKind
} from '../types/core';

declare const THREE: typeof THREE_NS;

export class WarcraftModelsFactory {
  public static createAnimatedWaterMaterial(biome: BiomeType): THREE_NS.ShaderMaterial {
    const shallow = biome === 'COASTAL' ? new THREE.Color(0x28d7e8) : new THREE.Color(0x228be6);
    const deep = biome === 'COASTAL' ? new THREE.Color(0x04669c) : new THREE.Color(0x0d3b66);
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uShallow: { value: shallow },
        uDeep: { value: deep }
      },
      transparent: true,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float w = sin(pos.x * 1.5 + uTime * 2.4) * 0.05 + cos(pos.y * 1.8 - uTime * 1.9) * 0.05;
          pos.z += w;
          vWave = w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uShallow;
        uniform vec3 uDeep;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          float ripple = sin(vUv.x * 42.0 + uTime * 3.0) * cos(vUv.y * 42.0 - uTime * 2.2);
          float foam = smoothstep(0.032, 0.088, vWave + ripple * 0.03);
          vec3 col = mix(uDeep, uShallow, 0.5 + vWave * 5.2);
          col = mix(col, vec3(0.95, 0.99, 1.0), foam * 0.62);
          gl_FragColor = vec4(col, 0.86);
        }
      `
    });
  }

  /**
   * Hand-painted brush detail texture combined with per-vertex biome splatting
   * so grass, warm dirt, mossy stone, coastal gold sand, and cobblestones stay crisp & vibrant.
   */
  public static createPainterlyDetailTexture(repeatCount: number): THREE_NS.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#e5e5e5';
    ctx.fillRect(0, 0, 128, 128);

    // Painterly gouache dabs
    for (let i = 0; i < 260; i++) {
      const gx = (i * 73) % 128;
      const gy = (i * 139) % 128;
      const r = 3 + (i % 6);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(30,22,12,0.14)';
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle warm SQM tile ink line (Warcraft tactical clarity)
    ctx.strokeStyle = 'rgba(20, 16, 10, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 126);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatCount / 2, repeatCount / 2);
    return tex;
  }

  public static createCobbleStreetTexture(repeatX: number, repeatZ: number): THREE_NS.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#5c5347';
    ctx.fillRect(0, 0, 128, 128);

    const colors = ['#786e60', '#6d6356', '#867b6c', '#63594d'];
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * 8;
      for (let col = 0; col < 8; col++) {
        ctx.fillStyle = colors[(row * 3 + col * 5) % colors.length];
        ctx.fillRect(col * 16 + offset - 6, row * 16 + 1, 14, 13);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, repeatX), Math.max(1, repeatZ));
    return tex;
  }

  public static computeSplatColor(
    x: number,
    z: number,
    kind: TileTerrainKind,
    biome: BiomeType,
    outColor: THREE_NS.Color
  ): void {
    const n = Math.sin(x * 0.27 + z * 0.19) * 0.5 + Math.cos(x * 0.14 - z * 0.31) * 0.5;
    if (kind === 'water') {
      outColor.setHex(biome === 'COASTAL' ? 0xd9b968 : 0x566942);
      return;
    }
    if (kind === 'road' || kind === 'sidewalk') {
      outColor.setHex(kind === 'road' ? 0x877760 : 0xa58e6b);
      return;
    }
    if (kind === 'green') {
      // Rich vibrant Warcraft emerald grass blended with mossy patches
      outColor.setHex(n > 0.25 ? 0x4fb83d : n < -0.25 ? 0x357d2c : 0x3fa334);
      return;
    }
    if (biome === 'COASTAL') {
      outColor.setHex(n > 0.1 ? 0xe8c774 : 0xd4ad5b);
    } else if (biome === 'ATLANTIC_FOREST') {
      outColor.setHex(n > 0.3 ? 0x5c7538 : n < -0.2 ? 0x388831 : 0x7b633c);
    } else if (biome === 'RURAL_FIELD') {
      outColor.setHex(n > 0.2 ? 0x739c36 : n < -0.25 ? 0x997042 : 0x5c852e);
    } else {
      // Urban Warcraft: warm packed earth + grass + mossy stone (never washed-out grey)
      outColor.setHex(n > 0.25 ? 0x4c9438 : n < -0.2 ? 0x8c6b48 : 0x627352);
    }
  }

  public static createSelectionRing(colorHex: number, inner = 0.48, outer = 0.62, pulse = false): THREE_NS.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 28),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.055;
    if (pulse) mesh.userData.pulseRing = true;
    return mesh;
  }

  public static createTorchSconce(flamesOut: THREE_NS.Object3D[]): THREE_NS.Group {
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 0.55, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 })
    );
    pole.position.y = 0.27;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.26, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xff7b00,
        emissiveIntensity: 2.1,
        roughness: 0.2
      })
    );
    flame.position.y = 0.64;
    grp.add(pole, flame);
    flamesOut.push(flame);
    return grp;
  }

  public static buildWeaponModel(kind: WeaponKind, accentHex: number): THREE_NS.Group {
    const grp = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.8 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.72 });
    const enchantMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: accentHex,
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.65
    });

    if (kind === 'SNIPER_RIFLE') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 6, 14, Math.PI * 1.15), enchantMat);
      bow.rotation.y = Math.PI / 2;
      bow.rotation.z = -Math.PI * 0.57;
      bow.position.set(0, 0.06, 0.2);
      const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), steel);
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 0.06, 0.28);
      grp.add(bow, arrow);
    } else if (kind === 'TACTICAL_SHOTGUN') {
      // Chunky Orcish Warblade / Runed Siege Cannon
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.68), steel);
      blade.position.set(0, 0.08, 0.34);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.64), enchantMat);
      edge.position.set(0.04, 0.08, 0.34);
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.08), wood);
      hilt.position.set(0, 0.04, 0.04);
      grp.add(blade, edge, hilt);
    } else if (kind === 'COMBAT_PISTOL') {
      // Kirin Tor Enchanted Arcane Staff
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 1.18, 8), wood);
      shaft.rotation.x = 0.28;
      shaft.position.set(0, 0.12, 0.12);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), enchantMat);
      orb.position.set(0, 0.66, 0.28);
      grp.add(shaft, orb);
    } else {
      // Silver Hand Paladin Great-Hammer
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.72, 6), wood);
      haft.rotation.x = Math.PI / 2;
      haft.position.set(0, 0.04, 0.25);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), enchantMat);
      head.position.set(0, 0.06, 0.56);
      grp.add(haft, head);
    }
    return grp;
  }

  public static buildHeroOrOperatorModel(
    op: OperatorEntity,
    spinnersOut: THREE_NS.Object3D[],
    pulsersOut: THREE_NS.Object3D[]
  ): THREE_NS.Group {
    const grp = new THREE.Group();
    const heroId: HeroClassId = op.heroClass ?? (op.isLocal ? 'PALADIN' : 'BLADEMASTER');
    const heroSpec = HERO_CATALOG[heroId];

    const isHostile = Boolean(op.isHostile) && !op.isLocal;
    const primaryHex = isHostile ? 0xb91c1c : heroSpec.primaryColorHex;
    const accentHex = isHostile ? 0xff4d4d : heroSpec.accentColorHex;

    const armorMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.38, metalness: 0.38 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.7
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.68 });
    const skinMat = new THREE.MeshStandardMaterial({ color: isHostile ? 0x65a30d : 0xf4c794, roughness: 0.55 });

    // Classic Warcraft III Luminous Selection Ring under character
    const ring = this.createSelectionRing(op.isLocal ? 0x22ff55 : isHostile ? 0xff3333 : 0x38bdf8, 0.46, 0.6, isHostile);
    if (isHostile) pulsersOut.push(ring);
    grp.add(ring);

    // Chunky Heroic Legs & Boots
    const legL = new THREE.Group();
    legL.position.set(-0.14, 0.4, 0);
    const lShin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.2), darkMat);
    lShin.position.y = -0.14;
    const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.27), trimMat);
    lBoot.position.set(0, -0.33, 0.03);
    legL.add(lShin, lBoot);

    const legR = new THREE.Group();
    legR.position.set(0.14, 0.4, 0);
    const rShin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.2), darkMat);
    rShin.position.y = -0.14;
    const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.27), trimMat);
    rBoot.position.set(0, -0.33, 0.03);
    legR.add(rShin, rBoot);
    grp.add(legL, legR);

    // Broad Stylized Torso + Flowing Hero Cape
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.54, 8), armorMat);
    torso.position.y = 0.68;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.35), trimMat);
    belt.position.y = 0.46;
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.07), armorMat);
    cape.position.set(0, 0.62, -0.22);
    cape.rotation.x = 0.18;
    grp.add(torso, belt, cape);

    // Exaggerated Warcraft III Shoulder Pauldrons
    const padGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const padL = new THREE.Mesh(padGeo, trimMat);
    padL.scale.set(1.1, 0.85, 1.1);
    padL.position.set(-0.38, 0.9, 0);
    const padR = new THREE.Mesh(padGeo, trimMat);
    padR.scale.set(1.1, 0.85, 1.1);
    padR.position.set(0.38, 0.9, 0);
    grp.add(padL, padR);

    // Head + Class Crest
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat);
    head.position.y = 1.1;
    grp.add(head);

    if (heroId === 'ARCHMAGE' && !isHostile) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), armorMat);
      brim.position.y = 1.22;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 10), armorMat);
      cone.position.y = 1.42;
      grp.add(brim, cone);
    } else if (heroId === 'WARDEN' && !isHostile) {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.32), armorMat);
      hood.position.set(0, 1.13, -0.02);
      const crest = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 12, Math.PI), trimMat);
      crest.position.set(0, 1.32, 0);
      grp.add(hood, crest);
    } else {
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.22, 0.31), trimMat);
      helm.position.set(0, 1.16, 0);
      grp.add(helm);
    }

    if (isHostile) {
      const skull = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xef4444, emissiveIntensity: 1.5 })
      );
      skull.position.y = 1.54;
      grp.add(skull);
      spinnersOut.push(skull);
    }

    // Weapon Arm
    const weaponArm = new THREE.Group();
    weaponArm.position.set(0.36, 0.78, 0.12);
    const wModel = this.buildWeaponModel(op.equippedWeapon.id, op.equippedWeapon.colorHex);
    weaponArm.add(wModel);
    grp.add(weaponArm);

    grp.traverse((c) => {
      if ((c as THREE_NS.Mesh).isMesh && !c.userData.pulseRing && c !== ring) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });

    grp.userData.legL = legL;
    grp.userData.legR = legR;
    grp.userData.weaponArm = weaponArm;
    return grp;
  }

  public static buildCreatureModel(
    c: CreatureEntity,
    spinnersOut: THREE_NS.Object3D[],
    pulsersOut: THREE_NS.Object3D[]
  ): THREE_NS.Group {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: c.colorHex, roughness: 0.52, metalness: 0.15 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: c.accentHex,
      emissive: c.accentHex,
      emissiveIntensity: 1.1,
      roughness: 0.3
    });

    const ring = this.createSelectionRing(0xff3b3b, 0.38, 0.5, true);
    pulsersOut.push(ring);
    grp.add(ring);

    if (c.archetype === 'crab') {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.26, 8), bodyMat);
      shell.position.y = 0.26;
      const clawL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), accentMat);
      clawL.position.set(-0.36, 0.3, 0.3);
      const clawR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), accentMat);
      clawR.position.set(0.36, 0.3, 0.3);
      grp.add(shell, clawL, clawR);
    } else if (c.archetype === 'avian') {
      const torso = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.54, 7), bodyMat);
      torso.rotation.x = Math.PI / 2;
      torso.position.y = 1.0;
      const wings = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.28), accentMat);
      wings.position.y = 1.02;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), accentMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.0, 0.32);
      grp.add(torso, wings, beak);
    } else if (c.archetype === 'serpent') {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 7, 14), bodyMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.14;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.48, 7), bodyMat);
      neck.position.set(0, 0.38, 0.14);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), accentMat);
      hood.position.set(0, 0.58, 0.18);
      grp.add(coil, neck, hood);
    } else if (c.archetype === 'drone') {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), bodyMat);
      core.position.y = 1.0;
      const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 6, 16), accentMat);
      ringHalo.rotation.x = Math.PI / 2;
      ringHalo.position.y = 1.0;
      grp.add(core, ringHalo);
      spinnersOut.push(ringHalo);
    } else {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.62), bodyMat);
      torso.position.y = 0.4;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), bodyMat);
      head.position.set(0, 0.56, 0.36);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.16), accentMat);
      crest.position.set(0, 0.66, 0.28);
      grp.add(torso, head, crest);
    }

    grp.traverse((obj) => {
      if ((obj as THREE_NS.Mesh).isMesh && obj !== ring) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return grp;
  }

  public static buildOsmFantasyBuilding(
    b: OsmBuilding,
    idx: number,
    baseY: number,
    flamesOut: THREE_NS.Object3D[]
  ): THREE_NS.Group {
    const grp = new THREE.Group();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of b.footprintSqm) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const w = Math.max(1.8, maxX - minX);
    const d = Math.max(1.8, maxY - minY);
    const h = Math.max(1.8, Math.min(6.4, b.levels * 0.85));

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.78 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xd6c7b2 : 0xcbc0aa, roughness: 0.75 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
    const roofColors = [0x1d4ed8, 0xb91c1c, 0x0f766e, 0x92400e];
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColors[idx % roofColors.length], roughness: 0.52 });
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffe599, emissive: 0xff9f1c, emissiveIntensity: 1.5 });

    // Stone Foundation + Timbered Upper Wall
    const baseStone = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.42, d), stoneMat);
    baseStone.position.y = h * 0.21;
    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.58, d * 0.94), plasterMat);
    upperWall.position.y = h * 0.71;

    // Pitched Warcraft III Roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.45, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h + 0.72;

    // Warm Timber Trim & Glowing Lantern Windows
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.16, d + 0.14), timberMat);
    beam.position.y = h * 0.44;
    const winF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 0.34, d * 0.97), lanternMat);
    winF.position.y = h * 0.68;

    [baseStone, upperWall, roof].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    grp.add(baseStone, upperWall, roof, beam, winF);

    if (idx % 2 === 0) {
      const torch = this.createTorchSconce(flamesOut);
      torch.position.set(w * 0.5 + 0.18, 0.2, 0);
      grp.add(torch);
    }

    grp.position.set(b.centerSqm.x, baseY, b.centerSqm.y);
    return grp;
  }

  public static buildWarcraftKeepBase(
    b: BaseStructure,
    isMine: boolean,
    now: number,
    groundY: number,
    spinnersOut: THREE_NS.Object3D[],
    flamesOut: THREE_NS.Object3D[]
  ): THREE_NS.Group {
    const grp = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x857f74, roughness: 0.75 });
    const roofCol = isMine ? 0x1d4ed8 : 0xb91c1c;
    const roofMat = new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.46 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: isMine ? 0x38bdf8 : 0xf97316,
      emissiveIntensity: 1.55
    });

    if (b.kind === 'core') {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.95, 1.55), stoneMat);
      plinth.position.y = 0.47;
      const keepTower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.95, 6), stoneMat);
      keepTower.position.y = 1.35;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.85, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.05;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat);
      crystal.position.y = 2.7;
      spinnersOut.push(crystal);

      // Gate Torches
      const tL = this.createTorchSconce(flamesOut);
      tL.position.set(-0.62, 0.2, 0.82);
      const tR = this.createTorchSconce(flamesOut);
      tR.position.set(0.62, 0.2, 0.82);

      [plinth, keepTower, roof].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
      });
      grp.add(plinth, keepTower, roof, crystal, tL, tR);

      if (b.shieldActive && now < b.shieldUntilMs) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(2.6, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: isMine ? 0x38bdf8 : 0xf97316,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        );
        grp.add(dome);
      }
    } else {
      // Warcraft Battlement Watch-Wall + Banner
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.95), stoneMat);
      wall.position.y = 0.55;
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.98), roofMat);
      banner.position.y = 0.95;
      wall.castShadow = true;
      wall.receiveShadow = true;
      grp.add(wall, banner);
    }

    grp.position.set(b.sqmX, groundY, b.sqmY);
    return grp;
  }

  public static buildTreasureChestDrop(
    d: LootDrop,
    idx: number,
    groundY: number,
    spinnersOut: THREE_NS.Object3D[],
    bobbersOut: Array<{ obj: THREE_NS.Object3D; baseY: number; phase: number }>
  ): THREE_NS.Group {
    const grp = new THREE.Group();
    const glowHex = d.item.category === 'weapon' ? 0xfacc15 : 0x4ade80;

    // Gold WC3 Selection Ring for Loot Drops
    grp.add(this.createSelectionRing(0xfacc15, 0.28, 0.4, false));

    const chest = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.62 });
    const gold = new THREE.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 1.4 });

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.38), wood);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 0.41), gold);
    band.position.y = 0.06;
    box.castShadow = true;
    chest.add(box, band);
    chest.position.y = 0.34;
    grp.add(chest);

    spinnersOut.push(chest);
    bobbersOut.push({ obj: chest, baseY: 0.34, phase: idx * 0.9 });
    grp.position.set(d.sqmX, groundY, d.sqmY);
    return grp;
  }
}
