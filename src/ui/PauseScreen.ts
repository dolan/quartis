import { MATTER_PRINTER_RECIPES } from '../config/recipes.ts';
import { getFoodItemById } from '../config/shops.ts';
import { getLocalizedLore, t } from '../i18n/i18n.ts';
import type { GameEngine } from '../engine/GameEngine.ts';
import { MiniMapRenderer } from '../render/MiniMapRenderer.ts';
import { getEffectiveAttack, getEffectiveDefense } from '../systems/Progression.ts';
import { DUNGEON_MAP_IDS, resolveRestoreLocation } from '../systems/SaveSystem.ts';
import { OVERWORLD_SECTORS } from '../world/overworld/OverworldAtlas.ts';

export type PauseTab = 'inventory' | 'archive' | 'map';
export type MapViewMode = 'auto' | 'overworld' | 'local';

const PERMANENT_UNLOCKS = MATTER_PRINTER_RECIPES.filter((r) => r.isPermanentUnlock);

const SALVAGE_LABELS: Record<string, string> = {
  raw_basalt_slag: 'Raw Basalt Slag',
  tinted_silica: 'Tinted Silica',
  basin_ceramic: 'Basin Ceramic',
  sunken_relay_core: 'Sunken Relay Core',
  magmasa_vent_core: 'Magmasa Vent Core',
  high_purity_quartis: 'High-Purity Quartis',
  refined_feedstock: 'Refined Feedstock',
};

/**
 * Zelda-style Modal Pause Screen hosting:
 * 1. Advanced Status & Inventory (character stats, permanent gear/keyTools, salvage,
 *    and context-sensitive Dungeon Keycards / Breakers / Boss Artifacts)
 * 2. Permanent Lore Archive (re-read collected books, diaries, notes, and field logs
 *    across multiple pages—Informational NPCs are never archived here)
 * 3. Fog-of-War Mini-Terrain Map (8x6 Terresla Overworld Atlas + Local Dungeon Map)
 */
export class PauseScreen {
  private readonly engine: GameEngine;
  private readonly miniMap = new MiniMapRenderer();

  private readonly rootEl: HTMLElement;
  private readonly tabInvBtn: HTMLButtonElement;
  private readonly tabArchiveBtn: HTMLButtonElement;
  private readonly tabMapBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly panelInv: HTMLElement;
  private readonly panelArchive: HTMLElement;
  private readonly panelMap: HTMLElement;
  private readonly mapCanvas: HTMLCanvasElement;
  private readonly mapTitleEl: HTMLElement;
  private readonly mapMetaEl: HTMLElement;
  private readonly mapToggleBtn: HTMLButtonElement;

  private activeTab: PauseTab = 'inventory';
  private mapViewMode: MapViewMode = 'auto';
  private open = false;
  private animRafId: number | null = null;

  // Inline multi-page reader state inside the Permanent Lore Archive tab
  private selectedArchiveLoreId: string | null = null;
  private selectedArchivePage = 0;
  private saveFeedbackMessage: string | null = null;

  constructor(engine: GameEngine) {
    this.engine = engine;

    this.rootEl = document.getElementById('pause-screen')!;
    this.tabInvBtn = document.getElementById('pause-tab-inv') as HTMLButtonElement;
    this.tabArchiveBtn = document.getElementById('pause-tab-archive') as HTMLButtonElement;
    this.tabMapBtn = document.getElementById('pause-tab-map') as HTMLButtonElement;
    this.closeBtn = document.getElementById('pause-close') as HTMLButtonElement;
    this.panelInv = document.getElementById('pause-panel-inv')!;
    this.panelArchive = document.getElementById('pause-panel-archive')!;
    this.panelMap = document.getElementById('pause-panel-map')!;
    this.mapCanvas = document.getElementById('pause-map-canvas') as HTMLCanvasElement;
    this.mapTitleEl = document.getElementById('pause-map-title')!;
    this.mapMetaEl = document.getElementById('pause-map-meta')!;
    this.mapToggleBtn = document.getElementById('pause-map-toggle') as HTMLButtonElement;

    this.tabInvBtn.textContent = t('tab.inventory');
    this.tabArchiveBtn.textContent = t('tab.archive');
    this.tabMapBtn.textContent = t('tab.map');
    this.closeBtn.textContent = t('btn.resume');

    this.rootEl.addEventListener('pointerdown', (e) => e.stopPropagation());

    this.tabInvBtn.addEventListener('click', () => this.setTab('inventory'));
    this.tabArchiveBtn.addEventListener('click', () => this.setTab('archive'));
    this.tabMapBtn.addEventListener('click', () => this.setTab('map'));
    this.closeBtn.addEventListener('click', () => this.close());
    this.mapToggleBtn.addEventListener('click', () => {
      const snap = this.engine.getPauseSnapshot();
      const showingOverworld = this.isShowingOverworld(snap.mapDef.gridCoord !== undefined);
      this.mapViewMode = showingOverworld ? 'local' : 'overworld';
      this.renderMapView();
    });

    this.rootEl.addEventListener('click', (e) => {
      if (e.target === this.rootEl) {
        this.close();
      }
    });
  }

