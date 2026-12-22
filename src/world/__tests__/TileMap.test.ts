import { describe, expect, it } from 'vitest';
import { TileMap } from '../TileMap.ts';
import { createTestDungeonMap, TEST_DUNGEON_ID } from '../testDungeon.ts';
import { TILE_SIZE } from '../../config/game.ts';
import type { DungeonLocalState } from '../../types/state.ts';

function emptyDungeonState(): DungeonLocalState {
  return {
    [TEST_DUNGEON_ID]: {
      keysHeld: 0,
      openedDoors: [],
      triggeredSwitches: [],
      miniBossDefeated: false,
      mainBossDefeated: false,
    },
  };
}

describe('TileMap 2.5D elevation rules', () => {
  const map = new TileMap(createTestDungeonMap());

  it('allows walking under the bridge at z=0 and collides with bridge pillars', () => {
    const state = emptyDungeonState();
    // Open underpass lane at (12, 7, z=0) directly beneath the bridge
    const center = map.tileCenter(12, 7);
    expect(map.canOccupy(center.x, center.y, 9, 0, state)).toBe(true);

    // Bridge pillar at (9, 6, z=0) blocks z=0 movement
    const pillar = map.tileCenter(9, 6);
    expect(map.canOccupy(pillar.x, pillar.y, 9, 0, state)).toBe(false);
  });

  it('allows walking over the bridge at z=1 and collides with north/south bridge railings', () => {
    const state = emptyDungeonState();
    const midBridge = map.tileCenter(12, 7);
    expect(map.canOccupy(midBridge.x, midBridge.y, 9, 1, state)).toBe(true);

    // Pressing into the north railing of row y=6 at z=1 is blocked
    const northTileTop = 6 * TILE_SIZE;
    expect(map.canOccupy(12 * TILE_SIZE + 16, northTileTop + 8, 9, 1, state)).toBe(false);

    // Pressing into the south railing of row y=8 at z=1 is blocked
    const southTileBottom = 9 * TILE_SIZE;
    expect(map.canOccupy(12 * TILE_SIZE + 16, southTileBottom - 8, 9, 1, state)).toBe(false);
  });

  it('transitions elevation bidirectionally across stairs (z=0 <-> z=1)', () => {
    const state = emptyDungeonState();
    const stairX = 5 * TILE_SIZE + 16;

    // Entering stair from south (z=0)
    const southHalfY = 10 * TILE_SIZE + 24;
    expect(map.canOccupy(stairX, southHalfY, 9, 0, state)).toBe(true);
    expect(map.resolveElevationOnStairs(stairX, southHalfY, 0)).toBe(0);

    // Crossing midpoint northward transitions to z=1
    const northHalfY = 10 * TILE_SIZE + 8;
    expect(map.resolveElevationOnStairs(stairX, northHalfY, 0)).toBe(1);
    expect(map.canOccupy(stairX, northHalfY, 9, 1, state)).toBe(true);

    // Stepping off onto z=1 plateau (y=9) is walkable
    expect(map.canOccupy(stairX, 9 * TILE_SIZE + 16, 9, 1, state)).toBe(true);

    // Descending back south transitions from z=1 back to z=0
    expect(map.resolveElevationOnStairs(stairX, southHalfY, 1)).toBe(0);
    expect(map.canOccupy(stairX, 11 * TILE_SIZE + 16, 9, 0, state)).toBe(true);
  });

  it('enforces one-way ledge: blocks from below (z=0) and hops down from above (z=1 -> z=0)', () => {
    const state = emptyDungeonState();
    // Cliff face at (19, 11, z=0) blocks climbing up from below
    const cliff = map.tileCenter(19, 11);
    expect(map.canOccupy(cliff.x, cliff.y, 9, 0, state)).toBe(false);

    // Stepping south off ledge (19, 10, z=1) triggers hop to (19, 12, z=0)
    const ledgeX = 19 * TILE_SIZE + 16;
    const ledgeEdgeY = 10 * TILE_SIZE + 26;
    const hop = map.checkLedgeHop(ledgeX, ledgeEdgeY, 1, 0, 1, state);
    expect(hop).not.toBeNull();
    expect(hop?.fromZ).toBe(1);
    expect(hop?.toZ).toBe(0);
    expect(hop?.targetY).toBe(12 * TILE_SIZE + 16);
  });

  it('blocks locked vault door until opened in DungeonLocalState for test_dungeon_01', () => {
    const state = emptyDungeonState();
    const door = map.tileCenter(17, 16);
    expect(map.canOccupy(door.x, door.y, 9, 0, state)).toBe(false);

    state[TEST_DUNGEON_ID].openedDoors.push('vault_door_01');
    expect(map.canOccupy(door.x, door.y, 9, 0, state)).toBe(true);
  });
});
