import type * as THREE_NS from 'three';
import { OsmWorldData } from '../geo/OsmMapProvider';
import { PathfindingAStar } from '../gameplay/PathfindingAStar';
import { CombatVisualEvent, TacticalGameWorld } from '../gameplay/TacticalGameWorld';
import { BaseStructure, BiomeType, CreatureEntity, LootDrop, OperatorEntity, QuadCellSnapshot } from '../types/core';
import { WarcraftModelsFactory } from './WarcraftModelsFactory';

declare const THREE: typeof THREE_NS & {
  EffectComposer?: new (renderer: THREE_NS.WebGLRenderer, target?: THREE_NS.WebGLRenderTarget) => {
    addPass: (pass: unknown) => void;
    setSize: (w: number, h: number) => void;
    render: () => void;
  };
  RenderPass?: new (scene: THREE_NS.Scene, camera: THREE_NS.Camera) => unknown;
  UnrealBloomPass?: new (res: THREE_NS.Vector2, strength: number, radius: number, threshold: number) => {
    setSize: (w: number, h: number) => void;
  };
};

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
 * Warcraft III Stylized Isometric Three.js Engine:
 * - Hand-painted biome terrain splatting + cobblestone OSM streets + fantasy RTS buildings.
 * - Golden afternoon sunlight + cool violet-blue shadow fill + selective emissive UnrealBloom.
 * - Classic Warcraft III selection rings, flickering torches, layered trees, and attack/walk animations.
 */
export class IsometricRenderer {
  private readonly container: HTMLElement;
  private readonly floatingLayer: HTMLElement;
  private readonly world: TacticalGameWorld;

  private renderer!: THREE_NS.WebGLRenderer;
  private scene!: THREE_NS.Scene;
  private camera!: THREE_NS.OrthographicCamera;
  private hemiLight!: THREE_NS.HemisphereLight;
  private dirLight!: THREE_NS.DirectionalLight;
  private composer: { setSize: (w: number, h: number) => void; render: () => void } | null = null;
  private bloomPass: { setSize: (w: number, h: number) => void } | null = null;

  private zoomSpan = 9.0;
  private readonly minReadableHalfSpan = 7.2;
  private readonly isoDist = 30;
  private camTarget = new THREE.Vector3(0, 0, 0);

  private geoEnvironmentGroup = new THREE.Group();
  private dynamicOperatorsGroup = new THREE.Group();
  private dynamicCreaturesGroup = new THREE.Group();
  private dynamicBasesGroup = new THREE.Group();
  private dynamicDropsGroup = new THREE.Group();
  private shardLinesGroup = new THREE.Group();
  private vfxGroup = new THREE.Group();

  private waterShaderMat: THREE_NS.ShaderMaterial | null = null;
  private animatedSpinners: THREE_NS.Object3D[] = [];
  private animatedFlames: THREE_NS.Object3D[] = [];
  private animatedPulsers: THREE_NS.Object3D[] = [];
  private animatedBobbers: Array<{ obj: THREE_NS.Object3D; baseY: number; phase: number }> = [];

  private targetDecal!: THREE_NS.Mesh;
  private losLine!: THREE_NS.Line;
  private losLineGeo!: THREE_NS.BufferGeometry;
  private losLineMat!: THREE_NS.LineBasicMaterial;

  private readonly maxParticles = 240;
  private particlePool: PooledParticle[] = [];
  private pPositions = new Float32Array(240 * 3);
  private pColors = new Float32Array(240 * 3);
  private particleGeo!: THREE_NS.BufferGeometry;

  private ringPool: Array<{
    mesh: THREE_NS.Mesh;
    mat: THREE_NS.MeshBasicMaterial;
    active: boolean;
    age: number;
    duration: number;
    maxRadius: number;
  }> = [];

  private tracerPool: Array<{
    line: THREE_NS.Line;
    mat: THREE_NS.LineBasicMaterial;
    active: boolean;
    age: number;
    duration: number;
  }> = [];

