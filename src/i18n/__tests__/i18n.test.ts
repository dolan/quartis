import { describe, expect, it } from 'vitest';
import { getAllLocalizedLoreIds, getLocalizedLore, t } from '../i18n.ts';
import { archiveReadableLore, createInitialPlayerState } from '../../systems/Progression.ts';
import { WORLD_MAPS } from '../../world/WorldRegistry.ts';
import { TileMap } from '../../world/TileMap.ts';
import { createInitialDungeonState } from '../../systems/Progression.ts';

describe('Localization & Permanent Readable Archive', () => {
  it('interpolates UI tokens cleanly and resolves multi-page Father diary & lore docs', () => {
    expect(t('modal.pageIndicator', { page: 2, total: 4 })).toBe('PAGE 2 / 4');

    const diary = getLocalizedLore('lore_fathers_diary');
    expect(diary.title).toContain('Private Log');
    expect(diary.pages.length).toBeGreaterThanOrEqual(4);
    expect(diary.pages.join(' ')).toContain('hysteresis creep');
    expect(diary.pages.join(' ')).toContain('ionized plasma snow');
  });

  it('archives collectible readables permanently without duplication', () => {
    const player = createInitialPlayerState('male');
    expect(player.readLoreIds).toEqual([]);

    expect(archiveReadableLore(player, 'lore_fathers_diary')).toBe(true);
    expect(player.readLoreIds).toEqual(['lore_fathers_diary']);
    expect(archiveReadableLore(player, 'lore_fathers_diary')).toBe(false);
  });

  it('verifies every readable object placed across all 67 maps sits on walkable ground and resolves a valid localized entry', () => {
    const validIds = new Set(getAllLocalizedLoreIds());
    let collectibleCount = 0;
    let signCount = 0;

    for (const entry of WORLD_MAPS) {
      const def = entry.create();
      const tm = new TileMap(def);
      const dState = createInitialDungeonState(def.dungeonId);

      for (const r of def.readables ?? []) {
        expect(validIds.has(r.loreId), `Missing i18n loreId ${r.loreId} in ${def.id}`).toBe(true);
        const doc = getLocalizedLore(r.loreId);
        expect(doc.pages.length).toBeGreaterThanOrEqual(1);
        expect(
          tm.isTileWalkableAtZ(r.tileX, r.tileY, r.z, dState),
          `Readable ${r.id} in ${def.id} at (${r.tileX},${r.tileY},z=${r.z}) is not walkable`,
        ).toBe(true);

        if (r.kind === 'sign') {
          expect(r.storesInInventory).toBe(false);
          signCount += 1;
        } else {
          expect(r.storesInInventory).toBe(true);
          collectibleCount += 1;
        }
      }
    }

    expect(collectibleCount).toBeGreaterThanOrEqual(9);
    expect(signCount).toBeGreaterThanOrEqual(4);
  });
});
