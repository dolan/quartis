/// <reference types="vite/client" />
import { APP_VERSION } from '../config/game.ts';
import type { GameEngine } from '../engine/GameEngine.ts';
import { resolveRestoreLocation, SAVE_SLOT_COUNT } from '../systems/SaveSystem.ts';

function publicAssetUrl(relativePath: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

type TitleSubView = 'main' | 'saves' | 'sound';

function formatSavedTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Full-screen atmospheric Title Sequence & Main Menu rendered over Nano Banana
 * Terresla key art (`public/assets/title-bg.png`) with `quartis-theme-song.mp3`.
 * Supports New Game, 3-Slot Load/Save, Sound Settings (mute + volume), and
 * live Male/Female protagonist toggle.
 */
export class TitleScreen {
  private readonly engine: GameEngine;
  private readonly rootEl: HTMLElement;
  private readonly toolbarRootEl: HTMLElement | null;
  private open = false;
  private subView: TitleSubView = 'main';
  private feedback: { text: string; tone: 'ok' | 'warn' } | null = null;
  private secondaryReturnCallback: (() => void) | null = null;
  private secondaryLoadedCallback: (() => void) | null = null;
  private newGameCallback: (() => void) | null = null;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.rootEl = document.getElementById('title-screen')!;
    this.toolbarRootEl = document.getElementById('toolbar-root');

    this.rootEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.rootEl.addEventListener('click', (e) => {
      if (this.secondaryReturnCallback && e.target === this.rootEl) {
        this.closeSecondaryDialog();
      }
    });
  }

  onNewGameStarted(cb: () => void): void {
    this.newGameCallback = cb;
  }

  isOpen(): boolean {
    return this.open;
  }

  refreshControllerBadge(): void {
    const el = this.rootEl.querySelector('#title-controller-status');
    const gpName = this.engine.getConnectedGamepadName();
    if (el) {
      el.textContent = gpName
        ? `🎮 ${gpName} connected — D-Pad/Stick + A`
        : 'Tap, press a key, or connect your Xbox / PowerA USB controller below';
    }
    const usbBtn = this.rootEl.querySelector<HTMLButtonElement>('#title-btn-usb-xbox');
    if (usbBtn) {
      usbBtn.textContent = gpName ? `🎮 ${gpName}` : '🎮 Connect Xbox USB';
      usbBtn.dataset.connected = String(Boolean(gpName));
    }
  }

  show(initialView: TitleSubView = 'main'): void {
    this.open = true;
    this.subView = initialView;
    this.feedback = null;
    this.secondaryReturnCallback = null;
    this.secondaryLoadedCallback = null;
    this.rootEl.classList.remove('secondary-dialog-mode');
    this.engine.setTitleScreenOpen(true);
    this.rootEl.hidden = false;
    if (this.toolbarRootEl) {
      this.toolbarRootEl.hidden = true;
    }
    this.render();
  }

  /**
   * Opens the shared Save/Load or Sound Settings dialog over the paused game
   * without switching music to the title theme. Closing invokes `onReturn`
   * so the Pause/Inventory screen pops right back to where the player left off.
   */
  openSecondaryDialog(
    view: 'saves' | 'sound',
    onReturn: () => void,
    onSaveLoaded?: () => void,
  ): void {
    this.open = true;
    this.subView = view;
    this.feedback = null;
    this.secondaryReturnCallback = onReturn;
    this.secondaryLoadedCallback = onSaveLoaded ?? null;
    this.rootEl.classList.add('secondary-dialog-mode');
    this.rootEl.hidden = false;
    this.render();
  }

  closeSecondaryDialog(): void {
    const onReturn = this.secondaryReturnCallback;
    this.open = false;
    this.feedback = null;
    this.secondaryReturnCallback = null;
    this.secondaryLoadedCallback = null;
    this.rootEl.classList.remove('secondary-dialog-mode');
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
    onReturn?.();
  }

  hide(): void {
    if (!this.open) return;
    const wasSecondary = this.secondaryReturnCallback !== null;
    this.open = false;
    this.feedback = null;
    this.secondaryReturnCallback = null;
    this.secondaryLoadedCallback = null;
    this.rootEl.classList.remove('secondary-dialog-mode');
    if (!wasSecondary) {
      this.engine.setTitleScreenOpen(false);
    }
    this.rootEl.hidden = true;
    if (!wasSecondary && this.toolbarRootEl) {
      this.toolbarRootEl.hidden = false;
    }
  }

  private render(): void {
    const avatar = this.engine.getAvatar();
    const hasSession = this.engine.hasActiveSession();
    const spriteSrc = publicAssetUrl(
      avatar === 'female'
        ? 'assets/sprites/chars/player_female/south.png'
        : 'assets/sprites/chars/player_male/south.png',
    );
    const titleBgSrc = publicAssetUrl('assets/title-bg.jpg');

    const feedbackHtml = this.feedback
      ? `<div class="title-feedback ${this.feedback.tone}">${this.feedback.text}</div>`
      : '';

    let panelHtml = '';

    if (this.subView === 'main') {
      panelHtml = `
        <div class="title-menu-stack">
          ${
            hasSession
              ? `<button type="button" class="title-btn primary" id="title-btn-resume">Resume Game</button>`
              : ''
          }
          <button type="button" class="title-btn ${hasSession ? '' : 'primary'}" id="title-btn-new">
            New Game
          </button>
          <button type="button" class="title-btn" id="title-btn-saves">
            Load / Save
          </button>
          <button type="button" class="title-btn" id="title-btn-sound">
            Sound Settings
          </button>
          <button type="button" class="title-btn title-gender-btn" id="title-btn-gender">
            <span class="title-gender-preview">
              <img src="${spriteSrc}" alt="${avatar} protagonist" />
            </span>
            <span class="title-gender-copy">
              <strong>Character: ${avatar === 'female' ? 'Female' : 'Male'}</strong>
              <small>Tap to switch • Identical stats</small>
            </span>
          </button>
        </div>
      `;
    } else if (this.subView === 'saves') {
      const slots = this.engine.getSaveSlotSummaries();
      const slotsHtml = slots
        .map(({ slot, summary }) => {
          if (!summary) {
            return `
              <div class="title-slot empty">
                <div class="title-slot-info">
                  <strong>Slot ${slot}</strong>
                  <span class="title-slot-sub">Empty Colony Ledger</span>
                </div>
                <div class="title-slot-actions">
                  ${
                    hasSession
                      ? `<button type="button" class="title-mini-btn save" data-slot-action="save" data-slot="${slot}">SAVE</button>`
                      : `<span class="title-slot-empty-tag">NO DATA</span>`
                  }
                </div>
              </div>
            `;
          }
          return `
            <div class="title-slot filled">
              <div class="title-slot-info">
                <div class="title-slot-head">
                  <strong>Slot ${slot}</strong>
                  <span>LV ${summary.level} • ${summary.avatar.toUpperCase()} • ${summary.gold} G</span>
                </div>
                <div class="title-slot-sub">${summary.savedMapName} • ${formatSavedTime(summary.savedAtIso)}</div>
                <div class="title-slot-respawn">Respawn: ${summary.restoreLabel}</div>
              </div>
              <div class="title-slot-actions">
                <button type="button" class="title-mini-btn load" data-slot-action="load" data-slot="${slot}">LOAD</button>
                ${
                  hasSession
                    ? `<button type="button" class="title-mini-btn save" data-slot-action="save" data-slot="${slot}">SAVE</button>`
                    : ''
                }
                <button type="button" class="title-mini-btn clear" data-slot-action="clear" data-slot="${slot}">✕</button>
              </div>
            </div>
          `;
        })
        .join('');

      const currentRestore = hasSession
        ? resolveRestoreLocation(this.engine.getCurrentMapId())
        : null;
      panelHtml = `
        <div class="title-subpanel">
          <div class="title-subpanel-head">
            <h3>Colony Ledger (${SAVE_SLOT_COUNT} Slots)</h3>
            <button type="button" class="title-back-btn" id="title-btn-back">← Back</button>
          </div>
          ${feedbackHtml}
          <div class="title-slots-list">${slotsHtml}</div>
          <p class="title-subnote">
            ${
              currentRestore
                ? `Saving now sets respawn to: <strong>${currentRestore.label}</strong>.`
                : 'Select a saved slot to resume, or start a New Game from the main menu.'
            }
          </p>
        </div>
      `;
    } else {
      const muted = this.engine.isMusicMuted();
      const volPct = Math.round(this.engine.getMusicVolume() * 100);
      const sfxMuted = this.engine.isSfxMuted();
      const sfxVolPct = Math.round(this.engine.getSfxVolume() * 100);
      panelHtml = `
        <div class="title-subpanel">
          <div class="title-subpanel-head">
            <h3>Sound Settings</h3>
            <button type="button" class="title-back-btn" id="title-btn-back">← Back</button>
          </div>
          <div class="title-sound-controls">
            <div class="title-sound-row">
              <div>
                <strong>Background Music</strong>
                <div class="title-subnote">Title theme, Terresla, villages, underworlds &amp; boss fights</div>
              </div>
              <button
                type="button"
                class="title-mini-btn ${muted ? 'muted' : 'load'}"
                id="title-btn-mute-toggle"
              >
                ${muted ? 'MUTED' : 'ON'}
              </button>
            </div>
            <div class="title-sound-row slider-row">
              <label for="title-vol-slider">
                <strong>Music Volume</strong>
                <span id="title-vol-label">${volPct}%</span>
              </label>
              <input
                id="title-vol-slider"
                type="range"
                min="0"
                max="100"
                step="5"
                value="${volPct}"
              />
            </div>
            <div class="title-sound-row">
              <div>
                <strong>Sound Effects</strong>
                <div class="title-subnote">Combat, footsteps, hazards, pickups, crafting &amp; UI</div>
              </div>
              <button
                type="button"
                class="title-mini-btn ${sfxMuted ? 'muted' : 'load'}"
                id="title-btn-sfx-mute-toggle"
              >
                ${sfxMuted ? 'MUTED' : 'ON'}
              </button>
            </div>
            <div class="title-sound-row slider-row">
              <label for="title-sfx-vol-slider">
                <strong>SFX Volume</strong>
                <span id="title-sfx-vol-label">${sfxVolPct}%</span>
              </label>
              <input
                id="title-sfx-vol-slider"
                type="range"
                min="0"
                max="100"
                step="5"
                value="${sfxVolPct}"
              />
            </div>
            <div class="title-sound-row">
              <div>
                <strong>Build Version</strong>
                <div class="title-subnote">Current Quartis client release</div>
              </div>
              <span class="title-version-badge" id="settings-version-badge">v${APP_VERSION}</span>
            </div>
          </div>
        </div>
      `;
    }

    if (this.secondaryReturnCallback) {
      this.rootEl.innerHTML = `
        <div class="title-secondary-shell">
          <main class="title-panel">
            ${panelHtml}
          </main>
        </div>
      `;
    } else {
      this.rootEl.innerHTML = `
      <div class="title-backdrop" style="background-image: url('${titleBgSrc}')" aria-hidden="true"></div>
      <div class="title-vignette" aria-hidden="true"></div>
      <div class="title-content">
        <header class="title-hero">
          <div class="title-eyebrow">TERRESLA COLONY • THE LATTICE INTERCONNECT</div>
          <h1 class="title-logo">QUARTIS</h1>
          <div class="title-tagline">The Pinhole &amp; The Bed</div>
        </header>
        <main class="title-panel">
          ${panelHtml}
        </main>
        <footer class="title-footer">
          ${
            this.engine.isWebUsbAvailable()
              ? `<button
                  type="button"
                  class="title-usb-btn"
                  id="title-btn-usb-xbox"
                  data-connected="${Boolean(this.engine.getConnectedGamepadName())}"
                >
                  ${
                    this.engine.getConnectedGamepadName()
                      ? `🎮 ${this.engine.getConnectedGamepadName()}`
                      : '🎮 Connect Xbox USB'
                  }
                </button>`
              : ''
          }
          <span id="title-controller-status">${
            this.engine.getConnectedGamepadName()
              ? `🎮 ${this.engine.getConnectedGamepadName()} connected — D-Pad/Stick + A`
              : 'Tap, press a key, or connect your Xbox / PowerA USB controller'
          }</span>
        </footer>
      </div>
    `;
    }

    this.bindEvents();
  }

  private bindEvents(): void {
    this.rootEl.querySelector('#title-btn-resume')?.addEventListener('click', () => {
      this.hide();
    });

    this.rootEl.querySelector('#title-btn-new')?.addEventListener('click', () => {
      const avatar = this.engine.getAvatar();
      this.engine.startNewGame(avatar);
      this.hide();
      this.newGameCallback?.();
    });

    this.rootEl.querySelector('#title-btn-saves')?.addEventListener('click', () => {
      this.subView = 'saves';
      this.feedback = null;
      this.render();
    });

    this.rootEl.querySelector('#title-btn-sound')?.addEventListener('click', () => {
      this.subView = 'sound';
      this.feedback = null;
      this.render();
    });

    this.rootEl.querySelector('#title-btn-gender')?.addEventListener('click', () => {
      this.engine.toggleAvatar();
      this.render();
    });

    this.rootEl.querySelector('#title-btn-back')?.addEventListener('click', () => {
      if (this.secondaryReturnCallback) {
        this.closeSecondaryDialog();
        return;
      }
      this.subView = 'main';
      this.feedback = null;
      this.render();
    });

    this.rootEl.querySelector('#title-btn-usb-xbox')?.addEventListener('click', async () => {
      const res = await this.engine.connectXbox360Usb();
      if (!res.ok) {
        const el = this.rootEl.querySelector('#title-controller-status');
        if (el) el.textContent = res.error;
      } else {
        this.refreshControllerBadge();
      }
    });

    this.rootEl.querySelectorAll<HTMLButtonElement>('[data-slot-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.slot);
        const action = btn.dataset.slotAction;
        if (!Number.isInteger(slot)) return;

        if (action === 'load') {
          const ok = this.engine.loadGameFromSlot(slot);
          if (ok) {
            const onLoaded = this.secondaryLoadedCallback;
            this.hide();
            onLoaded?.();
          } else {
            this.feedback = { text: `Slot ${slot} has no valid save data.`, tone: 'warn' };
            this.render();
          }
        } else if (action === 'save') {
          const ok = this.engine.saveGameToSlot(slot);
          this.feedback = ok
            ? { text: `Saved current run to Slot ${slot}.`, tone: 'ok' }
            : { text: `Failed to save to Slot ${slot}.`, tone: 'warn' };
          this.render();
        } else if (action === 'clear') {
          this.engine.clearSaveSlot(slot);
          this.feedback = { text: `Cleared Slot ${slot}.`, tone: 'ok' };
          this.render();
        }
      });
    });

    this.rootEl.querySelector('#title-btn-mute-toggle')?.addEventListener('click', () => {
      this.engine.toggleMusicMute();
      this.render();
    });

    const volSlider = this.rootEl.querySelector<HTMLInputElement>('#title-vol-slider');
    const volLabel = this.rootEl.querySelector<HTMLElement>('#title-vol-label');
    volSlider?.addEventListener('input', () => {
      const pct = Number(volSlider.value);
      this.engine.setMusicVolume(pct / 100);
      if (volLabel) {
        volLabel.textContent = `${pct}%`;
      }
      if (pct > 0 && this.engine.isMusicMuted()) {
        this.engine.toggleMusicMute();
        this.render();
      }
    });

    this.rootEl.querySelector('#title-btn-sfx-mute-toggle')?.addEventListener('click', () => {
      this.engine.toggleSfxMute();
      this.render();
    });

    const sfxVolSlider = this.rootEl.querySelector<HTMLInputElement>('#title-sfx-vol-slider');
    const sfxVolLabel = this.rootEl.querySelector<HTMLElement>('#title-sfx-vol-label');
    sfxVolSlider?.addEventListener('input', () => {
      const pct = Number(sfxVolSlider.value);
      this.engine.setSfxVolume(pct / 100);
      if (sfxVolLabel) {
        sfxVolLabel.textContent = `${pct}%`;
      }
      if (pct > 0 && this.engine.isSfxMuted()) {
        this.engine.toggleSfxMute();
        this.render();
      } else if (pct > 0) {
        this.engine.playSfxPreview();
      }
    });
  }
}
