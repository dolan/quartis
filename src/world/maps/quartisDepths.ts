import { MAGNETIC_SLUG_RAILGUN } from '../../systems/Progression.ts';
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

export const QUARTIS_DUNGEON_ID = 'quartis_depths';

/**
 * Quartis Depths — Deep Sealed Crystal Karst (60 x 44, multi-chamber endgame dungeon).
 * - Accessible from the start via Karstwatch [F6]: players can enter the Outer Crystal
 *   Vestibule (x = 1..13) and face lethal high-level Apex Karst Sentinels right away.
 * - An airtight Phase-Key Bulkhead along column x = 14 (requiring `hysteresis_reset_frame`
 *   from earlier phases) seals off the deep chasm, breaker switch, and High-Purity Quartis.
 */
export function createQuartisDepthsMap(): MapDefinition {
  const W = 60;
  const H = 44;

  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // Towering Quartis crystal karst formations
  const crystals: Array<[number, number]> = [
    [5, 5], [7, 4], [24, 5], [35, 4], [52, 5],
    [5, 38], [8, 39], [20, 38], [34, 39], [52, 38], [55, 34],
  ];
  for (const [cx, cy] of crystals) {
    z0[cy][cx] = { kind: 'crystal', variant: (cx + cy) % 3 };
  }

  // West exit portal back to Rough Karstwatch [F6]
  placePortalTiles(z0, 1, 20, 1, 2, 0);

  // =========================================================================
  // AIRTIGHT PHASE-KEY CONTAINMENT WALL (z = 0, full column x = 14)
  // Walls off the deep extraction karst until `hysteresis_reset_frame` is printed!
  // =========================================================================
  for (let y = 1; y <= H - 2; y++) {
    z0[y][14] = { kind: 'wall' };
  }
  for (const dy of [20, 21]) {
    z0[dy][14] = {
      kind: 'door',
      door: {
        doorId: 'quartis_phase_gate',
        dungeonId: QUARTIS_DUNGEON_ID,
        requiredKeyTool: 'hysteresis_reset_frame',
        requiredKeyToolName: 'Hysteresis-Reset Frame',
      },
    };
  }

  // Central crystal chasm floor passing underneath twin cleaved crystal bridges
  fillRect(z0, 27, 6, 37, 37, () => ({ kind: 'accent', variant: 1 }));

  // =========================================================================
  // WEST CRYSTAL SHELF (z = 1, strictly EAST of x = 14!): x = 16..26, y = 11..30
  // Houses Resonance Damper Switch (`q_damper_sw`)!
  // =========================================================================
  buildPlateau(z0, z1, 16, 11, 26, 30, true);
  // Open crystal fissure pit + grapple anchor pillar on West Shelf (z = 1)
  fillRect(z1, 20, 19, 21, 21, () => ({ kind: 'pit' }));
  z1[20][23] = { kind: 'pillar' };
  placeStairs(z0, z1, 20, 31, 22, 31, 0, 1, 'up');
  placeSwitch(
    z1,
    18,
    14,
    'q_damper_sw',
    QUARTIS_DUNGEON_ID,
    'Activate Karst Resonance Damper (Disarms East Extraction Eddy-Hotspots)',
  );

  // =========================================================================
  // TWIN CLEAVED QUARTIS BRIDGES (z = 1): x = 27..38 over crystal chasm!
  // =========================================================================
  placeHorizontalBridge(z0, z1, 27, 38, 15, 17, true);
  placeHorizontalBridge(z0, z1, 27, 38, 24, 26, true);

  // =========================================================================
  // EAST EXTRACTION TERRACE (z = 1): x = 39..56, y = 10..32
  // Sealed by locked Extraction Seal (`quartis_vault_door`) at (39, 16, z = 1)
  // =========================================================================
  buildPlateau(z0, z1, 39, 10, 56, 32, true);
  // Open abyssal crystal shaft pit + grapple anchor pillar on East Extraction Terrace (z = 1)
  fillRect(z1, 43, 24, 44, 26, () => ({ kind: 'pit' }));
  z1[25][46] = { kind: 'pillar' };
  for (let y = 10; y <= 32; y++) {
    if (y !== 16) {
      z1[y][39] = { kind: 'wall' };
    }
  }
  z1[16][39] = {
    kind: 'door',
    door: { doorId: 'quartis_vault_door', dungeonId: QUARTIS_DUNGEON_ID },
  };
  // Mini-Boss Gate sealing the Crystal Seam Vault annex hatch (x = 52..56, y = 19..24)
  for (let y = 19; y <= 24; y++) {
    z1[y][52] = { kind: 'wall' };
  }
  for (let x = 52; x <= 56; x++) {
    z1[19][x] = { kind: 'wall' };
    z1[24][x] = { kind: 'wall' };
  }
  z1[21][52] = {
    kind: 'door',
    door: {
      doorId: 'quartis_miniboss_gate',
      dungeonId: QUARTIS_DUNGEON_ID,
      requiresMiniBossDefeated: true,
    },
  };
  placePortalTiles(z1, 55, 21, 1, 2, 0);
  for (const lx of [46, 47, 48]) {
    z1[32][lx] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  }

  // =========================================================================
  // HIGH-PURITY EXTRACTION CHAMBER (z = 2): x = 42..55, y = 3..9
  // =========================================================================
  fillRect(z0, 42, 3, 55, 9, () => ({ kind: 'wall' }));
  buildPlateau(z1, z2, 42, 3, 55, 9, true);
  placeStairs(z1, z2, 48, 10, 49, 10, 1, 2, 'up');
  fillRect(z2, 45, 4, 52, 7, () => ({ kind: 'accent', variant: 1 }));

  return {
    id: 'quartis_depths',
    dungeonId: QUARTIS_DUNGEON_ID,
    name: 'Quartis — Deep Crystal Karst',
    subtitle: 'High-Level Outer Vestibule • Sealed Deep Extraction Karst',
    theme: 'quartis',
    width: W,
    height: H,
    playerSpawn: { tileX: 3, tileY: 21, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'quartis_exit',
        tileX: 1,
        tileY: 20,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'ow_F6',
        targetTileX: 30,
        targetTileY: 13,
        targetZ: 0,
        targetFacing: 'left',
        label: 'Return to Karstwatch Outpost [F6]',
      },
      {
        id: 'quartis_to_annex',
        tileX: 55,
        tileY: 21,
        width: 1,
        height: 2,
        z: 1,
        targetMapId: 'quartis_annex',
        targetTileX: 3,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'right',
        label: 'Enter Quartis Crystal Seam Vault',
      },
    ],
    hazards: [
      { id: 'q_flux_1', kind: 'flux_slip', tileX: 29, tileY: 29, width: 7, height: 5, z: 0, pullX: 60, pullY: 0 },
      { id: 'q_spall_1', kind: 'spallation_vent', tileX: 30, tileY: 15, width: 6, height: 3, z: 1, phaseOffsetSec: 0.6 },
      { id: 'q_spall_2', kind: 'spallation_vent', tileX: 30, tileY: 24, width: 6, height: 3, z: 1, phaseOffsetSec: 2.1 },
      { id: 'q_eddy_1', kind: 'eddy_hotspot', tileX: 43, tileY: 15, width: 8, height: 6, z: 1, phaseOffsetSec: 1.0, deactivatedBySwitchId: 'q_damper_sw' },
    ],
    enemySpawns: [
      // Lethal High-Level Apex Sentinels in Outer Vestibule (west of x = 14)
      { id: 'q_vestibule_1', name: 'Apex Karst Sentinel', archetype: 'karst_sentinel', tileX: 9, tileY: 17, z: 0, patrolRadiusPx: 64, hp: 82, attack: 21, defense: 4, speed: 74, xpReward: 80 },
      { id: 'q_vestibule_2', name: 'Apex Karst Sentinel', archetype: 'karst_sentinel', tileX: 9, tileY: 25, z: 0, patrolRadiusPx: 64, hp: 82, attack: 21, defense: 4, speed: 74, xpReward: 80 },

      // Inner Deep Karst Defenders (east of Phase-Key Bulkhead x = 14)
      { id: 'q_e1', name: 'Karst Sentinel', archetype: 'karst_sentinel', tileX: 32, tileY: 34, z: 0, patrolRadiusPx: 72, hp: 62, attack: 16, defense: 3, speed: 68, xpReward: 58 },
      { id: 'q_e2', name: 'Chasm Holdout', archetype: 'karst_sentinel', tileX: 32, tileY: 11, z: 0, patrolRadiusPx: 70, hp: 64, attack: 16, defense: 3, speed: 68, xpReward: 60 },
      { id: 'q_e3', name: 'Crystal Cleaver', archetype: 'karst_sentinel', tileX: 21, tileY: 22, z: 1, patrolRadiusPx: 54, hp: 64, attack: 16, defense: 3, speed: 68, xpReward: 60 },
      { id: 'q_e4', name: 'Bridge Warden', archetype: 'karst_sentinel', tileX: 32, tileY: 16, z: 1, patrolRadiusPx: 64, hp: 68, attack: 17, defense: 3, speed: 70, xpReward: 64 },
      { id: 'q_e5', name: 'Extraction Commander', archetype: 'karst_sentinel', tileX: 49, tileY: 23, z: 1, patrolRadiusPx: 68, hp: 74, attack: 18, defense: 4, speed: 70, xpReward: 72 },
      { id: 'q_e6', name: 'Vault Guardian', archetype: 'karst_sentinel', tileX: 48, tileY: 6, z: 2, patrolRadiusPx: 54, hp: 220, attack: 24, defense: 6, speed: 76, xpReward: 240, isMainBoss: true },
      // QUARTIS MINI-BOSS: Warden-Subcommandant Sael — Laminated Raw Quartis Armor only vulnerable to Lv 7 Magnetic Slug Railgun!
      {
        id: 'q_miniboss_sael',
        name: 'Warden-Subcommandant Sael',
        archetype: 'karst_sentinel',
        tileX: 47,
        tileY: 21,
        z: 1,
        patrolRadiusPx: 46,
        hp: 145,
        attack: 21,
        defense: 5,
        speed: 72,
        xpReward: 180,
        isMiniBoss: true,
        vulnerableWeaponIds: [MAGNETIC_SLUG_RAILGUN.id],
        immunityHint:
          'Laminated Raw Quartis refracts beams & blunts steel — needs a hypersonic slug from the Lv 7 Kiln-Forged Magnetic Railgun (Magmasa Slag-Forge Annex)!',
        miniBossArtifact: 'Cleaved Quartis Crest',
      },
    ],
    keySpawns: [
      { id: 'quartis_key_01', dungeonId: QUARTIS_DUNGEON_ID, tileX: 32, tileY: 8, z: 0 },
    ],
    salvageSpawns: [
      { id: 'salv_hp_quartis', salvageId: 'high_purity_quartis', name: 'High-Purity Quartis', tileX: 50, tileY: 5, z: 2, amount: 1 },
      { id: 'salv_feedstock', salvageId: 'refined_feedstock', name: 'Refined Feedstock', tileX: 22, tileY: 13, z: 1, amount: 1 },
    ],
    chestSpawns: [
      { id: 'chest_quartis_meteors', tileX: 44, tileY: 5, z: 2, reward: { kind: 'meteor', amount: 2 } },
      { id: 'chest_quartis_orbs', tileX: 53, tileY: 5, z: 2, reward: { kind: 'astralOrb', amount: 2 } },
    ],
    zoneLabels: [
      { text: 'DEEP KARST BULKHEAD', subtext: 'Requires Hysteresis-Reset Frame', tileX: 11.5, tileY: 19, z: 0 },
      { text: 'RESONANCE DAMPER', subtext: 'Flip Switch to Calm East Vault', tileX: 21, tileY: 12.2, z: 1 },
      { text: 'NORTH CHASM FLOOR', subtext: 'Quartis Key Guarded (z=0)', tileX: 32, tileY: 7, z: 0 },
      { text: 'HIGH-PURITY CHAMBER', subtext: 'High-Purity Quartis (z=2)', tileX: 48.5, tileY: 2.3, z: 2 },
    ],
  };
}
