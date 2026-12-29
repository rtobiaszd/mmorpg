import { GeoCoord, PrivacyOffsetConfig, SqmCoord } from '../types/core';

/**
 * Converts real or simulated WGS84 (lat, lng) coordinates into a discrete 1-meter SQM grid
 * and applies a configurable privacy offset before syncing onto the P2P mesh so the player's
 * real physical home coordinates are never leaked.
 */
export class GeoPrivacySystem {
  // Regional anchor (Sao Paulo / Paulista macro-region default, automatically re-centered if GPS differs far)
  private anchorLat = -23.561414;
  private anchorLng = -46.655881;

  private rawGeo: GeoCoord = {
    lat: -23.561414,
    lng: -46.655881,
    source: 'simulator'
  };

  private offsetConfig: PrivacyOffsetConfig = {
    offsetX: 14,
    offsetY: -11,
    enabled: true
  };

  constructor(initialOffset?: Partial<PrivacyOffsetConfig>) {
    if (initialOffset) {
      this.offsetConfig = { ...this.offsetConfig, ...initialOffset };
    } else {
      // Randomize non-zero default privacy offset between 10 and 24 SQMs
      const signX = Math.random() > 0.5 ? 1 : -1;
      const signY = Math.random() > 0.5 ? 1 : -1;
      this.offsetConfig = {
        offsetX: signX * (10 + Math.floor(Math.random() * 14)),
        offsetY: signY * (10 + Math.floor(Math.random() * 14)),
        enabled: true
      };
    }
  }

  public async acquireInitialLocation(timeoutMs = 3500): Promise<GeoCoord> {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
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
          this.setRawGeo(pos.coords.latitude, pos.coords.longitude, 'gps');
          resolve(this.getRawGeo());
        },
        () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(this.getRawGeo());
        },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 30000 }
      );
    });
  }

  public setRawGeo(lat: number, lng: number, source: 'gps' | 'simulator' = 'simulator'): void {
    // Re-anchor if user is > 2km away from current macro-region anchor so SQMs stay within [-96..96]
    const distLatM = Math.abs(lat - this.anchorLat) * 111320;
    const distLngM = Math.abs(lng - this.anchorLng) * 111320 * Math.cos((this.anchorLat * Math.PI) / 180);
    if (distLatM > 2000 || distLngM > 2000) {
      this.anchorLat = lat;
      this.anchorLng = lng;
    }
    this.rawGeo = { lat, lng, source };
  }

  public nudgeSimulatorMeters(dxMeters: number, dyMeters: number): GeoCoord {
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * Math.cos((this.anchorLat * Math.PI) / 180);
    const nextLat = this.rawGeo.lat + dyMeters / metersPerDegLat;
    const nextLng = this.rawGeo.lng + dxMeters / metersPerDegLng;
    this.rawGeo = { lat: nextLat, lng: nextLng, source: 'simulator' };
    return this.getRawGeo();
  }

  public setOffsetConfig(next: Partial<PrivacyOffsetConfig>): void {
    this.offsetConfig = { ...this.offsetConfig, ...next };
  }

  public getOffsetConfig(): PrivacyOffsetConfig {
    return { ...this.offsetConfig };
  }

  public getRawGeo(): GeoCoord {
    return { ...this.rawGeo };
  }

  /**
   * Projects lat/lng onto discrete 1m x 1m SQMs clamped inside the macro-region [-56..56].
   */
  public getRawSqm(): SqmCoord {
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * Math.cos((this.anchorLat * Math.PI) / 180);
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
  public getPublicSqm(): SqmCoord {
    const raw = this.getRawSqm();
    if (!this.offsetConfig.enabled) return raw;
    return {
      x: Math.max(-48, Math.min(48, raw.x + this.offsetConfig.offsetX)),
      y: Math.max(-48, Math.min(48, raw.y + this.offsetConfig.offsetY))
    };
  }
}
