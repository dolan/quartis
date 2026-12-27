import { describe, expect, it } from 'vitest';
import {
  computeDungeonTitleMotion,
  createDungeonTitleBanner,
  DUNGEON_TITLE_TIMING,
  formatInteractPrompt,
} from '../Hud.ts';

describe('Floating Dungeon Title Banner', () => {
  it('uses 0.5s fade-in, 1.0s hold, and 2.0s fade-out timings', () => {
    expect(DUNGEON_TITLE_TIMING.fadeInMs).toBe(500);
    expect(DUNGEON_TITLE_TIMING.holdMs).toBe(1000);
    expect(DUNGEON_TITLE_TIMING.fadeOutMs).toBe(2000);
  });

  it('fades in over 500ms, holds at full opacity for 1000ms, then drifts left while fading out over 2000ms', () => {
    const base = {
      fadeInMs: DUNGEON_TITLE_TIMING.fadeInMs,
      holdMs: DUNGEON_TITLE_TIMING.holdMs,
      fadeOutMs: DUNGEON_TITLE_TIMING.fadeOutMs,
    };

    const start = computeDungeonTitleMotion({ ...base, ageMs: 0 }, 1000);
    expect(start.phase).toBe('fade_in');
    expect(start.alpha).toBe(0);
    expect(start.offsetX).toBe(0);
    expect(start.done).toBe(false);

    const midFadeIn = computeDungeonTitleMotion({ ...base, ageMs: 250 }, 1000);
    expect(midFadeIn.phase).toBe('fade_in');
    expect(midFadeIn.alpha).toBeGreaterThan(0);
    expect(midFadeIn.alpha).toBeLessThan(1);
    expect(midFadeIn.offsetX).toBe(0);

    const holdStart = computeDungeonTitleMotion({ ...base, ageMs: 500 }, 1000);
    expect(holdStart.phase).toBe('hold');
    expect(holdStart.alpha).toBe(1);
    expect(holdStart.offsetX).toBe(0);

    const holdEnd = computeDungeonTitleMotion({ ...base, ageMs: 1499 }, 1000);
    expect(holdEnd.phase).toBe('hold');
    expect(holdEnd.alpha).toBe(1);
    expect(holdEnd.offsetX).toBe(0);

    const earlyFadeOut = computeDungeonTitleMotion({ ...base, ageMs: 2000 }, 1000);
    const midFadeOut = computeDungeonTitleMotion({ ...base, ageMs: 2500 }, 1000);
    const lateFadeOut = computeDungeonTitleMotion({ ...base, ageMs: 3200 }, 1000);

    expect(earlyFadeOut.phase).toBe('fade_out');
    expect(midFadeOut.phase).toBe('fade_out');
    expect(lateFadeOut.phase).toBe('fade_out');

    // Opacity decreases smoothly while offsetX drifts leftward (more negative)
    expect(earlyFadeOut.alpha).toBeLessThan(1);
    expect(midFadeOut.alpha).toBeLessThan(earlyFadeOut.alpha);
    expect(lateFadeOut.alpha).toBeLessThan(midFadeOut.alpha);
    expect(lateFadeOut.alpha).toBeGreaterThan(0);

    expect(earlyFadeOut.offsetX).toBeLessThan(0);
    expect(midFadeOut.offsetX).toBeLessThan(earlyFadeOut.offsetX);
    expect(lateFadeOut.offsetX).toBeLessThan(midFadeOut.offsetX);
    // Gentle drift: does not fly all the way off screen before fading out
    expect(Math.abs(lateFadeOut.offsetX)).toBeLessThan(200);

    const done = computeDungeonTitleMotion({ ...base, ageMs: 3500 }, 1000);
    expect(done.phase).toBe('done');
    expect(done.alpha).toBe(0);
    expect(done.done).toBe(true);
  });

  it('builds branded dungeon banner metadata from map definitions', () => {
    const stratoa = createDungeonTitleBanner(
      {
        id: 'stratoa',
        name: 'Stratoa — Basalt Lava Tubes',
        subtitle: 'Multi-Chamber Dungeon',
        theme: 'stratoa',
      },
      'b1',
    );
    expect(stratoa.title).toBe('Stratoa');
    expect(stratoa.subtitle).toBe('Basalt Lava Tubes');
    expect(stratoa.eyebrow).toBe('UNDERWORLD SECTOR');
    expect(stratoa.accentColor).toBe('#fbbf24');

    const annex = createDungeonTitleBanner(
      {
        id: 'aquatis_annex',
        name: 'Aquatis — Sunken Cold-Sink Vault',
        theme: 'aquatis',
      },
      'b2',
    );
    expect(annex.title).toBe('Aquatis');
    expect(annex.subtitle).toBe('Sunken Cold-Sink Vault');
    expect(annex.eyebrow).toBe('UNDERWORLD ANNEX');
    expect(annex.accentColor).toBe('#38bdf8');

    const deadDrop = createDungeonTitleBanner(
      {
        id: 'dead_drop',
        name: 'Dead Drop — Primary Lattice Relay',
        theme: 'dead_drop',
      },
      'b3',
    );
    expect(deadDrop.title).toBe('Dead Drop');
    expect(deadDrop.subtitle).toBe('Primary Lattice Relay');
    expect(deadDrop.eyebrow).toBe('ENDGAME SECTOR');
    expect(deadDrop.accentColor).toBe('#fde047');
  });

  it('formats interact prompts with TAP cues on mobile/compact mode while preserving [E] on desktop', () => {
    expect(formatInteractPrompt(null, true)).toBeNull();
    expect(formatInteractPrompt('[E] West River Dock — River Ferry / Repair', false)).toBe(
      '[E] West River Dock — River Ferry / Repair',
    );
    expect(formatInteractPrompt('[E] West River Dock — River Ferry / Repair', true)).toBe(
      'TAP • West River Dock — River Ferry / Repair',
    );
    expect(formatInteractPrompt('Sealed Bulkhead — Requires Visor [E]', true)).toBe(
      'Sealed Bulkhead — Requires Visor • TAP',
    );
  });
});
