import type { Elevation, MapDefinition, TileCell } from '../types/world.ts';

function createEmptyLayer(width: number, height: number, fill: TileCell['kind']): TileCell[][] {
  return Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ kind: fill })),
  );
}

function fillRect(
  layer: TileCell[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  factory: (x: number, y: number) => TileCell,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      layer[y][x] = factory(x, y);
    }
  }
}

export const TEST_DUNGEON_ID = 'test_dungeon_01';

/**
 * Hand-crafted Milestone 1 vertical slice map (`26 x 20` tiles):
 * - z=0 courtyard + north underpass running directly underneath the z=1 overpass bridge
 * - z=0 bridge support pillars at the bridge corners (collidable at z=0)
 * - z=0 <-> z=1 west stairs (bidirectional elevation transition)
 * - z=1 west plateau -> z=1 overpass bridge (with north/south railings) -> z=1 east plateau
 * - z=1 -> z=0 one-way ledge along the east plateau's southern cliff edge
 * - z=1 <-> z=2 northwest overlook platform (validates all 3 elevation layers 0, 1, 2)
 * - Dungeon key scoped to `test_dungeon_01` on east plateau (z=1)
 * - Locked vault door at (17, 16, z=0) protecting a reward chest
 */
export function createTestDungeonMap(): MapDefinition {
  const width = 26;
  const height = 20;

  const z0 = createEmptyLayer(width, height, 'ground');
  const z1 = createEmptyLayer(width, height, 'empty');
  const z2 = createEmptyLayer(width, height, 'empty');

  // Subtle ground tile variants for visual texture
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      z0[y][x] = { kind: 'ground', variant: (x * 7 + y * 13) % 4 };
    }
  }

  // Outer perimeter walls (z=0)
  for (let x = 0; x < width; x++) {
    z0[0][x] = { kind: 'wall' };
    z0[height - 1][x] = { kind: 'wall' };
  }
  for (let y = 0; y < height; y++) {
    z0[y][0] = { kind: 'wall' };
    z0[y][width - 1] = { kind: 'wall' };
  }

  // =========================================================================
  // WEST PLATEAU (z = 1): x = 2..8, y = 4..9
  // =========================================================================
  // Underneath footprint on z=0 is solid rock interior; south edge y=10 is cliff face
  fillRect(z0, 2, 4, 8, 9, () => ({ kind: 'wall' }));
  fillRect(z0, 2, 10, 8, 10, () => ({ kind: 'cliff' }));

  // Walkable z=1 plateau surface
  fillRect(z1, 2, 4, 8, 9, (x, y) => ({
    kind: 'ground',
    variant: (x * 5 + y * 11) % 3,
  }));

  // =========================================================================
  // STAIRS (z = 0 <-> z = 1): x = 5..6, y = 10 (ascending UP/north)
  // =========================================================================
  for (const sx of [5, 6]) {
    z0[10][sx] = {
      kind: 'stairs',
      stairs: { lowZ: 0, highZ: 1, upDir: 'up' },
    };
    z1[10][sx] = { kind: 'empty' };
  }

  // =========================================================================
  // NORTHWEST OVERLOOK (z = 2): x = 2..5, y = 2..3
  // Stairs (z = 1 <-> z = 2) at x = 3..4, y = 4 (ascending UP/north)
  // One-way ledge (z = 2 -> z = 1) at x = 5, y = 3? Actually drop south at x = 2, y = 3 -> no,
  // let's make y = 2..3 solid on z=1, cliff face at y = 4 (x = 2, 5), stairs at y = 4 (x = 3..4)
  // =========================================================================
  fillRect(z0, 2, 2, 5, 3, () => ({ kind: 'wall' }));
  fillRect(z1, 2, 2, 5, 3, () => ({ kind: 'wall' }));
  // Cliff face on z=1 at y=4, x=2 and x=5
  z1[4][2] = { kind: 'cliff' };
  z1[4][5] = { kind: 'cliff' };
  // z=2 walkable platform
  fillRect(z2, 2, 2, 5, 3, (x, y) => ({
    kind: 'ground',
    variant: (x + y) % 2,
  }));
  // Decorative quartz emblem tile on z=2 overlook
  z2[2][3] = { kind: 'accent', variant: 1 };
  z2[2][4] = { kind: 'accent', variant: 1 };
  // Stairs z=1 <-> z=2 at x = 3..4, y = 4
  for (const sx of [3, 4]) {
    z1[4][sx] = {
      kind: 'stairs',
      stairs: { lowZ: 1, highZ: 2, upDir: 'up' },
    };
  }
  // One-way ledge z=2 -> z=1 at (2, 3) dropping south over cliff (2, 4) onto (2, 5) at z=1
  z2[3][2] = {
    kind: 'ledge',
    ledge: { dropDir: 'down', dropDistanceTiles: 2 },
  };

  // =========================================================================
  // CENTRAL OVERPASS BRIDGE (z = 1): x = 9..15, y = 6..8
  // Walk OVER at z = 1 (collides with north/south railings)
  // Walk UNDER at z = 0 (open ground corridor x = 10..14, pillars at x = 9 and x = 15)
  // =========================================================================
  for (let x = 9; x <= 15; x++) {
    for (let y = 6; y <= 8; y++) {
      z1[y][x] = {
        kind: 'bridge',
        railings: {
          north: y === 6,
          south: y === 8,
        },
      };
    }
  }
  // Bridge support pillars at z = 0 (block entities walking under the bridge on z = 0)
  z0[6][9] = { kind: 'pillar' };
  z0[8][9] = { kind: 'pillar' };
  z0[6][15] = { kind: 'pillar' };
  z0[8][15] = { kind: 'pillar' };

  // Flagstone path marker running north-south under the bridge on z = 0
  for (let y = 3; y <= 16; y++) {
    for (let x = 11; x <= 13; x++) {
      if (z0[y][x].kind === 'ground') {
        z0[y][x] = { kind: 'accent', variant: 0 };
      }
    }
  }

  // =========================================================================
  // EAST PLATEAU (z = 1): x = 16..23, y = 5..10
  // One-way ledge (z = 1 -> z = 0) along south cliff edge at x = 18..20, y = 10
  // =========================================================================
  fillRect(z0, 16, 5, 23, 10, () => ({ kind: 'wall' }));
  fillRect(z0, 16, 11, 23, 11, () => ({ kind: 'cliff' }));

  fillRect(z1, 16, 5, 23, 10, (x, y) => ({
    kind: 'ground',
    variant: (x * 3 + y * 7) % 3,
  }));

  // One-way ledge tiles on z=1 at x = 18..20, y = 10 dropping south over y = 11 cliff onto y = 12 (z = 0)
  for (const lx of [18, 19, 20]) {
    z1[10][lx] = {
      kind: 'ledge',
      ledge: { dropDir: 'down', dropDistanceTiles: 2 },
    };
  }

  // =========================================================================
  // SOUTHEAST LOCKED VAULT (z = 0): walls x = 17..23, y = 14..18, door at (17, 16)
  // =========================================================================
  for (let x = 17; x <= 23; x++) {
    z0[14][x] = { kind: 'wall' };
    z0[18][x] = { kind: 'wall' };
  }
  for (let y = 14; y <= 18; y++) {
    z0[y][17] = { kind: 'wall' };
    z0[y][23] = { kind: 'wall' };
  }
  // Vault interior floor accents
  fillRect(z0, 18, 15, 22, 17, () => ({ kind: 'accent', variant: 2 }));

  // Locked Dungeon Door scoped strictly to TEST_DUNGEON_ID
  z0[16][17] = {
    kind: 'door',
    door: {
      doorId: 'vault_door_01',
      dungeonId: TEST_DUNGEON_ID,
    },
  };

  return {
    id: 'quartis_m1_courtyard',
    dungeonId: TEST_DUNGEON_ID,
    name: 'Quartz Courtyard (M1)',
    width,
    height,
    playerSpawn: {
      tileX: 5,
      tileY: 14,
      z: 0 as Elevation,
      facing: 'up',
    },
    layers: [z0, z1, z2],
    enemySpawns: [
      { id: 'stalker_courtyard', tileX: 12, tileY: 14, z: 0, patrolRadiusPx: 54 },
      { id: 'stalker_underpass', tileX: 12, tileY: 3, z: 0, patrolRadiusPx: 60 },
      { id: 'stalker_bridge', tileX: 12, tileY: 7, z: 1, patrolRadiusPx: 64 },
      { id: 'stalker_west_plateau', tileX: 4, tileY: 7, z: 1, patrolRadiusPx: 42 },
      { id: 'stalker_east_plateau', tileX: 20, tileY: 7, z: 1, patrolRadiusPx: 46 },
    ],
    keySpawns: [
      {
        id: 'key_east_plateau_01',
        dungeonId: TEST_DUNGEON_ID,
        tileX: 22,
        tileY: 7,
        z: 1,
      },
    ],
    chestSpawns: [
      {
        id: 'chest_vault_01',
        tileX: 20,
        tileY: 16,
        z: 0,
        reward: {
          kind: 'equipment',
          item: {
            id: 'quartz_blade_01',
            name: 'Quartz Blade',
            slot: 'weapon',
            minLevel: 1,
            attackBonus: 4,
            defenseBonus: 0,
          },
        },
      },
      {
        id: 'chest_overlook_z2',
        tileX: 3,
        tileY: 2,
        z: 2,
        reward: {
          kind: 'astralOrb',
          amount: 1,
        },
      },
    ],
  };
}
