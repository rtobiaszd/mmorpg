import type * as THREE_NS from 'three';
import { CombatVisualEvent, TacticalGameWorld } from '../gameplay/TacticalGameWorld';
import { PathfindingAStar } from '../gameplay/PathfindingAStar';
import { BaseStructure, LootDrop, OperatorEntity, QuadCellSnapshot } from '../types/core';

declare const THREE: typeof THREE_NS;

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  age: number;
  duration: number;
}

interface FloatingTag {
  el: HTMLDivElement;
  wx: number;
  wy: number;
  wz: number;
  age: number;
  duration: number;
}

/**
 * Completely decoupled 3D Three.js Isometric Tactical Engine:
 * - Responsive orthographic frustum adapting seamlessly between Portrait (9:16) and Landscape (16:9).
 * - ACESFilmicToneMapping + Hemisphere + Tight-fit Shadow Directional + Cool Rim + FogExp2.
 * - Renders terrain, Quadtree shard boundaries, bases/shields, operators, LOS raycast line, loot drops, and pooled VFX.
 */
export class IsometricRenderer {
  private readonly container: HTMLElement;
  private readonly floatingLayer: HTMLElement;
  private readonly world: TacticalGameWorld;

  private renderer!: THREE_NS.WebGLRenderer;
  private scene!: THREE_NS.Scene;
  private camera!: THREE_NS.OrthographicCamera;
  private dirLight!: THREE_NS.DirectionalLight;

  private zoomSpan = 9.5;
  private readonly minReadableHalfSpan = 7.5; // >= 15 SQMs across narrowest viewport axis
  private readonly isoDist = 30;
  private camTarget = new THREE.Vector3(0, 0, 0);

  // Dynamic Scene Groups
  private dynamicOperatorsGroup = new THREE.Group();
  private dynamicBasesGroup = new THREE.Group();
  private dynamicDropsGroup = new THREE.Group();
  private shardLinesGroup = new THREE.Group();
  private vfxGroup = new THREE.Group();

  private playerDecal!: THREE_NS.Mesh;
  private losLine!: THREE_NS.Line;
  private losLineGeo!: THREE_NS.BufferGeometry;
  private losLineMat!: THREE_NS.LineBasicMaterial;

  // Pooled particles (Points)
  private readonly maxParticles = 240;
  private particlePool: PooledParticle[] = [];
  private pPositions = new Float32Array(240 * 3);
  private pColors = new Float32Array(240 * 3);
  private particleGeo!: THREE_NS.BufferGeometry;

  // Pooled Ring VFX
  private ringPool: Array<{
    mesh: THREE_NS.Mesh;
    mat: THREE_NS.MeshBasicMaterial;
    active: boolean;
    age: number;
    duration: number;
    maxRadius: number;
  }> = [];

  // Pooled Tracers
  private tracerPool: Array<{
    line: THREE_NS.Line;
    mat: THREE_NS.LineBasicMaterial;
    active: boolean;
    age: number;
    duration: number;
  }> = [];

  private floatingTags: FloatingTag[] = [];
  private entityHudMap = new Map<string, HTMLDivElement>();

  // Scratch vectors reused outside loop
  private readonly _projVec = new THREE.Vector3();
  private readonly _hitPoint = new THREE.Vector3();
  private readonly _rightVec = new THREE.Vector3(1, 0, -1).normalize();
  private readonly _forwardVec = new THREE.Vector3(-1, 0, -1).normalize();
  private readonly _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private rafId = 0;
  private lastFrameMs = performance.now();
  private needsWorldSync = true;

  constructor(container: HTMLElement, floatingLayer: HTMLElement, world: TacticalGameWorld) {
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

    window.addEventListener('resize', this.onResize);
    this.rafId = requestAnimationFrame(this.animate);
  }