  isOpen(): boolean {
    return this.open;
  }

  toggle(tab: PauseTab): void {
    if (this.open && this.activeTab === tab) {
      this.close();
    } else {
      this.openWithTab(tab);
    }
  }

  openWithTab(tab: PauseTab): void {
    this.open = true;
    this.activeTab = tab;
    this.mapViewMode = 'auto';
    this.saveFeedbackMessage = null;
    this.engine.setPauseScreenOpen(true);
    this.rootEl.hidden = false;
    this.syncTabs();
    this.refreshContent();
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.engine.setPauseScreenOpen(false);
    this.rootEl.hidden = true;
    this.stopMapPulseLoop();
  }

  setTab(tab: PauseTab): void {
    this.activeTab = tab;
    this.syncTabs();
    this.refreshContent();
  }

  private syncTabs(): void {
    const isInv = this.activeTab === 'inventory';
    const isArchive = this.activeTab === 'archive';
    const isMap = this.activeTab === 'map';

    this.tabInvBtn.dataset.active = String(isInv);
    this.tabArchiveBtn.dataset.active = String(isArchive);
    this.tabMapBtn.dataset.active = String(isMap);

    this.panelInv.hidden = !isInv;
    this.panelArchive.hidden = !isArchive;
    this.panelMap.hidden = !isMap;

    if (isMap && this.open) {
      this.startMapPulseLoop();
    } else {
      this.stopMapPulseLoop();
    }
  }

  private refreshContent(): void {
    if (!this.open) return;
    if (this.activeTab === 'inventory') {
      this.renderInventoryView();
    } else if (this.activeTab === 'archive') {
      this.renderArchiveView();
    } else {
      this.renderMapView();
    }
  }

  private stopMapPulseLoop(): void {
    if (this.animRafId !== null) {
      cancelAnimationFrame(this.animRafId);
      this.animRafId = null;
    }
  }

  private startMapPulseLoop(): void {
    if (this.animRafId !== null) return;
    const tick = () => {
      if (!this.open || this.activeTab !== 'map') {
        this.animRafId = null;
        return;
      }
      this.renderMapView();
      this.animRafId = requestAnimationFrame(tick);
    };
    this.animRafId = requestAnimationFrame(tick);
  }

  private isShowingOverworld(isCurrentlyOverworld: boolean): boolean {
    if (this.mapViewMode === 'overworld') return true;
    if (this.mapViewMode === 'local') return false;
    return isCurrentlyOverworld;
  }

