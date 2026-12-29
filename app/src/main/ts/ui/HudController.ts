import { IsometricRenderer } from '../engine/IsometricRenderer';
import { TacticalGameWorld } from '../gameplay/TacticalGameWorld';
import { BiomeType, HERO_CATALOG, HeroClassId, HudSnapshot } from '../types/core';

const CD_CIRCUMFERENCE = 132;

/**
 * Coordinates Start Screen (New Game / Load Game), Hero Selection + Mini Tutorial,
 * Minimalist Warcraft III Portrait Pill + Gear/Radar Modal, and the Single Unified Star Pad.
 */
export class HudController {
  private readonly world: TacticalGameWorld;
  private readonly renderer: IsometricRenderer;

  private joyTimer: number | null = null;
  private joyDirX = 0;
  private joyDirY = 0;
  private activePointerId: number | null = null;
  private cooldownTimer: number | null = null;

  private drawerOpen = false;
  private activeDrawerTab: 'geo' | 'shard' | 'bag' = 'bag';
  private selectedHero: HeroClassId = 'PALADIN';
  private inGame = false;

  constructor(world: TacticalGameWorld, renderer: IsometricRenderer) {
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

  private setScreen(screen: 'start' | 'hero' | 'game'): void {
    this.inGame = screen === 'game';
    document.getElementById('screen-start')?.classList.toggle('active', screen === 'start');
    document.getElementById('screen-hero-select')?.classList.toggle('active', screen === 'hero');
    document.getElementById('hud-root')?.classList.toggle('hud-hidden', screen !== 'game');
    if (screen === 'start') {
      this.world.setGameActive(false);
      this.refreshSavedGameMeta();
    }
  }

  private refreshSavedGameMeta(): void {
    const loadBtn = document.getElementById('btn-start-load') as HTMLButtonElement | null;
    const metaEl = document.getElementById('load-save-meta');
    const saved = this.world.getSavedGameSummary();
    if (!loadBtn || !metaEl) return;

    if (saved) {
      const hero = HERO_CATALOG[saved.heroClass];
      loadBtn.disabled = false;
      metaEl.textContent = `${hero.name} · ${saved.biomeLabel} · ${saved.hp} HP`;
    } else {
      loadBtn.disabled = true;
      metaEl.textContent = 'Nenhum progresso salvo';
    }
  }

  private renderHeroTutorial(heroId: HeroClassId): void {
    this.selectedHero = heroId;
    const spec = HERO_CATALOG[heroId];

    document.querySelectorAll<HTMLButtonElement>('[data-hero]').forEach((card) => {
      card.classList.toggle('active', card.dataset.hero === heroId);
    });

    const setTxt = (id: string, txt: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setTxt('tut-hero-faction', spec.faction);
    setTxt('tut-hero-name', spec.name);
    setTxt('tut-hero-role', `${spec.role} · ${spec.maxHp} HP / ${spec.maxMp} MP`);

    const stepsEl = document.getElementById('tut-steps-list');
    if (stepsEl) {
      stepsEl.innerHTML = spec.tutorialSteps.map((s) => `<li>${s}</li>`).join('');
    }
  }

  private bindStartAndHeroScreens(): void {
    document.getElementById('btn-start-new')?.addEventListener('click', () => {
      this.setScreen('hero');
    });

    document.getElementById('btn-start-load')?.addEventListener('click', () => {
      if (this.world.loadSavedGame()) {
        this.setScreen('game');
        this.renderer.resetCameraToPlayer();
      }
    });

    document.getElementById('btn-hero-back')?.addEventListener('click', () => {
      this.setScreen('start');
    });

    document.querySelectorAll<HTMLButtonElement>('[data-hero]').forEach((card) => {
      card.addEventListener('click', () => {
        const heroId = card.dataset.hero as HeroClassId;
        if (heroId) this.renderHeroTutorial(heroId);
      });
    });

    document.getElementById('btn-hero-confirm')?.addEventListener('click', () => {
      this.world.startNewGame(this.selectedHero);
      this.setScreen('game');
      this.renderer.resetCameraToPlayer();
    });

    document.getElementById('btn-return-start')?.addEventListener('click', () => {
      this.drawerOpen = false;
      this.updateDrawerVisibility();
      this.world.saveGameProgress();
      this.setScreen('start');
    });
  }

  /**
   * Central 8-direction continuous touch/drag joystick inside #star-pad.
   * Quantizes screen angle into 8 isometric SQM directions so N/NE/E/SE/S/SW/W/NW move seamlessly.
   */
  private bindStarPadJoystick(): void {
    const core = document.getElementById('star-core');
    const nub = document.getElementById('star-nub');
    if (!core || !nub) return;

    const updateFromPointer = (clientX: number, clientY: number) => {
      const rect = core.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const maxPull = rect.width * 0.36;

      if (dist < 6) {
        nub.style.transform = 'translate(-50%, -50%)';
        this.joyDirX = 0;
        this.joyDirY = 0;
        return;
      }

      const clamped = Math.min(dist, maxPull);
      const nx = dx / dist;
      const ny = dy / dist;
      nub.style.transform = `translate(calc(-50% + ${(nx * clamped).toFixed(1)}px), calc(-50% + ${(ny * clamped).toFixed(1)}px))`;

      // Snap screen angle into 8 sectors and project onto isometric SQM axes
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
      core.classList.remove('dragging');
      nub.style.transform = 'translate(-50%, -50%)';
    };

    core.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.activePointerId = e.pointerId;
      try {
        core.setPointerCapture(e.pointerId);
      } catch {
        // Ignore on browsers without pointer capture
      }
      core.classList.add('dragging');
      updateFromPointer(e.clientX, e.clientY);
      startTimer();
    });

    core.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.activePointerId !== e.pointerId) return;
      e.preventDefault();
      updateFromPointer(e.clientX, e.clientY);
    });

    core.addEventListener('pointerup', (e: PointerEvent) => {
      if (this.activePointerId === e.pointerId) resetJoystick();
    });
    core.addEventListener('pointercancel', resetJoystick);
  }

  private stopJoystickLoop(): void {
    if (this.joyTimer !== null) {
      clearInterval(this.joyTimer);
      this.joyTimer = null;
    }
  }

  private bindStarPadTips(): void {
    document.getElementById('btn-auto-toggle')?.addEventListener('click', () => this.world.toggleAutoMode());
    document.getElementById('star-btn-attack')?.addEventListener('click', () => this.world.fireAtTargetOrFacing());
    document.getElementById('star-btn-spell-0')?.addEventListener('click', () => this.world.castTacticalSpell(0));
    document.getElementById('star-btn-spell-1')?.addEventListener('click', () => this.world.castTacticalSpell(1));
    document.getElementById('star-btn-spell-2')?.addEventListener('click', () => this.world.castTacticalSpell(2));
    document.getElementById('star-btn-interact')?.addEventListener('click', () => this.world.interactOrBuild());
    document.getElementById('star-btn-weapon')?.addEventListener('click', () => this.world.cycleWeapon());

    document.getElementById('btn-toggle-shield')?.addEventListener('click', () => this.world.toggleBaseVulnerabilityForTest());
    document.getElementById('btn-sim-death')?.addEventListener('click', () => this.world.simulateLocalDeathAndDropLoot());
  }

  private startCooldownLoop(): void {
    this.cooldownTimer = window.setInterval(() => {
      if (!this.inGame) return;
      const cds = this.world.getCombatCooldowns();

      this.applyCooldownRing('star-btn-attack', 'cd-ring-attack', cds.fireRatio);
      this.applyCooldownRing('star-btn-spell-0', 'cd-ring-0', cds.spellRatios[0]);
      this.applyCooldownRing('star-btn-spell-1', 'cd-ring-1', cds.spellRatios[1]);
      this.applyCooldownRing('star-btn-spell-2', 'cd-ring-2', cds.spellRatios[2]);

      const interactBtn = document.getElementById('star-btn-interact');
      const interactLbl = document.getElementById('lbl-interact');
      if (interactBtn && interactLbl) {
        interactBtn.classList.toggle('loot-ready', cds.nearbyDrop);
        interactLbl.textContent = cds.nearbyDrop ? 'Coletar' : 'Muro';
      }
    }, 50);
  }

  private applyCooldownRing(btnId: string, ringId: string, ratio: number): void {
    const btn = document.getElementById(btnId);
    const ring = document.getElementById(ringId) as SVGCircleElement | null;
    if (!btn || !ring) return;
    btn.classList.toggle('cooling', ratio > 0.02);
    // ratio 1 -> 0 shrinks the golden ring down smoothly until ready
    ring.style.strokeDashoffset = (CD_CIRCUMFERENCE * (1 - ratio)).toFixed(1);
  }

  private bindKeyboardControls(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || !this.inGame) return;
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
        case 'e':
        case 'E':
          this.world.interactOrBuild();
          break;
        case 'q':
        case 'Q':
          this.world.cycleWeapon();
          break;
        case ' ':
          e.preventDefault();
          this.world.fireAtTargetOrFacing();
          break;
      }
    });
  }

  private bindSystemControls(): void {
    document.getElementById('btn-cam-reset')?.addEventListener('click', () => this.renderer.resetCameraToPlayer());
    document.getElementById('btn-zoom-in')?.addEventListener('click', () => this.renderer.zoomBy(0.84));
    document.getElementById('btn-zoom-out')?.addEventListener('click', () => this.renderer.zoomBy(1.18));

    document.getElementById('btn-menu-toggle')?.addEventListener('click', () => {
      this.drawerOpen = !this.drawerOpen;
      this.updateDrawerVisibility();
    });
    document.getElementById('btn-close-drawer')?.addEventListener('click', () => {
      this.drawerOpen = false;
      this.updateDrawerVisibility();
    });

    const tabs: Array<{ btnId: string; tab: 'geo' | 'shard' | 'bag' }> = [
      { btnId: 'tab-bag', tab: 'bag' },
      { btnId: 'tab-geo', tab: 'geo' },
      { btnId: 'tab-shard', tab: 'shard' }
    ];
    for (const t of tabs) {
      document.getElementById(t.btnId)?.addEventListener('click', () => {
        this.activeDrawerTab = t.tab;
        this.drawerOpen = true;
        this.updateDrawerVisibility();
      });
    }

    document.getElementById('btn-geo-gps')?.addEventListener('click', () => void this.world.bootstrapGeoLocation());
    document.getElementById('btn-scale-15')?.addEventListener('click', () => void this.world.setSqmScale(1.5));
    document.getElementById('btn-scale-20')?.addEventListener('click', () => void this.world.setSqmScale(2.0));

    document.querySelectorAll<HTMLButtonElement>('[data-biome-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const biome = btn.dataset.biomePreset as BiomeType;
        if (biome) void this.world.selectRegionalPreset(biome);
      });
    });

    document.getElementById('btn-apply-offset')?.addEventListener('click', () => {
      const ox = Number((document.getElementById('input-offset-x') as HTMLInputElement)?.value ?? 12);
      const oy = Number((document.getElementById('input-offset-y') as HTMLInputElement)?.value ?? -10);
      const enabled = (document.getElementById('input-offset-enabled') as HTMLInputElement)?.checked ?? true;
      this.world.updatePrivacyOffset(ox, oy, enabled);
    });

    document.getElementById('btn-spawn-peer')?.addEventListener('click', () => this.world.spawnNearbyVirtualPeer());
    document.getElementById('btn-clear-peers')?.addEventListener('click', () => this.world.clearVirtualPeers());
  }

  private updateDrawerVisibility(): void {
    const drawer = document.getElementById('tactical-drawer');
    if (!drawer) return;
    drawer.classList.toggle('open', this.drawerOpen);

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
    setTxt('hud-op-name', p.label.split(' ')[0]);
    setTxt('hud-hp-text', `${p.hp}/${p.maxHp}`);
    setTxt('hud-mp-text', `${p.mp}/${p.maxMp}`);

    const hpFill = document.getElementById('hud-hp-fill');
    if (hpFill) hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;

    const mpFill = document.getElementById('hud-mp-fill');
    if (mpFill) mpFill.style.width = `${Math.max(0, (p.mp / p.maxMp) * 100)}%`;

    const portraitEl = document.getElementById('hud-hero-portrait');
    if (portraitEl) {
      const primaryHex = `#${snap.heroSpec.primaryColorHex.toString(16).padStart(6, '0')}`;
      const accentHex = `#${snap.heroSpec.accentColorHex.toString(16).padStart(6, '0')}`;
      portraitEl.innerHTML = `
        <svg viewBox="0 0 40 40" width="36" height="36">
          <circle cx="20" cy="20" r="18" fill="#131926" stroke="${accentHex}" stroke-width="2" />
          <circle cx="20" cy="15" r="6.5" fill="#fde68a" />
          <path d="M9 34c2-6.5 6.5-9.5 11-9.5s9 3 11 9.5" fill="${primaryHex}" />
        </svg>
        <span class="live-dot"></span>`;
    }

    const autoBtn = document.getElementById('btn-auto-toggle');
    if (autoBtn) autoBtn.classList.toggle('active', snap.autoEnabled);

    // Star Pad tip labels
    setTxt('lbl-spell-0', snap.heroSpec.spellNames[0].split(' ')[0]);
    setTxt('lbl-spell-1', snap.heroSpec.spellNames[1].split(' ')[0]);
    setTxt('lbl-spell-2', snap.heroSpec.spellNames[2].split(' ')[0]);
    setTxt('lbl-weapon', p.equippedWeapon.name.split(' ')[0]);

    setTxt('hud-biome-badge', snap.geoProfile.regionLabel.split('/')[0].trim());
    setTxt('hud-public-sqm', `SQM (${snap.publicSqm.x}, ${snap.publicSqm.y})`);
    setTxt('hud-shard-badge', snap.localCell ? `Cell ${snap.localCell.cellId} · R=${snap.localCell.radiusSqm}m` : 'Macro Q');
    setTxt('hud-peer-count', `Nós: ${snap.peerCount + 1} · Fauna: ${snap.creatures.length}`);

    const shieldEl = document.getElementById('hud-shield-status');
    if (shieldEl) {
      if (snap.shieldRemainingSec > 0) {
        shieldEl.textContent = `${snap.shieldRemainingSec}s`;
        shieldEl.className = 'chip chip-shield';
      } else {
        shieldEl.textContent = 'Vuln';
        shieldEl.className = 'chip chip-vuln';
      }
    }

    setTxt('hud-active-weapon', `${p.equippedWeapon.name} (${p.equippedWeapon.rangeSqm + snap.heroSpec.bonusRange} SQM)`);

    setTxt('geo-raw-coords', `${snap.geoRaw.lat.toFixed(4)}, ${snap.geoRaw.lng.toFixed(4)}`);
    setTxt('geo-osm-stats', `${snap.geoProfile.regionLabel} · ${snap.geoProfile.roadCount} vias, ${snap.geoProfile.buildingCount} prédios`);
    document.getElementById('btn-scale-15')?.classList.toggle('active', snap.sqmMeters <= 1.6);
    document.getElementById('btn-scale-20')?.classList.toggle('active', snap.sqmMeters > 1.6);

    const shardList = document.getElementById('shard-cell-list');
    if (shardList) {
      shardList.innerHTML = snap.allCells
        .slice(0, 6)
        .map((c) => `
          <div class="mini-row">
            <span><strong>${c.cellId}</strong> (${c.bounds.maxX - c.bounds.minX} SQM)</span>
            <span>Auth: <code>${(c.authorityNodeId ?? '-').slice(0, 9)}</code></span>
          </div>`)
        .join('');
    }

    const logList = document.getElementById('consensus-log-list');
    if (logList) {
      logList.innerHTML = snap.consensusLogs.length === 0
        ? '<div class="mini-row muted">Sem eventos de consenso ainda.</div>'
        : snap.consensusLogs
            .slice(0, 5)
            .map((l) => `<div class="mini-row ${l.approved ? 'ok' : 'warn'}"><span>${l.summary}</span></div>`)
            .join('');
    }

    const invEl = document.getElementById('inventory-list');
    if (invEl) {
      invEl.innerHTML = snap.inventory.length === 0
        ? '<div class="mini-row muted">Mochila vazia</div>'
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
            <span>${d.item.name} (${d.sqmX}, ${d.sqmY})</span>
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

  public dispose(): void {
    this.stopJoystickLoop();
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }
}
