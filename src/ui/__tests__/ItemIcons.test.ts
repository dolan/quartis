import { describe, expect, it } from 'vitest';
import { MATTER_PRINTER_RECIPES } from '../../config/recipes.ts';
import { FOOD_CATALOG } from '../../config/shops.ts';
import {
  ANNEALED_QUARTIS_EDGE,
  BASIN_QUENCH_CLEAVER,
  MAGNETIC_SLUG_RAILGUN,
  STARTER_UTILITY_BLADE,
  SYNDICATE_PARTICLE_BEAM,
} from '../../systems/Progression.ts';
import { getItemIconSvg, getKnownItemIconIds } from '../ItemIcons.ts';

describe('ItemIcons (Distinct Graphical Icons for Every Acquirable Item)', () => {
  it('provides a unique, non-fallback SVG icon for every weapon, armor, permanent key tool, food ration, and salvage item', () => {
    const expectedIds = [
      // Weapons
      STARTER_UTILITY_BLADE.id,
      'cleaved_quartis_cutter',
      SYNDICATE_PARTICLE_BEAM.id,
      BASIN_QUENCH_CLEAVER.id,
      MAGNETIC_SLUG_RAILGUN.id,
      ANNEALED_QUARTIS_EDGE.id,
      // Armor
      'passivated_plate',
      // Permanent Key Tools
      ...MATTER_PRINTER_RECIPES.filter((r) => r.isPermanentUnlock).map((r) => r.id),
      // Food Rations
      ...FOOD_CATALOG.map((f) => f.id),
      // Salvage Feedstocks
      ...new Set(MATTER_PRINTER_RECIPES.map((r) => r.salvageId)),
    ];

    const fallbackSvg = getItemIconSvg('__nonexistent_item__');
    const seenSvgs = new Set<string>();

    for (const id of expectedIds) {
      const svg = getItemIconSvg(id);
      expect(svg, `Icon for ${id} should be valid inline SVG`).toContain('<svg');
      expect(svg, `Icon for ${id} should not use generic fallback`).not.toBe(fallbackSvg);
      expect(seenSvgs.has(svg), `Icon for ${id} must be visually distinct from every other item`).toBe(false);
      seenSvgs.add(svg);
    }

    expect(getKnownItemIconIds().length).toBeGreaterThanOrEqual(expectedIds.length);
  });
});
