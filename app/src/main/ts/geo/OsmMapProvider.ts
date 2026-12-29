import {
  BiomeType,
  ElevationProfile,
  OsmBuilding,
  OsmRoad,
  OsmZone,
  SqmCoord,
  TileTerrainKind
} from '../types/core';

export interface OsmWorldData {
  buildings: OsmBuilding[];
  roads: OsmRoad[];
  zones: OsmZone[];
  profile: ElevationProfile;
  tileKinds: Map<string, TileTerrainKind>;
  blockedTiles: Set<string>;
  opaqueTiles: Set<string>;
}

interface OverpassNodeEl {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
}

interface OverpassWayEl {
  type: 'way';
  id: number;
  nodes: number[];
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements: Array<OverpassNodeEl | OverpassWayEl | { type: string }>;
}

/**
 * Fetches real OpenStreetMap vector data via Overpass API around player GPS coordinates,
 * converts lat/lng ways into local SQM footprints (1.5m or 2.0m scale), computes biome &
 * terrain elevation, and gracefully falls back to localStorage cache or regional procedural generation.
 */
export class OsmMapProvider {
  private readonly halfExtent = 52;
  private tileKinds = new Map<string, TileTerrainKind>();
  private blockedTiles = new Set<string>();
  private opaqueTiles = new Set<string>();
  private currentProfile: ElevationProfile = {
    biome: 'URBAN_DENSE',
    regionLabel: 'Metrópole Urbana',
    source: 'procedural',
    baseSeaLevelM: 0,
    hillAmplitudeM: 0.45,
    roadCount: 0,
    buildingCount: 0,
    waterCount: 0,
    greenCount: 0
  };

  public async loadRegionMap(
    anchorLat: number,
    anchorLng: number,
    sqmMeters: number,
    radiusMeters = 135,
    latLngToSqm: (lat: number, lng: number) => SqmCoord
  ): Promise<OsmWorldData> {
    const cacheKey = `osm_cache_v1_${anchorLat.toFixed(3)}_${anchorLng.toFixed(3)}_${sqmMeters}`;

    // 1. Try live Overpass API query
    try {
      const json = await this.fetchOverpass(anchorLat, anchorLng, radiusMeters, 4200);
      if (json && Array.isArray(json.elements) && json.elements.length > 4) {
        this.saveToCache(cacheKey, json);
        return this.parseOverpassResponse(json, anchorLat, anchorLng, 'overpass', latLngToSqm);
      }
    } catch {
      // Offline or Overpass rate-limit -> seamlessly fall back to cache / procedural
    }

    // 2. Try localStorage offline cache
    const cached = this.readFromCache(cacheKey);
    if (cached && Array.isArray(cached.elements) && cached.elements.length > 4) {
      return this.parseOverpassResponse(cached, anchorLat, anchorLng, 'cache', latLngToSqm);
    }

    // 3. Regional procedural fallback inferred from GPS coordinates
    return this.buildRegionalProceduralFallback(anchorLat, anchorLng);
  }

