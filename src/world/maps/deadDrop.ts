import type { MapDefinition } from '../../types/world.ts';
import {
  addPerimeterWalls,
  buildPlateau,
  createLayer,
  fillRect,
  paintGroundVariants,
  placeHorizontalBridge,
  placePortalTiles,
  placeStairs,
  placeSwitch,
} from '../mapBuilders.ts';

export const DEAD_DROP_DUNGEON_ID = 'dead_drop';

/**
 * Dead Drop — Primary Lattice Micro-Aperture Relay Dish Array (56 x 42 Endgame Climax).
 * "The Pinhole & The Bed" (STORYPLAY.md beat #4):
 * - Accessible from the start of the game via Dead Drop Ridge [A7]: players can enter the
 *   outer Relay Forecourt, see the sealed Final Containment Bulkhead, and encounter lethal
 *   endgame Vanguard mobs (serving as a clear "come back later" warning).
 * - An airtight Phase-Key Containment Wall across row y = 31 (requiring permanent keyTool
 *   `aperture_grade_housing` printed at Karstwatch after completing earlier phases) completely
 *   walls off the West/East rings, busbar breaker, and the Syndicate Warlord boss at z = 2.
 */
export function createDeadDropMap(): MapDefinition {
  const W = 56;
  const H = 42;

  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // South exit portal back to Dead Drop Ridge [A7] (z = 2)
  placePortalTiles(z0, 27, 40, 2, 1, 0);

  // Central busbar service trench (z = 0)
  fillRect(z0, 22, 12, 33, 39, () => ({ kind: 'accent', variant: 0 }));

  // =========================================================================
  // AIRTIGHT PHASE-KEY CONTAINMENT WALL (z = 0, full row y = 32)
  // Completely seals off the inner relay & Syndicate Warlord boss until the player
  // fabricates `aperture_grade_housing` after completing earlier phases!
  // Leaves row y = 31 open as the interior south corridor to both z=0->1 staircases.
  // =========================================================================
  for (let x = 1; x <= W - 2; x++) {
    z0[32][x] = { kind: 'wall' };
  }
  for (const dx of [27, 28]) {
    z0[32][dx] = {
      kind: 'door',
      door: {
        doorId: 'dead_drop_phase_gate',
        dungeonId: DEAD_DROP_DUNGEON_ID,
        requiredKeyTool: 'aperture_grade_housing',
        requiredKeyToolName: 'Aperture-Grade Housing',
      },
    };
  }

  // =========================================================================
  // WEST & EAST CONCENTRIC RELAY BUSBAR RINGS (z = 1, strictly NORTH of y = 31!)
  // =========================================================================
  buildPlateau(z0, z1, 4, 12, 18, 29, true);
  // Open relay trench shaft pit + grapple anchor pillar on West Relay Ring (z = 1)
  fillRect(z1, 11, 19, 12, 21, () => ({ kind: 'pit' }));
  z1[20][14] = { kind: 'pillar' };
  placeStairs(z0, z1, 10, 30, 12, 30, 0, 1, 'up');
  // Sub-Array hatch on West Relay Ring leading to the Scuttle-Charge Defusal Wing
  placePortalTiles(z1, 6, 13, 2, 1, 0);
  placeSwitch(
    z1,
    8,
    16,
    'dd_busbar_sw',
    DEAD_DROP_DUNGEON_ID,
    'Stabilize Primary Busbars (Calms East Eddy-Hotspots)',
  );

  buildPlateau(z0, z1, 37, 12, 51, 29, true);
  // Open relay trench shaft pit + grapple anchor pillar on East Relay Ring (z = 1)
  fillRect(z1, 42, 19, 43, 21, () => ({ kind: 'pit' }));
  z1[20][45] = { kind: 'pillar' };
  placeStairs(z0, z1, 43, 30, 45, 30, 0, 1, 'up');

  // Twin Busbar Overpass Bridges spanning the service trench (z = 1)
  placeHorizontalBridge(z0, z1, 19, 36, 17, 19, true);
  placeHorizontalBridge(z0, z1, 19, 36, 25, 27, true);

  // North Dish Rim (z = 1): x = 16..39, y = 10..15
  fillRect(z0, 16, 3, 39, 15, () => ({ kind: 'wall' }));
  fillRect(z1, 16, 10, 39, 15, () => ({ kind: 'ground', variant: 2 }));

  // Sealed Inner Focal Court (y = 10..12) gated by local Focal Core Key Door at (27, 13, z = 1)
  z1[11][18] = { kind: 'wall' };
  z1[12][18] = { kind: 'wall' };
  z1[11][37] = { kind: 'wall' };
  z1[12][37] = { kind: 'wall' };
  for (let x = 18; x <= 37; x++) {
    z1[13][x] = { kind: 'wall' };
  }
  z1[13][27] = {
    kind: 'door',
    door: { doorId: 'dead_drop_core_gate', dungeonId: DEAD_DROP_DUNGEON_ID },
  };

  // =========================================================================
  // LATTICE RELAY FOCAL CORE (z = 2): x = 20..35, y = 3..9
  // Guarded by an ARMED SCUTTLE CHARGE at threshold (27..28, 11, z = 1):
  // Entering before disarming `dd_scuttle_disarm` in the West Sub-Array triggers a lethal detonation!
  // =========================================================================
  buildPlateau(z1, z2, 20, 3, 35, 9, true);
  placeStairs(z1, z2, 27, 10, 28, 10, 1, 2, 'up');
  placePortalTiles(z1, 27, 11, 2, 1, 0);
  fillRect(z2, 23, 4, 32, 7, () => ({ kind: 'accent', variant: 1 }));
  z2[9][21] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  z2[9][34] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };

  return {
    id: 'dead_drop',
    dungeonId: DEAD_DROP_DUNGEON_ID,
    name: 'Dead Drop — Primary Lattice Relay',
    subtitle: 'Final Area • Sealed Containment Bulkhead • Lethal Vanguard',
    theme: 'dead_drop',
    width: W,
    height: H,
    playerSpawn: { tileX: 27, tileY: 38, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'dead_drop_exit',
        tileX: 27,
        tileY: 40,
        width: 2,
        height: 1,
        z: 0,
        targetMapId: 'ow_A7',
        targetTileX: 29,
        targetTileY: 3,
        targetZ: 2,
        targetFacing: 'down',
        label: 'Descend to Dead Drop Ridge [A7]',
      },
      {
        id: 'dead_drop_to_annex',
        tileX: 6,
        tileY: 13,
        width: 2,
        height: 1,
        z: 1,
        targetMapId: 'dead_drop_annex',
        targetTileX: 16,
        targetTileY: 22,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Scuttle-Charge Sub-Array',
      },
      {
        id: 'dead_drop_focal_breach',
        tileX: 27,
        tileY: 11,
        width: 2,
        height: 1,
        z: 1,
        targetMapId: 'dead_drop',
        targetTileX: 27,
        targetTileY: 8,
        targetZ: 2,
        targetFacing: 'up',
        label: 'Breach Lattice Focal Core',
        lethalUnlessSwitchId: 'dd_scuttle_disarm',
        lethalDungeonId: DEAD_DROP_DUNGEON_ID,
        lethalReason:
          'Warlord Scuttle Charge detonated on the Focal Core threshold! Enter the West Sub-Array to defeat Halvek and disarm it first.',
      },
    ],
    readables: [
      {
        id: 'read_dead_drop_forecourt_warn',
        loreId: 'lore_dead_drop_forecourt_warn',
        kind: 'note',
        tileX: 25,
        tileY: 34,
        z: 0,
        storesInInventory: true,
      },
    ],
    npcs: [
      {
        id: 'npc_relay_console',
        name: 'Lattice Relay Console',
        role: 'relay_console',
        interactionMode: 'modal',
        tileX: 27,
        tileY: 5,
        z: 2,
        facing: 'down',
        dialogue:
          'Primary Lattice Relay Dish: Install Aperture-Grade Housing to hold the micro-aperture open and download current galactic astrometry.',
      },
    ],
    hazards: [
      { id: 'dd_spall_1', kind: 'spallation_vent', tileX: 24, tileY: 17, width: 7, height: 3, z: 1, phaseOffsetSec: 0 },
      { id: 'dd_spall_2', kind: 'spallation_vent', tileX: 24, tileY: 25, width: 7, height: 3, z: 1, phaseOffsetSec: 1.8 },
      { id: 'dd_flux_1', kind: 'flux_slip', tileX: 7, tileY: 20, width: 7, height: 6, z: 1, pullX: 58, pullY: 0 },
      { id: 'dd_eddy_1', kind: 'eddy_hotspot', tileX: 40, tileY: 16, width: 8, height: 6, z: 1, phaseOffsetSec: 0.9, deactivatedBySwitchId: 'dd_busbar_sw' },
    ],
    enemySpawns: [
      // Lethal High-Level Endgame Mobs in the Outer Entry Forecourt (south of y = 32)
      // Designed to crush under-leveled early explorers in ~2 hits as a clear "come back later" clue!
      { id: 'dd_forecourt_1', name: 'Apex Warlord Vanguard', archetype: 'karst_sentinel', tileX: 27, tileY: 35, z: 0, patrolRadiusPx: 72, hp: 92, attack: 24, defense: 5, speed: 76, xpReward: 90 },
      { id: 'dd_forecourt_2', name: 'Relay Shock Trooper', archetype: 'pirate', tileX: 16, tileY: 36, z: 0, patrolRadiusPx: 76, hp: 85, attack: 22, defense: 4, speed: 74, xpReward: 82 },
      { id: 'dd_forecourt_3', name: 'Relay Shock Trooper', archetype: 'pirate', tileX: 39, tileY: 36, z: 0, patrolRadiusPx: 76, hp: 85, attack: 22, defense: 4, speed: 74, xpReward: 82 },

      // Inner Relay Defenders & Boss (strictly sealed behind the Aperture-Grade Housing bulkhead!)
      { id: 'dd_e2', name: 'Trench Saboteur', archetype: 'karst_sentinel', tileX: 27, tileY: 22, z: 0, patrolRadiusPx: 72, hp: 78, attack: 18, defense: 4, speed: 72, xpReward: 75 },
      { id: 'dd_e3', name: 'West Busbar Guard', archetype: 'karst_sentinel', tileX: 12, tileY: 24, z: 1, patrolRadiusPx: 64, hp: 80, attack: 19, defense: 4, speed: 72, xpReward: 78 },
      { id: 'dd_e4', name: 'East Relay Jammer', archetype: 'karst_sentinel', tileX: 44, tileY: 24, z: 1, patrolRadiusPx: 64, hp: 82, attack: 19, defense: 4, speed: 72, xpReward: 80 },
      { id: 'dd_boss_warlord', name: 'Syndicate Warlord', archetype: 'karst_sentinel', tileX: 28, tileY: 6, z: 2, patrolRadiusPx: 54, hp: 290, attack: 29, defense: 8, speed: 80, xpReward: 400, isMainBoss: true },
    ],
    keySpawns: [
      { id: 'dead_drop_key_01', dungeonId: DEAD_DROP_DUNGEON_ID, tileX: 47, tileY: 15, z: 1 },
    ],
    chestSpawns: [
      { id: 'chest_dead_drop_west', tileX: 7, tileY: 14, z: 1, reward: { kind: 'astralOrb', amount: 2 } },
      { id: 'chest_dead_drop_east', tileX: 48, tileY: 27, z: 1, reward: { kind: 'meteor', amount: 2 } },
    ],
    zoneLabels: [
      { text: 'FINAL CONTAINMENT BULKHEAD', subtext: 'Requires Aperture-Grade Housing', tileX: 27.5, tileY: 33.4, z: 0 },
      { text: 'WEST SUB-ARRAY', subtext: 'Disarm Scuttle Charge Here! (z=1)', tileX: 8, tileY: 11.4, z: 1 },
      { text: 'EAST RING KEY', subtext: 'Focal Gate Key (z=1)', tileX: 44, tileY: 13.4, z: 1 },
      { text: 'LATTICE FOCAL CORE', subtext: 'ARMED BOMB! Disarm West First (z=2)', tileX: 27.5, tileY: 2.3, z: 2 },
    ],
  };
}