  private renderInventoryView(): void {
    const snap = this.engine.getPauseSnapshot();
    const p = snap.playerState;
    const atk = getEffectiveAttack(p);
    const def = getEffectiveDefense(p);
    const xpPct = Math.min(100, Math.round((p.xp / Math.max(1, p.xpToNext)) * 100));
    const hpPct = Math.min(100, Math.round((p.stats.hp / Math.max(1, p.stats.maxHp)) * 100));

    const isDungeon = DUNGEON_MAP_IDS.has(snap.mapDef.id);
    const dProg = snap.dungeonState[snap.mapDef.dungeonId];

    const salvageEntries = Object.entries(p.salvage).filter(([, qty]) => qty > 0);
    const salvageHtml =
      salvageEntries.length > 0
        ? salvageEntries
            .map(
              ([id, qty]) =>
                `<div class="inv-chip owned"><span>${SALVAGE_LABELS[id] ?? id}</span><strong>×${qty}</strong></div>`,
            )
            .join('')
        : `<div class="inv-empty">No underworld salvage carried yet.</div>`;

    const foodEntries = Object.entries(p.foodInventory).filter(([, qty]) => qty > 0);
    const atFullHp = p.stats.hp >= p.stats.maxHp;
    const foodHtml =
      foodEntries.length > 0
        ? foodEntries
            .map(([id, qty]) => {
              const item = getFoodItemById(id);
              const name = item?.name ?? id;
              const healHp = item?.healHp ?? 15;
              const desc = item?.description ?? '';
              return `
                <div class="inv-weapon inv-food-row">
                  <div class="inv-weapon-info">
                    <div class="inv-weapon-title">
                      <strong>${name}</strong>
                      <span class="inv-weapon-kind food">+${healHp} HP • ×${qty}</span>
                    </div>
                    <div class="inv-weapon-meta">${desc}</div>
                  </div>
                  <button
                    type="button"
                    class="inv-eat-btn"
                    data-food-id="${id}"
                    ${atFullHp ? 'disabled' : ''}
                  >
                    ${atFullHp ? 'FULL HP' : `EAT (+${healHp})`}
                  </button>
                </div>
              `;
            })
            .join('')
        : `<div class="inv-empty">No rations carried. Buy Terresla dishes at any Field Kitchen to eat in battle (hotkey <strong>H</strong>).</div>`;

    const weaponsHtml = p.ownedWeapons
      .map((w) => {
        const isActive = p.equipment.weapon?.id === w.id;
        const meetsLevel = p.level >= w.minLevel;
        const kindTag =
          w.weaponKind === 'railgun'
            ? `RAILGUN • ${w.railgunChargeCost ?? 25}% CELL (${Math.round(p.railgunCharge)}%)`
            : w.weaponKind === 'particle_beam'
              ? `BEAM • ${w.naniteCost ?? 8}% NANITES`
              : 'MELEE';
        const btnLabel = isActive
          ? 'ACTIVE'
          : meetsLevel
            ? 'EQUIP'
            : `LV ${w.minLevel} REQ`;
        return `
          <div class="inv-weapon ${isActive ? 'active' : ''} ${!meetsLevel ? 'locked' : ''}">
            <div class="inv-weapon-info">
              <div class="inv-weapon-title">
                <strong>${w.name}</strong>
                <span class="inv-weapon-kind">${kindTag}</span>
              </div>
              <div class="inv-weapon-meta">ATK +${w.attackBonus} • Min LV ${w.minLevel}${w.description ? ` — ${w.description}` : ''}</div>
            </div>
            <button
              type="button"
              class="inv-equip-btn"
              data-weapon-id="${w.id}"
              ${isActive || !meetsLevel ? 'disabled' : ''}
            >
              ${btnLabel}
            </button>
          </div>
        `;
      })
      .join('');

    const toolsHtml = PERMANENT_UNLOCKS.map((recipe) => {
      const owned = p.keyTools.includes(recipe.id);
      return `
        <div class="inv-tool ${owned ? 'owned' : 'locked'}">
          <div class="inv-tool-head">
            <span class="inv-dot"></span>
            <strong>${recipe.name}</strong>
            <span class="inv-tag">${owned ? 'EQUIPPED' : 'LOCKED'}</span>
          </div>
          <div class="inv-tool-desc">${recipe.functionDesc}</div>
        </div>
      `;
    }).join('');

    const currentRestore = resolveRestoreLocation(snap.mapDef.id);
    const saveSlotsHtml = this.engine
      .getSaveSlotSummaries()
      .map(({ slot, summary }) => {
        const slotTitle = t('inv.saves.slotLabel', { slot });
        if (!summary) {
          return `
            <div class="inv-save-slot empty">
              <div class="inv-save-info">
                <div class="inv-save-head">
                  <strong>${slotTitle}</strong>
                  <span class="inv-save-tag empty">EMPTY</span>
                </div>
                <div class="inv-save-meta">${t('inv.saves.empty')}</div>
              </div>
              <div class="inv-save-actions">
                <button type="button" class="inv-save-btn primary" data-save-slot="${slot}">${t('inv.saves.saveBtn')}</button>
                <button type="button" class="inv-save-btn" data-load-slot="${slot}" disabled>${t('inv.saves.loadBtn')}</button>
              </div>
            </div>
          `;
        }

        const dateObj = new Date(summary.savedAtIso);
        const timeStr = Number.isNaN(dateObj.getTime())
          ? ''
          : dateObj.toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

        return `
          <div class="inv-save-slot occupied">
            <div class="inv-save-info">
              <div class="inv-save-head">
                <strong>${slotTitle}</strong>
                <span class="inv-save-tag">LV ${summary.level} • ${summary.avatar.toUpperCase()} • ${summary.gold} G</span>
                ${timeStr ? `<span class="inv-save-time">${timeStr}</span>` : ''}
              </div>
              <div class="inv-save-meta">${t('inv.saves.savedFrom', { place: summary.savedMapName })} • Fuel ${summary.naniteFuel}% • Docs ${summary.readLoreCount}</div>
              <div class="inv-save-respawn">${t('inv.saves.restoreTo', { place: summary.restoreLabel })}</div>
            </div>
            <div class="inv-save-actions">
              <button type="button" class="inv-save-btn primary" data-save-slot="${slot}">${t('inv.saves.overwriteBtn')}</button>
              <button type="button" class="inv-save-btn load" data-load-slot="${slot}">${t('inv.saves.loadBtn')}</button>
              <button type="button" class="inv-save-btn danger" data-delete-slot="${slot}" title="Clear Slot ${slot}">${t('inv.saves.deleteBtn')}</button>
            </div>
          </div>
        `;
      })
      .join('');

    let dungeonHtml = '';
    if (isDungeon && dProg) {
      const artifacts = dProg.artifacts ?? [];
      const artifactHtml =
        artifacts.length > 0
          ? artifacts.map((a) => `<span class="inv-badge gold">★ ${a}</span>`).join('')
          : `<span class="inv-muted">None claimed yet</span>`;

      const switchesHtml =
        dProg.triggeredSwitches.length > 0
          ? dProg.triggeredSwitches.map((s) => `<span class="inv-badge green">⚡ ${s}</span>`).join('')
          : `<span class="inv-muted">None tripped</span>`;

      dungeonHtml = `
        <section class="inv-card dungeon-card">
          <h3>${t('inv.section.dungeon', { name: snap.mapDef.name })}</h3>
          <div class="inv-dungeon-grid">
            <div class="inv-kv"><span>Access Keycards (Local)</span><strong class="amber">${dProg.keysHeld}</strong></div>
            <div class="inv-kv"><span>Doors / Bulkheads Opened</span><strong>${dProg.openedDoors.length}</strong></div>
            <div class="inv-kv"><span>Area Boss Defeated</span><strong class="${dProg.mainBossDefeated ? 'green' : 'muted'}">${dProg.mainBossDefeated ? 'YES' : 'NO'}</strong></div>
            <div class="inv-kv"><span>Area Explored</span><strong>${snap.exploration.getExploredPercentage(snap.mapDef.id)}%</strong></div>
          </div>
          <div class="inv-subrow">
            <span class="inv-sublabel">Boss Prizes / Artifacts:</span>
            <div class="inv-badges">${artifactHtml}</div>
          </div>
          <div class="inv-subrow">
            <span class="inv-sublabel">Busbar Breakers Tripped:</span>
            <div class="inv-badges">${switchesHtml}</div>
          </div>
        </section>
      `;
    }

    this.panelInv.innerHTML = `
      <div class="inv-layout">
        ${dungeonHtml}

        <section class="inv-card">
          <h3>${t('inv.section.status', { avatar: p.avatar.toUpperCase(), level: p.level })}</h3>
          <div class="inv-bars">
            <div class="inv-bar-row">
              <span>HP ${p.stats.hp} / ${p.stats.maxHp}</span>
              <div class="inv-bar"><div class="inv-bar-fill hp" style="width:${hpPct}%"></div></div>
            </div>
            <div class="inv-bar-row">
              <span>XP ${p.xp} / ${p.xpToNext} (${xpPct}%)</span>
              <div class="inv-bar"><div class="inv-bar-fill xp" style="width:${xpPct}%"></div></div>
            </div>
          </div>
          <div class="inv-stats-grid">
            <div class="inv-kv"><span>Attack</span><strong>${atk} <small>(base ${p.stats.attack})</small></strong></div>
            <div class="inv-kv"><span>Defense</span><strong>${def} <small>(base ${p.stats.defense})</small></strong></div>
            <div class="inv-kv"><span>Speed</span><strong>${p.stats.speed}</strong></div>
            <div class="inv-kv"><span>Nanite Fuel</span><strong class="teal">${p.naniteFuel}%</strong></div>
            <div class="inv-kv"><span>Goldsmith Scrip</span><strong class="amber">${p.gold} G</strong></div>
            <div class="inv-kv"><span>Meteors / Orbs</span><strong><span class="orange">${p.rareDrops.meteors}</span> / <span class="violet">${p.rareDrops.astralOrbs}</span></strong></div>
            <div class="inv-kv"><span>Weapon</span><strong>${p.equipment.weapon ? `${p.equipment.weapon.name} (+${p.equipment.weapon.attackBonus})` : 'None'}</strong></div>
            <div class="inv-kv"><span>Armor</span><strong>${p.equipment.armor ? `${p.equipment.armor.name} (+${p.equipment.armor.defenseBonus})` : 'None'}</strong></div>
            <div class="inv-kv"><span>Location</span><strong>${snap.mapDef.name} (Z=${snap.playerZ})</strong></div>
            <div class="inv-kv"><span>Archived Docs</span><strong class="amber">${p.readLoreIds.length}</strong></div>
          </div>
        </section>

        <section class="inv-card">
          <h3>Active Weapon Switcher</h3>
          <div class="inv-weapons-list">${weaponsHtml}</div>
        </section>

        <section class="inv-card">
          <h3>Field Rations (Eat in Battle • Key [H])</h3>
          <div class="inv-weapons-list">${foodHtml}</div>
        </section>

        <section class="inv-card">
          <h3>${t('inv.section.rigging')}</h3>
          <div class="inv-tools-grid">${toolsHtml}</div>
        </section>

        <section class="inv-card">
          <h3>${t('inv.section.salvage')}</h3>
          <div class="inv-chips">${salvageHtml}</div>
        </section>

        <section class="inv-card save-card">
          <h3>${t('inv.section.saves')}</h3>
          <div class="inv-save-note">
            ${t('inv.saves.note')}
            <span class="inv-save-current">Saving now sets respawn to: <strong>${currentRestore.label}</strong></span>
          </div>
          ${this.saveFeedbackMessage ? `<div class="inv-save-feedback">${this.saveFeedbackMessage}</div>` : ''}
          <div class="inv-saves-list">${saveSlotsHtml}</div>
        </section>
      </div>
    `;

    this.panelInv.querySelectorAll<HTMLButtonElement>('.inv-equip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wid = btn.dataset.weaponId;
        if (wid) {
          this.engine.selectActiveWeapon(wid);
          this.renderInventoryView();
        }
      });
    });

    this.panelInv.querySelectorAll<HTMLButtonElement>('.inv-eat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.dataset.foodId;
        if (fid) {
          this.engine.eatFoodFromInventory(fid);
          this.renderInventoryView();
        }
      });
    });

    this.panelInv.querySelectorAll<HTMLButtonElement>('[data-save-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.saveSlot);
        if (this.engine.saveGameToSlot(slot)) {
          this.saveFeedbackMessage = `Saved to Slot ${slot} — Respawn point: ${currentRestore.label}`;
          this.renderInventoryView();
        }
      });
    });

    this.panelInv.querySelectorAll<HTMLButtonElement>('[data-load-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.loadSlot);
        if (this.engine.loadGameFromSlot(slot)) {
          this.saveFeedbackMessage = null;
          this.close();
        }
      });
    });

    this.panelInv.querySelectorAll<HTMLButtonElement>('[data-delete-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.deleteSlot);
        if (this.engine.clearSaveSlot(slot)) {
          this.saveFeedbackMessage = `Cleared Slot ${slot}.`;
          this.renderInventoryView();
        }
      });
    });
  }

  private renderArchiveView(): void {
    const snap = this.engine.getPauseSnapshot();
    const readIds = snap.playerState.readLoreIds;

    // Multi-page document reader view when an archived item is selected
    if (this.selectedArchiveLoreId && readIds.includes(this.selectedArchiveLoreId)) {
      const doc = getLocalizedLore(this.selectedArchiveLoreId);
      const total = Math.max(1, doc.pages.length);
      this.selectedArchivePage = Math.max(0, Math.min(total - 1, this.selectedArchivePage));
      const body = doc.pages[this.selectedArchivePage] ?? '';

      this.panelArchive.innerHTML = `
        <div class="archive-reader">
          <div class="archive-reader-head">
            <div>
              <h3>${doc.title}</h3>
              <div class="archive-subtitle">${doc.subtitle}</div>
            </div>
            <span class="inv-badge gold">${t('modal.pageIndicator', { page: this.selectedArchivePage + 1, total })}</span>
          </div>
          <div class="archive-page-body">${body.replaceAll('\n', '<br />')}</div>
          <div class="archive-reader-controls">
            <button id="arc-prev" type="button" ${this.selectedArchivePage <= 0 ? 'disabled' : ''}>${t('inv.archive.prev')}</button>
            <button id="arc-back" type="button">${t('inv.archive.close')}</button>
            <button id="arc-next" type="button" ${this.selectedArchivePage >= total - 1 ? 'disabled' : ''}>${t('inv.archive.next')}</button>
          </div>
        </div>
      `;

      this.panelArchive.querySelector('#arc-prev')?.addEventListener('click', () => {
        if (this.selectedArchivePage > 0) {
          this.selectedArchivePage -= 1;
          this.renderArchiveView();
        }
      });
      this.panelArchive.querySelector('#arc-next')?.addEventListener('click', () => {
        if (this.selectedArchivePage < total - 1) {
          this.selectedArchivePage += 1;
          this.renderArchiveView();
        }
      });
      this.panelArchive.querySelector('#arc-back')?.addEventListener('click', () => {
        this.selectedArchiveLoreId = null;
        this.selectedArchivePage = 0;
        this.renderArchiveView();
      });
      return;
    }

    // List view of all permanently collected readable books, diaries, notes, and logs
    const itemsHtml =
      readIds.length > 0
        ? readIds
            .map((loreId) => {
              const doc = getLocalizedLore(loreId);
              return `
                <button class="archive-item" type="button" data-lore-id="${loreId}">
                  <div class="archive-item-title">${doc.title}</div>
                  <div class="archive-item-meta">
                    <span>${doc.subtitle}</span>
                    <strong>${t('inv.archive.pages', { count: doc.pages.length })}</strong>
                  </div>
                </button>
              `;
            })
            .join('')
        : `<div class="inv-empty">${t('inv.archive.empty')}</div>`;

    this.panelArchive.innerHTML = `
      <div class="inv-layout">
        <section class="inv-card">
          <h3>${t('inv.section.archive')}</h3>
          <div class="archive-list">${itemsHtml}</div>
          <div class="archive-footnote">${t('inv.archive.note')}</div>
        </section>
      </div>
    `;

    this.panelArchive.querySelectorAll<HTMLButtonElement>('.archive-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const loreId = btn.dataset.loreId;
        if (loreId) {
          this.selectedArchiveLoreId = loreId;
          this.selectedArchivePage = 0;
          this.renderArchiveView();
        }
      });
    });
  }

  private renderMapView(): void {
    const snap = this.engine.getPauseSnapshot();
    const isOverworld = snap.mapDef.gridCoord !== undefined;
    const showOverworld = this.isShowingOverworld(isOverworld);

    if (showOverworld) {
      this.miniMap.renderOverworldAtlas(
        this.mapCanvas,
        snap.exploration,
        snap.mapDef,
        snap.playerTileX,
        snap.playerTileY,
        snap.dungeonState,
        snap.playerState.keyTools,
        snap.uiTimeSec,
      );
      const visited = snap.exploration.getVisitedOverworldCount();
      this.mapTitleEl.textContent = t('map.overworldTitle');
      this.mapMetaEl.textContent = t('map.overworldMeta', {
        name: snap.mapDef.name,
        visited,
        total: OVERWORLD_SECTORS.length,
      });
      this.mapToggleBtn.textContent = isOverworld ? t('btn.zoomSector') : t('btn.showLocalMap');
    } else {
      this.miniMap.renderLocalAreaMap(
        this.mapCanvas,
        snap.mapDef,
        snap.exploration,
        snap.playerTileX,
        snap.playerTileY,
        snap.dungeonState,
        snap.playerState.keyTools,
        snap.drops,
        snap.chests,
        snap.npcs,
        snap.uiTimeSec,
      );
      const pct = snap.exploration.getExploredPercentage(snap.mapDef.id);
      this.mapTitleEl.textContent = t('map.localTitle', { name: snap.mapDef.name });
      this.mapMetaEl.textContent = t('map.localMeta', { z: snap.playerZ, pct });
      this.mapToggleBtn.textContent = t('btn.showOverworld');
    }
  }
}
