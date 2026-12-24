/// <reference types="vite/client" />
import type { GameEngine } from '../engine/GameEngine.ts';

function publicAssetUrl(relativePath: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

interface VictorySlide {
  image: string;
  chapter: string;
  title: string;
  caption: string;
}

const VICTORY_SLIDES: readonly VictorySlide[] = [
  {
    image: 'assets/ending/ending_1_pinhole.jpg',
    chapter: 'EPILOGUE I',
    title: 'The Pinhole Opens',
    caption:
      'With the Aperture-Grade Housing locked in place, Dead Drop\'s primary dish punches a razor-thin micro-aperture through the spallation snow. Terresla\'s beacon finally reaches the Lattice Interconnect.',
  },
  {
    image: 'assets/ending/ending_2_astrometry.jpg',
    chapter: 'EPILOGUE II',
    title: 'The Star-Charts Return',
    caption:
      'Across Charterdown\'s drydock bridge, decades of missing galactic astrometry, hazard drift, and routing keys cascade onto the consoles. After five generations in the dark, the colony can see the stars again.',
  },
  {
    image: 'assets/ending/ending_3_cold_sleep.jpg',
    chapter: 'EPILOGUE III',
    title: 'Putting Everyone to Bed',
    caption:
      'Family by family, Charterdown\'s colonists settle into the frosted stasis pods. You check the final scrubber seal, log the manifest, and take the first watch—finishing the watch your father never could.',
  },
  {
    image: 'assets/ending/ending_4_sublight_burn.jpg',
    chapter: 'EPILOGUE IV',
    title: 'The Long Burn Home',
    caption:
      'No wormholes. No shortcuts. Just a patched colonial hull, a clean star-chart, and a steady sub-light burn away from Terresla\'s amber sun into the waiting dark.',
  },
];

/**
 * SNES-style anime freeze-frame victory montage triggered upon activating
 * Dead Drop's Primary Lattice Relay with the Aperture-Grade Housing.
 */
export class VictorySequence {
  private readonly engine: GameEngine;
  private readonly rootEl: HTMLElement;
  private readonly onReturnToTitle: () => void;
  private open = false;
  private slideIndex = 0; // 0..VICTORY_SLIDES.length (last index = Fin / Debrief)

  constructor(engine: GameEngine, onReturnToTitle: () => void) {
    this.engine = engine;
    this.rootEl = document.getElementById('victory-screen')!;
    this.onReturnToTitle = onReturnToTitle;

    this.rootEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  isOpen(): boolean {
    return this.open;
  }

  start(): void {
    this.open = true;
    this.slideIndex = 0;
    this.engine.setVictoryScreenOpen(true);
    this.rootEl.hidden = false;
    this.render();
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.engine.setVictoryScreenOpen(false);
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
  }

  advance(): void {
    if (!this.open) return;
    if (this.slideIndex < VICTORY_SLIDES.length) {
      this.slideIndex += 1;
      this.render();
    }
  }

  previous(): void {
    if (!this.open || this.slideIndex <= 0) return;
    this.slideIndex -= 1;
    this.render();
  }

  private render(): void {
    const isFinSlide = this.slideIndex >= VICTORY_SLIDES.length;
    const totalSlides = VICTORY_SLIDES.length + 1;

    const pipsHtml = Array.from({ length: totalSlides }, (_, idx) => {
      const cls = idx === this.slideIndex ? 'active' : idx < this.slideIndex ? 'done' : '';
      return `<span class="victory-pip ${cls}"></span>`;
    }).join('');

    if (!isFinSlide) {
      const slide = VICTORY_SLIDES[this.slideIndex];
      const imgUrl = publicAssetUrl(slide.image);
      this.rootEl.innerHTML = `
        <div class="victory-stage">
          <div class="victory-frame">
            <img
              class="victory-art"
              src="${imgUrl}"
              alt="${slide.title}"
            />
            <div class="victory-scanlines" aria-hidden="true"></div>
          </div>
          <div class="victory-caption-box">
            <div class="victory-meta">
              <span class="victory-chapter">${slide.chapter} • ${slide.title}</span>
              <div class="victory-pips">${pipsHtml}</div>
            </div>
            <p class="victory-caption">${slide.caption}</p>
            <div class="victory-actions">
              ${
                this.slideIndex > 0
                  ? `<button type="button" class="victory-btn secondary" id="victory-btn-prev">← Prev</button>`
                  : `<span></span>`
              }
              <button type="button" class="victory-btn primary" id="victory-btn-next">
                ${this.slideIndex === VICTORY_SLIDES.length - 1 ? 'Fin ▶' : 'Next ▶'}
              </button>
            </div>
          </div>
        </div>
      `;

      this.rootEl.querySelector('#victory-btn-prev')?.addEventListener('click', () => this.previous());
      this.rootEl.querySelector('#victory-btn-next')?.addEventListener('click', () => this.advance());
      (this.rootEl.querySelector('#victory-btn-next') as HTMLButtonElement | null)?.focus();
      return;
    }

    const p = this.engine.getPauseSnapshot().playerState;
    const imgUrl = publicAssetUrl('assets/ending/ending_4_sublight_burn.jpg');
    const railRepaired = ['rail_seg_1', 'rail_seg_2', 'rail_seg_3'].filter((f) =>
      p.worldFlags.includes(f),
    ).length;

    this.rootEl.innerHTML = `
      <div class="victory-stage fin-stage">
        <div class="victory-frame fin-frame">
          <img class="victory-art" src="${imgUrl}" alt="The Long Burn Home" />
          <div class="victory-scanlines" aria-hidden="true"></div>
          <div class="victory-fin-overlay">
            <div class="victory-fin-eyebrow">TERRESLA COLONY • MISSION COMPLETE</div>
            <h2 class="victory-fin-logo">QUARTIS</h2>
            <div class="victory-fin-sub">— FIN —</div>
          </div>
        </div>
        <div class="victory-caption-box">
          <div class="victory-meta">
            <span class="victory-chapter">COLONY DEBRIEF • THANK YOU FOR PLAYING</span>
            <div class="victory-pips">${pipsHtml}</div>
          </div>
          <div class="victory-debrief-grid">
            <div><span>Final Level</span><strong>LV ${p.level} (${p.avatar.toUpperCase()})</strong></div>
            <div><span>Goldsmith Scrip</span><strong>${p.gold} G</strong></div>
            <div><span>Survey Towers</span><strong>${p.surveyTowersPinged.length} / 6</strong></div>
            <div><span>Colonial Railroad</span><strong>${railRepaired} / 3</strong></div>
            <div><span>Lore Archived</span><strong>${p.readLoreIds.length} Docs</strong></div>
            <div><span>Bounties Claimed</span><strong>${p.completedQuests.length}</strong></div>
          </div>
          <div class="victory-actions">
            <button type="button" class="victory-btn secondary" id="victory-btn-continue">
              Continue Exploring Terresla
            </button>
            <button type="button" class="victory-btn primary" id="victory-btn-title">
              Return to Title Menu
            </button>
          </div>
        </div>
      </div>
    `;

    this.rootEl.querySelector('#victory-btn-continue')?.addEventListener('click', () => this.close());
    this.rootEl.querySelector('#victory-btn-title')?.addEventListener('click', () => {
      this.close();
      this.onReturnToTitle();
    });
    (this.rootEl.querySelector('#victory-btn-title') as HTMLButtonElement | null)?.focus();
  }
}