  private floatingTags: FloatingTag[] = [];
  private entityHudMap = new Map<string, HTMLDivElement>();

  private readonly _projVec = new THREE.Vector3();
  private readonly _hitPoint = new THREE.Vector3();
  private readonly _rightVec = new THREE.Vector3(1, 0, -1).normalize();
  private readonly _forwardVec = new THREE.Vector3(-1, 0, -1).normalize();
  private readonly _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private rafId = 0;
  private lastFrameMs = performance.now();
  private elapsedSec = 0;
  private attackSwingTimer = 0;
  private needsWorldSync = true;

  constructor(container: HTMLElement, floatingLayer: HTMLElement, world: TacticalGameWorld) {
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

    window.addEventListener('resize', this.onResize);
    this.rafId = requestAnimationFrame(this.animate);
  }

  private initThree(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16241b);
    this.scene.fog = new THREE.FogExp2(0x1c2833, 0.0042);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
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

    // Warm Golden Afternoon Sun + Cool Blue-Violet Shadow Fill (Warcraft III Art Direction)
    this.hemiLight = new THREE.HemisphereLight(0x9bc4ff, 0x3b2642, 0.78);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffcb78, 1.52);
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

    const rim = new THREE.DirectionalLight(0x74b9ff, 0.56);
    rim.position.set(-26, 16, -24);
    this.scene.add(rim);

    this.targetDecal = WarcraftModelsFactory.createSelectionRing(0xfacc15, 0.38, 0.5, false);
    this.targetDecal.visible = false;
    this.scene.add(this.targetDecal);

    this.losLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.8, 0),
      new THREE.Vector3(0, 0.8, 1)
    ]);
    this.losLineMat = new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.62 });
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

  private initSelectiveBloom(): void {
    try {
      if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass) return;
      const canHalfFloat = this.renderer.capabilities.isWebGL2
        ? this.renderer.extensions.has('EXT_color_buffer_float')
        : (this.renderer.extensions.has('OES_texture_half_float') &&
           this.renderer.extensions.has('OES_texture_half_float_linear'));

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
      const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.36, 0.90);
      composer.addPass(bloom);
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
    }
  }

  private applyBiomeLighting(biome: BiomeType): void {
    const configs: Record<BiomeType, { bg: number; sky: number; ground: number; sun: number; fog: number }> = {
      COASTAL: { bg: 0x16324a, sky: 0xb7e4ff, ground: 0x4b3b52, sun: 0xffd584, fog: 0.0036 },
      ATLANTIC_FOREST: { bg: 0x13281b, sky: 0xa6e8d4, ground: 0x2f2544, sun: 0xffcf78, fog: 0.0044 },
      URBAN_DENSE: { bg: 0x17202b, sky: 0xa5c8ff, ground: 0x3b2842, sun: 0xffcb78, fog: 0.0038 },
      RURAL_FIELD: { bg: 0x242616, sky: 0xffdda1, ground: 0x442e3c, sun: 0xffc46b, fog: 0.0036 }
    };
    const cfg = configs[biome];
    this.scene.background = new THREE.Color(cfg.bg);
    this.scene.fog = new THREE.FogExp2(cfg.bg, cfg.fog);
    this.hemiLight.color.setHex(cfg.sky);
    this.hemiLight.groundColor.setHex(cfg.ground);
    this.dirLight.color.setHex(cfg.sun);
  }

  private rebuildGeoEnvironment(data: OsmWorldData): void {
    this.clearGroup(this.geoEnvironmentGroup);
    this.waterShaderMat = null;
    this.animatedFlames = [];

    const biome = data.profile.biome;
    this.applyBiomeLighting(biome);

    const extent = this.world.mapHalfExtent;
    const size = extent * 2;
    const segs = 72;

    // 1. Hand-Painted Biome Splatting Terrain Mesh
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE_NS.BufferAttribute;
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
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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

    // 2. Hand-Painted Cobblestone OSM Roads + Warm Stone Curbs
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xa8967a, roughness: 0.84 });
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

    // 3. Fantasy RTS Buildings from OSM footprints & levels
    data.buildings.forEach((b, idx) => {
      if (b.footprintSqm.length < 3) return;
      const baseY = this.world.getElevationAt(b.centerSqm.x, b.centerSqm.y);
      this.geoEnvironmentGroup.add(
        WarcraftModelsFactory.buildOsmFantasyBuilding(b, idx, baseY, this.animatedFlames)
      );
    });

    // 4. Animated Water Shader
    const waterTiles: Array<{ x: number; y: number }> = [];
    for (const [k, kind] of data.tileKinds.entries()) {
      if (kind === 'water') {
        const [wx, wy] = k.split(',').map(Number);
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

    // 5. Lush Voluminous Layered Warcraft Trees & Mossy Boulders via InstancedMesh
    const treePositions: Array<{ x: number; y: number }> = [];
    const rockPositions: Array<{ x: number; y: number }> = [];
    for (const [k, kind] of data.tileKinds.entries()) {
      if (kind !== 'green') continue;
      const [gx, gy] = k.split(',').map(Number);
      const h = Math.abs(gx * 73856093 ^ gy * 19349663) % 23;
      if (h === 1 || h === 2) treePositions.push({ x: gx, y: gy });
      else if (h === 5) rockPositions.push({ x: gx, y: gy });
    }
    if (treePositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.0, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9 });
      const crownGeoLow = biome === 'COASTAL' ? new THREE.ConeGeometry(0.88, 0.44, 7) : new THREE.IcosahedronGeometry(0.68, 0);
      const crownGeoTop = biome === 'COASTAL' ? new THREE.ConeGeometry(0.62, 0.34, 7) : new THREE.IcosahedronGeometry(0.5, 0);
      const crownMatLow = new THREE.MeshStandardMaterial({
        color: biome === 'COASTAL' ? 0x22c55e : biome === 'ATLANTIC_FOREST' ? 0x238c39 : 0x4ca638,
        roughness: 0.78
      });
      const crownMatTop = new THREE.MeshStandardMaterial({
        color: biome === 'COASTAL' ? 0x4ade80 : 0x5cc447,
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
        const sc = 0.88 + ((Math.abs(tp.x + tp.y * 3) % 5) * 0.11);
        dummy.position.set(tp.x, ey + 0.5 * sc, tp.y);
        dummy.rotation.y = (tp.x + tp.y) * 0.5;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, ey + (biome === 'COASTAL' ? 1.05 : 1.15) * sc, tp.y);
        dummy.updateMatrix();
        crownsLow.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, ey + (biome === 'COASTAL' ? 1.28 : 1.65) * sc, tp.y);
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
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f7a68, roughness: 0.88 });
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

  public updateCameraFrustum(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;

    let halfW: number;
    let halfH: number;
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

  public zoomBy(factor: number): void {
    this.zoomSpan = Math.max(6.0, Math.min(20.0, this.zoomSpan * factor));
    this.updateCameraFrustum();
  }

  public resetCameraToPlayer(): void {
    const p = this.world.buildSnapshot().localPlayer;
    this.zoomSpan = 9.0;
    this.camTarget.set(p.sqmX, this.world.getElevationAt(p.sqmX, p.sqmY), p.sqmY);
    this.updateCameraFrustum();
  }

  private updateTightShadowCamera(px: number, pz: number): void {
    const texel = 32 / 1024;
    const sx = Math.round(px / texel) * texel;
    const sz = Math.round(pz / texel) * texel;
    this.dirLight.position.set(sx + 22, 26, sz + 14); // Lower warm golden afternoon angle
    this.dirLight.target.position.set(sx, 0, sz);
    this.dirLight.target.updateMatrixWorld();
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
        new THREE.Vector3(0, 0.8, 0),
        new THREE.Vector3(0, 0.8, 1)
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
      p.r = c.r * 1.4;
      p.g = c.g * 1.4;
      p.b = c.b * 1.4;
      p.age = 0;
      p.duration = 0.36 + Math.random() * 0.2;
      spawned += 1;
    }
  }

  private spawnRing(wx: number, wz: number, colorHex: number, maxRadius: number): void {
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

  private spawnTracer(fx: number, fz: number, tx: number, tz: number, colorHex: number): void {
    const fy = this.world.getElevationAt(fx, fz) + 0.82;
    const ty = this.world.getElevationAt(tx, tz) + 0.82;
    const slot = this.tracerPool.find((t) => !t.active) ?? this.tracerPool[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.18;
    const pos = slot.line.geometry.attributes.position as THREE_NS.BufferAttribute;
    pos.setXYZ(0, fx, fy, fz);
    pos.setXYZ(1, tx, ty, tz);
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
    this.floatingTags.push({ el, wx, wy, wz, age: 0, duration: 0.95 });
  }

  private handleCombatVisual(ev: CombatVisualEvent): void {
    const ey = this.world.getElevationAt(ev.toX, ev.toY);
    if (ev.type === 'SHOT') {
      this.attackSwingTimer = 0.25;
      this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
      this.emitParticles(ev.toX, ey + 0.72, ev.toY, 14, ev.colorHex);
    } else if (ev.type === 'AOE_RING') {
      this.attackSwingTimer = 0.28;
      this.spawnRing(ev.toX, ev.toY, ev.colorHex, ev.radius ?? 2.0);
      this.emitParticles(ev.toX, ey + 0.45, ev.toY, 26, ev.colorHex);
    } else if (ev.type === 'CONE_WAVE') {
      this.attackSwingTimer = 0.28;
      this.spawnTracer(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.colorHex);
      this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
      this.emitParticles(ev.toX, ey + 0.55, ev.toY, 28, ev.colorHex);
    } else if (ev.type === 'BASE_BUILD' || ev.type === 'PLAYER_DEATH') {
      this.spawnRing(ev.toX, ev.toY, ev.colorHex, 2.2);
      this.emitParticles(ev.toX, ey + 0.5, ev.toY, 22, ev.colorHex);
    }
    if (ev.label) {
      this.spawnFloatingTag(ev.toX, ey + 1.55, ev.toY, ev.label, ev.colorHex);
    }
  }

  private upsertEntityHud(id: string, label: string, hp: number, maxHp: number, color: string, cls: string): void {
    let hudEl = this.entityHudMap.get(id);
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.className = 'entity-hud';
      this.floatingLayer.appendChild(hudEl);
      this.entityHudMap.set(id, hudEl);
    }
    const pct = Math.max(0, Math.round((hp / maxHp) * 100));
    hudEl.innerHTML = `<span class="entity-name ${cls}">${label}</span><div class="entity-hp"><div class="entity-hp-fill" style="width:${pct}%;background:${color}"></div></div>`;
  }

  private syncWorldMeshes(): void {
    this.animatedSpinners = [];
    this.animatedPulsers = [];
    this.animatedBobbers = [];

    this.clearGroup(this.shardLinesGroup);
    this.clearGroup(this.dynamicBasesGroup);
    this.clearGroup(this.dynamicDropsGroup);
    this.clearGroup(this.dynamicCreaturesGroup);
    this.clearGroup(this.dynamicOperatorsGroup);

    const cells: QuadCellSnapshot[] = this.world.getCells();
    if (cells.length > 0) {
      const pts: number[] = [];
      for (const c of cells) {
        const { minX, minY, maxX, maxY } = c.bounds;
        const y = 0.08;
        pts.push(
          minX, y, minY, maxX, y, minY,
          maxX, y, minY, maxX, y, maxY,
          maxX, y, maxY, minX, y, maxY,
          minX, y, maxY, minX, y, minY
        );
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.shardLinesGroup.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24 })));
    }

    const now = Date.now();
    const bases: BaseStructure[] = this.world.getBases();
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

    const drops: LootDrop[] = this.world.getDrops();
    drops.forEach((d, idx) => {
      const ey = this.world.getElevationAt(d.sqmX, d.sqmY);
      this.dynamicDropsGroup.add(
        WarcraftModelsFactory.buildTreasureChestDrop(d, idx, ey, this.animatedSpinners, this.animatedBobbers)
      );
    });

    const activeIds = new Set<string>();
    const creatures: CreatureEntity[] = this.world.fauna.getAliveCreatures();
    for (const c of creatures) {
      activeIds.add(c.id);
      const ey = this.world.getElevationAt(c.sqmX, c.sqmY);
      const grp = WarcraftModelsFactory.buildCreatureModel(c, this.animatedSpinners, this.animatedPulsers);
      grp.position.set(c.sqmX, ey, c.sqmY);
      grp.rotation.y = Math.atan2(c.facingX, c.facingY || 1);
      grp.userData.creatureId = c.id;
      this.dynamicCreaturesGroup.add(grp);
      this.upsertEntityHud(c.id, c.name, c.hp, c.maxHp, '#fb923c', 'enemy');
    }

    const ops: OperatorEntity[] = this.world.getAllOperators();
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
        op.isLocal ? '#22c55e' : isHostile ? '#ef4444' : '#38bdf8',
        op.isLocal ? 'local' : 'enemy'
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
      const pos = this.losLineGeo.attributes.position as THREE_NS.BufferAttribute;
      const ly = this.world.getElevationAt(localOp.sqmX, localOp.sqmY) + 0.82;
      const end = los.clear ? tgt : (los.blockedAt ?? tgt);
      const ty = this.world.getElevationAt(end.x, end.y) + 0.82;
      pos.setXYZ(0, localOp.sqmX, ly, localOp.sqmY);
      pos.setXYZ(1, end.x, ty, end.y);
      pos.needsUpdate = true;
      this.losLineMat.color.setHex(los.clear ? 0x4ade80 : 0xef4444);
      this.losLine.visible = true;

      this.targetDecal.position.set(tgt.x, this.world.getElevationAt(tgt.x, tgt.y) + 0.06, tgt.y);
      this.targetDecal.visible = true;
    } else {
      this.losLine.visible = false;
      this.targetDecal.visible = false;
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
        if (lastPinch > 10 && dist > 10) this.zoomBy(lastPinch / dist);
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
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);
    this.updateCameraFrustum();
  };

  private animate = (now: number): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    this.elapsedSec += dt;

    if (this.waterShaderMat) this.waterShaderMat.uniforms.uTime.value = this.elapsedSec;

    const { interpolatedPlayerPos } = this.world.tick(dt);
    if (this.needsWorldSync) {
      this.needsWorldSync = false;
      this.syncWorldMeshes();
    }

    for (const s of this.animatedSpinners) s.rotation.y += dt * 1.8;
    for (const b of this.animatedBobbers) b.obj.position.y = b.baseY + Math.sin(this.elapsedSec * 3.0 + b.phase) * 0.08;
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
      const legL = localMesh.userData.legL as THREE_NS.Object3D | undefined;
      const legR = localMesh.userData.legR as THREE_NS.Object3D | undefined;
      const weaponArm = localMesh.userData.weaponArm as THREE_NS.Object3D | undefined;
      if (legL && legR) {
        if (movedDist > 0.002) {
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
          weaponArm.rotation.x = -Math.sin((this.attackSwingTimer / 0.25) * Math.PI) * 0.85;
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
  };

  private clearGroup(g: THREE_NS.Group): void {
    while (g.children.length > 0) {
      const root = g.children[0];
      g.remove(root);
      root.traverse((obj) => {
        const m = obj as THREE_NS.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
