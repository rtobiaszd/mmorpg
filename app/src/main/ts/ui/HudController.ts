import { IsometricRenderer } from '../engine/IsometricRenderer';
import { TacticalGameWorld } from '../gameplay/TacticalGameWorld';
import { HudSnapshot, WeaponKind } from '../types/core';

/**
 * HTML/CSS HUD Controller:
 * Completely decoupled from the Three.js canvas; communicates strictly via TacticalGameWorld state snapshots
 * and user actions. Manages D-Pad directional stepping, easy-click spell buttons, weapon switching,
 * Geo Privacy Offset simulator, Quadtree Sharding tests, Base Shield, and Inventory/Loot.
 */
export class HudController {
  private readonly world: TacticalGameWorld;
  private readonly renderer: IsometricRenderer;

  private dpadTimer: number | null = null;
  private activeDrawerTab: 'none' | 'geo' | 'shard' | 'bag' = 'none';

  constructor(world: TacticalGameWorld, renderer: IsometricRenderer) {
    this.world = world;
    this.renderer = renderer;

    this.bindDirectionalPad();
    this.bindSpellAndCombatButtons();
    this.bindSystemControls();
    this.bindKeyboardControls();

    this.world.onSnapshot((snap) => this.render(snap));
  }

  private bindDirectionalPad(): void {
    const dirs: Array<{ id: string; dx: number; dy: number }> = [
      { id: 'dpad-up', dx: -1, dy: -1 },     // Isometric screen-up
      { id: 'dpad-down', dx: 1, dy: 1 },     // Isometric screen-down
      { id: 'dpad-left', dx: -1, dy: 1 },    // Isometric screen-left
      { id: 'dpad-right', dx: 1, dy: -1 }    // Isometric screen-right
    ];

    for (const d of dirs) {
      const btn = document.getElementById(d.id);
      if (!btn) continue;

      const startHold = (e: Event) => {
        e.preventDefault();
        btn.classList.add('pressed');
        this.world.stepDirection(d.dx, d.dy);
        this.stopDpadHold();
        this.dpadTimer = window.setInterval(() => {
          this.world.stepDirection(d.dx, d.dy);
        }, 190);
      };

      const endHold = () => {
        btn.classList.remove('pressed');
        this.stopDpadHold();
      };

      btn.addEventListener('pointerdown', startHold);
      btn.addEventListener('pointerup', endHold);
      btn.addEventListener('pointercancel', endHold);
      btn.addEventListener('pointerleave', endHold);
    }
  }

  private stopDpadHold(): void {
    if (this.dpadTimer !== null) {
      clearInterval(this.dpadTimer);
      this.dpadTimer = null;
    }
  }

