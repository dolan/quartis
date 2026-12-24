import { BASIN_QUENCH_CLEAVER } from '../../systems/Progression.ts';
import type { MapDefinition } from '../../types/world.ts';
import {
  addPerimeterWalls,
  buildPlateau,
  createLayer,
  fillRect,
  placeHorizontalBridge,
  placePortalTiles,
  placeStairs,
  placeSwitch,
} from '../mapBuilders.ts';

export const MAGMASA_DUNGEON_ID = 'magmasa';

/**
 * Magmasa — Active Hotspot Plume & Annealing Kilns (60 x 44, multi-chamber puzzle dungeon).
 * Features:
 * - Vast magma trenches bridged by Hysteresis Creep Pylon Overpasses (z = 1)
 * - Kiln Thermal Vent Breaker (`mag_vent_sw`) unsealing the North Crown & damping inner eddy spikes
 * - Locked Annealing Vault (z = 0) with Passivated Plate armor & Magmasa Vent Cores (z = 2)
 */
export function createMagmasaMap(): MapDefinition {
  const W = 60;
  const H = 44;

  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  addPerimeterWalls(z0, W, H);

  // Vast glowing hotspot magma trench across middle of cavern (z = 0)
  fillRect(z0, 1, 10, 58, 30, () => ({ kind: 'lava' }));
  // South basalt cooling apron & North kiln rim
  fillRect(z0, 1, 31, 58, 42, (x, y) => ({ kind: 'ground', variant: (x * 3 + y * 5) % 4 }));
  fillRect(z0, 1, 1, 58, 9, (x, y) => ({ kind: 'ground', variant: (x + y) % 3 }));

  // South exit portal back to Rough Cinderstep [A5]
  placePortalTiles(z0, 29, 42, 2, 1, 0);

  // Central basalt causeway running directly under the z = 1 hysteresis bridges!
  fillRect(z0, 27, 10, 32, 31, () => ({ kind: 'accent', variant: 0 }));

  // =========================================================================
  // WEST ANNEALING KILN WING (z = 1): x = 4..21, y = 12..29
  // Holds Magmasa Dungeon Key & Thermal Vent Breaker (`mag_vent_sw`)
  // =========================================================================
  buildPlateau(z0, z1, 4, 12, 21, 29, true);
  // Open magma vent shaft pit + grapple anchor pillar on West Kiln Wing (z = 1)
  fillRect(z1, 12, 17, 13, 20, () => ({ kind: 'pit' }));
  z1[18][15] = { kind: 'pillar' };
  placeStairs(z0, z1, 11, 30, 14, 30, 0, 1, 'up');
  placeSwitch(
    z1,
    7,
    15,
    'mag_vent_sw',
    MAGMASA_DUNGEON_ID,
    'Vent Thermal Plume (Opens Crown Bulkhead & Damps East Kiln Hotspots)',
  );

  // =========================================================================
  // TWIN HYSTERESIS PYLON OVERPASS BRIDGES (z = 1): x = 22..37 over magma & causeway!
  // =========================================================================
  placeHorizontalBridge(z0, z1, 22, 37, 15, 17, true);
  placeHorizontalBridge(z0, z1, 22, 37, 23, 25, true);

  // =========================================================================
  // EAST KILN TERRACE (z = 1): x = 38..55, y = 12..29
  // Houses Kiln-Warden Korv (Mini-Boss) guarding the Slag-Forge Annex hatch!
  // =========================================================================
  buildPlateau(z0, z1, 38, 12, 55, 29, true);
  // Open kiln drop shaft pit + grapple anchor pillar on East Kiln Terrace (z = 1)
  fillRect(z1, 42, 21, 43, 23, () => ({ kind: 'pit' }));
  z1[22][45] = { kind: 'pillar' };
  for (let y = 13; y <= 18; y++) {
    z1[y][51] = { kind: 'wall' };
  }
  for (let x = 51; x <= 55; x++) {
    z1[13][x] = { kind: 'wall' };
    z1[18][x] = { kind: 'wall' };
  }
  z1[15][51] = {
    kind: 'door',
    door: {
      doorId: 'magmasa_miniboss_gate',
      dungeonId: MAGMASA_DUNGEON_ID,
      requiresMiniBossDefeated: true,
    },
  };
  placePortalTiles(z1, 54, 15, 1, 2, 0);
  for (const lx of [44, 45, 46, 51, 52]) {
    z1[29][lx] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  }

  // =========================================================================
  // NORTH VENT CONTROL CROWN (z = 1 rim -> Switch Bulkhead -> z = 2 Crown)
  // =========================================================================
  fillRect(z0, 18, 2, 41, 11, () => ({ kind: 'wall' }));
  fillRect(z1, 18, 9, 41, 12, () => ({ kind: 'ground', variant: 1 }));
  for (let x = 25; x <= 34; x++) {
    z1[11][x] = { kind: 'wall' };
  }
  for (let y = 9; y <= 11; y++) {
    z1[y][25] = { kind: 'wall' };
    z1[y][34] = { kind: 'wall' };
  }
  z1[11][29] = {
    kind: 'door',
    door: {
      doorId: 'magmasa_crown_bulkhead',
      dungeonId: MAGMASA_DUNGEON_ID,
      requiredSwitchId: 'mag_vent_sw',
    },
  };
  buildPlateau(z1, z2, 22, 2, 37, 7, true);
  placeStairs(z1, z2, 29, 8, 30, 8, 1, 2, 'up');

  // =========================================================================
  // SOUTHEAST LOCKED ANNEALING VAULT (z = 0, x = 42..56, y = 33..41)
  // =========================================================================
  for (let x = 42; x <= 56; x++) {
    z0[33][x] = { kind: 'wall' };
    z0[41][x] = { kind: 'wall' };
  }
  for (let y = 33; y <= 41; y++) {
    z0[y][42] = { kind: 'wall' };
    z0[y][56] = { kind: 'wall' };
  }
  fillRect(z0, 43, 34, 55, 40, () => ({ kind: 'accent', variant: 2 }));
  z0[37][42] = {
    kind: 'door',
    door: { doorId: 'magmasa_kiln_door', dungeonId: MAGMASA_DUNGEON_ID },
  };

  return {
    id: 'magmasa',
    dungeonId: MAGMASA_DUNGEON_ID,
    name: 'Magmasa — Hotspot Kilns',
    subtitle: 'Multi-Chamber Plume • Hysteresis Bridges • Vent Crown',
    theme: 'magmasa',
    width: W,
    height: H,
    playerSpawn: { tileX: 29, tileY: 40, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'magmasa_exit',
        tileX: 29,
        tileY: 42,
        width: 2,
        height: 1,
        z: 0,
        targetMapId: 'ow_A5',
        targetTileX: 18,
        targetTileY: 4,
        targetZ: 0,
        targetFacing: 'down',
        label: 'Return to Cinderstep Outpost [A5]',
      },
      {
        id: 'magmasa_to_annex',
        tileX: 54,
        tileY: 15,
        width: 1,
        height: 2,
        z: 1,
        targetMapId: 'magmasa_annex',
        targetTileX: 3,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'right',
        label: 'Enter Magmasa Slag-Forge Annex',
      },
    ],
    hazards: [
      // Eddy-Hotspot Quench plates
      { id: 'mag_eddy_1', kind: 'eddy_hotspot', tileX: 27, tileY: 26, width: 6, height: 3, z: 0, phaseOffsetSec: 0 },
      { id: 'mag_eddy_2', kind: 'eddy_hotspot', tileX: 9, tileY: 20, width: 5, height: 4, z: 1, phaseOffsetSec: 0.9 },
      { id: 'mag_eddy_3', kind: 'eddy_hotspot', tileX: 43, tileY: 18, width: 6, height: 5, z: 1, phaseOffsetSec: 1.8, deactivatedBySwitchId: 'mag_vent_sw' },
      // Hysteresis Creep cycling pylons across both overpass bridges!
      { id: 'mag_hyst_1', kind: 'hysteresis_pylon', tileX: 24, tileY: 15, width: 4, height: 3, z: 1, phaseOffsetSec: 0, deactivatedBySwitchId: 'mag_vent_sw' },
      { id: 'mag_hyst_2', kind: 'hysteresis_pylon', tileX: 31, tileY: 15, width: 4, height: 3, z: 1, phaseOffsetSec: 0.9, deactivatedBySwitchId: 'mag_vent_sw' },
      { id: 'mag_hyst_3', kind: 'hysteresis_pylon', tileX: 27, tileY: 23, width: 5, height: 3, z: 1, phaseOffsetSec: 0.45, deactivatedBySwitchId: 'mag_vent_sw' },
    ],
    enemySpawns: [
      { id: 'mag_e1', name: 'Kiln Stabilizer Drone', archetype: 'kiln_drone', tileX: 29, tileY: 35, z: 0, patrolRadiusPx: 68, hp: 34, attack: 9, xpReward: 32 },
      { id: 'mag_e2', name: 'Causeway Skimmer', archetype: 'kiln_drone', tileX: 29, tileY: 18, z: 0, patrolRadiusPx: 68, hp: 36, attack: 9, xpReward: 34 },
      { id: 'mag_e3', name: 'West Kiln Drone', archetype: 'kiln_drone', tileX: 14, tileY: 16, z: 1, patrolRadiusPx: 60, hp: 38, attack: 10, xpReward: 36 },
      { id: 'mag_e4', name: 'East Annealer Rig', archetype: 'kiln_drone', tileX: 47, tileY: 24, z: 1, patrolRadiusPx: 64, hp: 40, attack: 10, xpReward: 38 },
      { id: 'mag_e5', name: 'Crown Sentinel', archetype: 'kiln_drone', tileX: 30, tileY: 5, z: 2, patrolRadiusPx: 64, hp: 175, attack: 19, defense: 5, speed: 74, xpReward: 185, isMainBoss: true },
      { id: 'mag_e6', name: 'Vault Furnace Guard', archetype: 'kiln_drone', tileX: 49, tileY: 37, z: 0, patrolRadiusPx: 54, hp: 42, attack: 10, xpReward: 40 },
      // MAGMASA MINI-BOSS: Kiln-Warden Korv — Superheated Basalt-Slag Plating only vulnerable to Lv 5 Basin-Quench Cleaver!
      {
        id: 'mag_miniboss_korv',
        name: 'Kiln-Warden Korv',
        archetype: 'kiln_drone',
        tileX: 46,
        tileY: 16,
        z: 1,
        patrolRadiusPx: 44,
        hp: 120,
        attack: 16,
        defense: 4,
        speed: 70,
        xpReward: 145,
        isMiniBoss: true,
        vulnerableWeaponIds: [BASIN_QUENCH_CLEAVER.id],
        immunityHint:
          'Superheated Basalt-Slag Plating shrugs off standard weapons — needs thermal-shock quench from the Lv 5 Basin-Quench Cleaver (Aquatis Cold-Sink Vault)!',
        miniBossArtifact: 'Quenched Slag Manifold',
      },
    ],
    keySpawns: [
      { id: 'magmasa_key_01', dungeonId: MAGMASA_DUNGEON_ID, tileX: 6, tileY: 26, z: 1 },
    ],
    salvageSpawns: [
      { id: 'salv_mag_vent_1', salvageId: 'magmasa_vent_core', name: 'Magmasa Vent Core', tileX: 34, tileY: 4, z: 2, amount: 2 },
    ],
    chestSpawns: [
      {
        id: 'chest_magmasa_vault',
        tileX: 53,
        tileY: 37,
        z: 0,
        reward: {
          kind: 'equipment',
          item: {
            id: 'passivated_ceramic_plate',
            name: 'Passivated Plate',
            slot: 'armor',
            minLevel: 2,
            attackBonus: 0,
            defenseBonus: 4,
          },
        },
      },
      { id: 'chest_magmasa_crown', tileX: 25, tileY: 4, z: 2, reward: { kind: 'meteor', amount: 2 } },
    ],
    zoneLabels: [
      { text: 'THERMAL VENT SWITCH', subtext: 'Unseals North Crown (z=1)', tileX: 11, tileY: 13.4, z: 1 },
      { text: 'HYSTERESIS PYLON BRIDGES', subtext: 'Cycling Safe Margin (z=1)', tileX: 29.5, tileY: 14, z: 1 },
      { text: 'VENT CONTROL CROWN', subtext: 'Magmasa Vent Core (z=2)', tileX: 29.5, tileY: 1.5, z: 2 },
      { text: 'ANNEALING VAULT', subtext: 'Locked Door (z=0)', tileX: 49, tileY: 32.3, z: 0 },
    ],
  };
}
