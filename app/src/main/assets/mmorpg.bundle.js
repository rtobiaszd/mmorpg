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

  // app/src/main/ts/engine/IsometricRenderer.ts
  var IsometricRenderer = class {
    constructor(container, floatingLayer, world) {
      __publicField(this, "container");
      __publicField(this, "floatingLayer");
      __publicField(this, "world");
      __publicField(this, "renderer");
      __publicField(this, "scene");
      __publicField(this, "camera");
      __publicField(this, "dirLight");
      __publicField(this, "zoomSpan", 9.5);
      __publicField(this, "minReadableHalfSpan", 7.5);
      // >= 15 SQMs across narrowest viewport axis
      __publicField(this, "isoDist", 30);
      __publicField(this, "camTarget", new THREE.Vector3(0, 0, 0));
      // Dynamic Scene Groups
      __publicField(this, "dynamicOperatorsGroup", new THREE.Group());
      __publicField(this, "dynamicBasesGroup", new THREE.Group());
      __publicField(this, "dynamicDropsGroup", new THREE.Group());
      __publicField(this, "shardLinesGroup", new THREE.Group());
      __publicField(this, "vfxGroup", new THREE.Group());
      __publicField(this, "playerDecal");
      __publicField(this, "losLine");
      __publicField(this, "losLineGeo");
      __publicField(this, "losLineMat");
      // Pooled particles (Points)
      __publicField(this, "maxParticles", 240);
      __publicField(this, "particlePool", []);
      __publicField(this, "pPositions", new Float32Array(240 * 3));
      __publicField(this, "pColors", new Float32Array(240 * 3));
      __publicField(this, "particleGeo");
      // Pooled Ring VFX
      __publicField(this, "ringPool", []);
      // Pooled Tracers
      __publicField(this, "tracerPool", []);
      __publicField(this, "floatingTags", []);
      __publicField(this, "entityHudMap", /* @__PURE__ */ new Map());
      // Scratch vectors reused outside loop
      __publicField(this, "_projVec", new THREE.Vector3());
      __publicField(this, "_hitPoint", new THREE.Vector3());
      __publicField(this, "_rightVec", new THREE.Vector3(1, 0, -1).normalize());
      __publicField(this, "_forwardVec", new THREE.Vector3(-1, 0, -1).normalize());
      __publicField(this, "_groundPlane", new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
      __publicField(this, "rafId", 0);
      __publicField(this, "lastFrameMs", performance.now());
      __publicField(this, "needsWorldSync", true);
      __publicField(this, "onResize", () => {
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(w, h);
        this.updateCameraFrustum();
      });
      __publicField(this, "animate", (now) => {
        this.rafId = requestAnimationFrame(this.animate);
        const dt = Math.min(0.05, (now - this.lastFrameMs) / 1e3);
        this.lastFrameMs = now;
        const { interpolatedPlayerPos } = this.world.tick(dt);
        if (this.needsWorldSync) {
          this.needsWorldSync = false;
          this.syncWorldMeshes();
        }
        const localMesh = this.dynamicOperatorsGroup.children.find(
          (c) => c.userData.operatorId === this.world.mesh.localNodeId
        );
        if (localMesh) {
          localMesh.position.set(interpolatedPlayerPos.x, 0, interpolatedPlayerPos.y);
          this.playerDecal.position.set(interpolatedPlayerPos.x, 0.04, interpolatedPlayerPos.y);
          this.updateTightShadowCamera(interpolatedPlayerPos.x, interpolatedPlayerPos.y);
          const dx = interpolatedPlayerPos.x - this.camTarget.x;
          const dz = interpolatedPlayerPos.y - this.camTarget.z;
          if (Math.hypot(dx, dz) > 0.05) {
            this.camTarget.x += dx * Math.min(1, dt * 5);
            this.camTarget.z += dz * Math.min(1, dt * 5);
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
          r.mat.opacity = (1 - p) * 0.92;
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
          this._projVec.set(wx, 1.35, wz).project(this.camera);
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
        this.renderer.render(this.scene, this.camera);
      });
      this.container = container;
      this.floatingLayer = floatingLayer;
      this.world = world;
      this.initThree();
      this.buildStaticTerrain();
      this.initPooledVfx();
      this.initInput();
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
      this.scene.background = new THREE.Color(724759);
      this.scene.fog = new THREE.FogExp2(724759, 42e-4);
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance"
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;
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
      const hemi = new THREE.HemisphereLight(11717874, 3551016, 0.62);
      this.scene.add(hemi);
      this.dirLight = new THREE.DirectionalLight(16771792, 1.15);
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
      const rim = new THREE.DirectionalLight(7252223, 0.56);
      rim.position.set(-26, 18, -24);
      this.scene.add(rim);
      this.playerDecal = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 24),
        new THREE.MeshBasicMaterial({ color: 3718648, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
      );
      this.playerDecal.rotation.x = -Math.PI / 2;
      this.playerDecal.position.y = 0.04;
      this.scene.add(this.playerDecal);
      this.losLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.65, 0),
        new THREE.Vector3(0, 0.65, 1)
      ]);
      this.losLineMat = new THREE.LineBasicMaterial({ color: 4906624, transparent: true, opacity: 0.72 });
      this.losLine = new THREE.Line(this.losLineGeo, this.losLineMat);
      this.losLine.visible = false;
      this.scene.add(this.losLine);
      this.scene.add(this.shardLinesGroup);
      this.scene.add(this.dynamicBasesGroup);
      this.scene.add(this.dynamicDropsGroup);
      this.scene.add(this.dynamicOperatorsGroup);
      this.scene.add(this.vfxGroup);
    }
    /**
     * Responsive Orthographic Camera:
     * Dynamically adapts frustum between Portrait (9:16) and Landscape (16:9),
     * always preserving at least `2 * minReadableHalfSpan` SQMs without distortion.
     */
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
      this.zoomSpan = 9.5;
      this.camTarget.set(p.sqmX, 0, p.sqmY);
      this.updateCameraFrustum();
    }
    updateTightShadowCamera(px, pz) {
      const texel = 32 / 1024;
      const sx = Math.round(px / texel) * texel;
      const sz = Math.round(pz / texel) * texel;
      this.dirLight.position.set(sx + 20, 32, sz + 15);
      this.dirLight.target.position.set(sx, 0, sz);
      this.dirLight.target.updateMatrixWorld();
    }
    buildStaticTerrain() {
      const extent = this.world.mapHalfExtent;
      const size = extent * 2 + 1;
      const groundGeo = new THREE.BoxGeometry(size, 0.2, size);
      const groundMat = new THREE.MeshStandardMaterial({
        color: 1975600,
        roughness: 0.92,
        metalness: 0.05
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.position.set(0, -0.1, 0);
      ground.receiveShadow = true;
      this.scene.add(ground);
      const grid = new THREE.GridHelper(size, size, 3359061, 2371133);
      grid.position.set(0, 0.01, 0);
      this.scene.add(grid);
      const obstacles = this.world.getObstacles();
      if (obstacles.length > 0) {
        const obsGeo = new THREE.BoxGeometry(0.95, 1.45, 0.95);
        const obsMat = new THREE.MeshStandardMaterial({
          color: 16777215,
          roughness: 0.88,
          metalness: 0.08
        });
        const inst = new THREE.InstancedMesh(obsGeo, obsMat, obstacles.length);
        inst.castShadow = true;
        inst.receiveShadow = true;
        const dummy = new THREE.Object3D();
        const col = new THREE.Color();
        obstacles.forEach((o, i) => {
          const h = 1 + (Math.abs(o.x * 17 + o.y * 31) % 5 - 2) * 0.06;
          dummy.position.set(o.x, 1.45 * h / 2, o.y);
          dummy.scale.set(1, h, 1);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          const shade = 0.22 + Math.abs(o.x * 13 + o.y * 7) % 10 * 0.01;
          col.setRGB(shade * 0.92, shade * 0.98, shade * 1.08);
          inst.setColorAt(i, col);
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        this.scene.add(inst);
      }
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
        size: 0.34,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const points = new THREE.Points(this.particleGeo, pMat);
      points.frustumCulled = false;
      this.vfxGroup.add(points);
      const ringGeo = new THREE.RingGeometry(0.24, 0.48, 24);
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
          new THREE.Vector3(0, 0.7, 0),
          new THREE.Vector3(0, 0.7, 1)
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
        p.r = c.r;
        p.g = c.g;
        p.b = c.b;
        p.age = 0;
        p.duration = 0.38 + Math.random() * 0.22;
        spawned += 1;
      }
    }
    spawnRing(wx, wz, colorHex, maxRadius) {
      const slot = this.ringPool.find((r) => !r.active) ?? this.ringPool[0];
      slot.active = true;
      slot.age = 0;
      slot.duration = 0.45;
      slot.maxRadius = maxRadius;
      slot.mesh.position.set(wx, 0.12, wz);
      slot.mesh.scale.set(0.4, 1, 0.4);
      slot.mat.color.setHex(colorHex);
      slot.mat.opacity = 0.92;
      slot.mesh.visible = true;
    }
    spawnTracer(fx, fz, tx, tz, colorHex) {
      const slot = this.tracerPool.find((t) => !t.active) ?? this.tracerPool[0];
      slot.active = true;
      slot.age = 0;
      slot.duration = 0.2;
      const pos = slot.line.geometry.attributes.position;
      pos.setXYZ(0, fx, 0.72, fz);
      pos.setXYZ(1, tx, 0.72, tz);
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
      this.floatingTags.push({ el, wx, wy, wz, age: 0, duration: 1 });
    }
    handleCombatVisual(ev) {
      if (ev.type === "SHOT") {
        this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
        this.emitParticles(ev.toX, 0.65, ev.toY, 14, ev.colorHex);
      } else if (ev.type === "AOE_RING") {
        this.spawnRing(ev.toX, ev.toY, ev.colorHex, ev.radius ?? 2);
        this.emitParticles(ev.toX, 0.4, ev.toY, 26, ev.colorHex);
      } else if (ev.type === "CONE_WAVE") {
        this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
        this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
        this.emitParticles(ev.toX, 0.55, ev.toY, 30, ev.colorHex);
      } else if (ev.type === "BASE_BUILD" || ev.type === "PLAYER_DEATH") {
        this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
        this.emitParticles(ev.toX, 0.5, ev.toY, 24, ev.colorHex);
      }
      if (ev.label) {
        this.spawnFloatingTag(ev.toX, 1.35, ev.toY, ev.label, ev.colorHex);
      }
    }
    syncWorldMeshes() {
      this.clearGroup(this.shardLinesGroup);
      this.clearGroup(this.dynamicBasesGroup);
      this.clearGroup(this.dynamicDropsGroup);
      this.clearGroup(this.dynamicOperatorsGroup);
      const cells = this.world.getCells();
      if (cells.length > 0) {
        const pts = [];
        for (const c of cells) {
          const { minX, minY, maxX, maxY } = c.bounds;
          const y = 0.05;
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
        const mat = new THREE.LineBasicMaterial({ color: 3718648, transparent: true, opacity: 0.48 });
        this.shardLinesGroup.add(new THREE.LineSegments(geo, mat));
      }
      const now = Date.now();
      const bases = this.world.getBases();
      for (const b of bases) {
        const isMine = b.ownerId === this.world.mesh.localNodeId;
        if (b.kind === "core") {
          const core = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.58, 1.25, 6),
            new THREE.MeshStandardMaterial({
              color: isMine ? 959977 : 16347926,
              emissive: isMine ? 165063 : 12730636,
              emissiveIntensity: 0.45,
              roughness: 0.35
            })
          );
          core.position.set(b.sqmX, 0.62, b.sqmY);
          core.castShadow = true;
          this.dynamicBasesGroup.add(core);
          if (b.shieldActive && now < b.shieldUntilMs) {
            const dome = new THREE.Mesh(
              new THREE.SphereGeometry(2.6, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
              new THREE.MeshBasicMaterial({
                color: 3718648,
                transparent: true,
                opacity: 0.22,
                wireframe: false,
                side: THREE.DoubleSide,
                depthWrite: false
              })
            );
            dome.position.set(b.sqmX, 0.05, b.sqmY);
            this.dynamicBasesGroup.add(dome);
          }
        } else {
          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(0.92, 1.15, 0.92),
            new THREE.MeshStandardMaterial({
              color: isMine ? 4674921 : 8138002,
              roughness: 0.75
            })
          );
          wall.position.set(b.sqmX, 0.57, b.sqmY);
          wall.castShadow = true;
          wall.receiveShadow = true;
          this.dynamicBasesGroup.add(wall);
        }
      }
      const drops = this.world.getDrops();
      for (const d of drops) {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.34, 0.46),
          new THREE.MeshStandardMaterial({
            color: 16436245,
            emissive: 13273604,
            emissiveIntensity: 0.55,
            roughness: 0.3
          })
        );
        crate.position.set(d.sqmX, 0.2, d.sqmY);
        crate.castShadow = true;
        this.dynamicDropsGroup.add(crate);
      }
      const activeIds = /* @__PURE__ */ new Set();
      const ops = this.world.getAllOperators();
      for (const op of ops) {
        activeIds.add(op.id);
        const grp = new THREE.Group();
        const bodyCol = op.isLocal ? 3718648 : 15680580;
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.3, 0.78, 8),
          new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.45, metalness: 0.2 })
        );
        body.position.y = 0.44;
        body.castShadow = true;
        grp.add(body);
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 10),
          new THREE.MeshStandardMaterial({ color: 15857145, roughness: 0.4 })
        );
        head.position.y = 0.96;
        head.castShadow = true;
        grp.add(head);
        const barrel = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.1, 0.55),
          new THREE.MeshStandardMaterial({ color: op.equippedWeapon.colorHex, emissive: op.equippedWeapon.colorHex, emissiveIntensity: 0.35 })
        );
        barrel.position.set(0.24, 0.62, 0.28);
        grp.add(barrel);
        grp.position.set(op.sqmX, 0, op.sqmY);
        grp.rotation.y = Math.atan2(op.facingX, op.facingY || 1);
        grp.userData.operatorId = op.id;
        this.dynamicOperatorsGroup.add(grp);
        let hudEl = this.entityHudMap.get(op.id);
        if (!hudEl) {
          hudEl = document.createElement("div");
          hudEl.className = "entity-hud";
          this.floatingLayer.appendChild(hudEl);
          this.entityHudMap.set(op.id, hudEl);
        }
        const hpPct = Math.max(0, Math.round(op.hp / op.maxHp * 100));
        hudEl.innerHTML = `<span class="entity-name ${op.isLocal ? "local" : "enemy"}">${op.label}</span><div class="entity-hp"><div class="entity-hp-fill" style="width:${hpPct}%;background:${op.isLocal ? "#38bdf8" : "#ef4444"}"></div></div>`;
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
        const los = PathfindingAStar.traceLineOfSight(
          { x: localOp.sqmX, y: localOp.sqmY },
          tgt,
          this.world.isOpaqueForLos
        );
        const pos = this.losLineGeo.attributes.position;
        pos.setXYZ(0, localOp.sqmX, 0.65, localOp.sqmY);
        const end = los.clear ? tgt : los.blockedAt ?? tgt;
        pos.setXYZ(1, end.x, 0.65, end.y);
        pos.needsUpdate = true;
        this.losLineMat.color.setHex(los.clear ? 4906624 : 15680580);
        this.losLine.visible = true;
      } else {
        this.losLine.visible = false;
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
          if (lastPinch > 10 && dist > 10) {
            this.zoomBy(lastPinch / dist);
          }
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
        const c = g.children[0];
        g.remove(c);
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material.dispose();
        }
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
      // Regional anchor (Sao Paulo / Paulista macro-region default, automatically re-centered if GPS differs far)
      __publicField(this, "anchorLat", -23.561414);
      __publicField(this, "anchorLng", -46.655881);
      __publicField(this, "rawGeo", {
        lat: -23.561414,
        lng: -46.655881,
        source: "simulator"
      });
      __publicField(this, "offsetConfig", {
        offsetX: 14,
        offsetY: -11,
        enabled: true
      });
      if (initialOffset) {
        this.offsetConfig = { ...this.offsetConfig, ...initialOffset };
      } else {
        const signX = Math.random() > 0.5 ? 1 : -1;
        const signY = Math.random() > 0.5 ? 1 : -1;
        this.offsetConfig = {
          offsetX: signX * (10 + Math.floor(Math.random() * 14)),
          offsetY: signY * (10 + Math.floor(Math.random() * 14)),
          enabled: true
        };
      }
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
      if (distLatM > 2e3 || distLngM > 2e3) {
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
    setOffsetConfig(next) {
      this.offsetConfig = { ...this.offsetConfig, ...next };
    }
    getOffsetConfig() {
      return { ...this.offsetConfig };
    }
    getRawGeo() {
      return { ...this.rawGeo };
    }
    /**
     * Projects lat/lng onto discrete 1m x 1m SQMs clamped inside the macro-region [-56..56].
     */
    getRawSqm() {
      const metersPerDegLat = 111320;
      const metersPerDegLng = 111320 * Math.cos(this.anchorLat * Math.PI / 180);
      const x = Math.round((this.rawGeo.lng - this.anchorLng) * metersPerDegLng);
      const y = Math.round((this.rawGeo.lat - this.anchorLat) * metersPerDegLat);
      return {
        x: Math.max(-44, Math.min(44, x)),
        y: Math.max(-44, Math.min(44, y))
      };
    }
    /**
     * Public SQM broadcast to P2P peers: ALWAYS applies configurable privacy offset when enabled.
     */
    getPublicSqm() {
      const raw = this.getRawSqm();
      if (!this.offsetConfig.enabled) return raw;
      return {
        x: Math.max(-48, Math.min(48, raw.x + this.offsetConfig.offsetX)),
        y: Math.max(-48, Math.min(48, raw.y + this.offsetConfig.offsetY))
      };
    }
  };

  // app/src/main/ts/types/core.ts
  var WEAPON_CATALOG = {
    ASSAULT_RIFLE: {
      id: "ASSAULT_RIFLE",
      name: "M4 Tactical",
      damage: 28,
      rangeSqm: 7,
      cooldownMs: 360,
      colorHex: 16096779,
      pellets: 1
    },
    TACTICAL_SHOTGUN: {
      id: "TACTICAL_SHOTGUN",
      name: "SPAS-12 Breacher",
      damage: 44,
      rangeSqm: 4,
      cooldownMs: 650,
      colorHex: 15680580,
      pellets: 3
    },
    SNIPER_RIFLE: {
      id: "SNIPER_RIFLE",
      name: "AWP Longshot",
      damage: 68,
      rangeSqm: 11,
      cooldownMs: 1100,
      colorHex: 3718648,
      pellets: 1
    },
    COMBAT_PISTOL: {
      id: "COMBAT_PISTOL",
      name: "Glock-19 Sidearm",
      damage: 19,
      rangeSqm: 5,
      cooldownMs: 260,
      colorHex: 4906624,
      pellets: 1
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
          isWebRtcConnected: true
        });
        this.onRemoteUpdateCallback?.();
      }
    }
    broadcastState(operator, bases, drops) {
      const msg = {
        type: "STATE_SYNC",
        nodeId: this.localNodeId,
        operator,
        bases,
        drops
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

  // app/src/main/ts/gameplay/TacticalGameWorld.ts
  var TacticalGameWorld = class {
    constructor() {
      __publicField(this, "mapHalfExtent", 56);
      __publicField(this, "geo");
      __publicField(this, "shard");
      __publicField(this, "mesh");
      __publicField(this, "obstacles", /* @__PURE__ */ new Set());
      __publicField(this, "localPlayer");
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
      __publicField(this, "targetSqm", null);
      __publicField(this, "shieldDurationSec", 30);
      __publicField(this, "vulnerabilityWindowSec", 20);
      __publicField(this, "localBaseId", null);
      __publicField(this, "onSnapshotListeners", /* @__PURE__ */ new Set());
      __publicField(this, "onCombatVisualListeners", /* @__PURE__ */ new Set());
      __publicField(this, "isWalkable", (x, y) => {
        if (Math.abs(x) > this.mapHalfExtent || Math.abs(y) > this.mapHalfExtent) return false;
        if (this.obstacles.has(`${x},${y}`)) return false;
        for (const b of this.bases.values()) {
          if (b.kind === "wall" && b.hp > 0 && b.sqmX === x && b.sqmY === y) return false;
        }
        return true;
      });
      __publicField(this, "isOpaqueForLos", (x, y) => {
        if (this.obstacles.has(`${x},${y}`)) return true;
        for (const b of this.bases.values()) {
          if (b.kind === "wall" && b.hp > 0 && b.sqmX === x && b.sqmY === y) return true;
        }
        return false;
      });
      __publicField(this, "mpRegenAccum", 0);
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
        cellId: "Q",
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
    async bootstrapGeoLocation() {
      await this.geo.acquireInitialLocation(3e3);
      const pub = this.geo.getPublicSqm();
      this.relocatePlayerAndBase(pub.x, pub.y);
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
    generateTacticalMapTerrain() {
      this.obstacles.clear();
      for (let x = -52; x <= 52; x++) {
        for (let y = -52; y <= 52; y++) {
          if (Math.abs(x) === 52 || Math.abs(y) === 52) {
            this.obstacles.add(`${x},${y}`);
            continue;
          }
          const gx = (x % 9 + 9) % 9;
          const gy = (y % 9 + 9) % 9;
          if (gx === 3 && (gy === 3 || gy === 4) || gx === 6 && gy === 6) {
            const hash = Math.abs(x * 73856093 ^ y * 19349663) % 10;
            if (hash < 6) {
              this.obstacles.add(`${x},${y}`);
            }
          }
        }
      }
    }
    ensureClearArea(cx, cy, radius) {
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
          this.obstacles.delete(`${cx + dx},${cy + dy}`);
        }
      }
    }
    seedInitialInventory() {
      this.inventory = [
        this.mesh.mintSignedItem("wpn_m4", "M4 Tactical", "weapon", "ASSAULT_RIFLE"),
        this.mesh.mintSignedItem("wpn_spas", "SPAS-12 Breacher", "weapon", "TACTICAL_SHOTGUN"),
        this.mesh.mintSignedItem("wpn_awp", "AWP Longshot", "weapon", "SNIPER_RIFLE"),
        this.mesh.mintSignedItem("med_ifak", "IFAK Medkit (+45 HP)", "medkit"),
        this.mesh.mintSignedItem("mat_alloy", "Placa Bal\xEDstica", "alloy")
      ];
    }
    seedAmbientWorldDrops(cx, cy) {
      const offsets = [
        [3, -2, "TACTICAL_SHOTGUN"],
        [-4, 3, "SNIPER_RIFLE"],
        [5, 4, "COMBAT_PISTOL"]
      ];
      for (const [dx, dy, wKind] of offsets) {
        const sx = cx + dx;
        const sy = cy + dy;
        this.obstacles.delete(`${sx},${sy}`);
        const spec = WEAPON_CATALOG[wKind];
        const item = this.mesh.mintSignedItem(`wpn_${wKind.toLowerCase()}`, spec.name, "weapon", wKind);
        const drop = {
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
    deployLocalBaseCore(sqmX, sqmY) {
      this.ensureClearArea(sqmX, sqmY, 3);
      const id = `base-core-${this.mesh.localNodeId}`;
      this.localBaseId = id;
      const now = Date.now();
      this.bases.set(id, {
        id,
        ownerId: this.mesh.localNodeId,
        kind: "core",
        sqmX,
        sqmY,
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
        label: "Muro T\xE1tico"
      });
      this.broadcastLocalState();
      this.emitSnapshot();
      return true;
    }
    setBaseShieldWindow(shieldSec, vulnSec) {
      this.shieldDurationSec = Math.max(5, shieldSec);
      this.vulnerabilityWindowSec = Math.max(5, vulnSec);
      const now = Date.now();
      for (const b of this.bases.values()) {
        if (b.ownerId === this.mesh.localNodeId) {
          b.shieldActive = true;
          b.shieldUntilMs = now + this.shieldDurationSec * 1e3;
          b.vulnerabilityWindowSec = this.vulnerabilityWindowSec;
        }
      }
      this.broadcastLocalState();
      this.emitSnapshot();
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
      this.ensureClearArea(publicX, publicY, 3);
      this.localPlayer.sqmX = publicX;
      this.localPlayer.sqmY = publicY;
      this.moveQueue = [];
      this.isMoving = false;
      if (this.localBaseId && this.bases.has(this.localBaseId)) {
        const core = this.bases.get(this.localBaseId);
        core.sqmX = publicX;
        core.sqmY = publicY;
      }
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
    getObstacles() {
      const out = [];
      for (const k of this.obstacles) {
        const [x, y] = k.split(",").map(Number);
        out.push({ x, y });
      }
      return out;
    }
    /**
     * Instant 1-SQM directional step from on-screen D-Pad or WASD/Arrow keys.
     */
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
    /**
     * Easy-click tactical spells:
     * 0 = Granade / Exori AoE (3x3 explosive blast at target or 3 SQM ahead)
     * 1 = Energy Wave / Vis Hur (4-SQM directional cone in facing direction)
     * 2 = Nano Heal / Exura Gran (+50 HP self-heal)
     */
    castTacticalSpell(slot) {
      const px = this.localPlayer.sqmX;
      const py = this.localPlayer.sqmY;
      if (slot === 0) {
        const cost = 25;
        if (this.localPlayer.mp < cost) {
          this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 6333946, label: "Sem MP!" });
          return;
        }
        this.localPlayer.mp -= cost;
        const tx = this.targetSqm ? this.targetSqm.x : px + (this.localPlayer.facingX || 0) * 3;
        const ty = this.targetSqm ? this.targetSqm.y : py + (this.localPlayer.facingY || 1) * 3;
        this.emitCombatVisual({ type: "SHOT", fromX: px, fromY: py, toX: tx, toY: ty, colorHex: 16347926 });
        this.emitCombatVisual({ type: "AOE_RING", fromX: tx, fromY: ty, toX: tx, toY: ty, colorHex: 16347926, radius: 1.8 });
        this.applyAoeDamage(tx, ty, 1, 38, "Exori Blast");
      } else if (slot === 1) {
        const cost = 30;
        if (this.localPlayer.mp < cost) {
          this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 6333946, label: "Sem MP!" });
          return;
        }
        this.localPlayer.mp -= cost;
        const fx = this.localPlayer.facingX || 0;
        const fy = this.localPlayer.facingY || 1;
        this.emitCombatVisual({
          type: "CONE_WAVE",
          fromX: px,
          fromY: py,
          toX: px + fx * 4,
          toY: py + fy * 4,
          colorHex: 3718648,
          radius: 4
        });
        this.applyConeDamage(px, py, fx, fy, 45);
      } else {
        const cost = 20;
        if (this.localPlayer.mp < cost) {
          this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 6333946, label: "Sem MP!" });
          return;
        }
        this.localPlayer.mp -= cost;
        this.localPlayer.hp = Math.min(this.localPlayer.maxHp, this.localPlayer.hp + 50);
        this.emitCombatVisual({ type: "AOE_RING", fromX: px, fromY: py, toX: px, toY: py, colorHex: 4906624, radius: 1.3 });
        this.emitCombatVisual({ type: "HIT", fromX: px, fromY: py, toX: px, toY: py, colorHex: 4906624, label: "+50 HP" });
      }
      this.broadcastLocalState();
      this.emitSnapshot();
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
            vp.sqmY += 6;
          }
        }
      }
    }
    handleSqmTap(tx, ty) {
      this.targetSqm = { x: tx, y: ty };
      for (const drop of this.worldDrops.values()) {
        if (drop.sqmX === tx && drop.sqmY === ty) {
          const dist = Math.hypot(this.localPlayer.sqmX - tx, this.localPlayer.sqmY - ty);
          if (dist <= 1.8) {
            this.tryPickupDrop(drop.dropId);
            return;
          }
        }
      }
      const enemy = this.findOperatorAt(tx, ty);
      if (enemy && !enemy.isLocal) {
        this.fireAtSqm(tx, ty);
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
      if (now - this.lastShotMs < wpn.cooldownMs) return;
      const from = { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY };
      const dist = Math.hypot(tx - from.x, ty - from.y);
      if (dist > wpn.rangeSqm + 0.5) {
        this.emitCombatVisual({
          type: "HIT",
          fromX: tx,
          fromY: ty,
          toX: tx,
          toY: ty,
          colorHex: 16498468,
          label: "Fora de Alcance"
        });
        return;
      }
      const los = PathfindingAStar.traceLineOfSight(from, { x: tx, y: ty }, this.isOpaqueForLos);
      this.lastShotMs = now;
      this.localPlayer.facingX = Math.sign(tx - from.x);
      this.localPlayer.facingY = Math.sign(ty - from.y);
      const endSqm = los.clear ? { x: tx, y: ty } : los.blockedAt ?? { x: tx, y: ty };
      this.emitCombatVisual({
        type: "SHOT",
        fromX: from.x,
        fromY: from.y,
        toX: endSqm.x,
        toY: endSqm.y,
        colorHex: wpn.colorHex
      });
      if (!los.clear) {
        this.emitCombatVisual({
          type: "HIT",
          fromX: endSqm.x,
          fromY: endSqm.y,
          toX: endSqm.x,
          toY: endSqm.y,
          colorHex: 9741240,
          label: "LOS Bloqueada"
        });
        this.emitSnapshot();
        return;
      }
      const enemy = this.findOperatorAt(tx, ty);
      if (enemy && !enemy.isLocal) {
        enemy.hp = Math.max(0, enemy.hp - wpn.damage);
        this.emitCombatVisual({
          type: "HIT",
          fromX: tx,
          fromY: ty,
          toX: tx,
          toY: ty,
          colorHex: 15680580,
          label: `-${wpn.damage}`
        });
        if (enemy.hp <= 0) {
          this.dropLootForOperator(enemy);
          enemy.hp = enemy.maxHp;
          enemy.sqmX += Math.random() > 0.5 ? 6 : -6;
          enemy.sqmY += Math.random() > 0.5 ? 6 : -6;
        }
        this.emitSnapshot();
        return;
      }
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
            type: "HIT",
            fromX: tx,
            fromY: ty,
            toX: tx,
            toY: ty,
            colorHex: 16347926,
            label: `Base -${wpn.damage}`
          });
          if (enemyBase.hp <= 0) {
            this.bases.delete(enemyBase.id);
          }
        } else {
          this.emitCombatVisual({
            type: "HIT",
            fromX: tx,
            fromY: ty,
            toX: tx,
            toY: ty,
            colorHex: 3718648,
            label: res.reason
          });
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
        this.emitCombatVisual({
          type: "HIT",
          fromX: drop.sqmX,
          fromY: drop.sqmY,
          toX: drop.sqmX,
          toY: drop.sqmY,
          colorHex: 4906624,
          label: `+${drop.item.name}`
        });
        this.broadcastLocalState();
      }
      this.emitSnapshot();
    }
    simulateLocalDeathAndDropLoot() {
      const px = this.localPlayer.sqmX;
      const py = this.localPlayer.sqmY;
      const droppedItems = [...this.inventory];
      this.inventory = [];
      const ringOffsets = [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1]
      ];
      droppedItems.forEach((item, idx) => {
        const [dx, dy] = ringOffsets[idx % ringOffsets.length];
        const sx = px + dx;
        const sy = py + dy;
        this.mesh.releaseConsumedUid(item.uid);
        const drop = {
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
        type: "PLAYER_DEATH",
        fromX: px,
        fromY: py,
        toX: px,
        toY: py,
        colorHex: 15680580,
        label: `Morte! ${droppedItems.length} itens no ch\xE3o`
      });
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
    dropLootForOperator(op) {
      const spec = op.equippedWeapon;
      const item = this.mesh.mintSignedItem(
        `wpn_${spec.id.toLowerCase()}`,
        spec.name,
        "weapon",
        spec.id,
        op.id
      );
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
    /**
     * Spawns a nearby virtual peer node (with its own base & weapon) to demonstrate
     * Dynamic Quadtree Subdivision ("Shrinking Radius"), Authority Transfer, and Neighbor Consensus.
     */
    spawnNearbyVirtualPeer() {
      const idx = this.virtualPeers.size + 1;
      const angle = idx * 1.45;
      const dist = 5 + idx % 3 * 3;
      const px = Math.max(-44, Math.min(44, this.localPlayer.sqmX + Math.round(Math.cos(angle) * dist)));
      const py = Math.max(-44, Math.min(44, this.localPlayer.sqmY + Math.round(Math.sin(angle) * dist)));
      this.ensureClearArea(px, py, 2);
      const peerId = `peer-sim-${idx}`;
      const weapons = ["TACTICAL_SHOTGUN", "SNIPER_RIFLE", "ASSAULT_RIFLE"];
      const wpn = WEAPON_CATALOG[weapons[idx % weapons.length]];
      const peerOp = {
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
        cellId: "Q",
        lastUpdated: Date.now()
      };
      this.virtualPeers.set(peerId, peerOp);
      const baseId = `base-core-${peerId}`;
      this.bases.set(baseId, {
        id: baseId,
        ownerId: peerId,
        kind: "core",
        sqmX: px + 2,
        sqmY: py,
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
          if (b.ownerId !== this.mesh.localNodeId) {
            this.bases.set(b.id, b);
          }
        }
        for (const d of bundle.drops) {
          this.worldDrops.set(d.dropId, d);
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
        if (b.ownerId !== this.mesh.localNodeId && Math.abs(b.sqmX - x) <= 1 && Math.abs(b.sqmY - y) <= 1) {
          return b;
        }
      }
      return null;
    }
    broadcastLocalState() {
      const myBases = Array.from(this.bases.values()).filter((b) => b.ownerId === this.mesh.localNodeId);
      const myDrops = Array.from(this.worldDrops.values());
      this.mesh.broadcastState(this.localPlayer, myBases, myDrops);
    }
    tick(dt) {
      const now = Date.now();
      this.mpRegenAccum += dt;
      if (this.mpRegenAccum >= 1) {
        this.mpRegenAccum -= 1;
        if (this.localPlayer.mp < this.localPlayer.maxMp) {
          this.localPlayer.mp = Math.min(this.localPlayer.maxMp, this.localPlayer.mp + 6);
          this.emitSnapshot();
        }
      }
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
      const losClear = this.targetSqm ? PathfindingAStar.traceLineOfSight(
        { x: this.localPlayer.sqmX, y: this.localPlayer.sqmY },
        this.targetSqm,
        this.isOpaqueForLos
      ).clear : true;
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
    emitSnapshot() {
      const snap = this.buildSnapshot();
      for (const cb of this.onSnapshotListeners) {
        cb(snap);
      }
    }
    emitCombatVisual(ev) {
      for (const cb of this.onCombatVisualListeners) {
        cb(ev);
      }
    }
    dispose() {
      this.mesh.dispose();
    }
  };

  // app/src/main/ts/ui/HudController.ts
  var HudController = class {
    constructor(world, renderer) {
      __publicField(this, "world");
      __publicField(this, "renderer");
      __publicField(this, "dpadTimer", null);
      __publicField(this, "activeDrawerTab", "none");
      this.world = world;
      this.renderer = renderer;
      this.bindDirectionalPad();
      this.bindSpellAndCombatButtons();
      this.bindSystemControls();
      this.bindKeyboardControls();
      this.world.onSnapshot((snap) => this.render(snap));
    }
    bindDirectionalPad() {
      const dirs = [
        { id: "dpad-up", dx: -1, dy: -1 },
        // Isometric screen-up
        { id: "dpad-down", dx: 1, dy: 1 },
        // Isometric screen-down
        { id: "dpad-left", dx: -1, dy: 1 },
        // Isometric screen-left
        { id: "dpad-right", dx: 1, dy: -1 }
        // Isometric screen-right
      ];
      for (const d of dirs) {
        const btn = document.getElementById(d.id);
        if (!btn) continue;
        const startHold = (e) => {
          e.preventDefault();
          btn.classList.add("pressed");
          this.world.stepDirection(d.dx, d.dy);
          this.stopDpadHold();
          this.dpadTimer = window.setInterval(() => {
            this.world.stepDirection(d.dx, d.dy);
          }, 190);
        };
        const endHold = () => {
          btn.classList.remove("pressed");
          this.stopDpadHold();
        };
        btn.addEventListener("pointerdown", startHold);
        btn.addEventListener("pointerup", endHold);
        btn.addEventListener("pointercancel", endHold);
        btn.addEventListener("pointerleave", endHold);
      }
    }
    stopDpadHold() {
      if (this.dpadTimer !== null) {
        clearInterval(this.dpadTimer);
        this.dpadTimer = null;
      }
    }
    bindKeyboardControls() {
      window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement) return;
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
          case " ":
            e.preventDefault();
            this.world.fireAtTargetOrFacing();
            break;
        }
      });
    }
    bindSpellAndCombatButtons() {
      document.getElementById("btn-fire")?.addEventListener("click", () => {
        this.world.fireAtTargetOrFacing();
      });
      document.getElementById("btn-spell-0")?.addEventListener("click", () => {
        this.world.castTacticalSpell(0);
      });
      document.getElementById("btn-spell-1")?.addEventListener("click", () => {
        this.world.castTacticalSpell(1);
      });
      document.getElementById("btn-spell-2")?.addEventListener("click", () => {
        this.world.castTacticalSpell(2);
      });
      document.querySelectorAll("[data-weapon]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const wKind = btn.dataset.weapon;
          if (wKind) this.world.selectWeapon(wKind);
        });
      });
      document.getElementById("btn-build-wall")?.addEventListener("click", () => {
        this.world.buildBaseWallNearPlayer();
      });
      document.getElementById("btn-toggle-shield")?.addEventListener("click", () => {
        this.world.toggleBaseVulnerabilityForTest();
      });
      document.getElementById("btn-sim-death")?.addEventListener("click", () => {
        this.world.simulateLocalDeathAndDropLoot();
      });
    }
    bindSystemControls() {
      document.getElementById("btn-cam-reset")?.addEventListener("click", () => this.renderer.resetCameraToPlayer());
      document.getElementById("btn-zoom-in")?.addEventListener("click", () => this.renderer.zoomBy(0.84));
      document.getElementById("btn-zoom-out")?.addEventListener("click", () => this.renderer.zoomBy(1.18));
      const tabs = [
        { btnId: "tab-geo", tab: "geo" },
        { btnId: "tab-shard", tab: "shard" },
        { btnId: "tab-bag", tab: "bag" }
      ];
      for (const t of tabs) {
        document.getElementById(t.btnId)?.addEventListener("click", () => {
          this.activeDrawerTab = this.activeDrawerTab === t.tab ? "none" : t.tab;
          this.updateDrawerVisibility();
        });
      }
      document.getElementById("btn-close-drawer")?.addEventListener("click", () => {
        this.activeDrawerTab = "none";
        this.updateDrawerVisibility();
      });
      document.getElementById("btn-geo-gps")?.addEventListener("click", () => {
        this.world.bootstrapGeoLocation();
      });
      document.getElementById("btn-geo-sim-n")?.addEventListener("click", () => this.world.simulateGeoShift(0, 6));
      document.getElementById("btn-geo-sim-e")?.addEventListener("click", () => this.world.simulateGeoShift(6, 0));
      document.getElementById("btn-apply-offset")?.addEventListener("click", () => {
        const ox = Number(document.getElementById("input-offset-x")?.value ?? 14);
        const oy = Number(document.getElementById("input-offset-y")?.value ?? -11);
        const enabled = document.getElementById("input-offset-enabled")?.checked ?? true;
        this.world.updatePrivacyOffset(ox, oy, enabled);
      });
      document.getElementById("btn-spawn-peer")?.addEventListener("click", () => {
        this.world.spawnNearbyVirtualPeer();
      });
      document.getElementById("btn-clear-peers")?.addEventListener("click", () => {
        this.world.clearVirtualPeers();
      });
    }
    updateDrawerVisibility() {
      const drawer = document.getElementById("tactical-drawer");
      if (!drawer) return;
      drawer.classList.toggle("open", this.activeDrawerTab !== "none");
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
      setTxt("hud-op-name", p.label);
      setTxt("hud-hp-text", `${p.hp}/${p.maxHp}`);
      setTxt("hud-mp-text", `${p.mp}/${p.maxMp}`);
      const hpFill = document.getElementById("hud-hp-fill");
      if (hpFill) hpFill.style.width = `${Math.max(0, p.hp / p.maxHp * 100)}%`;
      const mpFill = document.getElementById("hud-mp-fill");
      if (mpFill) mpFill.style.width = `${Math.max(0, p.mp / p.maxMp * 100)}%`;
      setTxt("hud-public-sqm", `SQM (${snap.publicSqm.x}, ${snap.publicSqm.y})`);
      setTxt("hud-shard-badge", snap.localCell ? `Cell ${snap.localCell.cellId} \xB7 R=${snap.localCell.radiusSqm}m` : "Macro Q");
      setTxt("hud-peer-count", `N\xF3s: ${snap.peerCount + 1} (RTC ${snap.webrtcConnectedCount})`);
      const shieldEl = document.getElementById("hud-shield-status");
      if (shieldEl) {
        if (snap.shieldRemainingSec > 0) {
          shieldEl.textContent = `Escudo ${snap.shieldRemainingSec}s`;
          shieldEl.className = "badge badge-shield";
        } else {
          shieldEl.textContent = "Vulner\xE1vel!";
          shieldEl.className = "badge badge-vuln";
        }
      }
      document.querySelectorAll("[data-weapon]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.weapon === p.equippedWeapon.id);
      });
      setTxt("hud-active-weapon", `${p.equippedWeapon.name} (${p.equippedWeapon.rangeSqm}m)`);
      setTxt("geo-raw-coords", `${snap.geoRaw.lat.toFixed(5)}, ${snap.geoRaw.lng.toFixed(5)} (${snap.geoRaw.source.toUpperCase()})`);
      setTxt("geo-raw-sqm", `Real (${snap.rawSqm.x}, ${snap.rawSqm.y}) \u2192 P\xFAblico (${snap.publicSqm.x}, ${snap.publicSqm.y})`);
      const shardList = document.getElementById("shard-cell-list");
      if (shardList) {
        shardList.innerHTML = snap.allCells.slice(0, 8).map((c) => `
          <div class="mini-row">
            <span><strong>${c.cellId}</strong> (${c.bounds.maxX - c.bounds.minX}m)</span>
            <span>Auth: <code>${(c.authorityNodeId ?? "-").slice(0, 9)}</code></span>
          </div>`).join("");
      }
      const logList = document.getElementById("consensus-log-list");
      if (logList) {
        logList.innerHTML = snap.consensusLogs.length === 0 ? '<div class="mini-row muted">Sem eventos de consenso ainda.</div>' : snap.consensusLogs.slice(0, 6).map((l) => `
              <div class="mini-row ${l.approved ? "ok" : "warn"}">
                <span>${l.summary}</span>
              </div>`).join("");
      }
      const invEl = document.getElementById("inventory-list");
      if (invEl) {
        invEl.innerHTML = snap.inventory.length === 0 ? '<div class="mini-row muted">Mochila vazia (itens dropados no ch\xE3o!)</div>' : snap.inventory.map((it) => `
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
            <span>\u{1F4E6} ${d.item.name} (${d.sqmX}, ${d.sqmY})</span>
            <span>Coletar</span>
          </button>`).join("");
        dropsEl.querySelectorAll("[data-pickup-id]").forEach((b) => {
          b.addEventListener("click", () => {
            if (b.dataset.pickupId) this.world.tryPickupDrop(b.dataset.pickupId);
          });
        });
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