  private bindKeyboardControls(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      switch (e.key) {
        case 'w':
        case 'W':
        case 'ArrowUp':
          this.world.stepDirection(-1, -1);
          break;
        case 's':
        case 'S':
        case 'ArrowDown':
          this.world.stepDirection(1, 1);
          break;
        case 'a':
        case 'A':
        case 'ArrowLeft':
          this.world.stepDirection(-1, 1);
          break;
        case 'd':
        case 'D':
        case 'ArrowRight':
          this.world.stepDirection(1, -1);
          break;
        case '1':
          this.world.castTacticalSpell(0);
          break;
        case '2':
          this.world.castTacticalSpell(1);
          break;
        case '3':
          this.world.castTacticalSpell(2);
          break;
        case ' ':
          e.preventDefault();
          this.world.fireAtTargetOrFacing();
          break;
      }
    });
  }

  private bindSpellAndCombatButtons(): void {
    document.getElementById('btn-fire')?.addEventListener('click', () => {
      this.world.fireAtTargetOrFacing();
    });
    document.getElementById('btn-spell-0')?.addEventListener('click', () => {
      this.world.castTacticalSpell(0);
    });
    document.getElementById('btn-spell-1')?.addEventListener('click', () => {
      this.world.castTacticalSpell(1);
    });
    document.getElementById('btn-spell-2')?.addEventListener('click', () => {
      this.world.castTacticalSpell(2);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wKind = btn.dataset.weapon as WeaponKind;
        if (wKind) this.world.selectWeapon(wKind);
      });
    });

    document.getElementById('btn-build-wall')?.addEventListener('click', () => {
      this.world.buildBaseWallNearPlayer();
    });
    document.getElementById('btn-toggle-shield')?.addEventListener('click', () => {
      this.world.toggleBaseVulnerabilityForTest();
    });
    document.getElementById('btn-sim-death')?.addEventListener('click', () => {
      this.world.simulateLocalDeathAndDropLoot();
    });
  }

  private bindSystemControls(): void {
    document.getElementById('btn-cam-reset')?.addEventListener('click', () => this.renderer.resetCameraToPlayer());
    document.getElementById('btn-zoom-in')?.addEventListener('click', () => this.renderer.zoomBy(0.84));
    document.getElementById('btn-zoom-out')?.addEventListener('click', () => this.renderer.zoomBy(1.18));

    // Drawer tabs (Geo Privacy, Quadtree Sharding, Inventory/Loot)
    const tabs: Array<{ btnId: string; tab: 'geo' | 'shard' | 'bag' }> = [
      { btnId: 'tab-geo', tab: 'geo' },
      { btnId: 'tab-shard', tab: 'shard' },
      { btnId: 'tab-bag', tab: 'bag' }
    ];
    for (const t of tabs) {
      document.getElementById(t.btnId)?.addEventListener('click', () => {
        this.activeDrawerTab = this.activeDrawerTab === t.tab ? 'none' : t.tab;
        this.updateDrawerVisibility();
      });
    }
    document.getElementById('btn-close-drawer')?.addEventListener('click', () => {
      this.activeDrawerTab = 'none';
      this.updateDrawerVisibility();
    });

    // Geo privacy controls
    document.getElementById('btn-geo-gps')?.addEventListener('click', () => {
      this.world.bootstrapGeoLocation();
    });
    document.getElementById('btn-geo-sim-n')?.addEventListener('click', () => this.world.simulateGeoShift(0, 6));
    document.getElementById('btn-geo-sim-e')?.addEventListener('click', () => this.world.simulateGeoShift(6, 0));
    document.getElementById('btn-apply-offset')?.addEventListener('click', () => {
      const ox = Number((document.getElementById('input-offset-x') as HTMLInputElement)?.value ?? 14);
      const oy = Number((document.getElementById('input-offset-y') as HTMLInputElement)?.value ?? -11);
      const enabled = (document.getElementById('input-offset-enabled') as HTMLInputElement)?.checked ?? true;
      this.world.updatePrivacyOffset(ox, oy, enabled);
    });

    // Sharding / Peer simulation
    document.getElementById('btn-spawn-peer')?.addEventListener('click', () => {
      this.world.spawnNearbyVirtualPeer();
    });
    document.getElementById('btn-clear-peers')?.addEventListener('click', () => {
      this.world.clearVirtualPeers();
    });
  }

  private updateDrawerVisibility(): void {
    const drawer = document.getElementById('tactical-drawer');
    if (!drawer) return;
    drawer.classList.toggle('open', this.activeDrawerTab !== 'none');

    ['geo', 'shard', 'bag'].forEach((name) => {
      const panel = document.getElementById(`panel-${name}`);
      const btn = document.getElementById(`tab-${name}`);
      panel?.classList.toggle('active', this.activeDrawerTab === name);
      btn?.classList.toggle('active', this.activeDrawerTab === name);
    });
  }

  private render(snap: HudSnapshot): void {
    const setTxt = (id: string, txt: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    const p = snap.localPlayer;
    setTxt('hud-op-name', p.label);
    setTxt('hud-hp-text', `${p.hp}/${p.maxHp}`);
    setTxt('hud-mp-text', `${p.mp}/${p.maxMp}`);

    const hpFill = document.getElementById('hud-hp-fill');
    if (hpFill) hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;

    const mpFill = document.getElementById('hud-mp-fill');
    if (mpFill) mpFill.style.width = `${Math.max(0, (p.mp / p.maxMp) * 100)}%`;

    // Coordinates & Sharding telemetry
    setTxt('hud-public-sqm', `SQM (${snap.publicSqm.x}, ${snap.publicSqm.y})`);
    setTxt('hud-shard-badge', snap.localCell
      ? `Cell ${snap.localCell.cellId} · R=${snap.localCell.radiusSqm}m`
      : 'Macro Q');
    setTxt('hud-peer-count', `Nós: ${snap.peerCount + 1} (RTC ${snap.webrtcConnectedCount})`);

    // Shield status
    const shieldEl = document.getElementById('hud-shield-status');
    if (shieldEl) {
      if (snap.shieldRemainingSec > 0) {
        shieldEl.textContent = `Escudo ${snap.shieldRemainingSec}s`;
        shieldEl.className = 'badge badge-shield';
      } else {
        shieldEl.textContent = 'Vulnerável!';
        shieldEl.className = 'badge badge-vuln';
      }
    }

    // Active weapon highlight
    document.querySelectorAll<HTMLButtonElement>('[data-weapon]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weapon === p.equippedWeapon.id);
    });
    setTxt('hud-active-weapon', `${p.equippedWeapon.name} (${p.equippedWeapon.rangeSqm}m)`);

    // Geo privacy panel
    setTxt('geo-raw-coords', `${snap.geoRaw.lat.toFixed(5)}, ${snap.geoRaw.lng.toFixed(5)} (${snap.geoRaw.source.toUpperCase()})`);
    setTxt('geo-raw-sqm', `Real (${snap.rawSqm.x}, ${snap.rawSqm.y}) → Público (${snap.publicSqm.x}, ${snap.publicSqm.y})`);

    // Shard cells list
    const shardList = document.getElementById('shard-cell-list');
    if (shardList) {
      shardList.innerHTML = snap.allCells
        .slice(0, 8)
        .map((c) => `
          <div class="mini-row">
            <span><strong>${c.cellId}</strong> (${c.bounds.maxX - c.bounds.minX}m)</span>
            <span>Auth: <code>${(c.authorityNodeId ?? '-').slice(0, 9)}</code></span>
          </div>`)
        .join('');
    }

    // Consensus logs
    const logList = document.getElementById('consensus-log-list');
    if (logList) {
      logList.innerHTML = snap.consensusLogs.length === 0
        ? '<div class="mini-row muted">Sem eventos de consenso ainda.</div>'
        : snap.consensusLogs
            .slice(0, 6)
            .map((l) => `
              <div class="mini-row ${l.approved ? 'ok' : 'warn'}">
                <span>${l.summary}</span>
              </div>`)
            .join('');
    }

    // Inventory items + nearby world drops
    const invEl = document.getElementById('inventory-list');
    if (invEl) {
      invEl.innerHTML = snap.inventory.length === 0
        ? '<div class="mini-row muted">Mochila vazia (itens dropados no chão!)</div>'
        : snap.inventory
            .map((it) => `
              <button class="inv-item-btn" data-use-uid="${it.uid}">
                <span>${it.name}</span>
                <code>#${it.signatureHash.slice(0, 6)}</code>
              </button>`)
            .join('');
      invEl.querySelectorAll<HTMLButtonElement>('[data-use-uid]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.useUid) this.world.useMedkitOrEquipItem(b.dataset.useUid);
        });
      });
    }

    const dropsEl = document.getElementById('world-drops-list');
    if (dropsEl) {
      dropsEl.innerHTML = snap.worldDrops
        .slice(0, 6)
        .map((d) => `
          <button class="inv-item-btn drop" data-pickup-id="${d.dropId}">
            <span>📦 ${d.item.name} (${d.sqmX}, ${d.sqmY})</span>
            <span>Coletar</span>
          </button>`)
        .join('');
      dropsEl.querySelectorAll<HTMLButtonElement>('[data-pickup-id]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.pickupId) this.world.tryPickupDrop(b.dataset.pickupId);
        });
      });
    }
  }
}