  private initThree(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f17);
    this.scene.fog = new THREE.FogExp2(0x0b0f17, 0.0042);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const legacyRenderer = this.renderer as unknown as { outputEncoding?: number };
    const legacyThree = THREE as unknown as { sRGBEncoding?: number };
    if (typeof legacyThree.sRGBEncoding === 'number') {
      legacyRenderer.outputEncoding = legacyThree.sRGBEncoding;
    } else if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -80, 200);

    // Atmospheric Lighting: Hemisphere + Warm Shadow Directional + Cool Rim
    const hemi = new THREE.HemisphereLight(0xb2ccf2, 0x362f28, 0.62);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xffead0, 1.15);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 92;
    const s = 16;
    this.dirLight.shadow.camera.left = -s;
    this.dirLight.shadow.camera.right = s;
    this.dirLight.shadow.camera.top = s;
    this.dirLight.shadow.camera.bottom = -s;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.035;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    const rim = new THREE.DirectionalLight(0x6ea8ff, 0.56);
    rim.position.set(-26, 18, -24);
    this.scene.add(rim);

    // Player projected ground ring
    this.playerDecal = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.playerDecal.rotation.x = -Math.PI / 2;
    this.playerDecal.position.y = 0.04;
    this.scene.add(this.playerDecal);

    // Line-of-Sight laser preview
    this.losLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.65, 0),
      new THREE.Vector3(0, 0.65, 1)
    ]);
    this.losLineMat = new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.72 });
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
  public updateCameraFrustum(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;

    let halfW: number;
    let halfH: number;
    if (aspect < 1) {
      // Portrait (e.g., 9:16): guarantee horizontal span >= 2 * minReadableHalfSpan
      halfW = Math.max(this.minReadableHalfSpan, this.zoomSpan * 0.82);
      halfH = halfW / aspect;
    } else {
      // Landscape (e.g., 16:9): guarantee vertical span >= 2 * minReadableHalfSpan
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

  public zoomBy(factor: number): void {
    this.zoomSpan = Math.max(6.0, Math.min(20.0, this.zoomSpan * factor));
    this.updateCameraFrustum();
  }

  public resetCameraToPlayer(): void {
    const p = this.world.buildSnapshot().localPlayer;
    this.zoomSpan = 9.5;
    this.camTarget.set(p.sqmX, 0, p.sqmY);
    this.updateCameraFrustum();
  }

  private updateTightShadowCamera(px: number, pz: number): void {
    const texel = 32 / 1024;
    const sx = Math.round(px / texel) * texel;
    const sz = Math.round(pz / texel) * texel;
    this.dirLight.position.set(sx + 20, 32, sz + 15);
    this.dirLight.target.position.set(sx, 0, sz);
    this.dirLight.target.updateMatrixWorld();
  }

  private buildStaticTerrain(): void {
    const extent = this.world.mapHalfExtent;
    const size = extent * 2 + 1;

    // Ground slab (desaturated dark tactical slate)
    const groundGeo = new THREE.BoxGeometry(size, 0.2, size);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.92,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(0, -0.1, 0);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Subtle SQM grid lines
    const grid = new THREE.GridHelper(size, size, 0x334155, 0x242e3d);
    grid.position.set(0, 0.01, 0);
    this.scene.add(grid);

    // Tactical concrete cover pillars via InstancedMesh with micro-variation
    const obstacles = this.world.getObstacles();
    if (obstacles.length > 0) {
      const obsGeo = new THREE.BoxGeometry(0.95, 1.45, 0.95);
      const obsMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.08
      });
      const inst = new THREE.InstancedMesh(obsGeo, obsMat, obstacles.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      obstacles.forEach((o, i) => {
        const h = 1.0 + (((Math.abs(o.x * 17 + o.y * 31)) % 5) - 2) * 0.06;
        dummy.position.set(o.x, (1.45 * h) / 2, o.y);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        const shade = 0.22 + ((Math.abs(o.x * 13 + o.y * 7) % 10) * 0.01);
        col.setRGB(shade * 0.92, shade * 0.98, shade * 1.08);
        inst.setColorAt(i, col);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.scene.add(inst);
    }
  }

  private initPooledVfx(): void {
    for (let i = 0; i < this.maxParticles; i++) {
      this.pPositions[i * 3 + 1] = -999;
      this.particlePool.push({
        active: false, x: 0, y: -999, z: 0,
        vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1,
        age: 0, duration: 0.4
      });
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.pPositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.pColors, 3));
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
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.vfxGroup.add(mesh);
      this.ringPool.push({ mesh, mat, active: false, age: 0, duration: 0.4, maxRadius: 2.0 });
    }

    for (let i = 0; i < 10; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.7, 0),
        new THREE.Vector3(0, 0.7, 1)
      ]);
      const mat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.vfxGroup.add(line);
      this.tracerPool.push({ line, mat, active: false, age: 0, duration: 0.18 });
    }
  }

  private emitParticles(wx: number, wy: number, wz: number, count: number, colorHex: number): void {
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

  private spawnRing(wx: number, wz: number, colorHex: number, maxRadius: number): void {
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

  private spawnTracer(fx: number, fz: number, tx: number, tz: number, colorHex: number): void {
    const slot = this.tracerPool.find((t) => !t.active) ?? this.tracerPool[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.2;
    const pos = slot.line.geometry.attributes.position as THREE_NS.BufferAttribute;
    pos.setXYZ(0, fx, 0.72, fz);
    pos.setXYZ(1, tx, 0.72, tz);
    pos.needsUpdate = true;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 1.0;
    slot.line.visible = true;
  }

  private spawnFloatingTag(wx: number, wy: number, wz: number, text: string, colorHex: number): void {
    const el = document.createElement('div');
    el.className = 'floating-tag';
    el.style.color = `#${colorHex.toString(16).padStart(6, '0')}`;
    el.textContent = text;
    this.floatingLayer.appendChild(el);
    this.floatingTags.push({ el, wx, wy, wz, age: 0, duration: 1.0 });
  }

  private handleCombatVisual(ev: CombatVisualEvent): void {
    if (ev.type === 'SHOT') {
      this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
      this.emitParticles(ev.toX, 0.65, ev.toY, 14, ev.colorHex);
    } else if (ev.type === 'AOE_RING') {
      this.spawnRing(ev.toX, ev.toY, ev.colorHex, ev.radius ?? 2.0);
      this.emitParticles(ev.toX, 0.4, ev.toY, 26, ev.colorHex);
    } else if (ev.type === 'CONE_WAVE') {
      this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
      this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
      this.emitParticles(ev.toX, 0.55, ev.toY, 30, ev.colorHex);
    } else if (ev.type === 'BASE_BUILD' || ev.type === 'PLAYER_DEATH') {
      this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
      this.emitParticles(ev.toX, 0.5, ev.toY, 24, ev.colorHex);
    }
    if (ev.label) {
      this.spawnFloatingTag(ev.toX, 1.35, ev.toY, ev.label, ev.colorHex);
    }
  }

  private syncWorldMeshes(): void {
    this.clearGroup(this.shardLinesGroup);
    this.clearGroup(this.dynamicBasesGroup);
    this.clearGroup(this.dynamicDropsGroup);
    this.clearGroup(this.dynamicOperatorsGroup);

    // 1. Quadtree Shrinking Radius Cell Boundaries
    const cells: QuadCellSnapshot[] = this.world.getCells();
    if (cells.length > 0) {
      const pts: number[] = [];
      for (const c of cells) {
        const { minX, minY, maxX, maxY } = c.bounds;
        const y = 0.05;
        pts.push(
          minX, y, minY, maxX, y, minY,
          maxX, y, minY, maxX, y, maxY,
          maxX, y, maxY, minX, y, maxY,
          minX, y, maxY, minX, y, minY
        );
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48 });
      this.shardLinesGroup.add(new THREE.LineSegments(geo, mat));
    }

    // 2. Defensive Bases & Energy Shields
    const now = Date.now();
    const bases: BaseStructure[] = this.world.getBases();
    for (const b of bases) {
      const isMine = b.ownerId === this.world.mesh.localNodeId;
      if (b.kind === 'core') {
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.58, 1.25, 6),
          new THREE.MeshStandardMaterial({
            color: isMine ? 0x0ea5e9 : 0xf97316,
            emissive: isMine ? 0x0284c7 : 0xc2410c,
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
              color: 0x38bdf8,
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
            color: isMine ? 0x475569 : 0x7c2d12,
            roughness: 0.75
          })
        );
        wall.position.set(b.sqmX, 0.57, b.sqmY);
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.dynamicBasesGroup.add(wall);
      }
    }

    // 3. Physical Loot Drops on Ground
    const drops: LootDrop[] = this.world.getDrops();
    for (const d of drops) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.34, 0.46),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xca8a04,
          emissiveIntensity: 0.55,
          roughness: 0.3
        })
      );
      crate.position.set(d.sqmX, 0.2, d.sqmY);
      crate.castShadow = true;
      this.dynamicDropsGroup.add(crate);
    }

    // 4. Tactical Operators (Local + Remote / Virtual Peers)
    const activeIds = new Set<string>();
    const ops: OperatorEntity[] = this.world.getAllOperators();
    for (const op of ops) {
      activeIds.add(op.id);
      const grp = new THREE.Group();
      const bodyCol = op.isLocal ? 0x38bdf8 : 0xef4444;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 0.78, 8),
        new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.45, metalness: 0.2 })
      );
      body.position.y = 0.44;
      body.castShadow = true;
      grp.add(body);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
      );
      head.position.y = 0.96;
      head.castShadow = true;
      grp.add(head);

      // Modern weapon barrel pointing along facing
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

      // Ensure floating label DOM exists
      let hudEl = this.entityHudMap.get(op.id);
      if (!hudEl) {
        hudEl = document.createElement('div');
        hudEl.className = 'entity-hud';
        this.floatingLayer.appendChild(hudEl);
        this.entityHudMap.set(op.id, hudEl);
      }
      const hpPct = Math.max(0, Math.round((op.hp / op.maxHp) * 100));
      hudEl.innerHTML = `<span class="entity-name ${op.isLocal ? 'local' : 'enemy'}">${op.label}</span><div class="entity-hp"><div class="entity-hp-fill" style="width:${hpPct}%;background:${op.isLocal ? '#38bdf8' : '#ef4444'}"></div></div>`;
    }

    // Clean removed entity labels
    for (const [id, el] of this.entityHudMap.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.entityHudMap.delete(id);
      }
    }

    // 5. Line-of-Sight aim preview line
    const tgt = this.world.getTargetSqm();
    const localOp = ops.find((o) => o.isLocal);
    if (tgt && localOp) {
      const los = PathfindingAStar.traceLineOfSight(
        { x: localOp.sqmX, y: localOp.sqmY },
        tgt,
        this.world.isOpaqueForLos
      );
      const pos = this.losLineGeo.attributes.position as THREE_NS.BufferAttribute;
      pos.setXYZ(0, localOp.sqmX, 0.65, localOp.sqmY);
      const end = los.clear ? tgt : (los.blockedAt ?? tgt);
      pos.setXYZ(1, end.x, 0.65, end.y);
      pos.needsUpdate = true;
      this.losLineMat.color.setHex(los.clear ? 0x4ade80 : 0xef4444);
      this.losLine.visible = true;
    } else {
      this.losLine.visible = false;
    }
  }

  private initInput(): void {
    const dom = this.renderer.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let downPos = { x: 0, y: 0 };
    let lastPan = { x: 0, y: 0 };
    let moved = false;
    let lastPinch = 0;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    dom.addEventListener('pointerdown', (e) => {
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

    dom.addEventListener('pointermove', (e) => {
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

    const onEnd = (e: PointerEvent) => {
      const wasTap = pointers.size === 1 && !moved;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = 0;
      if (pointers.size === 0 && wasTap) {
        const rect = dom.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, this.camera);
        if (raycaster.ray.intersectPlane(this._groundPlane, this._hitPoint)) {
          this.world.handleSqmTap(Math.round(this._hitPoint.x), Math.round(this._hitPoint.z));
        }
      }
    };

    dom.addEventListener('pointerup', onEnd);
    dom.addEventListener('pointercancel', onEnd);
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(e.deltaY > 0 ? 1.1 : 0.9);
    }, { passive: false });
  }

  private onResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.updateCameraFrustum();
  };

  private animate = (now: number): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;

    const { interpolatedPlayerPos } = this.world.tick(dt);
    if (this.needsWorldSync) {
      this.needsWorldSync = false;
      this.syncWorldMeshes();
    }

    // Update local player interpolated position + camera follow + tight shadow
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
        this.camTarget.x += dx * Math.min(1, dt * 5.0);
        this.camTarget.z += dz * Math.min(1, dt * 5.0);
        this.updateCameraFrustum();
      }
    }

    // Update pooled particles, rings, tracers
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

    // Project operator labels & floating tags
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
  };

  private clearGroup(g: THREE_NS.Group): void {
    while (g.children.length > 0) {
      const c = g.children[0] as THREE_NS.Mesh;
      g.remove(c);
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
        else c.material.dispose();
      }
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
