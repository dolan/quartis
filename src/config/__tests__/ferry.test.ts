import { describe, expect, it } from 'vitest';
import {
  FERRY_DOCKS,
  getAvailableFerryDestinations,
  selectNextFerryDock,
} from '../ferry.ts';

describe('River Ferry Route Network', () => {
  it('returns only working docks excluding the current dock', () => {
    expect(getAvailableFerryDestinations('west', [])).toEqual([]);

    // With only boat_repaired: west <-> east are working
    const afterBoat = getAvailableFerryDestinations('west', ['boat_repaired']);
    expect(afterBoat.map((d) => d.id)).toEqual(['east']);

    const fromEastAfterBoat = getAvailableFerryDestinations('east', ['boat_repaired']);
    expect(fromEastAfterBoat.map((d) => d.id)).toEqual(['west']);

    // With boat_repaired + dock_south_repaired: all 3 other docks are selectable from any dock
    const allFlags = ['boat_repaired', 'dock_south_repaired'];
    for (const dock of FERRY_DOCKS) {
      const dests = getAvailableFerryDestinations(dock.id, allFlags);
      expect(dests.length).toBe(3);
      expect(dests.some((d) => d.id === dock.id)).toBe(false);
    }
  });

  it('supports intuitive spatial arrow navigation between working docks', () => {
    const allFlags = ['boat_repaired', 'dock_south_repaired'];
    // Standing at South Cove Dock (E4 East): destinations are west (D4W), east (D4E), south_west (E4W)
    const fromSouth = getAvailableFerryDestinations('south', allFlags);

    // From E4W (south_west): Up -> D4W (west), Right -> D4E (east)
    expect(selectNextFerryDock('south_west', fromSouth, 'up')).toBe('west');
    expect(selectNextFerryDock('south_west', fromSouth, 'right')).toBe('east');

    // From D4W (west): Right -> D4E (east), Down -> E4W (south_west)
    expect(selectNextFerryDock('west', fromSouth, 'right')).toBe('east');
    expect(selectNextFerryDock('west', fromSouth, 'down')).toBe('south_west');

    // From D4E (east): Left -> D4W (west), Down -> E4W (south_west)
    expect(selectNextFerryDock('east', fromSouth, 'left')).toBe('west');
    expect(selectNextFerryDock('east', fromSouth, 'down')).toBe('south_west');
  });
});
