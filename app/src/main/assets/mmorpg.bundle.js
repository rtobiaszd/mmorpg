(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // app/src/main/ts/gameplay/PathfindingAStar.ts
  var PathfindingAStar = class {
    /**
     * 8-directional A* pathfinding on discrete SQM grid without diagonal corner-cutting.
     */
    static findPath(start, goal, isWalkable, maxIterations = 2500) {
      if (start.x === goal.x && start.y === goal.y) return [];
      if (!isWalkable(goal.x, goal.y)) return [];
      const key = (x, y) => `${x},${y}`;
      const open = [
        { x: start.x, y: start.y, g: 0, f: Math.hypot(goal.x - start.x, goal.y - start.y) }
      ];
      const gScore = /* @__PURE__ */ new Map([[key(start.x, start.y), 0]]);
      const cameFrom = /* @__PURE__ */ new Map();
      const closed = /* @__PURE__ */ new Set();
      const dirs = [
        [1, 0, 1],
        [-1, 0, 1],
        [0, 1, 1],
        [0, -1, 1],
        [1, 1, 1.414],
        [1, -1, 1.414],
        [-1, 1, 1.414],
        [-1, -1, 1.414]
      ];
      let iters = 0;
      while (open.length > 0 && iters < maxIterations) {
        iters += 1;
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        const ck = key(cur.x, cur.y);
        if (cur.x === goal.x && cur.y === goal.y) {
          const path = [];
          let k = ck;
          while (k && cameFrom.has(k)) {
            const [px, py] = k.split(",").map(Number);
            path.unshift({ x: px, y: py });
            k = cameFrom.get(k);
          }
          return path;
        }
        closed.add(ck);
        for (const [dx, dy, cost] of dirs) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const nk = key(nx, ny);
          if (closed.has(nk) || !isWalkable(nx, ny)) continue;
          if (dx !== 0 && dy !== 0) {
            if (!isWalkable(cur.x + dx, cur.y) || !isWalkable(cur.x, cur.y + dy)) continue;
          }
          const tentG = cur.g + cost;
          const prevG = gScore.get(nk);
          if (prevG === void 0 || tentG < prevG) {
            cameFrom.set(nk, ck);
            gScore.set(nk, tentG);
            const f = tentG + Math.hypot(goal.x - nx, goal.y - ny);
            const existing = open.find((o) => o.x === nx && o.y === ny);
            if (existing) {
              existing.g = tentG;
              existing.f = f;
            } else {
              open.push({ x: nx, y: ny, g: tentG, f });
            }
          }
        }
      }
      return [];
    }
    /**
     * Bresenham SQM line-of-sight raycast for modern firearm targeting.
     */
    static traceLineOfSight(from, to, isOpaque) {
      const line = [];
      let x0 = from.x;
      let y0 = from.y;
      const x1 = to.x;
      const y1 = to.y;
      const dx = Math.abs(x1 - x0);
      const dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      while (true) {
        line.push({ x: x0, y: y0 });
        if (!(x0 === from.x && y0 === from.y) && !(x0 === to.x && y0 === to.y)) {
          if (isOpaque(x0, y0)) {
            return { clear: false, blockedAt: { x: x0, y: y0 }, line };
          }
        }
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          x0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          y0 += sy;
        }
      }
      return { clear: true, blockedAt: null, line };
    }
  };

  // app/src/main/ts/types/core.ts
  var HERO_CATALOG = {
    PALADIN: {
      id: "PALADIN",
      name: "Paladino da Guarda",
      faction: "Alian\xE7a \xB7 Punho de Prata",
      role: "Tanque / Curandeiro",
      maxHp: 165,
      maxMp: 110,
      defaultWeapon: "ASSAULT_RIFLE",
      bonusRange: 0,
      bonusDamage: 4,
      primaryColorHex: 1920728,
      accentColorHex: 16436245,
      spellNames: ["Golpe Sagrado", "Onda da Luz", "Luz Sagrada"],
      tutorialSteps: [
        "Use o D-Pad circular ou toque no mapa para avan\xE7ar na linha de frente.",
        "Golpe Sagrado explode em \xE1rea 3x3; Luz Sagrada cura automaticamente abaixo de 68% HP.",
        "Construa muros (+Muro) ao redor do seu Castelo Base para segurar cercos."
      ]
    },
    WARDEN: {
      id: "WARDEN",
      name: "Ca\xE7adora Lunar",
      faction: "Sentinelas \xB7 Floresta Ancestral",
      role: "Atiradora de Longo Alcance",
      maxHp: 120,
      maxMp: 125,
      defaultWeapon: "SNIPER_RIFLE",
      bonusRange: 2,
      bonusDamage: 6,
      primaryColorHex: 5774471,
      accentColorHex: 3462041,
      spellNames: ["L\xE2mina Sombria", "Salva Lunar", "Brisa Curativa"],
      tutorialSteps: [
        "Aproveite +2 SQMs de alcance extra para abater inimigos antes que cheguem perto.",
        "Mantenha linha de vis\xE3o limpa fora de pr\xE9dios e rochas para disparo cr\xEDtico.",
        "O modo AUTO coleta drops assinados e dispara contra Malvados e fauna hostil."
      ]
    },
    ARCHMAGE: {
      id: "ARCHMAGE",
      name: "Arquimago de Dalaran",
      faction: "Kirin Tor \xB7 Cidadela Arcana",
      role: "Mago de \xC1rea / Alto MP",
      maxHp: 105,
      maxMp: 180,
      defaultWeapon: "COMBAT_PISTOL",
      bonusRange: 1,
      bonusDamage: 2,
      primaryColorHex: 1982639,
      accentColorHex: 3718648,
      spellNames: ["Nevasca Arcana", "Cone G\xE9lido", "Escudo Vital"],
      tutorialSteps: [
        "Sua reserva de 180 MP permite disparar Nevasca Arcana e Cone G\xE9lido em sequ\xEAncia.",
        "Use Cone G\xE9lido na dire\xE7\xE3o em que o her\xF3i olha para atingir v\xE1rios alvos.",
        "Fique pr\xF3ximo ao seu Castelo Base para regenerar e proteger seu loot."
      ]
    },
    BLADEMASTER: {
      id: "BLADEMASTER",
      name: "Mestre das L\xE2minas",
      faction: "Horda \xB7 Cl\xE3 Olhos Ardentes",
      role: "Dano Explosivo / Incurs\xE3o",
      maxHp: 145,
      maxMp: 105,
      defaultWeapon: "TACTICAL_SHOTGUN",
      bonusRange: 0,
      bonusDamage: 10,
      primaryColorHex: 10033947,
      accentColorHex: 16347926,
      spellNames: ["Redemoinho", "Fenda Flamejante", "F\xFAria Regenerativa"],
      tutorialSteps: [
        "Aproxime-se rapidamente pelo D-Pad para maximizar o dano explosivo (+10 b\xF4nus).",
        "Redemoinho destr\xF3i grupos inteiros de criaturas e muros inimigos sem escudo.",
        "Derrote a fauna regional e Malvados para dropar armas assinadas e placas."
      ]
    }
  };
  var WEAPON_CATALOG = {
    ASSAULT_RIFLE: {
      id: "ASSAULT_RIFLE",
      name: "Carabina R\xFAnica",
      damage: 28,
      rangeSqm: 7,
      cooldownMs: 360,
      colorHex: 16096779,
      pellets: 1
    },
    TACTICAL_SHOTGUN: {
      id: "TACTICAL_SHOTGUN",
      name: "Canh\xE3o de Cerco",
      damage: 44,
      rangeSqm: 4,
      cooldownMs: 650,
      colorHex: 15680580,
      pellets: 3
    },
    SNIPER_RIFLE: {
      id: "SNIPER_RIFLE",
      name: "Arco Longo \xC9lfico",
      damage: 68,
      rangeSqm: 11,
      cooldownMs: 1100,
      colorHex: 3718648,
      pellets: 1
    },
    COMBAT_PISTOL: {
      id: "COMBAT_PISTOL",
      name: "Cajado Arcano",
      damage: 22,
      rangeSqm: 6,
      cooldownMs: 280,
      colorHex: 4906624,
      pellets: 1
    }
  };

  // app/src/main/ts/engine/WarcraftModelsFactory.ts
  var WarcraftModelsFactory = class {
    static createAnimatedWaterMaterial(biome) {
      const shallow = biome === "COASTAL" ? new THREE.Color(2676712) : new THREE.Color(2264038);
      const deep = biome === "COASTAL" ? new THREE.Color(288412) : new THREE.Color(867174);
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
    static createPainterlyDetailTexture(repeatCount) {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#e5e5e5";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 260; i++) {
        const gx = i * 73 % 128;
        const gy = i * 139 % 128;
        const r = 3 + i % 6;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.16)" : "rgba(30,22,12,0.14)";
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(20, 16, 10, 0.14)";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 126, 126);
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatCount / 2, repeatCount / 2);
      return tex;
    }
    static createCobbleStreetTexture(repeatX, repeatZ) {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#5c5347";
      ctx.fillRect(0, 0, 128, 128);
      const colors = ["#786e60", "#6d6356", "#867b6c", "#63594d"];
      for (let row = 0; row < 8; row++) {
        const offset = row % 2 * 8;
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
    static computeSplatColor(x, z, kind, biome, outColor) {
      const n = Math.sin(x * 0.27 + z * 0.19) * 0.5 + Math.cos(x * 0.14 - z * 0.31) * 0.5;
      if (kind === "water") {
        outColor.setHex(biome === "COASTAL" ? 14268776 : 5663042);
        return;
      }
      if (kind === "road" || kind === "sidewalk") {
        outColor.setHex(kind === "road" ? 8877920 : 10849899);
        return;
      }
      if (kind === "green") {
        outColor.setHex(n > 0.25 ? 5224509 : n < -0.25 ? 3505452 : 4170548);
        return;
      }
      if (biome === "COASTAL") {
        outColor.setHex(n > 0.1 ? 15255412 : 13938011);
      } else if (biome === "ATLANTIC_FOREST") {
        outColor.setHex(n > 0.3 ? 6059320 : n < -0.2 ? 3704881 : 8086332);
      } else if (biome === "RURAL_FIELD") {
        outColor.setHex(n > 0.2 ? 7576630 : n < -0.25 ? 10055746 : 6063406);
      } else {
        outColor.setHex(n > 0.25 ? 5018680 : n < -0.2 ? 9202504 : 6452050);
      }
    }
    static createSelectionRing(colorHex, inner = 0.48, outer = 0.62, pulse = false) {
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
    static createTorchSconce(flamesOut) {
      const grp = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 0.55, 6),
        new THREE.MeshStandardMaterial({ color: 6044193, roughness: 0.85 })
      );
      pole.position.y = 0.27;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.26, 6),
        new THREE.MeshStandardMaterial({
          color: 16765286,
          emissive: 16743168,
          emissiveIntensity: 2.1,
          roughness: 0.2
        })
      );
      flame.position.y = 0.64;
      grp.add(pole, flame);
      flamesOut.push(flame);
      return grp;
    }
    static buildWeaponModel(kind, accentHex) {
      const grp = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 6583435, roughness: 0.28, metalness: 0.8 });
      const wood = new THREE.MeshStandardMaterial({ color: 8142614, roughness: 0.72 });
      const enchantMat = new THREE.MeshStandardMaterial({
        color: 16707722,
        emissive: accentHex,
        emissiveIntensity: 1.45,
        roughness: 0.22,
        metalness: 0.65
      });
      if (kind === "SNIPER_RIFLE") {
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.036, 6, 14, Math.PI * 1.15), enchantMat);
        bow.rotation.y = Math.PI / 2;
        bow.rotation.z = -Math.PI * 0.57;
        bow.position.set(0, 0.06, 0.2);
        const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), steel);
        arrow.rotation.x = Math.PI / 2;
        arrow.position.set(0, 0.06, 0.28);
        grp.add(bow, arrow);
      } else if (kind === "TACTICAL_SHOTGUN") {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.68), steel);
        blade.position.set(0, 0.08, 0.34);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.64), enchantMat);
        edge.position.set(0.04, 0.08, 0.34);
        const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.08), wood);
        hilt.position.set(0, 0.04, 0.04);
        grp.add(blade, edge, hilt);
      } else if (kind === "COMBAT_PISTOL") {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 1.18, 8), wood);
        shaft.rotation.x = 0.28;
        shaft.position.set(0, 0.12, 0.12);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), enchantMat);
        orb.position.set(0, 0.66, 0.28);
        grp.add(shaft, orb);
      } else {
        const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.72, 6), wood);
        haft.rotation.x = Math.PI / 2;
        haft.position.set(0, 0.04, 0.25);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), enchantMat);
        head.position.set(0, 0.06, 0.56);
        grp.add(haft, head);
      }
      return grp;
    }
    static buildHeroOrOperatorModel(op, spinnersOut, pulsersOut) {
      const grp = new THREE.Group();
      const heroId = op.heroClass ?? (op.isLocal ? "PALADIN" : "BLADEMASTER");
      const heroSpec = HERO_CATALOG[heroId];
      const isHostile = Boolean(op.isHostile) && !op.isLocal;
      const primaryHex = isHostile ? 12131356 : heroSpec.primaryColorHex;
      const accentHex = isHostile ? 16731469 : heroSpec.accentColorHex;
      const armorMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.38, metalness: 0.38 });
      const trimMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.25,
        roughness: 0.28,
        metalness: 0.7
      });
      const darkMat = new THREE.MeshStandardMaterial({ color: 2696484, roughness: 0.68 });
      const skinMat = new THREE.MeshStandardMaterial({ color: isHostile ? 6660877 : 16041876, roughness: 0.55 });
      const ring = this.createSelectionRing(op.isLocal ? 2293589 : isHostile ? 16724787 : 3718648, 0.46, 0.6, isHostile);
      if (isHostile) pulsersOut.push(ring);
      grp.add(ring);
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
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.54, 8), armorMat);
      torso.position.y = 0.68;
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.35), trimMat);
      belt.position.y = 0.46;
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.07), armorMat);
      cape.position.set(0, 0.62, -0.22);
      cape.rotation.x = 0.18;
      grp.add(torso, belt, cape);
      const padGeo = new THREE.SphereGeometry(0.24, 8, 6);
      const padL = new THREE.Mesh(padGeo, trimMat);
      padL.scale.set(1.1, 0.85, 1.1);
      padL.position.set(-0.38, 0.9, 0);
      const padR = new THREE.Mesh(padGeo, trimMat);
      padR.scale.set(1.1, 0.85, 1.1);
      padR.position.set(0.38, 0.9, 0);
      grp.add(padL, padR);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat);
      head.position.y = 1.1;
      grp.add(head);
      if (heroId === "ARCHMAGE" && !isHostile) {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), armorMat);
        brim.position.y = 1.22;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.38, 10), armorMat);
        cone.position.y = 1.42;
        grp.add(brim, cone);
      } else if (heroId === "WARDEN" && !isHostile) {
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
          new THREE.MeshStandardMaterial({ color: 16726843, emissive: 15680580, emissiveIntensity: 1.5 })
        );
        skull.position.y = 1.54;
        grp.add(skull);
        spinnersOut.push(skull);
      }
      const weaponArm = new THREE.Group();
      weaponArm.position.set(0.36, 0.78, 0.12);
      const wModel = this.buildWeaponModel(op.equippedWeapon.id, op.equippedWeapon.colorHex);
      weaponArm.add(wModel);
      grp.add(weaponArm);
      grp.traverse((c) => {
        if (c.isMesh && !c.userData.pulseRing && c !== ring) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });
      grp.userData.legL = legL;
      grp.userData.legR = legR;
      grp.userData.weaponArm = weaponArm;
      return grp;
    }
    static buildCreatureModel(c, spinnersOut, pulsersOut) {
      const grp = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: c.colorHex, roughness: 0.52, metalness: 0.15 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: c.accentHex,
        emissive: c.accentHex,
        emissiveIntensity: 1.1,
        roughness: 0.3
      });
      const ring = this.createSelectionRing(16726843, 0.38, 0.5, true);
      pulsersOut.push(ring);
      grp.add(ring);
      if (c.archetype === "crab") {
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.26, 8), bodyMat);
        shell.position.y = 0.26;
        const clawL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), accentMat);
        clawL.position.set(-0.36, 0.3, 0.3);
        const clawR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), accentMat);
        clawR.position.set(0.36, 0.3, 0.3);
        grp.add(shell, clawL, clawR);
      } else if (c.archetype === "avian") {
        const torso = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.54, 7), bodyMat);
        torso.rotation.x = Math.PI / 2;
        torso.position.y = 1;
        const wings = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.28), accentMat);
        wings.position.y = 1.02;
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), accentMat);
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 1, 0.32);
        grp.add(torso, wings, beak);
      } else if (c.archetype === "serpent") {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 7, 14), bodyMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.14;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.48, 7), bodyMat);
        neck.position.set(0, 0.38, 0.14);
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), accentMat);
        hood.position.set(0, 0.58, 0.18);
        grp.add(coil, neck, hood);
      } else if (c.archetype === "drone") {
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), bodyMat);
        core.position.y = 1;
        const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 6, 16), accentMat);
        ringHalo.rotation.x = Math.PI / 2;
        ringHalo.position.y = 1;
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
        if (obj.isMesh && obj !== ring) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      return grp;
    }
    static buildOsmFantasyBuilding(b, idx, baseY, flamesOut) {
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
      const stoneMat = new THREE.MeshStandardMaterial({ color: 7893356, roughness: 0.78 });
      const plasterMat = new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 14075826 : 13353130, roughness: 0.75 });
      const timberMat = new THREE.MeshStandardMaterial({ color: 6044193, roughness: 0.82 });
      const roofColors = [1920728, 12131356, 1013358, 9584654];
      const roofMat = new THREE.MeshStandardMaterial({ color: roofColors[idx % roofColors.length], roughness: 0.52 });
      const lanternMat = new THREE.MeshStandardMaterial({ color: 16770457, emissive: 16752412, emissiveIntensity: 1.5 });
      const baseStone = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.42, d), stoneMat);
      baseStone.position.y = h * 0.21;
      const upperWall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.58, d * 0.94), plasterMat);
      upperWall.position.y = h * 0.71;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.45, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = h + 0.72;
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
    static buildWarcraftKeepBase(b, isMine, now, groundY, spinnersOut, flamesOut) {
      const grp = new THREE.Group();
      const stoneMat = new THREE.MeshStandardMaterial({ color: 8748916, roughness: 0.75 });
      const roofCol = isMine ? 1920728 : 12131356;
      const roofMat = new THREE.MeshStandardMaterial({ color: roofCol, roughness: 0.46 });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 16707722,
        emissive: isMine ? 3718648 : 16347926,
        emissiveIntensity: 1.55
      });
      if (b.kind === "core") {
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
              color: isMine ? 3718648 : 16347926,
              transparent: true,
              opacity: 0.15,
              side: THREE.DoubleSide,
              depthWrite: false
            })
          );
          grp.add(dome);
        }
      } else {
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
    static buildTreasureChestDrop(d, idx, groundY, spinnersOut, bobbersOut) {
      const grp = new THREE.Group();
      const glowHex = d.item.category === "weapon" ? 16436245 : 4906624;
      grp.add(this.createSelectionRing(16436245, 0.28, 0.4, false));
      const chest = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 8142614, roughness: 0.62 });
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
  };

  // app/src/main/ts/engine/IsometricRenderer.ts
  var IsometricRenderer = class {
    constructor(container, floatingLayer, world) {
      __publicField(this, "container");
      __publicField(this, "floatingLayer");
      __publicField(this, "world");
      __publicField(this, "renderer");
      __publicField(this, "scene");
      __publicField(this, "camera");
      __publicField(this, "hemiLight");
      __publicField(this, "dirLight");
      __publicField(this, "composer", null);
      __publicField(this, "bloomPass", null);
      __publicField(this, "zoomSpan", 9);
      __publicField(this, "minReadableHalfSpan", 7.2);
      __publicField(this, "isoDist", 30);
      __publicField(this, "camTarget", new THREE.Vector3(0, 0, 0));
      __publicField(this, "geoEnvironmentGroup", new THREE.Group());
      __publicField(this, "dynamicOperatorsGroup", new THREE.Group());
      __publicField(this, "dynamicCreaturesGroup", new THREE.Group());
      __publicField(this, "dynamicBasesGroup", new THREE.Group());
      __publicField(this, "dynamicDropsGroup", new THREE.Group());
      __publicField(this, "shardLinesGroup", new THREE.Group());
      __publicField(this, "vfxGroup", new THREE.Group());
      __publicField(this, "waterShaderMat", null);
      __publicField(this, "animatedSpinners", []);
      __publicField(this, "animatedFlames", []);
      __publicField(this, "animatedPulsers", []);
      __publicField(this, "animatedBobbers", []);
      __publicField(this, "targetDecal");
      __publicField(this, "losLine");
      __publicField(this, "losLineGeo");
      __publicField(this, "losLineMat");
      __publicField(this, "maxParticles", 240);
      __publicField(this, "particlePool", []);
      __publicField(this, "pPositions", new Float32Array(240 * 3));
      __publicField(this, "pColors", new Float32Array(240 * 3));
      __publicField(this, "particleGeo");
      __publicField(this, "ringPool", []);
      __publicField(this, "tracerPool", []);
      __publicField(this, "floatingTags", []);
      __publicField(this, "entityHudMap", /* @__PURE__ */ new Map());
      __publicField(this, "_projVec", new THREE.Vector3());
      __publicField(this, "_hitPoint", new THREE.Vector3());
      __publicField(this, "_rightVec", new THREE.Vector3(1, 0, -1).normalize());
      __publicField(this, "_forwardVec", new THREE.Vector3(-1, 0, -1).normalize());
      __publicField(this, "_groundPlane", new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
      __publicField(this, "rafId", 0);
      __publicField(this, "lastFrameMs", performance.now());
      __publicField(this, "elapsedSec", 0);
      __publicField(this, "attackSwingTimer", 0);
      __publicField(this, "needsWorldSync", true);
      __publicField(this, "onResize", () => {
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(w, h);
        this.composer?.setSize(w, h);
        this.bloomPass?.setSize(w, h);
        this.updateCameraFrustum();
      });
      __publicField(this, "animate", (now) => {
        this.rafId = requestAnimationFrame(this.animate);
        const dt = Math.min(0.05, (now - this.lastFrameMs) / 1e3);
        this.lastFrameMs = now;
        this.elapsedSec += dt;
        if (this.waterShaderMat) this.waterShaderMat.uniforms.uTime.value = this.elapsedSec;
        const { interpolatedPlayerPos } = this.world.tick(dt);
        if (this.needsWorldSync) {
          this.needsWorldSync = false;
          this.syncWorldMeshes();
        }
        for (const s of this.animatedSpinners) s.rotation.y += dt * 1.8;
        for (const b of this.animatedBobbers) b.obj.position.y = b.baseY + Math.sin(this.elapsedSec * 3 + b.phase) * 0.08;
        for (let i = 0; i < this.animatedFlames.length; i++) {
          const f = this.animatedFlames[i];
          const fScale = 0.86 + Math.sin(this.elapsedSec * 13 + i * 1.7) * 0.22;
          f.scale.set(1, fScale, 1);
        }
        const pulseScale = 1 + Math.sin(this.elapsedSec * 4.5) * 0.09;
        for (const p of this.animatedPulsers) {
          p.scale.set(pulseScale, pulseScale, 1);
        }
        const py = this.world.getElevationAt(interpolatedPlayerPos.x, interpolatedPlayerPos.y);
        const localMesh = this.dynamicOperatorsGroup.children.find(
          (c) => c.userData.operatorId === this.world.mesh.localNodeId
        );
        if (localMesh) {
          const movedDist = Math.hypot(interpolatedPlayerPos.x - localMesh.position.x, interpolatedPlayerPos.y - localMesh.position.z);
          localMesh.position.set(interpolatedPlayerPos.x, py, interpolatedPlayerPos.y);
          const legL = localMesh.userData.legL;
          const legR = localMesh.userData.legR;
          const weaponArm = localMesh.userData.weaponArm;
          if (legL && legR) {
            if (movedDist > 2e-3) {
              const swing = Math.sin(this.elapsedSec * 14) * 0.52;
              legL.rotation.x = swing;
              legR.rotation.x = -swing;
            } else {
              legL.rotation.x *= 0.82;
              legR.rotation.x *= 0.82;
            }
          }
          if (weaponArm) {
            if (this.attackSwingTimer > 0) {
              this.attackSwingTimer = Math.max(0, this.attackSwingTimer - dt);
              weaponArm.rotation.x = -Math.sin(this.attackSwingTimer / 0.25 * Math.PI) * 0.85;
            } else {
              weaponArm.rotation.x *= 0.82;
            }
          }
          this.updateTightShadowCamera(interpolatedPlayerPos.x, interpolatedPlayerPos.y);
          const dx = interpolatedPlayerPos.x - this.camTarget.x;
          const dz = interpolatedPlayerPos.y - this.camTarget.z;
          if (Math.hypot(dx, dz) > 0.04) {
            this.camTarget.x += dx * Math.min(1, dt * 5.4);
            this.camTarget.z += dz * Math.min(1, dt * 5.4);
            this.updateCameraFrustum();
          }
        }
        let dirtyP = false;
        for (let i = 0; i < this.maxParticles; i++) {
          const p = this.particlePool[i];
          if (!p.active) continue;
          dirtyP = true;
          p.age += dt;
          if (p.age >= p.duration) {
            p.active = false;
            this.pPositions[i * 3 + 1] = -999;
            continue;
          }
          p.vy -= 4.5 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const fade = 1 - p.age / p.duration;
          this.pPositions[i * 3] = p.x;
          this.pPositions[i * 3 + 1] = p.y;
          this.pPositions[i * 3 + 2] = p.z;
          this.pColors[i * 3] = p.r * fade;
          this.pColors[i * 3 + 1] = p.g * fade;
          this.pColors[i * 3 + 2] = p.b * fade;
        }
        if (dirtyP) {
          this.particleGeo.attributes.position.needsUpdate = true;
          this.particleGeo.attributes.color.needsUpdate = true;
        }
        for (const r of this.ringPool) {
          if (!r.active) continue;
          r.age += dt;
          if (r.age >= r.duration) {
            r.active = false;
            r.mesh.visible = false;
            continue;
          }
          const p = r.age / r.duration;
          const sc = 0.4 + p * r.maxRadius;
          r.mesh.scale.set(sc, 1, sc);
          r.mat.opacity = (1 - p) * 0.94;
        }
        for (const t of this.tracerPool) {
          if (!t.active) continue;
          t.age += dt;
          if (t.age >= t.duration) {
            t.active = false;
            t.line.visible = false;
            continue;
          }
          t.mat.opacity = 1 - t.age / t.duration;
        }
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        for (const op of this.world.getAllOperators()) {
          const el = this.entityHudMap.get(op.id);
          if (!el) continue;
          const wx = op.isLocal ? interpolatedPlayerPos.x : op.sqmX;
          const wz = op.isLocal ? interpolatedPlayerPos.y : op.sqmY;
          const wy = this.world.getElevationAt(wx, wz) + 1.7;
          this._projVec.set(wx, wy, wz).project(this.camera);
          el.style.left = `${(this._projVec.x * 0.5 + 0.5) * w}px`;
          el.style.top = `${(-this._projVec.y * 0.5 + 0.5) * h}px`;
        }
        for (const c of this.world.fauna.getAliveCreatures()) {
          const el = this.entityHudMap.get(c.id);
          if (!el) continue;
          const wy = this.world.getElevationAt(c.sqmX, c.sqmY) + 1.3;
          this._projVec.set(c.sqmX, wy, c.sqmY).project(this.camera);
          el.style.left = `${(this._projVec.x * 0.5 + 0.5) * w}px`;
          el.style.top = `${(-this._projVec.y * 0.5 + 0.5) * h}px`;
        }
        for (let i = this.floatingTags.length - 1; i >= 0; i--) {
          const ft = this.floatingTags[i];
          ft.age += dt;
          if (ft.age >= ft.duration) {
            ft.el.remove();
            this.floatingTags.splice(i, 1);
            continue;
          }
          const p = ft.age / ft.duration;
          this._projVec.set(ft.wx, ft.wy + p * 1.1, ft.wz).project(this.camera);
          ft.el.style.left = `${(this._projVec.x * 0.5 + 0.5) * w}px`;
          ft.el.style.top = `${(-this._projVec.y * 0.5 + 0.5) * h}px`;
          ft.el.style.opacity = String(1 - p);
        }
        if (this.composer) {
          this.composer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      });
      this.container = container;
      this.floatingLayer = floatingLayer;
      this.world = world;
      this.initThree();
      this.initSelectiveBloom();
      this.initPooledVfx();
      this.initInput();
      this.world.onMapRebuilt((data) => {
        this.rebuildGeoEnvironment(data);
        this.needsWorldSync = true;
      });
      this.world.onSnapshot(() => {
        this.needsWorldSync = true;
      });
      this.world.onCombatVisual((ev) => {
        this.handleCombatVisual(ev);
      });
      const p = this.world.buildSnapshot().localPlayer;
      this.camTarget.set(p.sqmX, 0, p.sqmY);
      this.updateCameraFrustum();
      this.updateTightShadowCamera(p.sqmX, p.sqmY);
      window.addEventListener("resize", this.onResize);
      this.rafId = requestAnimationFrame(this.animate);
    }
    initThree() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(1451035);
      this.scene.fog = new THREE.FogExp2(1845299, 42e-4);
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;
      const legacyRenderer = this.renderer;
      const legacyThree = THREE;
      if (typeof legacyThree.sRGBEncoding === "number") {
        legacyRenderer.outputEncoding = legacyThree.sRGBEncoding;
      } else if ("outputColorSpace" in this.renderer && THREE.SRGBColorSpace) {
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.container.appendChild(this.renderer.domElement);
      this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -80, 200);
      this.hemiLight = new THREE.HemisphereLight(10208511, 3876418, 0.78);
      this.scene.add(this.hemiLight);
      this.dirLight = new THREE.DirectionalLight(16763768, 1.52);
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
      this.dirLight.shadow.camera.near = 4;
      this.dirLight.shadow.camera.far = 92;
      const s = 16;
      this.dirLight.shadow.camera.left = -s;
      this.dirLight.shadow.camera.right = s;
      this.dirLight.shadow.camera.top = s;
      this.dirLight.shadow.camera.bottom = -s;
      this.dirLight.shadow.bias = -5e-4;
      this.dirLight.shadow.normalBias = 0.035;
      this.scene.add(this.dirLight);
      this.scene.add(this.dirLight.target);
      const rim = new THREE.DirectionalLight(7649791, 0.56);
      rim.position.set(-26, 16, -24);
      this.scene.add(rim);
      this.targetDecal = WarcraftModelsFactory.createSelectionRing(16436245, 0.38, 0.5, false);
      this.targetDecal.visible = false;
      this.scene.add(this.targetDecal);
      this.losLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.8, 0),
        new THREE.Vector3(0, 0.8, 1)
      ]);
      this.losLineMat = new THREE.LineBasicMaterial({ color: 4906624, transparent: true, opacity: 0.62 });
      this.losLine = new THREE.Line(this.losLineGeo, this.losLineMat);
      this.losLine.visible = false;
      this.scene.add(this.losLine);
      this.scene.add(this.geoEnvironmentGroup);
      this.scene.add(this.shardLinesGroup);
      this.scene.add(this.dynamicBasesGroup);
      this.scene.add(this.dynamicDropsGroup);
      this.scene.add(this.dynamicCreaturesGroup);
      this.scene.add(this.dynamicOperatorsGroup);
      this.scene.add(this.vfxGroup);
    }
    initSelectiveBloom() {
      try {
        if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass) return;
        const canHalfFloat = this.renderer.capabilities.isWebGL2 ? this.renderer.extensions.has("EXT_color_buffer_float") : this.renderer.extensions.has("OES_texture_half_float") && this.renderer.extensions.has("OES_texture_half_float_linear");
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        const rt = new THREE.WebGLRenderTarget(w, h, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType
        });
        const composer = new THREE.EffectComposer(this.renderer, rt);
        composer.addPass(new THREE.RenderPass(this.scene, this.camera));
        const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.36, 0.9);
        composer.addPass(bloom);
        this.composer = composer;
        this.bloomPass = bloom;
      } catch {
        this.composer = null;
      }
    }
    applyBiomeLighting(biome) {
      const configs = {
        COASTAL: { bg: 1454666, sky: 12051711, ground: 4930386, sun: 16766340, fog: 36e-4 },
        ATLANTIC_FOREST: { bg: 1255451, sky: 10938580, ground: 3089732, sun: 16764792, fog: 44e-4 },
        URBAN_DENSE: { bg: 1515563, sky: 10864895, ground: 3876930, sun: 16763768, fog: 38e-4 },
        RURAL_FIELD: { bg: 2369046, sky: 16768417, ground: 4468284, sun: 16761963, fog: 36e-4 }
      };
      const cfg = configs[biome];
      this.scene.background = new THREE.Color(cfg.bg);
      this.scene.fog = new THREE.FogExp2(cfg.bg, cfg.fog);
      this.hemiLight.color.setHex(cfg.sky);
      this.hemiLight.groundColor.setHex(cfg.ground);
      this.dirLight.color.setHex(cfg.sun);
    }
    rebuildGeoEnvironment(data) {
      this.clearGroup(this.geoEnvironmentGroup);
      this.waterShaderMat = null;
      this.animatedFlames = [];
      const biome = data.profile.biome;
      this.applyBiomeLighting(biome);
      const extent = this.world.mapHalfExtent;
      const size = extent * 2;
      const segs = 72;
      const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
      terrainGeo.rotateX(-Math.PI / 2);
      const posAttr = terrainGeo.attributes.position;
      const colors = new Float32Array(posAttr.count * 3);
      const splatCol = new THREE.Color();
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        posAttr.setY(i, this.world.getElevationAt(vx, vz));
        const kind = this.world.getTileKindAt(Math.round(vx), Math.round(vz));
        WarcraftModelsFactory.computeSplatColor(vx, vz, kind, biome, splatCol);
        colors[i * 3] = splatCol.r;
        colors[i * 3 + 1] = splatCol.g;
        colors[i * 3 + 2] = splatCol.b;
      }
      terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      terrainGeo.computeVertexNormals();
      const detailTex = WarcraftModelsFactory.createPainterlyDetailTexture(size);
      const terrainMesh = new THREE.Mesh(
        terrainGeo,
        new THREE.MeshStandardMaterial({
          map: detailTex,
          vertexColors: true,
          roughness: 0.85,
          metalness: 0.04
        })
      );
      terrainMesh.receiveShadow = true;
      this.geoEnvironmentGroup.add(terrainMesh);
      const curbMat = new THREE.MeshStandardMaterial({ color: 11048570, roughness: 0.84 });
      for (const r of data.roads) {
        for (let i = 0; i < r.pointsSqm.length - 1; i++) {
          const a = r.pointsSqm[i];
          const b = r.pointsSqm[i + 1];
          const dx = b.x - a.x;
          const dz = b.y - a.y;
          const len = Math.hypot(dx, dz);
          if (len < 0.2) continue;
          const mx = (a.x + b.x) / 2;
          const mz = (a.y + b.y) / 2;
          const ang = Math.atan2(dx, dz);
          const roadW = Math.max(1.6, r.widthSqm * 0.95);
          const curb = new THREE.Mesh(new THREE.BoxGeometry(roadW + 0.9, 0.09, len + 0.6), curbMat);
          curb.position.set(mx, 0.045, mz);
          curb.rotation.y = ang;
          curb.receiveShadow = true;
          const cobbleTex = WarcraftModelsFactory.createCobbleStreetTexture(roadW * 0.7, len * 0.5);
          const cobble = new THREE.Mesh(
            new THREE.BoxGeometry(roadW, 0.12, len + 0.4),
            new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.82 })
          );
          cobble.position.set(mx, 0.06, mz);
          cobble.rotation.y = ang;
          cobble.receiveShadow = true;
          this.geoEnvironmentGroup.add(curb, cobble);
        }
      }
      data.buildings.forEach((b, idx) => {
        if (b.footprintSqm.length < 3) return;
        const baseY = this.world.getElevationAt(b.centerSqm.x, b.centerSqm.y);
        this.geoEnvironmentGroup.add(
          WarcraftModelsFactory.buildOsmFantasyBuilding(b, idx, baseY, this.animatedFlames)
        );
      });
      const waterTiles = [];
      for (const [k, kind] of data.tileKinds.entries()) {
        if (kind === "water") {
          const [wx, wy] = k.split(",").map(Number);
          waterTiles.push({ x: wx, y: wy });
        }
      }
      if (waterTiles.length > 0) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const wt of waterTiles) {
          minX = Math.min(minX, wt.x);
          maxX = Math.max(maxX, wt.x);
          minY = Math.min(minY, wt.y);
          maxY = Math.max(maxY, wt.y);
        }
        const ww = Math.max(2, maxX - minX + 1.5);
        const wd = Math.max(2, maxY - minY + 1.5);
        const waterGeo = new THREE.PlaneGeometry(ww, wd, 24, 24);
        this.waterShaderMat = WarcraftModelsFactory.createAnimatedWaterMaterial(biome);
        const waterMesh = new THREE.Mesh(waterGeo, this.waterShaderMat);
        waterMesh.rotation.x = -Math.PI / 2;
        waterMesh.position.set((minX + maxX) / 2, -0.14, (minY + maxY) / 2);
        this.geoEnvironmentGroup.add(waterMesh);
      }
      const treePositions = [];
      const rockPositions = [];
      for (const [k, kind] of data.tileKinds.entries()) {
        if (kind !== "green") continue;
        const [gx, gy] = k.split(",").map(Number);
        const h = Math.abs(gx * 73856093 ^ gy * 19349663) % 23;
        if (h === 1 || h === 2) treePositions.push({ x: gx, y: gy });
        else if (h === 5) rockPositions.push({ x: gx, y: gy });
      }
      if (treePositions.length > 0) {
        const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1, 6);
        const trunkMat = new THREE.MeshStandardMaterial({ color: 7029286, roughness: 0.9 });
        const crownGeoLow = biome === "COASTAL" ? new THREE.ConeGeometry(0.88, 0.44, 7) : new THREE.IcosahedronGeometry(0.68, 0);
        const crownGeoTop = biome === "COASTAL" ? new THREE.ConeGeometry(0.62, 0.34, 7) : new THREE.IcosahedronGeometry(0.5, 0);
        const crownMatLow = new THREE.MeshStandardMaterial({
          color: biome === "COASTAL" ? 2278750 : biome === "ATLANTIC_FOREST" ? 2329657 : 5023288,
          roughness: 0.78
        });
        const crownMatTop = new THREE.MeshStandardMaterial({
          color: biome === "COASTAL" ? 4906624 : 6079559,
          roughness: 0.74
        });
        const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
        const crownsLow = new THREE.InstancedMesh(crownGeoLow, crownMatLow, treePositions.length);
        const crownsTop = new THREE.InstancedMesh(crownGeoTop, crownMatTop, treePositions.length);
        [trunks, crownsLow, crownsTop].forEach((m) => {
          m.castShadow = true;
          m.receiveShadow = true;
        });
        const dummy = new THREE.Object3D();
        treePositions.forEach((tp, i) => {
          const ey = this.world.getElevationAt(tp.x, tp.y);
          const sc = 0.88 + Math.abs(tp.x + tp.y * 3) % 5 * 0.11;
          dummy.position.set(tp.x, ey + 0.5 * sc, tp.y);
          dummy.rotation.y = (tp.x + tp.y) * 0.5;
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          trunks.setMatrixAt(i, dummy.matrix);
          dummy.position.set(tp.x, ey + (biome === "COASTAL" ? 1.05 : 1.15) * sc, tp.y);
          dummy.updateMatrix();
          crownsLow.setMatrixAt(i, dummy.matrix);
          dummy.position.set(tp.x, ey + (biome === "COASTAL" ? 1.28 : 1.65) * sc, tp.y);
          dummy.updateMatrix();
          crownsTop.setMatrixAt(i, dummy.matrix);
        });
        trunks.instanceMatrix.needsUpdate = true;
        crownsLow.instanceMatrix.needsUpdate = true;
        crownsTop.instanceMatrix.needsUpdate = true;
        this.geoEnvironmentGroup.add(trunks, crownsLow, crownsTop);
      }
      if (rockPositions.length > 0) {
        const rockGeo = new THREE.DodecahedronGeometry(0.36, 0);
        const rockMat = new THREE.MeshStandardMaterial({ color: 7305832, roughness: 0.88 });
        const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
        rocks.castShadow = true;
        const dummy = new THREE.Object3D();
        rockPositions.forEach((rp, i) => {
          const ey = this.world.getElevationAt(rp.x, rp.y);
          dummy.position.set(rp.x, ey + 0.22, rp.y);
          dummy.rotation.set(rp.x * 0.5, rp.y * 0.7, 0);
          dummy.updateMatrix();
          rocks.setMatrixAt(i, dummy.matrix);
        });
        rocks.instanceMatrix.needsUpdate = true;
        this.geoEnvironmentGroup.add(rocks);
      }
    }
    updateCameraFrustum() {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const aspect = w / h;
      let halfW;
      let halfH;
      if (aspect < 1) {
        halfW = Math.max(this.minReadableHalfSpan, this.zoomSpan * 0.82);
        halfH = halfW / aspect;
      } else {
        halfH = Math.max(this.minReadableHalfSpan, this.zoomSpan);
        halfW = halfH * aspect;
      }
      this.camera.left = -halfW;
      this.camera.right = halfW;
      this.camera.top = halfH;
      this.camera.bottom = -halfH;
      this.camera.position.set(
        this.camTarget.x + this.isoDist,
        this.camTarget.y + this.isoDist * 0.92,
        this.camTarget.z + this.isoDist
      );
      this.camera.lookAt(this.camTarget);
      this.camera.updateProjectionMatrix();
    }
    zoomBy(factor) {
      this.zoomSpan = Math.max(6, Math.min(20, this.zoomSpan * factor));
      this.updateCameraFrustum();
    }
    resetCameraToPlayer() {
      const p = this.world.buildSnapshot().localPlayer;
      this.zoomSpan = 9;
      this.camTarget.set(p.sqmX, this.world.getElevationAt(p.sqmX, p.sqmY), p.sqmY);
      this.updateCameraFrustum();
    }
    updateTightShadowCamera(px, pz) {
      const texel = 32 / 1024;
      const sx = Math.round(px / texel) * texel;
      const sz = Math.round(pz / texel) * texel;
      this.dirLight.position.set(sx + 22, 26, sz + 14);
      this.dirLight.target.position.set(sx, 0, sz);
      this.dirLight.target.updateMatrixWorld();
    }
    initPooledVfx() {
      for (let i = 0; i < this.maxParticles; i++) {
        this.pPositions[i * 3 + 1] = -999;
        this.particlePool.push({
          active: false,
          x: 0,
          y: -999,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          r: 1,
          g: 1,
          b: 1,
          age: 0,
          duration: 0.4
        });
      }
      this.particleGeo = new THREE.BufferGeometry();
      this.particleGeo.setAttribute("position", new THREE.BufferAttribute(this.pPositions, 3));
      this.particleGeo.setAttribute("color", new THREE.BufferAttribute(this.pColors, 3));
      const pMat = new THREE.PointsMaterial({
        size: 0.36,
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const points = new THREE.Points(this.particleGeo, pMat);
      points.frustumCulled = false;
      this.vfxGroup.add(points);
      const ringGeo = new THREE.RingGeometry(0.24, 0.48, 28);
      ringGeo.rotateX(-Math.PI / 2);
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 16777215,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(ringGeo, mat);
        mesh.visible = false;
        this.vfxGroup.add(mesh);
        this.ringPool.push({ mesh, mat, active: false, age: 0, duration: 0.4, maxRadius: 2 });
      }
      for (let i = 0; i < 10; i++) {
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0.8, 0),
          new THREE.Vector3(0, 0.8, 1)
        ]);
        const mat = new THREE.LineBasicMaterial({ color: 16096779, transparent: true, opacity: 0 });
        const line = new THREE.Line(geo, mat);
        line.visible = false;
        this.vfxGroup.add(line);
        this.tracerPool.push({ line, mat, active: false, age: 0, duration: 0.18 });
      }
    }
    emitParticles(wx, wy, wz, count, colorHex) {
      const c = new THREE.Color(colorHex);
      let spawned = 0;
      for (let i = 0; i < this.maxParticles && spawned < count; i++) {
        const p = this.particlePool[i];
        if (p.active) continue;
        p.active = true;
        p.x = wx;
        p.y = wy;
        p.z = wz;
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 2.5;
        p.vx = Math.cos(ang) * spd;
        p.vz = Math.sin(ang) * spd;
        p.vy = 1.2 + Math.random() * 2.2;
        p.r = c.r * 1.4;
        p.g = c.g * 1.4;
        p.b = c.b * 1.4;
        p.age = 0;
        p.duration = 0.36 + Math.random() * 0.2;
        spawned += 1;
      }
    }
    spawnRing(wx, wz, colorHex, maxRadius) {
      const wy = this.world.getElevationAt(wx, wz) + 0.12;
      const slot = this.ringPool.find((r) => !r.active) ?? this.ringPool[0];
      slot.active = true;
      slot.age = 0;
      slot.duration = 0.45;
      slot.maxRadius = maxRadius;
      slot.mesh.position.set(wx, wy, wz);
      slot.mesh.scale.set(0.4, 1, 0.4);
      slot.mat.color.setHex(colorHex);
      slot.mat.opacity = 0.94;
      slot.mesh.visible = true;
    }
    spawnTracer(fx, fz, tx, tz, colorHex) {
      const fy = this.world.getElevationAt(fx, fz) + 0.82;
      const ty = this.world.getElevationAt(tx, tz) + 0.82;
      const slot = this.tracerPool.find((t) => !t.active) ?? this.tracerPool[0];
      slot.active = true;
      slot.age = 0;
      slot.duration = 0.18;
      const pos = slot.line.geometry.attributes.position;
      pos.setXYZ(0, fx, fy, fz);
      pos.setXYZ(1, tx, ty, tz);
      pos.needsUpdate = true;
      slot.mat.color.setHex(colorHex);
      slot.mat.opacity = 1;
      slot.line.visible = true;
    }
    spawnFloatingTag(wx, wy, wz, text, colorHex) {
      const el = document.createElement("div");
      el.className = "floating-tag";
      el.style.color = `#${colorHex.toString(16).padStart(6, "0")}`;
      el.textContent = text;
      this.floatingLayer.appendChild(el);
      this.floatingTags.push({ el, wx, wy, wz, age: 0, duration: 0.95 });
    }
    handleCombatVisual(ev) {
      const ey = this.world.getElevationAt(ev.toX, ev.toY);
      if (ev.type === "SHOT") {
        this.attackSwingTimer = 0.25;
        this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
        this.emitParticles(ev.toX, ey + 0.72, ev.toY, 14, ev.colorHex);
      } else if (ev.type === "AOE_RING") {
        this.attackSwingTimer = 0.28;
        this.spawnRing(ev.toX, ev.toY, ev.colorHex, ev.radius ?? 2);
        this.emitParticles(ev.toX, ey + 0.45, ev.toY, 26, ev.colorHex);
      } else if (ev.type === "CONE_WAVE") {
        this.attackSwingTimer = 0.28;
        this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
        this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
        this.emitParticles(ev.toX, ey + 0.55, ev.toY, 28, ev.colorHex);
      } else if (ev.type === "BASE_BUILD" || ev.type === "PLAYER_DEATH") {
        this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
        this.emitParticles(ev.toX, ey + 0.5, ev.toY, 22, ev.colorHex);
      }
      if (ev.label) {
        this.spawnFloatingTag(ev.toX, ey + 1.55, ev.toY, ev.label, ev.colorHex);
      }
    }
    upsertEntityHud(id, label, hp, maxHp, color, cls) {
      let hudEl = this.entityHudMap.get(id);
      if (!hudEl) {
        hudEl = document.createElement("div");
        hudEl.className = "entity-hud";
        this.floatingLayer.appendChild(hudEl);
        this.entityHudMap.set(id, hudEl);
      }
      const pct = Math.max(0, Math.round(hp / maxHp * 100));
      hudEl.innerHTML = `<span class="entity-name ${cls}">${label}</span><div class="entity-hp"><div class="entity-hp-fill" style="width:${pct}%;background:${color}"></div></div>`;
    }
    syncWorldMeshes() {
      this.animatedSpinners = [];
      this.animatedPulsers = [];
      this.animatedBobbers = [];
      this.clearGroup(this.shardLinesGroup);
      this.clearGroup(this.dynamicBasesGroup);
      this.clearGroup(this.dynamicDropsGroup);
      this.clearGroup(this.dynamicCreaturesGroup);
      this.clearGroup(this.dynamicOperatorsGroup);
      const cells = this.world.getCells();
      if (cells.length > 0) {
        const pts = [];
        for (const c of cells) {
          const { minX, minY, maxX, maxY } = c.bounds;
          const y = 0.08;
          pts.push(
            minX,
            y,
            minY,
            maxX,
            y,
            minY,
            maxX,
            y,
            minY,
            maxX,
            y,
            maxY,
            maxX,
            y,
            maxY,
            minX,
            y,
            maxY,
            minX,
            y,
            maxY,
            minX,
            y,
            minY
          );
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
        this.shardLinesGroup.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 3718648, transparent: true, opacity: 0.24 })));
      }
      const now = Date.now();
      const bases = this.world.getBases();
      for (const b of bases) {
        const ey = this.world.getElevationAt(b.sqmX, b.sqmY);
        this.dynamicBasesGroup.add(
          WarcraftModelsFactory.buildWarcraftKeepBase(
            b,
            b.ownerId === this.world.mesh.localNodeId,
            now,
            ey,
            this.animatedSpinners,
            this.animatedFlames
          )
        );
      }
      const drops = this.world.getDrops();
      drops.forEach((d, idx) => {
        const ey = this.world.getElevationAt(d.sqmX, d.sqmY);
        this.dynamicDropsGroup.add(
          WarcraftModelsFactory.buildTreasureChestDrop(d, idx, ey, this.animatedSpinners, this.animatedBobbers)
        );
      });
      const activeIds = /* @__PURE__ */ new Set();
      const creatures = this.world.fauna.getAliveCreatures();
      for (const c of creatures) {
        activeIds.add(c.id);
        const ey = this.world.getElevationAt(c.sqmX, c.sqmY);
        const grp = WarcraftModelsFactory.buildCreatureModel(c, this.animatedSpinners, this.animatedPulsers);
        grp.position.set(c.sqmX, ey, c.sqmY);
        grp.rotation.y = Math.atan2(c.facingX, c.facingY || 1);
        grp.userData.creatureId = c.id;
        this.dynamicCreaturesGroup.add(grp);
        this.upsertEntityHud(c.id, c.name, c.hp, c.maxHp, "#fb923c", "enemy");
      }
      const ops = this.world.getAllOperators();
      for (const op of ops) {
        activeIds.add(op.id);
        const ey = this.world.getElevationAt(op.sqmX, op.sqmY);
        const grp = WarcraftModelsFactory.buildHeroOrOperatorModel(op, this.animatedSpinners, this.animatedPulsers);
        grp.position.set(op.sqmX, ey, op.sqmY);
        grp.rotation.y = Math.atan2(op.facingX, op.facingY || 1);
        grp.userData.operatorId = op.id;
        this.dynamicOperatorsGroup.add(grp);
        const isHostile = Boolean(op.isHostile) && !op.isLocal;
        this.upsertEntityHud(
          op.id,
          op.label,
          op.hp,
          op.maxHp,
          op.isLocal ? "#22c55e" : isHostile ? "#ef4444" : "#38bdf8",
          op.isLocal ? "local" : "enemy"
        );
      }
      for (const [id, el] of this.entityHudMap.entries()) {
        if (!activeIds.has(id)) {
          el.remove();
          this.entityHudMap.delete(id);
        }
      }
      const tgt = this.world.getTargetSqm();
      const localOp = ops.find((o) => o.isLocal);
      if (tgt && localOp) {
        const los = PathfindingAStar.traceLineOfSight({ x: localOp.sqmX, y: localOp.sqmY }, tgt, this.world.isOpaqueForLos);
        const pos = this.losLineGeo.attributes.position;
        const ly = this.world.getElevationAt(localOp.sqmX, localOp.sqmY) + 0.82;
        const end = los.clear ? tgt : los.blockedAt ?? tgt;
        const ty = this.world.getElevationAt(end.x, end.y) + 0.82;
        pos.setXYZ(0, localOp.sqmX, ly, localOp.sqmY);
        pos.setXYZ(1, end.x, ty, end.y);
        pos.needsUpdate = true;
        this.losLineMat.color.setHex(los.clear ? 4906624 : 15680580);
        this.losLine.visible = true;
        this.targetDecal.position.set(tgt.x, this.world.getElevationAt(tgt.x, tgt.y) + 0.06, tgt.y);
        this.targetDecal.visible = true;
      } else {
        this.losLine.visible = false;
        this.targetDecal.visible = false;
      }
    }
    initInput() {
      const dom = this.renderer.domElement;
      const pointers = /* @__PURE__ */ new Map();
      let downPos = { x: 0, y: 0 };
      let lastPan = { x: 0, y: 0 };
      let moved = false;
      let lastPinch = 0;
      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      dom.addEventListener("pointerdown", (e) => {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 1) {
          downPos = { x: e.clientX, y: e.clientY };
          lastPan = { x: e.clientX, y: e.clientY };
          moved = false;
          lastPinch = 0;
        } else if (pointers.size === 2) {
          const pts = Array.from(pointers.values());
          lastPinch = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        }
      });
      dom.addEventListener("pointermove", (e) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 1) {
          const dx = e.clientX - lastPan.x;
          const dy = e.clientY - lastPan.y;
          if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 9) moved = true;
          if (moved) {
            const span = (this.camera.top - this.camera.bottom) / Math.max(1, this.container.clientHeight);
            this.camTarget.addScaledVector(this._rightVec, -dx * span * 1.15);
            this.camTarget.addScaledVector(this._forwardVec, dy * span * 1.6);
            this.updateCameraFrustum();
          }
          lastPan = { x: e.clientX, y: e.clientY };
        } else if (pointers.size === 2) {
          moved = true;
          const pts = Array.from(pointers.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (lastPinch > 10 && dist > 10) this.zoomBy(lastPinch / dist);
          lastPinch = dist;
        }
      });
      const onEnd = (e) => {
        const wasTap = pointers.size === 1 && !moved;
        pointers.delete(e.pointerId);
        if (pointers.size < 2) lastPinch = 0;
        if (pointers.size === 0 && wasTap) {
          const rect = dom.getBoundingClientRect();
          ndc.x = (e.clientX - rect.left) / rect.width * 2 - 1;
          ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(ndc, this.camera);
          if (raycaster.ray.intersectPlane(this._groundPlane, this._hitPoint)) {
            this.world.handleSqmTap(Math.round(this._hitPoint.x), Math.round(this._hitPoint.z));
          }
        }
      };
      dom.addEventListener("pointerup", onEnd);
      dom.addEventListener("pointercancel", onEnd);
      dom.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.zoomBy(e.deltaY > 0 ? 1.1 : 0.9);
      }, { passive: false });
    }
    clearGroup(g) {
      while (g.children.length > 0) {
        const root = g.children[0];
        g.remove(root);
        root.traverse((obj) => {
          const m = obj;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        });
      }
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      window.removeEventListener("resize", this.onResize);
      this.renderer.dispose();
    }
  };

  // app/src/main/ts/geo/GeoPrivacySystem.ts
  var GeoPrivacySystem = class {
    constructor(initialOffset) {
      __publicField(this, "anchorLat", -23.561414);
      __publicField(this, "anchorLng", -46.655881);
      __publicField(this, "sqmMeters", 1.5);
      __publicField(this, "rawGeo", {
        lat: -23.561414,
        lng: -46.655881,
        source: "simulator"
      });
      __publicField(this, "offsetConfig", {
        offsetX: 12,
        offsetY: -10,
        enabled: true
      });
      if (initialOffset) {
        this.offsetConfig = { ...this.offsetConfig, ...initialOffset };
      } else {
        const signX = Math.random() > 0.5 ? 1 : -1;
        const signY = Math.random() > 0.5 ? 1 : -1;
        this.offsetConfig = {
          offsetX: signX * (8 + Math.floor(Math.random() * 10)),
          offsetY: signY * (8 + Math.floor(Math.random() * 10)),
          enabled: true
        };
      }
    }
    getAnchor() {
      return { lat: this.anchorLat, lng: this.anchorLng };
    }
    getSqmMeters() {
      return this.sqmMeters;
    }
    setSqmMeters(meters) {
      this.sqmMeters = meters >= 1.75 ? 2 : 1.5;
    }
    async acquireInitialLocation(timeoutMs = 3500) {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        return this.getRawGeo();
      }
      return new Promise((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(this.getRawGeo());
          }
        }, timeoutMs);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            this.setRawGeo(pos.coords.latitude, pos.coords.longitude, "gps");
            resolve(this.getRawGeo());
          },
          () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(this.getRawGeo());
          },
          { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 3e4 }
        );
      });
    }
    setRawGeo(lat, lng, source = "simulator") {
      const distLatM = Math.abs(lat - this.anchorLat) * 111320;
      const distLngM = Math.abs(lng - this.anchorLng) * 111320 * Math.cos(this.anchorLat * Math.PI / 180);
      if (distLatM > 1500 || distLngM > 1500) {
        this.anchorLat = lat;
        this.anchorLng = lng;
      }
      this.rawGeo = { lat, lng, source };
    }
    nudgeSimulatorMeters(dxMeters, dyMeters) {
      const metersPerDegLat = 111320;
      const metersPerDegLng = 111320 * Math.cos(this.anchorLat * Math.PI / 180);
      const nextLat = this.rawGeo.lat + dyMeters / metersPerDegLat;
      const nextLng = this.rawGeo.lng + dxMeters / metersPerDegLng;
      this.rawGeo = { lat: nextLat, lng: nextLng, source: "simulator" };
      return this.getRawGeo();
    }
    latLngToSqm(lat, lng) {
      const metersPerDegLat = 111320;
      const metersPerDegLng = 111320 * Math.cos(this.anchorLat * Math.PI / 180);
      return {
        x: Math.round((lng - this.anchorLng) * metersPerDegLng / this.sqmMeters),
        y: Math.round((lat - this.anchorLat) * metersPerDegLat / this.sqmMeters)
      };
    }
    setOffsetConfig(next) {
      this.offsetConfig = { ...this.offsetConfig, ...next };
    }
    getOffsetConfig() {
      return { ...this.offsetConfig };
    }
    getRawGeo() {
      return { ...this.rawGeo };
    }
    getRawSqm() {
      const projected = this.latLngToSqm(this.rawGeo.lat, this.rawGeo.lng);
      return {
        x: Math.max(-44, Math.min(44, projected.x)),
        y: Math.max(-44, Math.min(44, projected.y))
      };
    }
    getPublicSqm() {
      const raw = this.getRawSqm();
      if (!this.offsetConfig.enabled) return raw;
      return {
        x: Math.max(-48, Math.min(48, raw.x + this.offsetConfig.offsetX)),
        y: Math.max(-48, Math.min(48, raw.y + this.offsetConfig.offsetY))
      };
    }
  };

  // app/src/main/ts/geo/OsmMapProvider.ts
  var OsmMapProvider = class {
    constructor() {
      __publicField(this, "halfExtent", 52);
      __publicField(this, "tileKinds", /* @__PURE__ */ new Map());
      __publicField(this, "blockedTiles", /* @__PURE__ */ new Set());
      __publicField(this, "opaqueTiles", /* @__PURE__ */ new Set());
      __publicField(this, "currentProfile", {
        biome: "URBAN_DENSE",
        regionLabel: "Metr\xF3pole Urbana",
        source: "procedural",
        baseSeaLevelM: 0,
        hillAmplitudeM: 0.45,
        roadCount: 0,
        buildingCount: 0,
        waterCount: 0,
        greenCount: 0
      });
    }
    async loadRegionMap(anchorLat, anchorLng, sqmMeters, radiusMeters = 135, latLngToSqm) {
      const cacheKey = `osm_cache_v1_${anchorLat.toFixed(3)}_${anchorLng.toFixed(3)}_${sqmMeters}`;
      try {
        const json = await this.fetchOverpass(anchorLat, anchorLng, radiusMeters, 4200);
        if (json && Array.isArray(json.elements) && json.elements.length > 4) {
          this.saveToCache(cacheKey, json);
          return this.parseOverpassResponse(json, anchorLat, anchorLng, "overpass", latLngToSqm);
        }
      } catch {
      }
      const cached = this.readFromCache(cacheKey);
      if (cached && Array.isArray(cached.elements) && cached.elements.length > 4) {
        return this.parseOverpassResponse(cached, anchorLat, anchorLng, "cache", latLngToSqm);
      }
      return this.buildRegionalProceduralFallback(anchorLat, anchorLng);
    }
    async fetchOverpass(lat, lng, radiusM, timeoutMs) {
      if (typeof fetch === "undefined") return null;
      const query = `
      [out:json][timeout:5];
      (
        way["building"](around:${radiusM},${lat},${lng});
        way["highway"](around:${radiusM},${lat},${lng});
        way["natural"~"water|coastline|wood|beach"](around:${radiusM},${lat},${lng});
        way["landuse"~"forest|meadow|grass|recreation_ground"](around:${radiusM},${lat},${lng});
        way["leisure"~"park|garden"](around:${radiusM},${lat},${lng});
      );
      (._;>;);
      out body;
    `.trim();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal
        });
        if (!res.ok) return null;
        return await res.json();
      } finally {
        clearTimeout(timer);
      }
    }
    saveToCache(key, data) {
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(key, JSON.stringify(data));
        }
      } catch {
      }
    }
    readFromCache(key) {
      try {
        if (typeof localStorage === "undefined") return null;
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }
    parseOverpassResponse(raw, anchorLat, anchorLng, source, latLngToSqm) {
      const nodeMap = /* @__PURE__ */ new Map();
      const ways = [];
      for (const el of raw.elements) {
        if (el.type === "node") {
          const n = el;
          nodeMap.set(n.id, latLngToSqm(n.lat, n.lon));
        } else if (el.type === "way") {
          ways.push(el);
        }
      }
      const buildings = [];
      const roads = [];
      const zones = [];
      for (const w of ways) {
        const pts = [];
        for (const nid of w.nodes) {
          const p = nodeMap.get(nid);
          if (p) pts.push(p);
        }
        if (pts.length < 2) continue;
        const tags = w.tags ?? {};
        if (tags.building) {
          const levelsRaw = Number(tags["building:levels"]);
          const levels = Number.isFinite(levelsRaw) && levelsRaw > 0 ? Math.min(18, levelsRaw) : 1 + w.id % 4;
          const heightTag = Number(tags.height);
          const heightM = Number.isFinite(heightTag) && heightTag > 1 ? Math.min(55, heightTag) : levels * 3.2;
          buildings.push({
            id: `osm-b-${w.id}`,
            footprintSqm: pts,
            centerSqm: this.centroid(pts),
            heightM,
            levels,
            name: tags.name
          });
        } else if (tags.highway) {
          const hw = tags.highway;
          const widthSqm = hw === "primary" || hw === "secondary" || hw === "trunk" ? 3 : hw === "footway" || hw === "path" ? 1 : 2;
          roads.push({
            id: `osm-r-${w.id}`,
            pointsSqm: pts,
            widthSqm,
            kind: hw
          });
        } else if (tags.natural === "water" || tags.natural === "coastline") {
          zones.push({
            id: `osm-z-${w.id}`,
            kind: tags.natural === "coastline" ? "coastline" : "water",
            pointsSqm: pts,
            centerSqm: this.centroid(pts)
          });
        } else if (tags.natural === "wood" || tags.landuse === "forest" || tags.landuse === "meadow" || tags.landuse === "grass" || tags.leisure === "park" || tags.leisure === "garden") {
          zones.push({
            id: `osm-z-${w.id}`,
            kind: "green",
            pointsSqm: pts,
            centerSqm: this.centroid(pts)
          });
        }
      }
      const biome = this.classifyBiome(anchorLat, anchorLng, buildings.length, roads.length, zones);
      return this.finalizeMapData(buildings, roads, zones, biome, source);
    }
    classifyBiome(lat, lng, buildingCount, roadCount, zones) {
      const hasCoast = zones.some((z) => z.kind === "coastline");
      const waterCount = zones.filter((z) => z.kind === "water").length;
      const greenCount = zones.filter((z) => z.kind === "green").length;
      if (hasCoast || waterCount >= 2 && buildingCount < 8) return "COASTAL";
      if (greenCount > buildingCount && greenCount >= 2) return "ATLANTIC_FOREST";
      if (buildingCount >= 5 || roadCount >= 5) return "URBAN_DENSE";
      if (Math.abs(lat + 22.97) < 0.08 && Math.abs(lng + 43.18) < 0.08) return "COASTAL";
      if (Math.abs(lat + 23.96) < 0.08 && Math.abs(lng + 46.33) < 0.08) return "COASTAL";
      if (Math.abs(lat + 22.95) < 0.08 && Math.abs(lng + 43.28) < 0.08) return "ATLANTIC_FOREST";
      if (Math.abs(lat + 15.79) < 0.25 && Math.abs(lng + 47.88) < 0.25) return "RURAL_FIELD";
      return buildingCount > 0 ? "URBAN_DENSE" : "RURAL_FIELD";
    }
    buildRegionalProceduralFallback(lat, lng) {
      const biome = this.inferBiomeFromCoordinates(lat, lng);
      const buildings = [];
      const roads = [];
      const zones = [];
      if (biome === "COASTAL") {
        zones.push({
          id: "proc-ocean",
          kind: "coastline",
          centerSqm: { x: 24, y: 0 },
          pointsSqm: [
            { x: 14, y: -48 },
            { x: 48, y: -48 },
            { x: 48, y: 48 },
            { x: 16, y: 48 }
          ]
        });
        roads.push(
          { id: "proc-orla", widthSqm: 3, kind: "secondary", pointsSqm: [{ x: 8, y: -46 }, { x: 8, y: 46 }] },
          { id: "proc-av-1", widthSqm: 2, kind: "residential", pointsSqm: [{ x: -42, y: -12 }, { x: 8, y: -12 }] },
          { id: "proc-av-2", widthSqm: 2, kind: "residential", pointsSqm: [{ x: -42, y: 16 }, { x: 8, y: 16 }] }
        );
        zones.push({
          id: "proc-restinga",
          kind: "green",
          centerSqm: { x: -16, y: 2 },
          pointsSqm: [{ x: -24, y: -6 }, { x: -8, y: -6 }, { x: -8, y: 10 }, { x: -24, y: 10 }]
        });
        const coastalBlocks = [
          { cx: -6, cy: -24, w: 6, d: 7, lv: 5 },
          { cx: -22, cy: -25, w: 8, d: 6, lv: 3 },
          { cx: -6, cy: 28, w: 7, d: 6, lv: 4 },
          { cx: -28, cy: 24, w: 6, d: 8, lv: 2 }
        ];
        coastalBlocks.forEach((b, i) => {
          buildings.push(this.rectBuilding(`proc-cb-${i}`, b.cx, b.cy, b.w, b.d, b.lv));
        });
      } else if (biome === "ATLANTIC_FOREST") {
        zones.push(
          {
            id: "proc-river",
            kind: "water",
            centerSqm: { x: 10, y: 6 },
            pointsSqm: [{ x: 6, y: -46 }, { x: 14, y: -46 }, { x: 18, y: 46 }, { x: 10, y: 46 }]
          },
          {
            id: "proc-mata-w",
            kind: "green",
            centerSqm: { x: -22, y: -8 },
            pointsSqm: [{ x: -44, y: -42 }, { x: -4, y: -42 }, { x: -4, y: 42 }, { x: -44, y: 42 }]
          },
          {
            id: "proc-mata-e",
            kind: "green",
            centerSqm: { x: 30, y: 0 },
            pointsSqm: [{ x: 20, y: -40 }, { x: 44, y: -40 }, { x: 44, y: 40 }, { x: 20, y: 40 }]
          }
        );
        roads.push(
          { id: "proc-trail-1", widthSqm: 2, kind: "path", pointsSqm: [{ x: -40, y: 0 }, { x: 4, y: 0 }, { x: 26, y: 12 }] },
          { id: "proc-trail-2", widthSqm: 1, kind: "path", pointsSqm: [{ x: -12, y: -38 }, { x: -12, y: 38 }] }
        );
        buildings.push(
          this.rectBuilding("proc-cab-1", -18, -14, 4, 4, 1),
          this.rectBuilding("proc-cab-2", 26, -18, 5, 4, 2)
        );
      } else if (biome === "RURAL_FIELD") {
        zones.push(
          {
            id: "proc-pond",
            kind: "water",
            centerSqm: { x: -18, y: 18 },
            pointsSqm: [{ x: -26, y: 12 }, { x: -10, y: 12 }, { x: -10, y: 24 }, { x: -26, y: 24 }]
          },
          {
            id: "proc-pasture",
            kind: "green",
            centerSqm: { x: 18, y: -16 },
            pointsSqm: [{ x: 6, y: -34 }, { x: 36, y: -34 }, { x: 36, y: -4 }, { x: 6, y: -4 }]
          }
        );
        roads.push(
          { id: "proc-estrada", widthSqm: 2, kind: "track", pointsSqm: [{ x: -46, y: 2 }, { x: 46, y: 2 }] },
          { id: "proc-ramal", widthSqm: 2, kind: "track", pointsSqm: [{ x: 0, y: -46 }, { x: 0, y: 46 }] }
        );
        buildings.push(
          this.rectBuilding("proc-barn-1", -14, -14, 6, 5, 1),
          this.rectBuilding("proc-barn-2", 16, 16, 5, 6, 2),
          this.rectBuilding("proc-silo-1", -26, -10, 4, 4, 3)
        );
      } else {
        roads.push(
          { id: "proc-u-h1", widthSqm: 3, kind: "primary", pointsSqm: [{ x: -48, y: -14 }, { x: 48, y: -14 }] },
          { id: "proc-u-h2", widthSqm: 3, kind: "secondary", pointsSqm: [{ x: -48, y: 14 }, { x: 48, y: 14 }] },
          { id: "proc-u-v1", widthSqm: 3, kind: "primary", pointsSqm: [{ x: -14, y: -48 }, { x: -14, y: 48 }] },
          { id: "proc-u-v2", widthSqm: 2, kind: "residential", pointsSqm: [{ x: 16, y: -48 }, { x: 16, y: 48 }] }
        );
        zones.push({
          id: "proc-park",
          kind: "green",
          centerSqm: { x: 1, y: 0 },
          pointsSqm: [{ x: -7, y: -6 }, { x: 9, y: -6 }, { x: 9, y: 6 }, { x: -7, y: 6 }]
        });
        const urbanSpecs = [
          { cx: -28, cy: -28, w: 8, d: 8, lv: 8 },
          { cx: -2, cy: -28, w: 10, d: 7, lv: 5 },
          { cx: 30, cy: -26, w: 9, d: 9, lv: 7 },
          { cx: -28, cy: 0, w: 8, d: 10, lv: 6 },
          { cx: 30, cy: 0, w: 9, d: 9, lv: 4 },
          { cx: -28, cy: 28, w: 9, d: 8, lv: 7 },
          { cx: 0, cy: 28, w: 8, d: 8, lv: 9 },
          { cx: 30, cy: 28, w: 8, d: 7, lv: 5 }
        ];
        urbanSpecs.forEach((b, i) => {
          buildings.push(this.rectBuilding(`proc-ub-${i}`, b.cx, b.cy, b.w, b.d, b.lv));
        });
      }
      return this.finalizeMapData(buildings, roads, zones, biome, "procedural");
    }
    inferBiomeFromCoordinates(lat, lng) {
      if (Math.abs(lat + 22.97) < 0.08 && Math.abs(lng + 43.18) < 0.08 || Math.abs(lat + 23.96) < 0.08 && Math.abs(lng + 46.33) < 0.08 || Math.abs(lat + 27.59) < 0.08 && Math.abs(lng + 48.54) < 0.08) {
        return "COASTAL";
      }
      if (Math.abs(lat + 22.95) < 0.08 && Math.abs(lng + 43.28) < 0.08 || Math.abs(lat + 23.43) < 0.1 && Math.abs(lng + 45.07) < 0.1) {
        return "ATLANTIC_FOREST";
      }
      if (Math.abs(lat + 15.79) < 0.25 && Math.abs(lng + 47.88) < 0.25 || Math.abs(lat + 21.17) < 0.2 && Math.abs(lng + 47.81) < 0.2) {
        return "RURAL_FIELD";
      }
      const hash = Math.abs(Math.round(lat * 1e3) * 31 + Math.round(lng * 1e3) * 17) % 10;
      if (hash <= 4) return "URBAN_DENSE";
      if (hash <= 6) return "ATLANTIC_FOREST";
      if (hash <= 8) return "COASTAL";
      return "RURAL_FIELD";
    }
    rectBuilding(id, cx, cy, w, d, levels) {
      const hw = Math.floor(w / 2);
      const hd = Math.floor(d / 2);
      return {
        id,
        centerSqm: { x: cx, y: cy },
        levels,
        heightM: levels * 3.1,
        footprintSqm: [
          { x: cx - hw, y: cy - hd },
          { x: cx + hw, y: cy - hd },
          { x: cx + hw, y: cy + hd },
          { x: cx - hw, y: cy + hd }
        ]
      };
    }
    finalizeMapData(buildings, roads, zones, biome, source) {
      this.tileKinds.clear();
      this.blockedTiles.clear();
      this.opaqueTiles.clear();
      for (const z of zones) {
        this.rasterizePolygon(z.pointsSqm, (x, y) => {
          if (z.kind === "green") {
            this.tileKinds.set(`${x},${y}`, "green");
          } else {
            this.tileKinds.set(`${x},${y}`, "water");
          }
        });
      }
      for (const [k, kind] of this.tileKinds.entries()) {
        if (kind !== "water") continue;
        const [wx, wy] = k.split(",").map(Number);
        const isDeep = this.tileKinds.get(`${wx + 1},${wy}`) === "water" && this.tileKinds.get(`${wx - 1},${wy}`) === "water" && this.tileKinds.get(`${wx},${wy + 1}`) === "water" && this.tileKinds.get(`${wx},${wy - 1}`) === "water";
        if (isDeep) {
          this.blockedTiles.add(k);
        }
      }
      for (const r of roads) {
        for (let i = 0; i < r.pointsSqm.length - 1; i++) {
          this.rasterizeSegment(r.pointsSqm[i], r.pointsSqm[i + 1], r.widthSqm);
        }
      }
      for (const b of buildings) {
        this.rasterizePolygon(b.footprintSqm, (x, y) => {
          const k = `${x},${y}`;
          this.tileKinds.set(k, "building");
          this.blockedTiles.add(k);
          this.opaqueTiles.add(k);
        });
      }
      for (let i = -this.halfExtent; i <= this.halfExtent; i++) {
        this.blockedTiles.add(`${i},${-this.halfExtent}`);
        this.blockedTiles.add(`${i},${this.halfExtent}`);
        this.blockedTiles.add(`${-this.halfExtent},${i}`);
        this.blockedTiles.add(`${this.halfExtent},${i}`);
      }
      const regionLabels = {
        COASTAL: "Litoral / Costa",
        ATLANTIC_FOREST: "Mata Atl\xE2ntica",
        URBAN_DENSE: "Metr\xF3pole Urbana",
        RURAL_FIELD: "Zona Rural / Campo"
      };
      this.currentProfile = {
        biome,
        regionLabel: regionLabels[biome],
        source,
        baseSeaLevelM: biome === "COASTAL" ? 2 : biome === "ATLANTIC_FOREST" ? 140 : 760,
        hillAmplitudeM: biome === "ATLANTIC_FOREST" ? 1.15 : biome === "RURAL_FIELD" ? 0.85 : biome === "COASTAL" ? 0.5 : 0.25,
        roadCount: roads.length,
        buildingCount: buildings.length,
        waterCount: zones.filter((z) => z.kind !== "green").length,
        greenCount: zones.filter((z) => z.kind === "green").length
      };
      return {
        buildings,
        roads,
        zones,
        profile: { ...this.currentProfile },
        tileKinds: this.tileKinds,
        blockedTiles: this.blockedTiles,
        opaqueTiles: this.opaqueTiles
      };
    }
    rasterizeSegment(a, b, widthSqm) {
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.5));
      const half = Math.floor(widthSqm / 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = Math.round(a.x + (b.x - a.x) * t);
        const cy = Math.round(a.y + (b.y - a.y) * t);
        for (let dx = -half - 1; dx <= half + 1; dx++) {
          for (let dy = -half - 1; dy <= half + 1; dy++) {
            const tx = cx + dx;
            const ty = cy + dy;
            if (Math.abs(tx) > this.halfExtent || Math.abs(ty) > this.halfExtent) continue;
            const k = `${tx},${ty}`;
            if (Math.abs(dx) <= half && Math.abs(dy) <= half) {
              this.tileKinds.set(k, "road");
              this.blockedTiles.delete(k);
            } else if (this.tileKinds.get(k) !== "road" && this.tileKinds.get(k) !== "building") {
              this.tileKinds.set(k, "sidewalk");
              this.blockedTiles.delete(k);
            }
          }
        }
      }
    }
    rasterizePolygon(pts, onTile) {
      if (pts.length < 3) return;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
      minX = Math.max(-this.halfExtent + 1, Math.floor(minX));
      maxX = Math.min(this.halfExtent - 1, Math.ceil(maxX));
      minY = Math.max(-this.halfExtent + 1, Math.floor(minY));
      maxY = Math.min(this.halfExtent - 1, Math.ceil(maxY));
      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          if (this.pointInPolygon(x, y, pts)) {
            onTile(x, y);
          }
        }
      }
    }
    pointInPolygon(x, y, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x;
        const yi = poly[i].y;
        const xj = poly[j].x;
        const yj = poly[j].y;
        const intersect = yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    }
    centroid(pts) {
      let sx = 0;
      let sy = 0;
      for (const p of pts) {
        sx += p.x;
        sy += p.y;
      }
      return {
        x: Math.round(sx / Math.max(1, pts.length)),
        y: Math.round(sy / Math.max(1, pts.length))
      };
    }
    getTileKindAt(x, y) {
      return this.tileKinds.get(`${Math.round(x)},${Math.round(y)}`) ?? "ground";
    }
    /**
     * Smooth terrain relief height Y aligned to SQMs, roads, buildings, and water basins.
     */
    getElevationAt(x, y) {
      const kind = this.getTileKindAt(x, y);
      if (kind === "water") return -0.38;
      if (kind === "road" || kind === "sidewalk") return 0.04;
      if (kind === "building") return 0.08;
      const amp = this.currentProfile.hillAmplitudeM;
      const wave = Math.sin(x * 0.13 + y * 0.09) * 0.55 + Math.cos(x * 0.07 - y * 0.15) * 0.45;
      const rawH = Math.max(0, (wave * 0.5 + 0.5) * amp);
      return kind === "green" ? rawH * 1.15 : rawH * 0.6;
    }
  };

  // app/src/main/ts/network/P2PConsensusMesh.ts
  var P2PConsensusMesh = class {
    constructor(localNodeId) {
      __publicField(this, "localNodeId");
      __publicField(this, "nodeSecretSalt");
      __publicField(this, "mintCounter", 0);
      __publicField(this, "signalingChannel", null);
      __publicField(this, "rtcPeers", /* @__PURE__ */ new Map());
      __publicField(this, "dataChannels", /* @__PURE__ */ new Map());
      __publicField(this, "remoteStates", /* @__PURE__ */ new Map());
      __publicField(this, "consumedItemUids", /* @__PURE__ */ new Set());
      __publicField(this, "consensusLogs", []);
      __publicField(this, "onRemoteUpdateCallback", null);
      this.localNodeId = localNodeId ?? `node-${Math.random().toString(36).slice(2, 7)}`;
      this.nodeSecretSalt = Math.random().toString(36).slice(2, 10);
      this.initSignaling();
    }
    onRemoteUpdate(cb) {
      this.onRemoteUpdateCallback = cb;
    }
    initSignaling() {
      if (typeof BroadcastChannel === "undefined") return;
      try {
        this.signalingChannel = new BroadcastChannel("tactical-mmorpg-webrtc-sig-v1");
        this.signalingChannel.onmessage = (ev) => {
          this.handleSignalingPacket(ev.data);
        };
        this.signalingChannel.postMessage({ kind: "ANNOUNCE", from: this.localNodeId });
      } catch {
        this.signalingChannel = null;
      }
    }
    async handleSignalingPacket(pkt) {
      if (!pkt || pkt.from === this.localNodeId) return;
      if (typeof RTCPeerConnection === "undefined") return;
      if (pkt.kind === "ANNOUNCE") {
        if (this.localNodeId < pkt.from && !this.rtcPeers.has(pkt.from)) {
          await this.createOfferForPeer(pkt.from);
        } else if (!this.rtcPeers.has(pkt.from)) {
          this.signalingChannel?.postMessage({ kind: "ANNOUNCE", from: this.localNodeId });
        }
        return;
      }
      if (pkt.to !== this.localNodeId) return;
      if (pkt.kind === "OFFER") {
        const pc = this.ensurePeerConnection(pkt.from);
        await pc.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signalingChannel?.postMessage({
          kind: "ANSWER",
          from: this.localNodeId,
          to: pkt.from,
          sdp: answer
        });
      } else if (pkt.kind === "ANSWER") {
        const pc = this.rtcPeers.get(pkt.from);
        if (pc && pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
        }
      } else if (pkt.kind === "ICE") {
        const pc = this.rtcPeers.get(pkt.from);
        if (pc && pkt.candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(pkt.candidate));
          } catch {
          }
        }
      }
    }
    ensurePeerConnection(peerId) {
      const existing = this.rtcPeers.get(peerId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
      });
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          this.signalingChannel?.postMessage({
            kind: "ICE",
            from: this.localNodeId,
            to: peerId,
            candidate: e.candidate.toJSON()
          });
        }
      };
      pc.ondatachannel = (ev) => {
        this.wireDataChannel(peerId, ev.channel);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "disconnected" || pc.connectionState === "failed" || pc.connectionState === "closed") {
          this.dataChannels.delete(peerId);
          this.rtcPeers.delete(peerId);
          this.remoteStates.delete(peerId);
          this.onRemoteUpdateCallback?.();
        }
      };
      this.rtcPeers.set(peerId, pc);
      return pc;
    }
    async createOfferForPeer(peerId) {
      const pc = this.ensurePeerConnection(peerId);
      const channel = pc.createDataChannel("tactical-sync", { ordered: true });
      this.wireDataChannel(peerId, channel);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.signalingChannel?.postMessage({
        kind: "OFFER",
        from: this.localNodeId,
        to: peerId,
        sdp: offer
      });
    }
    wireDataChannel(peerId, channel) {
      this.dataChannels.set(peerId, channel);
      channel.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this.handleMeshMessage(peerId, msg);
        } catch {
        }
      };
    }
    handleMeshMessage(peerId, msg) {
      if (msg.type === "STATE_SYNC" || msg.type === "HELLO") {
        const existing = this.remoteStates.get(peerId);
        this.remoteStates.set(peerId, {
          nodeId: msg.nodeId,
          operator: msg.operator,
          bases: msg.type === "STATE_SYNC" ? msg.bases : existing?.bases ?? [],
          drops: msg.type === "STATE_SYNC" ? msg.drops : existing?.drops ?? [],
          creatures: msg.type === "STATE_SYNC" ? msg.creatures ?? [] : existing?.creatures ?? [],
          isWebRtcConnected: true
        });
        this.onRemoteUpdateCallback?.();
      }
    }
    broadcastState(operator, bases, drops, creatures = []) {
      const msg = {
        type: "STATE_SYNC",
        nodeId: this.localNodeId,
        operator,
        bases,
        drops,
        creatures
      };
      const serialized = JSON.stringify(msg);
      for (const ch of this.dataChannels.values()) {
        if (ch.readyState === "open") {
          ch.send(serialized);
        }
      }
    }
    // ==================== SIGNED ITEM INTEGRITY & ANTI-DUPING ====================
    computeFnvHash(payload) {
      let h1 = 2166136261;
      let h2 = 2654435769;
      for (let i = 0; i < payload.length; i++) {
        const ch = payload.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 16777619);
        h2 ^= ch + i;
        h2 = Math.imul(h2, 2246822507);
      }
      return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
    }
    mintSignedItem(templateId, name, category, weaponKind, originNodeId = this.localNodeId) {
      this.mintCounter += 1;
      const seq = this.mintCounter;
      const uid = `${originNodeId}:${seq}:${Math.random().toString(36).slice(2, 6)}`;
      const spec = weaponKind ? WEAPON_CATALOG[weaponKind] : void 0;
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
    verifyItemSignature(item) {
      const rawSigInput = `${item.uid}|${item.templateId}|${item.originNodeId}|${item.mintSeq}|tibia-p2p-v1`;
      return item.signatureHash === this.computeFnvHash(rawSigInput);
    }
    validateLootPickupWithConsensus(drop, neighborsInCell, claimerId) {
      const totalVoters = 1 + neighborsInCell.length;
      const requiredVotes = Math.max(1, Math.ceil(totalVoters / 2));
      if (!this.verifyItemSignature(drop.item)) {
        this.pushLog("DUPING_REJECTED", false, drop.cellId, 0, requiredVotes, `Assinatura inv\xE1lida: ${drop.item.name}`);
        return { approved: false, reason: "Assinatura de item inv\xE1lida" };
      }
      if (this.consumedItemUids.has(drop.item.uid)) {
        this.pushLog("DUPING_REJECTED", false, drop.cellId, 0, requiredVotes, `Tentativa de duping bloqueada (${drop.item.uid})`);
        return { approved: false, reason: "Item j\xE1 coletado (anti-duping)" };
      }
      let approvals = 1;
      for (const peer of neighborsInCell) {
        const dist = Math.hypot(peer.sqmX - drop.sqmX, peer.sqmY - drop.sqmY);
        const validPeer = dist <= 128 && this.verifyItemSignature(drop.item);
        if (validPeer) approvals += 1;
      }
      if (approvals >= requiredVotes) {
        this.consumedItemUids.add(drop.item.uid);
        this.pushLog(
          "LOOT_PICKUP",
          true,
          drop.cellId,
          approvals,
          requiredVotes,
          `${claimerId} coletou ${drop.item.name} [${drop.item.signatureHash.slice(0, 6)}]`
        );
        return { approved: true, reason: "Consenso aprovado" };
      }
      this.pushLog("LOOT_PICKUP", false, drop.cellId, approvals, requiredVotes, `Sem qu\xF3rum para ${drop.item.name}`);
      return { approved: false, reason: "Sem qu\xF3rum dos vizinhos" };
    }
    validateBaseDamageWithConsensus(base, damage, attacker, neighborsInCell, nowMs) {
      const totalVoters = 1 + neighborsInCell.length;
      const requiredVotes = Math.max(1, Math.ceil(totalVoters / 2));
      if (base.shieldActive && nowMs < base.shieldUntilMs) {
        this.pushLog("BASE_DAMAGE", false, base.cellId, 0, requiredVotes, `Escudo ativo bloqueou dano na base`);
        return { approved: false, reason: "Base protegida por escudo" };
      }
      const dist = Math.hypot(attacker.sqmX - base.sqmX, attacker.sqmY - base.sqmY);
      if (dist > attacker.equippedWeapon.rangeSqm + 0.6) {
        this.pushLog("BASE_DAMAGE", false, base.cellId, 0, requiredVotes, `Ataque fora de alcance rejeitado`);
        return { approved: false, reason: "Fora do alcance da arma" };
      }
      let approvals = 1;
      for (const _ of neighborsInCell) {
        approvals += 1;
      }
      this.pushLog(
        "BASE_DAMAGE",
        true,
        base.cellId,
        approvals,
        requiredVotes,
        `Base ${base.kind} sofreu -${damage} HP (qu\xF3rum ${approvals}/${requiredVotes})`
      );
      return { approved: true, reason: "Dano validado por consenso" };
    }
    recordShardHandoff(cellId, fromNode, toNode) {
      this.pushLog(
        "SHARD_HANDOFF",
        true,
        cellId,
        1,
        1,
        `Subdivis\xE3o ${cellId}: ${fromNode.slice(0, 8)} \u2192 ${toNode.slice(0, 8)}`
      );
    }
    recordLootDrop(cellId, count) {
      this.pushLog("LOOT_DROP", true, cellId, 1, 1, `Morte: ${count} itens dropados no ch\xE3o`);
    }
    releaseConsumedUid(uid) {
      this.consumedItemUids.delete(uid);
    }
    pushLog(action, approved, cellId, votes, requiredVotes, summary) {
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
    getLogs() {
      return [...this.consensusLogs];
    }
    getRemoteBundles() {
      return Array.from(this.remoteStates.values());
    }
    getWebRtcConnectedCount() {
      let count = 0;
      for (const ch of this.dataChannels.values()) {
        if (ch.readyState === "open") count += 1;
      }
      return count;
    }
    dispose() {
      for (const ch of this.dataChannels.values()) ch.close();
      for (const pc of this.rtcPeers.values()) pc.close();
      this.dataChannels.clear();
      this.rtcPeers.clear();
      this.signalingChannel?.close();
    }
  };

  // app/src/main/ts/sharding/DynamicQuadtreeShard.ts
  var DynamicQuadtreeShard = class {
    constructor(halfExtentSqm = 64, minCellSize = 16, maxDepth = 3) {
      __publicField(this, "rootBounds");
      __publicField(this, "minCellSize");
      __publicField(this, "maxDepth");
      __publicField(this, "root");
      __publicField(this, "previousAuthorities", /* @__PURE__ */ new Map());
      this.rootBounds = {
        minX: -halfExtentSqm,
        minY: -halfExtentSqm,
        maxX: halfExtentSqm,
        maxY: halfExtentSqm
      };
      this.minCellSize = minCellSize;
      this.maxDepth = maxDepth;
      this.root = this.createNode("Q", 0, this.rootBounds);
    }
    createNode(cellId, depth, bounds) {
      return {
        cellId,
        depth,
        bounds,
        children: null,
        authorityNodeId: null,
        replicaNodeIds: [],
        nodesInside: []
      };
    }
    rebuild(activeNodes) {
      const newRoot = this.createNode("Q", 0, this.rootBounds);
      const sorted = [...activeNodes].sort((a, b) => a.nodeId.localeCompare(b.nodeId));
      for (const n of sorted) {
        this.insertNode(newRoot, n);
      }
      const leaves = [];
      this.collectLeaves(newRoot, leaves);
      const handoffs = [];
      const nextAuthorities = /* @__PURE__ */ new Map();
      for (const leaf of leaves) {
        const center = this.getCenter(leaf.bounds);
        const pool = leaf.nodesInside.length > 0 ? leaf.nodesInside : sorted;
        if (pool.length > 0) {
          const ranked = [...pool].sort((a, b) => {
            const da = Math.hypot(a.sqmX - center.x, a.sqmY - center.y);
            const db = Math.hypot(b.sqmX - center.x, b.sqmY - center.y);
            return da !== db ? da - db : a.nodeId.localeCompare(b.nodeId);
          });
          leaf.authorityNodeId = ranked[0].nodeId;
          leaf.replicaNodeIds = ranked.slice(0, 3).map((r) => r.nodeId);
          nextAuthorities.set(leaf.cellId, leaf.authorityNodeId);
          const prevAuth = this.findPreviousAuthorityForPoint(center);
          if (prevAuth && prevAuth !== leaf.authorityNodeId) {
            handoffs.push({
              fromNodeId: prevAuth,
              toNodeId: leaf.authorityNodeId,
              cellId: leaf.cellId,
              reason: `Subdivis\xE3o espacial (${leaf.bounds.maxX - leaf.bounds.minX}m): transfer\xEAncia de autoridade e r\xE9plica`
            });
          }
        }
      }
      this.root = newRoot;
      this.previousAuthorities = nextAuthorities;
      return {
        cells: leaves.map((l) => this.toSnapshot(l)),
        handoffs
      };
    }
    findPreviousAuthorityForPoint(pt) {
      const leaves = [];
      this.collectLeaves(this.root, leaves);
      for (const l of leaves) {
        if (this.contains(l.bounds, pt.x, pt.y) && l.authorityNodeId) {
          return l.authorityNodeId;
        }
      }
      return this.previousAuthorities.get("Q") ?? null;
    }
    insertNode(node, ref) {
      if (!this.contains(node.bounds, ref.sqmX, ref.sqmY)) return;
      if (node.children !== null) {
        for (const ch of node.children) {
          this.insertNode(ch, ref);
        }
        return;
      }
      node.nodesInside.push(ref);
      const width = node.bounds.maxX - node.bounds.minX;
      if (node.nodesInside.length > 1 && node.depth < this.maxDepth && width / 2 >= this.minCellSize) {
        this.subdivide(node);
        const existing = [...node.nodesInside];
        node.nodesInside = [];
        for (const item of existing) {
          for (const ch of node.children) {
            this.insertNode(ch, item);
          }
        }
      }
    }
    subdivide(node) {
      const { minX, minY, maxX, maxY } = node.bounds;
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      const d = node.depth + 1;
      node.children = [
        this.createNode(`${node.cellId}-NW`, d, { minX, minY: midY, maxX: midX, maxY }),
        this.createNode(`${node.cellId}-NE`, d, { minX: midX, minY: midY, maxX, maxY }),
        this.createNode(`${node.cellId}-SW`, d, { minX, minY, maxX: midX, maxY: midY }),
        this.createNode(`${node.cellId}-SE`, d, { minX: midX, minY, maxX, maxY: midY })
      ];
    }
    collectLeaves(node, out) {
      if (node.children === null) {
        out.push(node);
        return;
      }
      for (const ch of node.children) {
        this.collectLeaves(ch, out);
      }
    }
    contains(b, x, y) {
      return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
    }
    getCenter(b) {
      return {
        x: (b.minX + b.maxX) / 2,
        y: (b.minY + b.maxY) / 2
      };
    }
    getCellAt(sqmX, sqmY) {
      let cur = this.root;
      while (cur && cur.children !== null) {
        cur = cur.children.find((ch) => this.contains(ch.bounds, sqmX, sqmY)) ?? null;
      }
      return cur ? this.toSnapshot(cur) : null;
    }
    toSnapshot(node) {
      const center = this.getCenter(node.bounds);
      const halfW = (node.bounds.maxX - node.bounds.minX) / 2;
      return {
        cellId: node.cellId,
        depth: node.depth,
        bounds: { ...node.bounds },
        centerSqm: center,
        radiusSqm: halfW,
        authorityNodeId: node.authorityNodeId,
        replicaNodeIds: [...node.replicaNodeIds],
        nodeCount: node.nodesInside.length
      };
    }
  };

  // app/src/main/ts/gameplay/RegionalFaunaSystem.ts
  var BIOME_FAUNA_TABLE = {
    COASTAL: [
      {
        speciesId: "crab_armored",
        name: "Caranguejo Blindado",
        archetype: "crab",
        attackMode: "melee",
        maxHp: 95,
        damage: 11,
        rangeSqm: 1.6,
        aggroRadius: 6,
        colorHex: 14251782,
        accentHex: 16707722,
        preferredTile: "water",
        lootTable: [
          { templateId: "alloy_crab_shell", name: "Quitina Marinha", category: "alloy" },
          { templateId: "med_coastal", name: "IFAK Marinho (+45 HP)", category: "medkit" }
        ]
      },
      {
        speciesId: "gull_acid",
        name: "Gaivota \xC1cida",
        archetype: "avian",
        attackMode: "ranged",
        maxHp: 75,
        damage: 10,
        rangeSqm: 5.5,
        aggroRadius: 8,
        colorHex: 14870768,
        accentHex: 3718648,
        lootTable: [
          { templateId: "wpn_glock", name: "Glock-19 Costeira", category: "weapon", weaponKind: "COMBAT_PISTOL" },
          { templateId: "alloy_feather", name: "Pena Salina", category: "alloy" }
        ]
      },
      {
        speciesId: "iguana_restinga",
        name: "Iguana da Restinga",
        archetype: "serpent",
        attackMode: "melee",
        maxHp: 115,
        damage: 14,
        rangeSqm: 1.6,
        aggroRadius: 6.5,
        colorHex: 1483594,
        accentHex: 16347926,
        preferredTile: "green",
        lootTable: [
          { templateId: "wpn_spas", name: "SPAS-12 Breacher", category: "weapon", weaponKind: "TACTICAL_SHOTGUN" },
          { templateId: "med_ifak", name: "IFAK Medkit (+45 HP)", category: "medkit" }
        ]
      }
    ],
    ATLANTIC_FOREST: [
      {
        speciesId: "jaguar_tactical",
        name: "On\xE7a-Pintada",
        archetype: "quadruped",
        attackMode: "melee",
        maxHp: 135,
        damage: 17,
        rangeSqm: 1.6,
        aggroRadius: 7.5,
        colorHex: 15381256,
        accentHex: 1976635,
        preferredTile: "green",
        lootTable: [
          { templateId: "wpn_m4", name: "M4 Camo Atl\xE2ntica", category: "weapon", weaponKind: "ASSAULT_RIFLE" },
          { templateId: "alloy_jaguar", name: "Couro de On\xE7a", category: "alloy" }
        ]
      },
      {
        speciesId: "cobra_coral",
        name: "Cobra-Coral",
        archetype: "serpent",
        attackMode: "ranged",
        maxHp: 80,
        damage: 12,
        rangeSqm: 4.5,
        aggroRadius: 6.5,
        colorHex: 15680580,
        accentHex: 16707722,
        preferredTile: "green",
        lootTable: [
          { templateId: "med_antidote", name: "Ant\xEDdoto Bio (+45 HP)", category: "medkit" },
          { templateId: "alloy_venom", name: "Pe\xE7onha T\xE1tica", category: "alloy" }
        ]
      },
      {
        speciesId: "capybara_alpha",
        name: "Capivara Alfa",
        archetype: "quadruped",
        attackMode: "melee",
        maxHp: 150,
        damage: 13,
        rangeSqm: 1.6,
        aggroRadius: 5.5,
        colorHex: 9584654,
        accentHex: 4906624,
        preferredTile: "water",
        lootTable: [
          { templateId: "wpn_spas", name: "SPAS-12 da Mata", category: "weapon", weaponKind: "TACTICAL_SHOTGUN" },
          { templateId: "med_ifak", name: "IFAK Medkit (+45 HP)", category: "medkit" }
        ]
      }
    ],
    URBAN_DENSE: [
      {
        speciesId: "rat_mutant",
        name: "Rato Mutante",
        archetype: "rodent",
        attackMode: "melee",
        maxHp: 85,
        damage: 11,
        rangeSqm: 1.6,
        aggroRadius: 6.5,
        colorHex: 6583435,
        accentHex: 16007006,
        lootTable: [
          { templateId: "alloy_scrap", name: "Sucata T\xE1tica", category: "alloy" },
          { templateId: "med_ifak", name: "IFAK Urbano (+45 HP)", category: "medkit" }
        ]
      },
      {
        speciesId: "drone_rogue",
        name: "Drone Selvagem",
        archetype: "drone",
        attackMode: "ranged",
        maxHp: 105,
        damage: 13,
        rangeSqm: 6,
        aggroRadius: 8.5,
        colorHex: 3359061,
        accentHex: 3718648,
        lootTable: [
          { templateId: "wpn_awp", name: "AWP Longshot", category: "weapon", weaponKind: "SNIPER_RIFLE" },
          { templateId: "alloy_cell", name: "Bateria de Plasma", category: "alloy" }
        ]
      },
      {
        speciesId: "hound_cyber",
        name: "C\xE3o Errante",
        archetype: "quadruped",
        attackMode: "melee",
        maxHp: 120,
        damage: 15,
        rangeSqm: 1.6,
        aggroRadius: 7.5,
        colorHex: 4674921,
        accentHex: 16347926,
        lootTable: [
          { templateId: "wpn_m4", name: "M4 Tactical", category: "weapon", weaponKind: "ASSAULT_RIFLE" },
          { templateId: "alloy_chip", name: "Chip de Mira", category: "alloy" }
        ]
      }
    ],
    RURAL_FIELD: [
      {
        speciesId: "boar_armored",
        name: "Javali Blindado",
        archetype: "quadruped",
        attackMode: "melee",
        maxHp: 145,
        damage: 16,
        rangeSqm: 1.6,
        aggroRadius: 7,
        colorHex: 7877903,
        accentHex: 16639626,
        lootTable: [
          { templateId: "wpn_spas", name: "SPAS-12 Breacher", category: "weapon", weaponKind: "TACTICAL_SHOTGUN" },
          { templateId: "med_ifak", name: "IFAK Medkit (+45 HP)", category: "medkit" }
        ]
      },
      {
        speciesId: "hawk_hunter",
        name: "Gavi\xE3o-Real",
        archetype: "avian",
        attackMode: "ranged",
        maxHp: 85,
        damage: 12,
        rangeSqm: 6.5,
        aggroRadius: 9,
        colorHex: 10265519,
        accentHex: 16096779,
        lootTable: [
          { templateId: "wpn_awp", name: "AWP Longshot", category: "weapon", weaponKind: "SNIPER_RIFLE" },
          { templateId: "alloy_quill", name: "Pena Bal\xEDstica", category: "alloy" }
        ]
      },
      {
        speciesId: "wolf_guara",
        name: "Lobo-Guar\xE1",
        archetype: "quadruped",
        attackMode: "melee",
        maxHp: 115,
        damage: 14,
        rangeSqm: 1.6,
        aggroRadius: 7.5,
        colorHex: 12730636,
        accentHex: 988970,
        preferredTile: "green",
        lootTable: [
          { templateId: "wpn_glock", name: "Glock-19 Sidearm", category: "weapon", weaponKind: "COMBAT_PISTOL" },
          { templateId: "alloy_pelt", name: "Pele do Cerrado", category: "alloy" }
        ]
      }
    ]
  };
  var RegionalFaunaSystem = class {
    constructor() {
      __publicField(this, "creatures", /* @__PURE__ */ new Map());
    }
    spawnForBiome(biome, centerX, centerY, cellId, getTileKind, isWalkable) {
      this.creatures.clear();
      const templates = BIOME_FAUNA_TABLE[biome];
      const anchors = [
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
    rollLootForCreature(creature, mintFn) {
      const templates = BIOME_FAUNA_TABLE[creature.biome];
      const tpl = templates.find((t) => t.speciesId === creature.speciesId) ?? templates[0];
      const pick = tpl.lootTable[Math.floor(Math.random() * tpl.lootTable.length)];
      return mintFn(pick.templateId, pick.name, pick.category, pick.weaponKind, creature.id);
    }
    getAliveCreatures() {
      return Array.from(this.creatures.values()).filter((c) => c.hp > 0);
    }
    getAllCreatures() {
      return Array.from(this.creatures.values());
    }
    getCreature(id) {
      return this.creatures.get(id);
    }
    findCreatureAt(x, y) {
      for (const c of this.creatures.values()) {
        if (c.hp > 0 && Math.abs(c.sqmX - x) <= 1 && Math.abs(c.sqmY - y) <= 1) {
          return c;
        }
      }
      return null;
    }
    mergeRemoteCreatures(remote) {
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
    updateAi(nowMs, playerX, playerY, isWalkable, isOpaqueForLos, onAttackPlayer) {
      let changed = false;
      for (const c of this.creatures.values()) {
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
          if (dist <= c.rangeSqm) {
            const losOk = c.attackMode === "melee" || PathfindingAStar.traceLineOfSight({ x: c.sqmX, y: c.sqmY }, { x: playerX, y: playerY }, isOpaqueForLos).clear;
            if (losOk && nowMs - c.lastAttackMs >= 1800) {
              c.lastAttackMs = nowMs;
              onAttackPlayer(c);
              changed = true;
            }
          } else {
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
  };

  // app/src/main/ts/gameplay/TacticalGameWorld.ts
  var SAVE_STORAGE_KEY = "wc3_geotibia_save_v1";
  var TacticalGameWorld = class {
    constructor() {
      __publicField(this, "mapHalfExtent", 52);
      __publicField(this, "geo");
      __publicField(this, "osm");
      __publicField(this, "fauna");
      __publicField(this, "shard");
      __publicField(this, "mesh");
      __publicField(this, "osmData");
      __publicField(this, "localPlayer");
      __publicField(this, "heroClass", "PALADIN");
      __publicField(this, "virtualPeers", /* @__PURE__ */ new Map());
      __publicField(this, "bases", /* @__PURE__ */ new Map());
      __publicField(this, "worldDrops", /* @__PURE__ */ new Map());
      __publicField(this, "inventory", []);
      __publicField(this, "cells", []);
      __publicField(this, "moveQueue", []);
      __publicField(this, "moveProgress", 0);
      __publicField(this, "moveFrom", { x: 0, y: 0 });
      __publicField(this, "moveTo", { x: 0, y: 0 });
      __publicField(this, "isMoving", false);
      __publicField(this, "lastShotMs", 0);
      __publicField(this, "spellCooldownMs", [2400, 3e3, 2200]);
      __publicField(this, "lastSpellMs", [0, 0, 0]);
      __publicField(this, "targetSqm", null);
      __publicField(this, "shieldDurationSec", 30);
      __publicField(this, "vulnerabilityWindowSec", 20);
      __publicField(this, "localBaseId", null);
      __publicField(this, "autoEnabled", true);
      __publicField(this, "gameActive", false);
      // Starts in Start/Hero menu diorama mode until player starts/loads
      __publicField(this, "lastAutoHealMs", 0);
      __publicField(this, "lastAutoLootMs", 0);
      __publicField(this, "enemyAiAccum", 0);
      __publicField(this, "faunaAiAccum", 0);
      __publicField(this, "saveAccum", 0);
      __publicField(this, "onSnapshotListeners", /* @__PURE__ */ new Set());
      __publicField(this, "onCombatVisualListeners", /* @__PURE__ */ new Set());
      __publicField(this, "onMapRebuiltListeners", /* @__PURE__ */ new Set());
      __publicField(this, "getTileKindAt", (x, y) => {
        return this.osm.getTileKindAt(x, y);
      });
      __publicField(this, "getElevationAt", (x, y) => {
        return this.osm.getElevationAt(x, y);
      });
      __publicField(this, "isWalkable", (x, y) => {
        if (Math.abs(x) >= this.mapHalfExtent || Math.abs(y) >= this.mapHalfExtent) return false;
        if (this.osmData?.blockedTiles.has(`${x},${y}`)) return false;
        for (const b of this.bases.values()) {
          if (b.kind === "wall" && b.hp > 0 && b.sqmX === x && b.sqmY === y) return false;
        }
        return true;
      });
      __publicField(this, "isOpaqueForLos", (x, y) => {
        if (this.osmData?.opaqueTiles.has(`${x},${y}`)) return true;
        for (const b of this.bases.values()) {
          if (b.kind === "wall" && b.hp > 0 && b.sqmX === x && b.sqmY === y) return true;
        }
        return false;
      });
      __publicField(this, "mpRegenAccum", 0);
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
        cellId: "Q",
        lastUpdated: Date.now()
      };
      const anchor = this.geo.getAnchor();
      this.osmData = this.osm.buildRegionalProceduralFallback(anchor.lat, anchor.lng);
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
    getOsmData() {
      return this.osmData;
    }
    onMapRebuilt(cb) {
      this.onMapRebuiltListeners.add(cb);
      cb(this.osmData);
      return () => this.onMapRebuiltListeners.delete(cb);
    }
    setGameActive(active) {
      this.gameActive = active;
      if (active) this.saveGameProgress();
      this.emitSnapshot();
    }
    getSavedGameSummary() {
      try {
        if (typeof localStorage === "undefined") return null;
        const raw = localStorage.getItem(SAVE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !HERO_CATALOG[parsed.heroClass]) return null;
        return parsed;
      } catch {
        return null;
      }
    }
    saveGameProgress() {
      try {
        if (typeof localStorage === "undefined") return;
        const rawGeo = this.geo.getRawGeo();
        const save = {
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
      }
    }
    startNewGame(selectedHero) {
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
    loadSavedGame() {
      const saved = this.getSavedGameSummary();
      if (!saved) return false;
      this.heroClass = saved.heroClass;
      const spec = HERO_CATALOG[saved.heroClass];
      this.geo.setSqmMeters(saved.sqmMeters || 1.5);
      this.geo.setRawGeo(saved.geoLat, saved.geoLng, "simulator");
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
    async bootstrapGeoLocation() {
      await this.geo.acquireInitialLocation(3e3);
      await this.loadOsmRegionMap();
    }
    async selectRegionalPreset(biome) {
      const coords = {
        COASTAL: [-22.9711, -43.1825],
        // Praia de Copacabana, RJ
        ATLANTIC_FOREST: [-22.9519, -43.2856],
        // Floresta da Tijuca, RJ
        URBAN_DENSE: [-23.5614, -46.6558],
        // Av. Paulista, SP
        RURAL_FIELD: [-15.7942, -47.8825]
        // Cerrado / Campo, DF
      };
      const [lat, lng] = coords[biome];
      this.geo.setRawGeo(lat, lng, "simulator");
      await this.loadOsmRegionMap();
    }
    async setSqmScale(meters) {
      this.geo.setSqmMeters(meters);
      await this.loadOsmRegionMap();
    }
    async loadOsmRegionMap() {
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
    applyMapLayoutToEntities(targetX, targetY) {
      const spot = this.findNearestWalkable(targetX, targetY);
      this.localPlayer.sqmX = spot.x;
      this.localPlayer.sqmY = spot.y;
      this.moveQueue = [];
      this.isMoving = false;
      if (this.localBaseId && this.bases.has(this.localBaseId)) {
        const core = this.bases.get(this.localBaseId);
        core.sqmX = spot.x;
        core.sqmY = spot.y;
      }
    }
    findNearestWalkable(cx, cy) {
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
    spawnBiomeFauna() {
      this.fauna.spawnForBiome(
        this.osmData.profile.biome,
        this.localPlayer.sqmX,
        this.localPlayer.sqmY,
        this.localPlayer.cellId,
        this.getTileKindAt,
        this.isWalkable
      );
    }
    toggleAutoMode() {
      this.autoEnabled = !this.autoEnabled;
      this.emitCombatVisual({
        type: "HIT",
        fromX: this.localPlayer.sqmX,
        fromY: this.localPlayer.sqmY,
        toX: this.localPlayer.sqmX,
        toY: this.localPlayer.sqmY,
        colorHex: this.autoEnabled ? 3718648 : 9741240,
        label: this.autoEnabled ? "Auto ON" : "Auto OFF"
      });
      this.emitSnapshot();
    }
    onSnapshot(cb) {
      this.onSnapshotListeners.add(cb);
      cb(this.buildSnapshot());
      return () => this.onSnapshotListeners.delete(cb);
    }
    onCombatVisual(cb) {
      this.onCombatVisualListeners.add(cb);
      return () => this.onCombatVisualListeners.delete(cb);
    }
    seedInitialInventory() {
      const spec = HERO_CATALOG[this.heroClass];
      this.inventory = [
        this.mesh.mintSignedItem(`wpn_${spec.defaultWeapon.toLowerCase()}`, WEAPON_CATALOG[spec.defaultWeapon].name, "weapon", spec.defaultWeapon),
        this.mesh.mintSignedItem("wpn_spas", WEAPON_CATALOG.TACTICAL_SHOTGUN.name, "weapon", "TACTICAL_SHOTGUN"),
        this.mesh.mintSignedItem("wpn_awp", WEAPON_CATALOG.SNIPER_RIFLE.name, "weapon", "SNIPER_RIFLE"),
        this.mesh.mintSignedItem("med_ifak", "Po\xE7\xE3o Vital (+45 HP)", "medkit"),
        this.mesh.mintSignedItem("mat_alloy", "Liga R\xFAnica", "alloy")
      ];
    }
    seedAmbientWorldDrops(cx, cy) {
      const offsets = [
        [3, -2, "TACTICAL_SHOTGUN"],
        [-4, 3, "SNIPER_RIFLE"],
        [4, 3, "COMBAT_PISTOL"]
      ];
      for (const [dx, dy, wKind] of offsets) {
        const spot = this.findNearestWalkable(cx + dx, cy + dy);
        const spec = WEAPON_CATALOG[wKind];
        const item = this.mesh.mintSignedItem(`wpn_${wKind.toLowerCase()}`, spec.name, "weapon", wKind);
        const drop = {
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
    seedInitialHostiles(cx, cy) {
      const spawns = [
        [5, -5, "COMBAT_PISTOL", "ARCHMAGE"],
        [-6, 4, "TACTICAL_SHOTGUN", "BLADEMASTER"]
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
          cellId: "Q",
          lastUpdated: Date.now()
        });
      });
    }
    deployLocalBaseCore(sqmX, sqmY) {
      const spot = this.findNearestWalkable(sqmX, sqmY);
      const id = `base-core-${this.mesh.localNodeId}`;
      this.localBaseId = id;
      const now = Date.now();
      this.bases.set(id, {
        id,
        ownerId: this.mesh.localNodeId,
        kind: "core",
        sqmX: spot.x,
        sqmY: spot.y,
        cellId: this.localPlayer.cellId,
        hp: 500,
        maxHp: 500,
        shieldActive: true,
        shieldUntilMs: now + this.shieldDurationSec * 1e3,
        vulnerabilityWindowSec: this.vulnerabilityWindowSec
      });
    }
    buildBaseWallNearPlayer() {
      const wallX = this.localPlayer.sqmX + (this.localPlayer.facingX || 1);
      const wallY = this.localPlayer.sqmY + (this.localPlayer.facingY || 0);
      if (!this.isWalkable(wallX, wallY)) return false;
      const id = `base-wall-${this.mesh.localNodeId}-${wallX}-${wallY}`;
      const core = this.localBaseId ? this.bases.get(this.localBaseId) : null;
      this.bases.set(id, {
        id,
        ownerId: this.mesh.localNodeId,
        kind: "wall",
        sqmX: wallX,
        sqmY: wallY,
        cellId: this.localPlayer.cellId,
        hp: 200,
        maxHp: 200,
        shieldActive: core?.shieldActive ?? true,
        shieldUntilMs: core?.shieldUntilMs ?? Date.now() + this.shieldDurationSec * 1e3,
        vulnerabilityWindowSec: this.vulnerabilityWindowSec
      });
      this.emitCombatVisual({
        type: "BASE_BUILD",
        fromX: wallX,
        fromY: wallY,
        toX: wallX,
        toY: wallY,
        colorHex: 3718648,
        label: "Torre/Muro"
      });
      this.broadcastLocalState();
      this.emitSnapshot();
      return true;
    }
    toggleBaseVulnerabilityForTest() {
      const now = Date.now();
      for (const b of this.bases.values()) {
        if (b.ownerId === this.mesh.localNodeId) {
          b.shieldActive = !b.shieldActive;
          b.shieldUntilMs = b.shieldActive ? now + this.shieldDurationSec * 1e3 : now - 1e3;
        }
      }
      this.broadcastLocalState();
      this.emitSnapshot();
    }
    relocatePlayerAndBase(publicX, publicY) {
      this.applyMapLayoutToEntities(publicX, publicY);
      this.rebuildShards();
      this.broadcastLocalState();
      this.emitSnapshot();
    }
    updatePrivacyOffset(offsetX, offsetY, enabled) {
      this.geo.setOffsetConfig({ offsetX, offsetY, enabled });
      const pub = this.geo.getPublicSqm();
      this.relocatePlayerAndBase(pub.x, pub.y);
    }
    simulateGeoShift(dxMeters, dyMeters) {
      this.geo.nudgeSimulatorMeters(dxMeters, dyMeters);
      const pub = this.geo.getPublicSqm();
      this.relocatePlayerAndBase(pub.x, pub.y);
    }
    stepDirection(dx, dy) {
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
    castTacticalSpell(slot) {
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
          this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 6333946, label: "Sem Mana!" });
          return;
        }
        this.localPlayer.mp -= cost;
        this.lastSpellMs[0] = now;
        const tx = this.targetSqm ? this.targetSqm.x : px + (this.localPlayer.facingX || 0) * 3;
        const ty = this.targetSqm ? this.targetSqm.y : py + (this.localPlayer.facingY || 1) * 3;
        this.emitCombatVisual({ type: "SHOT", fromX: px, fromY: py, toX: tx, toY: ty, colorHex: heroSpec.accentColorHex });
        this.emitCombatVisual({ type: "AOE_RING", fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: heroSpec.accentColorHex, radius: 1.9 });
        this.applyAoeDamage(tx, ty, 1, 38 + heroSpec.bonusDamage, spellLabel);
      } else if (slot === 1) {
        const cost = 30;
        if (this.localPlayer.mp < cost) {
          this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 6333946, label: "Sem Mana!" });
          return;
        }
        this.localPlayer.mp -= cost;
        this.lastSpellMs[1] = now;
        const fx = this.localPlayer.facingX || 0;
        const fy = this.localPlayer.facingY || 1;
        this.emitCombatVisual({
          type: "CONE_WAVE",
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
          this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 6333946, label: "Sem Mana!" });
          return;
        }
        this.localPlayer.mp -= cost;
        this.lastSpellMs[2] = now;
        this.localPlayer.hp = Math.min(this.localPlayer.maxHp, this.localPlayer.hp + 50);
        this.emitCombatVisual({ type: "AOE_RING", fromX: px, fromY: py, toX: px, toY: py, colorHex: 4906624, radius: 1.4 });
        this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 4906624, label: `${spellLabel} +50` });
      }
      this.broadcastLocalState();
      this.emitSnapshot();
    }
    damageCreature(c, dmg, colorHex) {
      c.hp = Math.max(0, c.hp - dmg);
      this.emitCombatVisual({ type: "HIT", fromX: c.sqmX, fromY: c.sqmY, toX: c.sqmX, toY: c.sqmY, colorHex, label: `-${dmg}` });
      if (c.hp <= 0) {
        c.respawnAtMs = Date.now() + 14e3;
        const item = this.fauna.rollLootForCreature(
          c,
          (tid, name, cat, wk, origin) => this.mesh.mintSignedItem(tid, name, cat, wk, origin)
        );
        const drop = {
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
    applyAoeDamage(cx, cy, radiusSqm, damage, tag) {
      const now = Date.now();
      for (const vp of this.virtualPeers.values()) {
        if (Math.abs(vp.sqmX - cx) <= radiusSqm && Math.abs(vp.sqmY - cy) <= radiusSqm) {
          vp.hp = Math.max(0, vp.hp - damage);
          this.emitCombatVisual({ type: "HIT", fromX: vp.sqmX, fromY: vp.sqmY, toX: vp.sqmX, toY: vp.sqmY, colorHex: 16347926, label: `-${damage}` });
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
          this.damageCreature(c, damage, 16347926);
        }
      }
      for (const b of this.bases.values()) {
        if (b.ownerId !== this.mesh.localNodeId && Math.abs(b.sqmX - cx) <= radiusSqm && Math.abs(b.sqmY - cy) <= radiusSqm) {
          const neighbors = this.getNeighborsInCell(b.cellId);
          const res = this.mesh.validateBaseDamageWithConsensus(b, damage, this.localPlayer, neighbors, now);
          if (res.approved) {
            b.hp = Math.max(0, b.hp - damage);
            this.emitCombatVisual({ type: "HIT", fromX: b.sqmX, fromY: b.sqmY, toX: b.sqmX, toY: b.sqmY, colorHex: 16486972, label: `${tag} -${damage}` });
            if (b.hp <= 0) this.bases.delete(b.id);
          }
        }
      }
    }
    applyConeDamage(px, py, fx, fy, damage) {
      const dirX = fx === 0 && fy === 0 ? 0 : Math.sign(fx);
      const dirY = fx === 0 && fy === 0 ? 1 : Math.sign(fy);
      const perpX = -dirY;
      const perpY = dirX;
      const hitTiles = /* @__PURE__ */ new Set();
      for (let step = 1; step <= 4; step++) {
        const hw = step <= 1 ? 0 : step <= 3 ? 1 : 2;
        for (let w = -hw; w <= hw; w++) {
          hitTiles.add(`${px + dirX * step + perpX * w},${py + dirY * step + perpY * w}`);
        }
      }
      for (const vp of this.virtualPeers.values()) {
        if (hitTiles.has(`${vp.sqmX},${vp.sqmY}`)) {
          vp.hp = Math.max(0, vp.hp - damage);
          this.emitCombatVisual({ type: "HIT", fromX: vp.sqmX, fromY: vp.sqmY, toX: vp.sqmX, toY: vp.sqmY, colorHex: 3718648, label: `-${damage}` });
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
          this.damageCreature(c, damage, 3718648);
        }
      }
    }
    handleSqmTap(tx, ty) {
      this.targetSqm = { x: tx, y: ty };
      for (const drop of this.worldDrops.values()) {
        if (drop.sqmX === tx && drop.sqmY === ty) {
          if (Math.hypot(this.localPlayer.sqmX - tx, this.localPlayer.sqmY - ty) <= 2) {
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
    startNextMoveStep() {
      if (this.moveQueue.length === 0) {
        this.isMoving = false;
        return;
      }
      const next = this.moveQueue.shift();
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
    selectWeapon(kind) {
      this.localPlayer.equippedWeapon = WEAPON_CATALOG[kind];
      this.broadcastLocalState();
      this.emitSnapshot();
    }
    cycleWeapon() {
      const order = ["ASSAULT_RIFLE", "TACTICAL_SHOTGUN", "SNIPER_RIFLE", "COMBAT_PISTOL"];
      const idx = order.indexOf(this.localPlayer.equippedWeapon.id);
      const next = order[(idx + 1) % order.length];
      this.selectWeapon(next);
      this.emitCombatVisual({
        type: "HIT",
        fromX: this.localPlayer.sqmX,
        fromY: this.localPlayer.sqmY,
        toX: this.localPlayer.sqmX,
        toY: this.localPlayer.sqmY,
        colorHex: WEAPON_CATALOG[next].colorHex,
        label: WEAPON_CATALOG[next].name
      });
      return next;
    }
    interactOrBuild() {
      const px = this.localPlayer.sqmX;
      const py = this.localPlayer.sqmY;
      let nearest = null;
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
    getCombatCooldowns(now = Date.now()) {
      const fireCd = Math.max(1, this.localPlayer.equippedWeapon.cooldownMs);
      const fireRatio = Math.max(0, Math.min(1, 1 - (now - this.lastShotMs) / fireCd));
      const spellRatios = [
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
    useMedkitOrEquipItem(uid) {
      const idx = this.inventory.findIndex((it) => it.uid === uid);
      if (idx < 0) return;
      const item = this.inventory[idx];
      if (item.category === "weapon" && item.weaponKind) {
        this.localPlayer.equippedWeapon = WEAPON_CATALOG[item.weaponKind];
      } else if (item.category === "medkit") {
        this.localPlayer.hp = Math.min(this.localPlayer.maxHp, this.localPlayer.hp + 45);
        this.inventory.splice(idx, 1);
        this.emitCombatVisual({
          type: "HIT",
          fromX: this.localPlayer.sqmX,
          fromY: this.localPlayer.sqmY,
          toX: this.localPlayer.sqmX,
          toY: this.localPlayer.sqmY,
          colorHex: 4906624,
          label: "+45 HP"
        });
      }
      this.emitSnapshot();
    }
    fireAtTargetOrFacing() {
      if (this.targetSqm) {
        this.fireAtSqm(this.targetSqm.x, this.targetSqm.y);
        return;
      }
      const tx = this.localPlayer.sqmX + (this.localPlayer.facingX || 0) * 4;
      const ty = this.localPlayer.sqmY + (this.localPlayer.facingY || 1) * 4;
      this.fireAtSqm(tx, ty);
    }
    fireAtSqm(tx, ty) {
      const now = Date.now();
      const wpn = this.localPlayer.equippedWeapon;
      const heroSpec = HERO_CATALOG[this.heroClass];
      const effectiveRange = wpn.rangeSqm + heroSpec.bonusRange;
      const effectiveDmg = wpn.damage + heroSpec.bonusDamage;
      if (now - this.lastShotMs < wpn.cooldownMs) return;
      const from = { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY };
      const dist = Math.hypot(tx - from.x, ty - from.y);
      if (dist > effectiveRange + 0.6) {
        this.emitCombatVisual({ type: "HIT", fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 16498468, label: "Fora de Alcance" });
        return;
      }
      const los = PathfindingAStar.traceLineOfSight(from, { x: tx, y: ty }, this.isOpaqueForLos);
      this.lastShotMs = now;
      this.localPlayer.facingX = Math.sign(tx - from.x);
      this.localPlayer.facingY = Math.sign(ty - from.y);
      const endSqm = los.clear ? { x: tx, y: ty } : los.blockedAt ?? { x: tx, y: ty };
      this.emitCombatVisual({ type: "SHOT", fromX: from.x, fromY: from.y, toX: endSqm.x, toY: endSqm.y, colorHex: wpn.colorHex });
      if (!los.clear) {
        this.emitCombatVisual({ type: "HIT", fromX: endSqm.x, fromY: endSqm.y, toX: endSqm.x, toY: endSqm.y, colorHex: 9741240, label: "LOS Bloqueada" });
        this.emitSnapshot();
        return;
      }
      const creature = this.fauna.findCreatureAt(tx, ty);
      if (creature) {
        this.damageCreature(creature, effectiveDmg, 16498468);
        this.broadcastLocalState();
        this.emitSnapshot();
        return;
      }
      const enemy = this.findOperatorAt(tx, ty);
      if (enemy && !enemy.isLocal) {
        enemy.hp = Math.max(0, enemy.hp - effectiveDmg);
        this.emitCombatVisual({ type: "HIT", fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 15680580, label: `-${effectiveDmg}` });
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
      const enemyBase = this.findEnemyBaseAt(tx, ty);
      if (enemyBase) {
        const neighbors = this.getNeighborsInCell(enemyBase.cellId);
        const res = this.mesh.validateBaseDamageWithConsensus(enemyBase, effectiveDmg, this.localPlayer, neighbors, now);
        if (res.approved) {
          enemyBase.hp = Math.max(0, enemyBase.hp - effectiveDmg);
          this.emitCombatVisual({ type: "HIT", fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 16347926, label: `Base -${effectiveDmg}` });
          if (enemyBase.hp <= 0) this.bases.delete(enemyBase.id);
        } else {
          this.emitCombatVisual({ type: "HIT", fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 3718648, label: res.reason });
        }
        this.broadcastLocalState();
        this.emitSnapshot();
      }
    }
    tryPickupDrop(dropId) {
      const drop = this.worldDrops.get(dropId);
      if (!drop) return;
      const neighbors = this.getNeighborsInCell(drop.cellId);
      const res = this.mesh.validateLootPickupWithConsensus(drop, neighbors, this.localPlayer.label);
      if (res.approved) {
        this.worldDrops.delete(dropId);
        this.inventory.push(drop.item);
        this.emitCombatVisual({ type: "HIT", fromX: drop.sqmX, fromY: drop.sqmY, toX: drop.sqmX, toY: drop.sqmY, colorHex: 4906624, label: `+${drop.item.name}` });
        this.saveGameProgress();
        this.broadcastLocalState();
      }
      this.emitSnapshot();
    }
    simulateLocalDeathAndDropLoot() {
      const px = this.localPlayer.sqmX;
      const py = this.localPlayer.sqmY;
      const droppedItems = [...this.inventory];
      this.inventory = [];
      const ringOffsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
      droppedItems.forEach((item, idx) => {
        const [dx, dy] = ringOffsets[idx % ringOffsets.length];
        const spot = this.findNearestWalkable(px + dx, py + dy);
        this.mesh.releaseConsumedUid(item.uid);
        const drop = {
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
      this.emitCombatVisual({ type: "PLAYER_DEATH", fromX: px, fromY: py, toX: px, toY: py, colorHex: 15680580, label: `Morte! ${droppedItems.length} itens` });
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
    dropLootForOperator(op) {
      const spec = op.equippedWeapon;
      const item = this.mesh.mintSignedItem(`wpn_${spec.id.toLowerCase()}`, spec.name, "weapon", spec.id, op.id);
      const drop = {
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
    spawnNearbyVirtualPeer() {
      const idx = this.virtualPeers.size + 1;
      const angle = idx * 1.45;
      const dist = 5 + idx % 3 * 3;
      const spot = this.findNearestWalkable(
        this.localPlayer.sqmX + Math.round(Math.cos(angle) * dist),
        this.localPlayer.sqmY + Math.round(Math.sin(angle) * dist)
      );
      const peerId = `peer-sim-${idx}`;
      const weapons = ["TACTICAL_SHOTGUN", "SNIPER_RIFLE", "ASSAULT_RIFLE"];
      const classes = ["BLADEMASTER", "WARDEN", "PALADIN", "ARCHMAGE"];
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
        cellId: "Q",
        lastUpdated: Date.now()
      });
      const baseSpot = this.findNearestWalkable(spot.x + 2, spot.y);
      const baseId = `base-core-${peerId}`;
      this.bases.set(baseId, {
        id: baseId,
        ownerId: peerId,
        kind: "core",
        sqmX: baseSpot.x,
        sqmY: baseSpot.y,
        cellId: "Q",
        hp: 320,
        maxHp: 320,
        shieldActive: false,
        shieldUntilMs: Date.now() - 1e3,
        vulnerabilityWindowSec: 20
      });
      this.rebuildShards();
      this.emitSnapshot();
    }
    clearVirtualPeers() {
      for (const peerId of this.virtualPeers.keys()) {
        for (const [bId, b] of this.bases.entries()) {
          if (b.ownerId === peerId) this.bases.delete(bId);
        }
      }
      this.virtualPeers.clear();
      this.rebuildShards();
      this.emitSnapshot();
    }
    mergeRemoteState() {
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
    rebuildShards() {
      const refs = [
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
    getNeighborsInCell(cellId) {
      const res = [];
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
    findOperatorAt(x, y) {
      for (const vp of this.virtualPeers.values()) {
        if (Math.abs(vp.sqmX - x) <= 1 && Math.abs(vp.sqmY - y) <= 1) return vp;
      }
      for (const rb of this.mesh.getRemoteBundles()) {
        if (Math.abs(rb.operator.sqmX - x) <= 1 && Math.abs(rb.operator.sqmY - y) <= 1) return rb.operator;
      }
      return null;
    }
    findEnemyBaseAt(x, y) {
      for (const b of this.bases.values()) {
        if (b.ownerId !== this.mesh.localNodeId && Math.abs(b.sqmX - x) <= 1 && Math.abs(b.sqmY - y) <= 1) return b;
      }
      return null;
    }
    broadcastLocalState() {
      const myBases = Array.from(this.bases.values()).filter((b) => b.ownerId === this.mesh.localNodeId);
      const myDrops = Array.from(this.worldDrops.values());
      const myCreatures = this.fauna.getAllCreatures();
      this.mesh.broadcastState(this.localPlayer, myBases, myDrops, myCreatures);
    }
    tick(dt) {
      if (!this.gameActive) {
        return { interpolatedPlayerPos: { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY } };
      }
      const now = Date.now();
      this.mpRegenAccum += dt;
      if (this.mpRegenAccum >= 1) {
        this.mpRegenAccum -= 1;
        if (this.localPlayer.mp < this.localPlayer.maxMp) {
          this.localPlayer.mp = Math.min(this.localPlayer.maxMp, this.localPlayer.mp + 7);
          this.emitSnapshot();
        }
      }
      this.saveAccum += dt;
      if (this.saveAccum >= 5) {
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
      this.enemyAiAccum += dt;
      if (this.enemyAiAccum >= 1.6) {
        this.enemyAiAccum = 0;
        this.stepHostileOperators();
      }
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
            if (c.attackMode === "ranged") {
              this.emitCombatVisual({ type: "SHOT", fromX: c.sqmX, fromY: c.sqmY, toX: this.localPlayer.sqmX, toY: this.localPlayer.sqmY, colorHex: c.accentHex });
            }
            this.emitCombatVisual({ type: "HIT", fromX: this.localPlayer.sqmX, fromY: this.localPlayer.sqmY, toX: this.localPlayer.sqmX, toY: this.localPlayer.sqmY, colorHex: 16281969, label: `-${c.damage}` });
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
    runAutomationSystems(now) {
      const px = this.localPlayer.sqmX;
      const py = this.localPlayer.sqmY;
      if (now - this.lastAutoLootMs >= 420) {
        for (const drop of this.worldDrops.values()) {
          if (Math.hypot(px - drop.sqmX, py - drop.sqmY) <= 1.95) {
            this.lastAutoLootMs = now;
            this.tryPickupDrop(drop.dropId);
            break;
          }
        }
      }
      if (this.localPlayer.hp <= this.localPlayer.maxHp * 0.68 && now - this.lastAutoHealMs >= 1800) {
        if (this.localPlayer.mp >= 20) {
          this.lastAutoHealMs = now;
          this.castTacticalSpell(2);
        } else {
          const medkit = this.inventory.find((it) => it.category === "medkit");
          if (medkit) {
            this.lastAutoHealMs = now;
            this.useMedkitOrEquipItem(medkit.uid);
          }
        }
      }
      const wpn = this.localPlayer.equippedWeapon;
      const effectiveRange = wpn.rangeSqm + HERO_CATALOG[this.heroClass].bonusRange;
      if (now - this.lastShotMs >= wpn.cooldownMs) {
        let bestTarget = null;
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
    stepHostileOperators() {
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
            this.emitCombatVisual({ type: "SHOT", fromX: vp.sqmX, fromY: vp.sqmY, toX: px, toY: py, colorHex: 15680580 });
            this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 16281969, label: `-${dmg}` });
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
    getAllOperators() {
      const list = [this.localPlayer];
      for (const vp of this.virtualPeers.values()) list.push(vp);
      for (const rb of this.mesh.getRemoteBundles()) list.push(rb.operator);
      return list;
    }
    getBases() {
      return Array.from(this.bases.values());
    }
    getDrops() {
      return Array.from(this.worldDrops.values());
    }
    getCells() {
      return this.cells;
    }
    getTargetSqm() {
      return this.targetSqm;
    }
    buildSnapshot() {
      const now = Date.now();
      const core = this.localBaseId ? this.bases.get(this.localBaseId) : null;
      const shieldRemainingSec = core && core.shieldActive ? Math.max(0, Math.ceil((core.shieldUntilMs - now) / 1e3)) : 0;
      const vulnerabilityRemainingSec = core && !core.shieldActive ? Math.max(0, core.vulnerabilityWindowSec) : 0;
      const losClear = this.targetSqm ? PathfindingAStar.traceLineOfSight({ x: this.localPlayer.sqmX, y: this.localPlayer.sqmY }, this.targetSqm, this.isOpaqueForLos).clear : true;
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
    emitSnapshot() {
      const snap = this.buildSnapshot();
      for (const cb of this.onSnapshotListeners) cb(snap);
    }
    emitCombatVisual(ev) {
      for (const cb of this.onCombatVisualListeners) cb(ev);
    }
    dispose() {
      this.mesh.dispose();
    }
  };

  // app/src/main/ts/ui/HudController.ts
  var CD_CIRCUMFERENCE = 132;
  var HudController = class {
    constructor(world, renderer) {
      __publicField(this, "world");
      __publicField(this, "renderer");
      __publicField(this, "joyTimer", null);
      __publicField(this, "joyDirX", 0);
      __publicField(this, "joyDirY", 0);
      __publicField(this, "activePointerId", null);
      __publicField(this, "cooldownTimer", null);
      __publicField(this, "drawerOpen", false);
      __publicField(this, "activeDrawerTab", "bag");
      __publicField(this, "selectedHero", "PALADIN");
      __publicField(this, "inGame", false);
      this.world = world;
      this.renderer = renderer;
      this.bindStartAndHeroScreens();
      this.bindStarPadJoystick();
      this.bindStarPadTips();
      this.bindSystemControls();
      this.bindKeyboardControls();
      this.startCooldownLoop();
      this.refreshSavedGameMeta();
      this.renderHeroTutorial(this.selectedHero);
      this.world.onSnapshot((snap) => this.render(snap));
    }
    setScreen(screen) {
      this.inGame = screen === "game";
      document.getElementById("screen-start")?.classList.toggle("active", screen === "start");
      document.getElementById("screen-hero-select")?.classList.toggle("active", screen === "hero");
      document.getElementById("hud-root")?.classList.toggle("hud-hidden", screen !== "game");
      if (screen === "start") {
        this.world.setGameActive(false);
        this.refreshSavedGameMeta();
      }
    }
    refreshSavedGameMeta() {
      const loadBtn = document.getElementById("btn-start-load");
      const metaEl = document.getElementById("load-save-meta");
      const saved = this.world.getSavedGameSummary();
      if (!loadBtn || !metaEl) return;
      if (saved) {
        const hero = HERO_CATALOG[saved.heroClass];
        loadBtn.disabled = false;
        metaEl.textContent = `${hero.name} \xB7 ${saved.biomeLabel} \xB7 ${saved.hp} HP`;
      } else {
        loadBtn.disabled = true;
        metaEl.textContent = "Nenhum progresso salvo";
      }
    }
    renderHeroTutorial(heroId) {
      this.selectedHero = heroId;
      const spec = HERO_CATALOG[heroId];
      document.querySelectorAll("[data-hero]").forEach((card) => {
        card.classList.toggle("active", card.dataset.hero === heroId);
      });
      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      };
      setTxt("tut-hero-faction", spec.faction);
      setTxt("tut-hero-name", spec.name);
      setTxt("tut-hero-role", `${spec.role} \xB7 ${spec.maxHp} HP / ${spec.maxMp} MP`);
      const stepsEl = document.getElementById("tut-steps-list");
      if (stepsEl) {
        stepsEl.innerHTML = spec.tutorialSteps.map((s) => `<li>${s}</li>`).join("");
      }
    }
    bindStartAndHeroScreens() {
      document.getElementById("btn-start-new")?.addEventListener("click", () => {
        this.setScreen("hero");
      });
      document.getElementById("btn-start-load")?.addEventListener("click", () => {
        if (this.world.loadSavedGame()) {
          this.setScreen("game");
          this.renderer.resetCameraToPlayer();
        }
      });
      document.getElementById("btn-hero-back")?.addEventListener("click", () => {
        this.setScreen("start");
      });
      document.querySelectorAll("[data-hero]").forEach((card) => {
        card.addEventListener("click", () => {
          const heroId = card.dataset.hero;
          if (heroId) this.renderHeroTutorial(heroId);
        });
      });
      document.getElementById("btn-hero-confirm")?.addEventListener("click", () => {
        this.world.startNewGame(this.selectedHero);
        this.setScreen("game");
        this.renderer.resetCameraToPlayer();
      });
      document.getElementById("btn-return-start")?.addEventListener("click", () => {
        this.drawerOpen = false;
        this.updateDrawerVisibility();
        this.world.saveGameProgress();
        this.setScreen("start");
      });
    }
    /**
     * Central 8-direction continuous touch/drag joystick inside #star-pad.
     * Quantizes screen angle into 8 isometric SQM directions so N/NE/E/SE/S/SW/W/NW move seamlessly.
     */
    bindStarPadJoystick() {
      const core = document.getElementById("star-core");
      const nub = document.getElementById("star-nub");
      if (!core || !nub) return;
      const updateFromPointer = (clientX, clientY) => {
        const rect = core.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        const maxPull = rect.width * 0.36;
        if (dist < 6) {
          nub.style.transform = "translate(-50%, -50%)";
          this.joyDirX = 0;
          this.joyDirY = 0;
          return;
        }
        const clamped = Math.min(dist, maxPull);
        const nx = dx / dist;
        const ny = dy / dist;
        nub.style.transform = `translate(calc(-50% + ${(nx * clamped).toFixed(1)}px), calc(-50% + ${(ny * clamped).toFixed(1)}px))`;
        const snappedAngle = Math.round(Math.atan2(ny, nx) / (Math.PI / 4)) * (Math.PI / 4);
        const sx = Math.round(Math.cos(snappedAngle));
        const sy = Math.round(Math.sin(snappedAngle));
        const nextWorldX = Math.sign(sx + sy);
        const nextWorldY = Math.sign(sy - sx);
        if (nextWorldX !== this.joyDirX || nextWorldY !== this.joyDirY) {
          this.joyDirX = nextWorldX;
          this.joyDirY = nextWorldY;
          if (this.joyDirX !== 0 || this.joyDirY !== 0) {
            this.world.stepDirection(this.joyDirX, this.joyDirY);
          }
        }
      };
      const startTimer = () => {
        this.stopJoystickLoop();
        this.joyTimer = window.setInterval(() => {
          if (this.joyDirX !== 0 || this.joyDirY !== 0) {
            this.world.stepDirection(this.joyDirX, this.joyDirY);
          }
        }, 175);
      };
      const resetJoystick = () => {
        this.activePointerId = null;
        this.joyDirX = 0;
        this.joyDirY = 0;
        this.stopJoystickLoop();
        core.classList.remove("dragging");
        nub.style.transform = "translate(-50%, -50%)";
      };
      core.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.activePointerId = e.pointerId;
        try {
          core.setPointerCapture(e.pointerId);
        } catch {
        }
        core.classList.add("dragging");
        updateFromPointer(e.clientX, e.clientY);
        startTimer();
      });
      core.addEventListener("pointermove", (e) => {
        if (this.activePointerId !== e.pointerId) return;
        e.preventDefault();
        updateFromPointer(e.clientX, e.clientY);
      });
      core.addEventListener("pointerup", (e) => {
        if (this.activePointerId === e.pointerId) resetJoystick();
      });
      core.addEventListener("pointercancel", resetJoystick);
    }
    stopJoystickLoop() {
      if (this.joyTimer !== null) {
        clearInterval(this.joyTimer);
        this.joyTimer = null;
      }
    }
    bindStarPadTips() {
      document.getElementById("btn-auto-toggle")?.addEventListener("click", () => this.world.toggleAutoMode());
      document.getElementById("star-btn-attack")?.addEventListener("click", () => this.world.fireAtTargetOrFacing());
      document.getElementById("star-btn-spell-0")?.addEventListener("click", () => this.world.castTacticalSpell(0));
      document.getElementById("star-btn-spell-1")?.addEventListener("click", () => this.world.castTacticalSpell(1));
      document.getElementById("star-btn-spell-2")?.addEventListener("click", () => this.world.castTacticalSpell(2));
      document.getElementById("star-btn-interact")?.addEventListener("click", () => this.world.interactOrBuild());
      document.getElementById("star-btn-weapon")?.addEventListener("click", () => this.world.cycleWeapon());
      document.getElementById("btn-toggle-shield")?.addEventListener("click", () => this.world.toggleBaseVulnerabilityForTest());
      document.getElementById("btn-sim-death")?.addEventListener("click", () => this.world.simulateLocalDeathAndDropLoot());
    }
    startCooldownLoop() {
      this.cooldownTimer = window.setInterval(() => {
        if (!this.inGame) return;
        const cds = this.world.getCombatCooldowns();
        this.applyCooldownRing("star-btn-attack", "cd-ring-attack", cds.fireRatio);
        this.applyCooldownRing("star-btn-spell-0", "cd-ring-0", cds.spellRatios[0]);
        this.applyCooldownRing("star-btn-spell-1", "cd-ring-1", cds.spellRatios[1]);
        this.applyCooldownRing("star-btn-spell-2", "cd-ring-2", cds.spellRatios[2]);
        const interactBtn = document.getElementById("star-btn-interact");
        const interactLbl = document.getElementById("lbl-interact");
        if (interactBtn && interactLbl) {
          interactBtn.classList.toggle("loot-ready", cds.nearbyDrop);
          interactLbl.textContent = cds.nearbyDrop ? "Coletar" : "Muro";
        }
      }, 50);
    }
    applyCooldownRing(btnId, ringId, ratio) {
      const btn = document.getElementById(btnId);
      const ring = document.getElementById(ringId);
      if (!btn || !ring) return;
      btn.classList.toggle("cooling", ratio > 0.02);
      ring.style.strokeDashoffset = (CD_CIRCUMFERENCE * (1 - ratio)).toFixed(1);
    }
    bindKeyboardControls() {
      window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement || !this.inGame) return;
        switch (e.key) {
          case "w":
          case "W":
          case "ArrowUp":
            this.world.stepDirection(-1, -1);
            break;
          case "s":
          case "S":
          case "ArrowDown":
            this.world.stepDirection(1, 1);
            break;
          case "a":
          case "A":
          case "ArrowLeft":
            this.world.stepDirection(-1, 1);
            break;
          case "d":
          case "D":
          case "ArrowRight":
            this.world.stepDirection(1, -1);
            break;
          case "1":
            this.world.castTacticalSpell(0);
            break;
          case "2":
            this.world.castTacticalSpell(1);
            break;
          case "3":
            this.world.castTacticalSpell(2);
            break;
          case "e":
          case "E":
            this.world.interactOrBuild();
            break;
          case "q":
          case "Q":
            this.world.cycleWeapon();
            break;
          case " ":
            e.preventDefault();
            this.world.fireAtTargetOrFacing();
            break;
        }
      });
    }
    bindSystemControls() {
      document.getElementById("btn-cam-reset")?.addEventListener("click", () => this.renderer.resetCameraToPlayer());
      document.getElementById("btn-zoom-in")?.addEventListener("click", () => this.renderer.zoomBy(0.84));
      document.getElementById("btn-zoom-out")?.addEventListener("click", () => this.renderer.zoomBy(1.18));
      document.getElementById("btn-menu-toggle")?.addEventListener("click", () => {
        this.drawerOpen = !this.drawerOpen;
        this.updateDrawerVisibility();
      });
      document.getElementById("btn-close-drawer")?.addEventListener("click", () => {
        this.drawerOpen = false;
        this.updateDrawerVisibility();
      });
      const tabs = [
        { btnId: "tab-bag", tab: "bag" },
        { btnId: "tab-geo", tab: "geo" },
        { btnId: "tab-shard", tab: "shard" }
      ];
      for (const t of tabs) {
        document.getElementById(t.btnId)?.addEventListener("click", () => {
          this.activeDrawerTab = t.tab;
          this.drawerOpen = true;
          this.updateDrawerVisibility();
        });
      }
      document.getElementById("btn-geo-gps")?.addEventListener("click", () => void this.world.bootstrapGeoLocation());
      document.getElementById("btn-scale-15")?.addEventListener("click", () => void this.world.setSqmScale(1.5));
      document.getElementById("btn-scale-20")?.addEventListener("click", () => void this.world.setSqmScale(2));
      document.querySelectorAll("[data-biome-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const biome = btn.dataset.biomePreset;
          if (biome) void this.world.selectRegionalPreset(biome);
        });
      });
      document.getElementById("btn-apply-offset")?.addEventListener("click", () => {
        const ox = Number(document.getElementById("input-offset-x")?.value ?? 12);
        const oy = Number(document.getElementById("input-offset-y")?.value ?? -10);
        const enabled = document.getElementById("input-offset-enabled")?.checked ?? true;
        this.world.updatePrivacyOffset(ox, oy, enabled);
      });
      document.getElementById("btn-spawn-peer")?.addEventListener("click", () => this.world.spawnNearbyVirtualPeer());
      document.getElementById("btn-clear-peers")?.addEventListener("click", () => this.world.clearVirtualPeers());
    }
    updateDrawerVisibility() {
      const drawer = document.getElementById("tactical-drawer");
      if (!drawer) return;
      drawer.classList.toggle("open", this.drawerOpen);
      ["geo", "shard", "bag"].forEach((name) => {
        const panel = document.getElementById(`panel-${name}`);
        const btn = document.getElementById(`tab-${name}`);
        panel?.classList.toggle("active", this.activeDrawerTab === name);
        btn?.classList.toggle("active", this.activeDrawerTab === name);
      });
    }
    render(snap) {
      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      };
      const p = snap.localPlayer;
      setTxt("hud-op-name", p.label.split(" ")[0]);
      setTxt("hud-hp-text", `${p.hp}/${p.maxHp}`);
      setTxt("hud-mp-text", `${p.mp}/${p.maxMp}`);
      const hpFill = document.getElementById("hud-hp-fill");
      if (hpFill) hpFill.style.width = `${Math.max(0, p.hp / p.maxHp * 100)}%`;
      const mpFill = document.getElementById("hud-mp-fill");
      if (mpFill) mpFill.style.width = `${Math.max(0, p.mp / p.maxMp * 100)}%`;
      const portraitEl = document.getElementById("hud-hero-portrait");
      if (portraitEl) {
        const primaryHex = `#${snap.heroSpec.primaryColorHex.toString(16).padStart(6, "0")}`;
        const accentHex = `#${snap.heroSpec.accentColorHex.toString(16).padStart(6, "0")}`;
        portraitEl.innerHTML = `
        <svg viewBox="0 0 40 40" width="36" height="36">
          <circle cx="20" cy="20" r="18" fill="#131926" stroke="${accentHex}" stroke-width="2" />
          <circle cx="20" cy="15" r="6.5" fill="#fde68a" />
          <path d="M9 34c2-6.5 6.5-9.5 11-9.5s9 3 11 9.5" fill="${primaryHex}" />
        </svg>
        <span class="live-dot"></span>`;
      }
      const autoBtn = document.getElementById("btn-auto-toggle");
      if (autoBtn) autoBtn.classList.toggle("active", snap.autoEnabled);
      setTxt("lbl-spell-0", snap.heroSpec.spellNames[0].split(" ")[0]);
      setTxt("lbl-spell-1", snap.heroSpec.spellNames[1].split(" ")[0]);
      setTxt("lbl-spell-2", snap.heroSpec.spellNames[2].split(" ")[0]);
      setTxt("lbl-weapon", p.equippedWeapon.name.split(" ")[0]);
      setTxt("hud-biome-badge", snap.geoProfile.regionLabel.split("/")[0].trim());
      setTxt("hud-public-sqm", `SQM (${snap.publicSqm.x}, ${snap.publicSqm.y})`);
      setTxt("hud-shard-badge", snap.localCell ? `Cell ${snap.localCell.cellId} \xB7 R=${snap.localCell.radiusSqm}m` : "Macro Q");
      setTxt("hud-peer-count", `N\xF3s: ${snap.peerCount + 1} \xB7 Fauna: ${snap.creatures.length}`);
      const shieldEl = document.getElementById("hud-shield-status");
      if (shieldEl) {
        if (snap.shieldRemainingSec > 0) {
          shieldEl.textContent = `${snap.shieldRemainingSec}s`;
          shieldEl.className = "chip chip-shield";
        } else {
          shieldEl.textContent = "Vuln";
          shieldEl.className = "chip chip-vuln";
        }
      }
      setTxt("hud-active-weapon", `${p.equippedWeapon.name} (${p.equippedWeapon.rangeSqm + snap.heroSpec.bonusRange} SQM)`);
      setTxt("geo-raw-coords", `${snap.geoRaw.lat.toFixed(4)}, ${snap.geoRaw.lng.toFixed(4)}`);
      setTxt("geo-osm-stats", `${snap.geoProfile.regionLabel} \xB7 ${snap.geoProfile.roadCount} vias, ${snap.geoProfile.buildingCount} pr\xE9dios`);
      document.getElementById("btn-scale-15")?.classList.toggle("active", snap.sqmMeters <= 1.6);
      document.getElementById("btn-scale-20")?.classList.toggle("active", snap.sqmMeters > 1.6);
      const shardList = document.getElementById("shard-cell-list");
      if (shardList) {
        shardList.innerHTML = snap.allCells.slice(0, 6).map((c) => `
          <div class="mini-row">
            <span><strong>${c.cellId}</strong> (${c.bounds.maxX - c.bounds.minX} SQM)</span>
            <span>Auth: <code>${(c.authorityNodeId ?? "-").slice(0, 9)}</code></span>
          </div>`).join("");
      }
      const logList = document.getElementById("consensus-log-list");
      if (logList) {
        logList.innerHTML = snap.consensusLogs.length === 0 ? '<div class="mini-row muted">Sem eventos de consenso ainda.</div>' : snap.consensusLogs.slice(0, 5).map((l) => `<div class="mini-row ${l.approved ? "ok" : "warn"}"><span>${l.summary}</span></div>`).join("");
      }
      const invEl = document.getElementById("inventory-list");
      if (invEl) {
        invEl.innerHTML = snap.inventory.length === 0 ? '<div class="mini-row muted">Mochila vazia</div>' : snap.inventory.map((it) => `
              <button class="inv-item-btn" data-use-uid="${it.uid}">
                <span>${it.name}</span>
                <code>#${it.signatureHash.slice(0, 6)}</code>
              </button>`).join("");
        invEl.querySelectorAll("[data-use-uid]").forEach((b) => {
          b.addEventListener("click", () => {
            if (b.dataset.useUid) this.world.useMedkitOrEquipItem(b.dataset.useUid);
          });
        });
      }
      const dropsEl = document.getElementById("world-drops-list");
      if (dropsEl) {
        dropsEl.innerHTML = snap.worldDrops.slice(0, 6).map((d) => `
          <button class="inv-item-btn drop" data-pickup-id="${d.dropId}">
            <span>${d.item.name} (${d.sqmX}, ${d.sqmY})</span>
            <span>Coletar</span>
          </button>`).join("");
        dropsEl.querySelectorAll("[data-pickup-id]").forEach((b) => {
          b.addEventListener("click", () => {
            if (b.dataset.pickupId) this.world.tryPickupDrop(b.dataset.pickupId);
          });
        });
      }
    }
    dispose() {
      this.stopJoystickLoop();
      if (this.cooldownTimer !== null) {
        clearInterval(this.cooldownTimer);
        this.cooldownTimer = null;
      }
    }
  };

  // app/src/main/ts/main.ts
  function bootstrap() {
    const canvasRoot = document.getElementById("canvas-root");
    const floatingLayer = document.getElementById("floating-layer");
    if (!canvasRoot || !floatingLayer) return;
    const world = new TacticalGameWorld();
    const renderer = new IsometricRenderer(canvasRoot, floatingLayer, world);
    new HudController(world, renderer);
    void world.bootstrapGeoLocation();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
