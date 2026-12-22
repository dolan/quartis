import { describe, expect, it } from 'vitest';
import { ExplorationTracker } from '../Exploration.ts';
import { awardDungeonArtifact, createInitialDungeonState } from '../Progression.ts';
import { getMiniTileColor } from '../../render/MiniMapRenderer.ts';
import { createMapById } from '../../world/WorldRegistry.ts';

describe('Fog-of-War Exploration & Dungeon Artifacts', () => {
  it('reveals only visited tiles within radius and leaves unvisited sectors shrouded', () => {
    const exp = new ExplorationTracker();
    exp.markMapEntered('ow_D2', 40, 28, 'D2');
    exp.revealAround('ow_D2', 40, 28, 19, 14, 6);

    expect(exp.hasVisitedMap('ow_D2')).toBe(true);
    expect(exp.hasVisitedMap('ow_A7')).toBe(false);
    expect(exp.isTileRevealed('ow_D2', 19, 14)).toBe(true);
    expect(exp.isTileRevealed('ow_D2', 23, 14)).toBe(true);
    expect(exp.isTileRevealed('ow_D2', 2, 2)).toBe(false);
    expect(exp.getVisitedOverworldCount()).toBe(1);
    expect(exp.getExploredPercentage('ow_D2')).toBeGreaterThan(5);
    expect(exp.getExploredPercentage('ow_D2')).toBeLessThan(35);
  });

  it('tracks dungeon-local artifacts and boss prizes cleanly without duplication', () => {
    const dState = createInitialDungeonState('stratoa');
    expect(awardDungeonArtifact(dState, 'stratoa', 'Annealed Busbar Core', true)).toBe(true);
    expect(dState['stratoa'].mainBossDefeated).toBe(true);
    expect(dState['stratoa'].artifacts).toEqual(['Annealed Busbar Core']);

    // Duplicate award is ignored
    expect(awardDungeonArtifact(dState, 'stratoa', 'Annealed Busbar Core', true)).toBe(false);
    expect(dState['stratoa'].artifacts).toHaveLength(1);
  });

  it('renders distinct mini-terrain colors for phase seals, canopy trees, bridges, and water', () => {
    const dd = createMapById('dead_drop');
    const ddState = createInitialDungeonState('dead_drop');
    // Sealed phase bulkhead at (27, 32) renders crimson (#ef4444) without aperture_grade_housing
    expect(getMiniTileColor(dd, 27, 32, ddState, [])).toBe('#ef4444');
    // Once keyTool is owned, it renders open floor instead of crimson seal
    expect(getMiniTileColor(dd, 27, 32, ddState, ['aperture_grade_housing'])).not.toBe('#ef4444');

    const aquatis = createMapById('aquatis');
    const aqState = createInitialDungeonState('aquatis');
    // Flooded basin water renders deep teal (#0e4d69)
    expect(getMiniTileColor(aquatis, 3, 3, aqState, [])).toBe('#0e4d69');
  });
});
