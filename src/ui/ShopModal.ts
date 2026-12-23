import type { FoodItemDef } from '../config/shops.ts';
import type { GameEngine } from '../engine/GameEngine.ts';

export interface ShopOpenPayload {
  kind: 'kitchen' | 'refuel';
  npcName: string;
  npcDialogue: string;
  areaName: string;
  areaMobLevel: number;
  refuelCost: number;
  railgunRechargeCost?: number;
  menu: FoodItemDef[];
}

/**
 * Interactive Field Kitchen Shop & Paid Refuel/Bunk Station modal overlay.
 * Pauses world simulation cleanly while open and stays touch-friendly on mobile.
 */
export class ShopModal {
  private readonly engine: GameEngine;
  private readonly rootEl: HTMLElement;
  private payload: ShopOpenPayload | null = null;
  private feedback: { text: string; tone: 'ok' | 'warn' } | null = null;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.rootEl = document.getElementById('shop-screen')!;

    this.rootEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.rootEl.addEventListener('click', (e) => {
      if (e.target === this.rootEl) {
        this.close();
      }
    });
  }

  isOpen(): boolean {
    return this.payload !== null;
  }

  open(payload: ShopOpenPayload): void {
    this.payload = payload;
    this.feedback = null;
    this.engine.setShopScreenOpen(true);
    this.rootEl.hidden = false;
    this.render();
  }

  close(): void {
    if (!this.payload) return;
    this.payload = null;
    this.feedback = null;
    this.engine.setShopScreenOpen(false);
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
  }

  private render(): void {
    if (!this.payload) return;
    const p = this.engine.getPauseSnapshot().playerState;
    const isKitchen = this.payload.kind === 'kitchen';
    const accent = isKitchen ? '#4ade80' : '#2dd4bf';

    const feedbackHtml = this.feedback
      ? `<div class="shop-feedback ${this.feedback.tone}">${this.feedback.text}</div>`
      : '';

    let bodyHtml = '';
    if (isKitchen) {
      const rows = this.payload.menu
        .map((item) => {
          const carried = p.foodInventory[item.id] ?? 0;
          const canAfford = p.gold >= item.price;
          return `
            <div class="shop-row">
              <div class="shop-row-info">
                <div class="shop-row-title">
                  <strong>${item.name}</strong>
                  <span class="shop-badge hp">+${item.healHp} HP</span>
                  ${carried > 0 ? `<span class="shop-badge qty">Carried ×${carried}</span>` : ''}
                </div>
                <div class="shop-row-desc">${item.description}</div>
              </div>
              <button
                type="button"
                class="shop-buy-btn"
                data-food-id="${item.id}"
                ${canAfford ? '' : 'disabled'}
              >
                BUY • ${item.price} G
              </button>
            </div>
          `;
        })
        .join('');

      bodyHtml = `
        <div class="shop-list">${rows}</div>
        <div class="shop-hint">Tip: Eat carried rations mid-battle with <strong>[H]</strong>, the <strong>EAT</strong> pill, or from Inventory <strong>[I]</strong>.</div>
      `;
    } else {
      const cost = this.payload.refuelCost;
      const alreadyFull = p.stats.hp >= p.stats.maxHp && p.naniteFuel >= 100;
      const canAfford = p.gold >= cost;
      const disabled = alreadyFull || !canAfford;
      const btnLabel = alreadyFull
        ? 'HP & FUEL ALREADY FULL'
        : canAfford
          ? `REST & REFUEL • ${cost} G`
          : `NEED ${cost} G (HAVE ${p.gold} G)`;

      const hasRailgun = p.ownedWeapons.some((w) => w.weaponKind === 'railgun');
      const railCost = this.payload.railgunRechargeCost ?? 220;
      const railFull = p.railgunCharge >= 100;
      const canAffordRail = p.gold >= railCost;
      const railSection = hasRailgun
        ? `
          <div class="shop-refuel-card" style="margin-top: 10px; border-color: #fb923c;">
            <div class="shop-refuel-meta">
              <div><strong>High-Voltage Railgun Capacitor Cell:</strong> <span class="shop-gold">${railCost} G</span> (expensive ordnance power unit)</div>
              <div>Current Cell: <strong>${Math.round(p.railgunCharge)}%</strong> → <span class="shop-ok">100%</span> (4 shots per full cell)</div>
            </div>
            <button
              type="button"
              class="shop-refuel-btn"
              id="shop-confirm-railgun"
              ${railFull || !canAffordRail ? 'disabled' : ''}
            >
              ${railFull ? 'CAPACITOR CELL ALREADY FULL' : canAffordRail ? `RECHARGE RAILGUN CELL • ${railCost} G` : `NEED ${railCost} G (HAVE ${p.gold} G)`}
            </button>
          </div>
        `
        : '';

      bodyHtml = `
        <div class="shop-refuel-card">
          <div class="shop-refuel-meta">
            <div><strong>Region:</strong> ${this.payload.areaName}</div>
            <div><strong>Local Threat Tier:</strong> Mob Lv ${this.payload.areaMobLevel}–${this.payload.areaMobLevel + 1}</div>
            <div><strong>Stay Rate:</strong> <span class="shop-gold">${cost} G</span> (scales with surrounding mob level)</div>
          </div>
          <div class="shop-refuel-bars">
            <div>HP: <strong>${p.stats.hp} / ${p.stats.maxHp}</strong> → <span class="shop-ok">${p.stats.maxHp} / ${p.stats.maxHp}</span></div>
            <div>Nanite Fuel: <strong>${Math.round(p.naniteFuel)}%</strong> → <span class="shop-ok">100%</span></div>
          </div>
          <button
            type="button"
            class="shop-refuel-btn"
            id="shop-confirm-refuel"
            ${disabled ? 'disabled' : ''}
          >
            ${btnLabel}
          </button>
        </div>
        ${railSection}
      `;
    }

    this.rootEl.innerHTML = `
      <div class="shop-modal" style="border-color: ${accent}">
        <header class="shop-header">
          <div>
            <div class="shop-kicker" style="color: ${accent}">${isKitchen ? 'FIELD KITCHEN — PROVISIONS' : 'REFUEL & BUNK STATION'}</div>
            <h3 class="shop-title">${this.payload.npcName}</h3>
          </div>
          <button type="button" class="shop-close-btn" id="shop-close-btn">✕ LEAVE</button>
        </header>
        <div class="shop-wallet">
          <span>Scrip: <strong class="shop-gold">${p.gold} G</strong></span>
          <span>HP: <strong>${p.stats.hp}/${p.stats.maxHp}</strong></span>
          <span>Fuel: <strong>${Math.round(p.naniteFuel)}%</strong></span>
        </div>
        <p class="shop-dialogue">“${this.payload.npcDialogue}”</p>
        ${feedbackHtml}
        <div class="shop-body">${bodyHtml}</div>
      </div>
    `;

    this.rootEl.querySelector('#shop-close-btn')?.addEventListener('click', () => this.close());

    this.rootEl.querySelectorAll<HTMLButtonElement>('.shop-buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const foodId = btn.dataset.foodId;
        if (!foodId) return;
        const res = this.engine.purchaseFoodItem(foodId);
        if (res.ok) {
          this.feedback = {
            text: `Purchased ${res.item.name} (-${res.cost} G). Now carrying ×${res.newQty}.`,
            tone: 'ok',
          };
        } else if (res.reason === 'insufficient_gold') {
          this.feedback = {
            text: `Not enough Ledger Scrip — need ${res.requiredGold} G.`,
            tone: 'warn',
          };
        }
        this.render();
      });
    });

    this.rootEl.querySelector('#shop-confirm-refuel')?.addEventListener('click', () => {
      if (!this.payload) return;
      const res = this.engine.purchaseRefuelStay(this.payload.refuelCost);
      if (res.ok) {
        this.feedback = {
          text: `Rested & refueled (-${res.cost} G): HP restored to 100% and Nanite Fuel topped off to 100%.`,
          tone: 'ok',
        };
      } else if (res.reason === 'already_full') {
        this.feedback = {
          text: 'Your HP and Nanite Fuel are already at 100%.',
          tone: 'warn',
        };
      } else if (res.reason === 'insufficient_gold') {
        this.feedback = {
          text: `Not enough Ledger Scrip — staying here costs ${res.requiredGold} G.`,
          tone: 'warn',
        };
      }
      this.render();
    });

    this.rootEl.querySelector('#shop-confirm-railgun')?.addEventListener('click', () => {
      if (!this.payload) return;
      const railCost = this.payload.railgunRechargeCost ?? 220;
      const res = this.engine.purchaseRailgunRecharge(railCost);
      if (res.ok) {
        this.feedback = {
          text: `High-Voltage Railgun Capacitor recharged to 100% (-${res.cost} G).`,
          tone: 'ok',
        };
      } else if (res.reason === 'already_full') {
        this.feedback = {
          text: 'Your Railgun Capacitor Cell is already at 100%.',
          tone: 'warn',
        };
      } else if (res.reason === 'insufficient_gold') {
        this.feedback = {
          text: `Not enough Ledger Scrip — high-voltage recharge costs ${res.requiredGold} G.`,
          tone: 'warn',
        };
      }
      this.render();
    });
  }
}
