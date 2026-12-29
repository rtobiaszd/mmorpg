import { GeoCoord, PrivacyOffsetConfig, SqmCoord } from '../types/core';

/**
 * Converts real or simulated WGS84 (lat, lng) coordinates into a discrete SQM grid
 * (configurable 1.5m or 2.0m per SQM) and applies a configurable privacy offset before
 * syncing onto the P2P mesh so the player's real physical home coordinates are never leaked.
 */
export class GeoPrivacySystem {
  private anchorLat = -23.561414;
  private anchorLng = -46.655881;
  private sqmMeters = 1.5;

  private rawGeo: GeoCoord = {
    lat: -23.561414,
    lng: -46.655881,
    source: 'simulator'
  };

  private offsetConfig: PrivacyOffsetConfig = {
    offsetX: 12,
    offsetY: -10,
    enabled: true
  };

  constructor(initialOffset?: Partial<PrivacyOffsetConfig>) {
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

  public getAnchor(): { lat: number; lng: number } {
    return { lat: this.anchorLat, lng: this.anchorLng };
  }

  public getSqmMeters(): number {
    return this.sqmMeters;
  }

  public setSqmMeters(meters: number): void {
    this.sqmMeters = meters >= 1.75 ? 2.0 : 1.5;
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
    const distLatM = Math.abs(lat - this.anchorLat) * 111320;
    const distLngM = Math.abs(lng - this.anchorLng) * 111320 * Math.cos((this.anchorLat * Math.PI) / 180);
    if (distLatM > 1500 || distLngM > 1500) {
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

  public latLngToSqm(lat: number, lng: number): SqmCoord {
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * Math.cos((this.anchorLat * Math.PI) / 180);
    return {
      x: Math.round(((lng - this.anchorLng) * metersPerDegLng) / this.sqmMeters),
      y: Math.round(((lat - this.anchorLat) * metersPerDegLat) / this.sqmMeters)
    };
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

  public getRawSqm(): SqmCoord {
    const projected = this.latLngToSqm(this.rawGeo.lat, this.rawGeo.lng);
    return {
      x: Math.max(-44, Math.min(44, projected.x)),
      y: Math.max(-44, Math.min(44, projected.y))
    };
  }

  public getPublicSqm(): SqmCoord {
    const raw = this.getRawSqm();
    if (!this.offsetConfig.enabled) return raw;
    return {
      x: Math.max(-48, Math.min(48, raw.x + this.offsetConfig.offsetX)),
      y: Math.max(-48, Math.min(48, raw.y + this.offsetConfig.offsetY))
    };
  }
}