  private async fetchOverpass(
    lat: number,
    lng: number,
    radiusM: number,
    timeoutMs: number
  ): Promise<OverpassResponse | null> {
    if (typeof fetch === 'undefined') return null;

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
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal
      });
      if (!res.ok) return null;
      return (await res.json()) as OverpassResponse;
    } finally {
      clearTimeout(timer);
    }
  }

  private saveToCache(key: string, data: OverpassResponse): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, JSON.stringify(data));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  private readFromCache(key: string): OverpassResponse | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as OverpassResponse) : null;
    } catch {
      return null;
    }
  }

  private parseOverpassResponse(
    raw: OverpassResponse,
    anchorLat: number,
    anchorLng: number,
    source: 'overpass' | 'cache',
    latLngToSqm: (lat: number, lng: number) => SqmCoord
  ): OsmWorldData {
    const nodeMap = new Map<number, SqmCoord>();
    const ways: OverpassWayEl[] = [];

    for (const el of raw.elements) {
      if (el.type === 'node') {
        const n = el as OverpassNodeEl;
        nodeMap.set(n.id, latLngToSqm(n.lat, n.lon));
      } else if (el.type === 'way') {
        ways.push(el as OverpassWayEl);
      }
    }

    const buildings: OsmBuilding[] = [];
    const roads: OsmRoad[] = [];
    const zones: OsmZone[] = [];

    for (const w of ways) {
      const pts: SqmCoord[] = [];
      for (const nid of w.nodes) {
        const p = nodeMap.get(nid);
        if (p) pts.push(p);
      }
      if (pts.length < 2) continue;

      const tags = w.tags ?? {};
      if (tags.building) {
        const levelsRaw = Number(tags['building:levels']);
        const levels = Number.isFinite(levelsRaw) && levelsRaw > 0 ? Math.min(18, levelsRaw) : (1 + (w.id % 4));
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
        const widthSqm = hw === 'primary' || hw === 'secondary' || hw === 'trunk' ? 3 : hw === 'footway' || hw === 'path' ? 1 : 2;
        roads.push({
          id: `osm-r-${w.id}`,
          pointsSqm: pts,
          widthSqm,
          kind: hw
        });
      } else if (tags.natural === 'water' || tags.natural === 'coastline') {
        zones.push({
          id: `osm-z-${w.id}`,
          kind: tags.natural === 'coastline' ? 'coastline' : 'water',
          pointsSqm: pts,
          centerSqm: this.centroid(pts)
        });
      } else if (
        tags.natural === 'wood' ||
        tags.landuse === 'forest' ||
        tags.landuse === 'meadow' ||
        tags.landuse === 'grass' ||
        tags.leisure === 'park' ||
        tags.leisure === 'garden'
      ) {
        zones.push({
          id: `osm-z-${w.id}`,
          kind: 'green',
          pointsSqm: pts,
          centerSqm: this.centroid(pts)
        });
      }
    }

    const biome = this.classifyBiome(anchorLat, anchorLng, buildings.length, roads.length, zones);
    return this.finalizeMapData(buildings, roads, zones, biome, source);
  }

  private classifyBiome(
    lat: number,
    lng: number,
    buildingCount: number,
    roadCount: number,
    zones: OsmZone[]
  ): BiomeType {
    const hasCoast = zones.some((z) => z.kind === 'coastline');
    const waterCount = zones.filter((z) => z.kind === 'water').length;
    const greenCount = zones.filter((z) => z.kind === 'green').length;

    if (hasCoast || (waterCount >= 2 && buildingCount < 8)) return 'COASTAL';
    if (greenCount > buildingCount && greenCount >= 2) return 'ATLANTIC_FOREST';
    if (buildingCount >= 5 || roadCount >= 5) return 'URBAN_DENSE';

    // Heuristic by Brazilian / world GPS fallback
    if (Math.abs(lat + 22.97) < 0.08 && Math.abs(lng + 43.18) < 0.08) return 'COASTAL';
    if (Math.abs(lat + 23.96) < 0.08 && Math.abs(lng + 46.33) < 0.08) return 'COASTAL';
    if (Math.abs(lat + 22.95) < 0.08 && Math.abs(lng + 43.28) < 0.08) return 'ATLANTIC_FOREST';
    if (Math.abs(lat + 15.79) < 0.25 && Math.abs(lng + 47.88) < 0.25) return 'RURAL_FIELD';
    return buildingCount > 0 ? 'URBAN_DENSE' : 'RURAL_FIELD';
  }

  private buildRegionalProceduralFallback(lat: number, lng: number): OsmWorldData {
    const biome = this.inferBiomeFromCoordinates(lat, lng);
    const buildings: OsmBuilding[] = [];
    const roads: OsmRoad[] = [];
    const zones: OsmZone[] = [];

    if (biome === 'COASTAL') {
      // Ocean shoreline on the East/South + Beachfront Avenue + Coastal Condos + Restinga greens
      zones.push({
        id: 'proc-ocean',
        kind: 'coastline',
        centerSqm: { x: 24, y: 0 },
        pointsSqm: [
          { x: 14, y: -48 },
          { x: 48, y: -48 },
          { x: 48, y: 48 },
          { x: 16, y: 48 }
        ]
      });
      roads.push(
        { id: 'proc-orla', widthSqm: 3, kind: 'secondary', pointsSqm: [{ x: 8, y: -46 }, { x: 8, y: 46 }] },
        { id: 'proc-av-1', widthSqm: 2, kind: 'residential', pointsSqm: [{ x: -42, y: -12 }, { x: 8, y: -12 }] },
        { id: 'proc-av-2', widthSqm: 2, kind: 'residential', pointsSqm: [{ x: -42, y: 16 }, { x: 8, y: 16 }] }
      );
      zones.push({
        id: 'proc-restinga',
        kind: 'green',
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
    } else if (biome === 'ATLANTIC_FOREST') {
      // Winding river + lush forest parks + dirt trails + eco-outposts
      zones.push(
        {
          id: 'proc-river',
          kind: 'water',
          centerSqm: { x: 10, y: 6 },
          pointsSqm: [{ x: 6, y: -46 }, { x: 14, y: -46 }, { x: 18, y: 46 }, { x: 10, y: 46 }]
        },
        {
          id: 'proc-mata-w',
          kind: 'green',
          centerSqm: { x: -22, y: -8 },
          pointsSqm: [{ x: -44, y: -42 }, { x: -4, y: -42 }, { x: -4, y: 42 }, { x: -44, y: 42 }]
        },
        {
          id: 'proc-mata-e',
          kind: 'green',
          centerSqm: { x: 30, y: 0 },
          pointsSqm: [{ x: 20, y: -40 }, { x: 44, y: -40 }, { x: 44, y: 40 }, { x: 20, y: 40 }]
        }
      );
      roads.push(
        { id: 'proc-trail-1', widthSqm: 2, kind: 'path', pointsSqm: [{ x: -40, y: 0 }, { x: 4, y: 0 }, { x: 26, y: 12 }] },
        { id: 'proc-trail-2', widthSqm: 1, kind: 'path', pointsSqm: [{ x: -12, y: -38 }, { x: -12, y: 38 }] }
      );
      buildings.push(
        this.rectBuilding('proc-cab-1', -18, -14, 4, 4, 1),
        this.rectBuilding('proc-cab-2', 26, -18, 5, 4, 2)
      );
    } else if (biome === 'RURAL_FIELD') {
      // Country dirt crossroad + farm lake + wide pastures + scattered barns
      zones.push(
        {
          id: 'proc-pond',
          kind: 'water',
          centerSqm: { x: -18, y: 18 },
          pointsSqm: [{ x: -26, y: 12 }, { x: -10, y: 12 }, { x: -10, y: 24 }, { x: -26, y: 24 }]
        },
        {
          id: 'proc-pasture',
          kind: 'green',
          centerSqm: { x: 18, y: -16 },
          pointsSqm: [{ x: 6, y: -34 }, { x: 36, y: -34 }, { x: 36, y: -4 }, { x: 6, y: -4 }]
        }
      );
      roads.push(
        { id: 'proc-estrada', widthSqm: 2, kind: 'track', pointsSqm: [{ x: -46, y: 2 }, { x: 46, y: 2 }] },
        { id: 'proc-ramal', widthSqm: 2, kind: 'track', pointsSqm: [{ x: 0, y: -46 }, { x: 0, y: 46 }] }
      );
      buildings.push(
        this.rectBuilding('proc-barn-1', -14, -14, 6, 5, 1),
        this.rectBuilding('proc-barn-2', 16, 16, 5, 6, 2),
        this.rectBuilding('proc-silo-1', -26, -10, 4, 4, 3)
      );
    } else {
      // URBAN_DENSE: Paulista-style avenues + tall buildings + urban pocket plaza/park
      roads.push(
        { id: 'proc-u-h1', widthSqm: 3, kind: 'primary', pointsSqm: [{ x: -48, y: -14 }, { x: 48, y: -14 }] },
        { id: 'proc-u-h2', widthSqm: 3, kind: 'secondary', pointsSqm: [{ x: -48, y: 14 }, { x: 48, y: 14 }] },
        { id: 'proc-u-v1', widthSqm: 3, kind: 'primary', pointsSqm: [{ x: -14, y: -48 }, { x: -14, y: 48 }] },
        { id: 'proc-u-v2', widthSqm: 2, kind: 'residential', pointsSqm: [{ x: 16, y: -48 }, { x: 16, y: 48 }] }
      );
      zones.push({
        id: 'proc-park',
        kind: 'green',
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

    return this.finalizeMapData(buildings, roads, zones, biome, 'procedural');
  }

  private inferBiomeFromCoordinates(lat: number, lng: number): BiomeType {
    if (
      (Math.abs(lat + 22.97) < 0.08 && Math.abs(lng + 43.18) < 0.08) ||
      (Math.abs(lat + 23.96) < 0.08 && Math.abs(lng + 46.33) < 0.08) ||
      (Math.abs(lat + 27.59) < 0.08 && Math.abs(lng + 48.54) < 0.08)
    ) {
      return 'COASTAL';
    }
    if (
      (Math.abs(lat + 22.95) < 0.08 && Math.abs(lng + 43.28) < 0.08) ||
      (Math.abs(lat + 23.43) < 0.1 && Math.abs(lng + 45.07) < 0.1)
    ) {
      return 'ATLANTIC_FOREST';
    }
    if (
      (Math.abs(lat + 15.79) < 0.25 && Math.abs(lng + 47.88) < 0.25) ||
      (Math.abs(lat + 21.17) < 0.2 && Math.abs(lng + 47.81) < 0.2)
    ) {
      return 'RURAL_FIELD';
    }
    // Hash fallback for arbitrary coords
    const hash = Math.abs(Math.round(lat * 1000) * 31 + Math.round(lng * 1000) * 17) % 10;
    if (hash <= 4) return 'URBAN_DENSE';
    if (hash <= 6) return 'ATLANTIC_FOREST';
    if (hash <= 8) return 'COASTAL';
    return 'RURAL_FIELD';
  }

  private rectBuilding(id: string, cx: number, cy: number, w: number, d: number, levels: number): OsmBuilding {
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

  private finalizeMapData(
    buildings: OsmBuilding[],
    roads: OsmRoad[],
    zones: OsmZone[],
    biome: BiomeType,
    source: 'overpass' | 'cache' | 'procedural'
  ): OsmWorldData {
    this.tileKinds.clear();
    this.blockedTiles.clear();
    this.opaqueTiles.clear();

    // 1. Rasterize zones (green & water/coastline)
    for (const z of zones) {
      this.rasterizePolygon(z.pointsSqm, (x, y) => {
        if (z.kind === 'green') {
          this.tileKinds.set(`${x},${y}`, 'green');
        } else {
          this.tileKinds.set(`${x},${y}`, 'water');
        }
      });
    }

    // Deep water blocking (leave shallow shore edges walkable if next to land!)
    for (const [k, kind] of this.tileKinds.entries()) {
      if (kind !== 'water') continue;
      const [wx, wy] = k.split(',').map(Number);
      const isDeep =
        this.tileKinds.get(`${wx + 1},${wy}`) === 'water' &&
        this.tileKinds.get(`${wx - 1},${wy}`) === 'water' &&
        this.tileKinds.get(`${wx},${wy + 1}`) === 'water' &&
        this.tileKinds.get(`${wx},${wy - 1}`) === 'water';
      if (isDeep) {
        this.blockedTiles.add(k);
      }
    }

    // 2. Rasterize roads & sidewalks (roads override water as bridges!)
    for (const r of roads) {
      for (let i = 0; i < r.pointsSqm.length - 1; i++) {
        this.rasterizeSegment(r.pointsSqm[i], r.pointsSqm[i + 1], r.widthSqm);
      }
    }

    // 3. Rasterize buildings (blocked in A* and opaque for LOS)
    for (const b of buildings) {
      this.rasterizePolygon(b.footprintSqm, (x, y) => {
        const k = `${x},${y}`;
        this.tileKinds.set(k, 'building');
        this.blockedTiles.add(k);
        this.opaqueTiles.add(k);
      });
    }

    // Map border walls
    for (let i = -this.halfExtent; i <= this.halfExtent; i++) {
      this.blockedTiles.add(`${i},${-this.halfExtent}`);
      this.blockedTiles.add(`${i},${this.halfExtent}`);
      this.blockedTiles.add(`${-this.halfExtent},${i}`);
      this.blockedTiles.add(`${this.halfExtent},${i}`);
    }

    const regionLabels: Record<BiomeType, string> = {
      COASTAL: 'Litoral / Costa',
      ATLANTIC_FOREST: 'Mata Atlântica',
      URBAN_DENSE: 'Metrópole Urbana',
      RURAL_FIELD: 'Zona Rural / Campo'
    };

    this.currentProfile = {
      biome,
      regionLabel: regionLabels[biome],
      source,
      baseSeaLevelM: biome === 'COASTAL' ? 2 : biome === 'ATLANTIC_FOREST' ? 140 : 760,
      hillAmplitudeM: biome === 'ATLANTIC_FOREST' ? 1.15 : biome === 'RURAL_FIELD' ? 0.85 : biome === 'COASTAL' ? 0.5 : 0.25,
      roadCount: roads.length,
      buildingCount: buildings.length,
      waterCount: zones.filter((z) => z.kind !== 'green').length,
      greenCount: zones.filter((z) => z.kind === 'green').length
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

  private rasterizeSegment(a: SqmCoord, b: SqmCoord, widthSqm: number): void {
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
            this.tileKinds.set(k, 'road');
            this.blockedTiles.delete(k);
          } else if (this.tileKinds.get(k) !== 'road' && this.tileKinds.get(k) !== 'building') {
            this.tileKinds.set(k, 'sidewalk');
            this.blockedTiles.delete(k);
          }
        }
      }
    }
  }

  private rasterizePolygon(pts: SqmCoord[], onTile: (x: number, y: number) => void): void {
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

  private pointInPolygon(x: number, y: number, poly: SqmCoord[]): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  private centroid(pts: SqmCoord[]): SqmCoord {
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

  public getTileKindAt(x: number, y: number): TileTerrainKind {
    return this.tileKinds.get(`${Math.round(x)},${Math.round(y)}`) ?? 'ground';
  }

  /**
   * Smooth terrain relief height Y aligned to SQMs, roads, buildings, and water basins.
   */
  public getElevationAt(x: number, y: number): number {
    const kind = this.getTileKindAt(x, y);
    if (kind === 'water') return -0.38;
    if (kind === 'road' || kind === 'sidewalk') return 0.04;
    if (kind === 'building') return 0.08;

    const amp = this.currentProfile.hillAmplitudeM;
    const wave =
      Math.sin(x * 0.13 + y * 0.09) * 0.55 +
      Math.cos(x * 0.07 - y * 0.15) * 0.45;
    const rawH = Math.max(0, (wave * 0.5 + 0.5) * amp);
    return kind === 'green' ? rawH * 1.15 : rawH * 0.6;
  }
}
