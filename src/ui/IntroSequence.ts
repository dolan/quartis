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

interface IntroSlide {
  image: string;
  chapter: string;
  title: string;
  caption: string;
}

const INTRO_SLIDES: readonly IntroSlide[] = [
  {
    image: 'assets/intro/intro_1_approach.jpg',
    chapter: 'PROLOGUE I',
    title: 'The Long Dark',
    caption:
      'Humanity crosses the stars at sub-light speed—families asleep in stasis for decades while one watch officer keeps the ship alive. Approaching Terresla, your father pushed one last check-in with civilization on worn-out hardware.',
  },
  {
    image: 'assets/intro/intro_2_mistake.jpg',
    chapter: 'PROLOGUE II',
    title: "The Captain's Mistake",
    caption:
      'A sudden thermal hotspot triggered a freak explosion. Blinding snow tore through the sensors, and the last of the ship\'s viable Imperial Stock—the rare material that lets a crew stay in contact with civilization and chart a way out—was annihilated. The mission was blinded.',
  },
  {
    image: 'assets/intro/intro_3_marooned.jpg',
    chapter: 'PROLOGUE III',
    title: 'Stranded on Terresla',
    caption:
      'Stranded on a quiet world stripped clean of Imperial Stock ages ago, the colonists built Charterdown from what remained. In the dark, a Syndicate Warlord seized the trade routes—keeping the Dead Drop relay silent so no outside ships would ever audit his kingdom.',
  },
  {
    image: 'assets/intro/intro_4_awakening.jpg',
    chapter: 'PROLOGUE IV',
    title: 'The Watch Passes to You',
    caption:
      'Locals still mutter your father\'s name under their breath. Deep beneath Terresla\'s lava tubes, flooded basins, kilns, and crystal caves lies brittle Quartis—the only substitute left that can reopen the relay and carry Charterdown home.',
  },
];

/**
 * SNES-style anime freeze-frame opening backstory montage played when starting a New Game
 * (and launchable anytime from the dev-mode scene selector).
 */
export class IntroSequence {
  private readonly engine: GameEngine;
  private readonly rootEl: HTMLElement;
  private open = false;
  private slideIndex = 0;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.rootEl = document.getElementById('intro-screen')!;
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
    if (this.slideIndex < INTRO_SLIDES.length - 1) {
      this.slideIndex += 1;
      this.render();
    } else {
      this.close();
    }
  }

  previous(): void {
    if (!this.open || this.slideIndex <= 0) return;
    this.slideIndex -= 1;
    this.render();
  }

  private render(): void {
    const slide = INTRO_SLIDES[this.slideIndex];
    const totalSlides = INTRO_SLIDES.length;
    const isLast = this.slideIndex === totalSlides - 1;
    const imgUrl = publicAssetUrl(slide.image);

    const pipsHtml = Array.from({ length: totalSlides }, (_, idx) => {
      const cls = idx === this.slideIndex ? 'active' : idx < this.slideIndex ? 'done' : '';
      return `<span class="victory-pip ${cls}"></span>`;
    }).join('');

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
            <div style="display:flex;gap:8px;">
              ${
                this.slideIndex > 0
                  ? `<button type="button" class="victory-btn secondary" id="intro-btn-prev">← Prev</button>`
                  : ''
              }
              <button type="button" class="victory-btn secondary" id="intro-btn-skip">Skip ⏭</button>
            </div>
            <button type="button" class="victory-btn primary" id="intro-btn-next">
              ${isLast ? 'Begin Watch ▶' : 'Next ▶'}
            </button>
          </div>
        </div>
      </div>
    `;

    this.rootEl.querySelector('#intro-btn-prev')?.addEventListener('click', () => this.previous());
    this.rootEl.querySelector('#intro-btn-skip')?.addEventListener('click', () => this.close());
    this.rootEl.querySelector('#intro-btn-next')?.addEventListener('click', () => this.advance());
    (this.rootEl.querySelector('#intro-btn-next') as HTMLButtonElement | null)?.focus();
  }
}
