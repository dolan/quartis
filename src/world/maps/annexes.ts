import {
  ANNEALED_QUARTIS_EDGE,
  BASIN_QUENCH_CLEAVER,
  MAGNETIC_SLUG_RAILGUN,
  SYNDICATE_PARTICLE_BEAM,
} from '../../systems/Progression.ts';
import type { MapDefinition, SwitchComboRequirement } from '../../types/world.ts';
import {
  addPerimeterWalls,
  buildPlateau,
  createLayer,
  fillRect,
  paintGroundVariants,
  placePortalTiles,
  placeStairs,
  placeSwitch,
} from '../mapBuilders.ts';
import { AQUATIS_DUNGEON_ID } from './aquatis.ts';
import { DEAD_DROP_DUNGEON_ID } from './deadDrop.ts';
import { MAGMASA_DUNGEON_ID } from './magmasa.ts';
import { QUARTIS_DUNGEON_ID } from './quartisDepths.ts';
import { STRATOA_DUNGEON_ID } from './stratoa.ts';

export const AQUATIS_COMBO_SWITCH_IDS = [
  'aq_combo_1',
  'aq_combo_2',
  'aq_combo_3',
  'aq_combo_4',
  'aq_combo_5',
] as const;

export const AQUATIS_COMBO_PATTERN: boolean[] = [true, false, true, true, false];

export const AQUATIS_COMBO_REQ: SwitchComboRequirement = {
  switchIds: [...AQUATIS_COMBO_SWITCH_IDS],
  targetPattern: [...AQUATIS_COMBO_PATTERN],
  hint: 'Set the 5 busbar switches to the lost combination slip pattern (hint: check under a bridge in Aquatis).',
};

export const MAGMASA_HERMIT_SWITCH_IDS = [
  'mag_hermit_1',
  'mag_hermit_2',
  'mag_hermit_3',
  'mag_hermit_4',
  'mag_hermit_5',
] as const;

export const MAGMASA_HERMIT_PATTERN: boolean[] = [false, true, true, false, true];

export const MAGMASA_HERMIT_COMBO_REQ: SwitchComboRequirement = {
  switchIds: [...MAGMASA_HERMIT_SWITCH_IDS],
  targetPattern: [...MAGMASA_HERMIT_PATTERN],
  hint: 'Set the 5 thermal bleed valves to the Gen-2 sequence (ask the hidden hermit at The Blind [A2]).',
};

/**
 * UW1 Annex: Stratoa — Ordnance Annex (32 x 24).
 * Accessed behind Vanguard Lancer Voss's gate in Stratoa.
 * Puzzle: Spallation-choked optical bulkhead requiring the Matter Printer `spallation_rated_visor`
 * (1x Astral Orb + Tinted Silica) + inner breaker to claim the Lv 3 Syndicate Particle Lance.
 */
export function createStratoaAnnexMap(): MapDefinition {
  const W = 32;
  const H = 24;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // West entrance portal back to Stratoa (z = 0 -> Stratoa east wing z = 1)
  placePortalTiles(z0, 1, 11, 1, 2, 0);
  fillRect(z0, 2, 10, 12, 13, () => ({ kind: 'accent', variant: 0 }));

  // Rare-drop synthesis bulkhead at x = 13 requiring Spallation-Rated Visor
  for (let y = 1; y <= H - 2; y++) {
    z0[y][13] = { kind: 'wall' };
  }
  for (const dy of [11, 12]) {
    z0[dy][13] = {
      kind: 'door',
      door: {
        doorId: 'stratoa_annex_visor_gate',
        dungeonId: STRATOA_DUNGEON_ID,
        requiredKeyTool: 'spallation_rated_visor',
        requiredKeyToolName: 'Spallation-Rated Visor',
      },
    };
  }

  // Inner optical breaker chamber (z = 1 catwalk x = 16..28, y = 4..10)
  buildPlateau(z0, z1, 16, 4, 28, 10, true);
  placeStairs(z0, z1, 17, 11, 19, 11, 0, 1, 'up');
  placeSwitch(
    z1,
    25,
    6,
    'str_annex_optical_sw',
    STRATOA_DUNGEON_ID,
    'Align Ordnance Optical Interlock (Unseals Particle Lance Locker)',
  );

  // Ordnance Locker (z = 0, x = 22..29, y = 14..21) sealed by optical breaker
  for (let x = 22; x <= 29; x++) {
    z0[14][x] = { kind: 'wall' };
    z0[21][x] = { kind: 'wall' };
  }
  for (let y = 14; y <= 21; y++) {
    z0[y][22] = { kind: 'wall' };
    z0[y][29] = { kind: 'wall' };
  }
  fillRect(z0, 23, 15, 28, 20, () => ({ kind: 'accent', variant: 1 }));
  z0[17][22] = {
    kind: 'door',
    door: {
      doorId: 'stratoa_annex_locker_door',
      dungeonId: STRATOA_DUNGEON_ID,
      requiredSwitchId: 'str_annex_optical_sw',
    },
  };

  return {
    id: 'stratoa_annex',
    dungeonId: STRATOA_DUNGEON_ID,
    name: 'Stratoa — Ordnance Annex',
    subtitle: 'Spallation Bulkhead • Optical Interlock • Syndicate Cache',
    theme: 'stratoa',
    width: W,
    height: H,
    playerSpawn: { tileX: 3, tileY: 11, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'stratoa_annex_back',
        tileX: 1,
        tileY: 11,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'stratoa',
        targetTileX: 52,
        targetTileY: 15,
        targetZ: 1,
        targetFacing: 'left',
        label: 'Return to Stratoa East Wing',
      },
    ],
    readables: [
      {
        id: 'read_stratoa_annex_log',
        loreId: 'lore_stratoa_annex_log',
        kind: 'note',
        tileX: 10,
        tileY: 8,
        z: 0,
        storesInInventory: true,
      },
    ],
    hazards: [
      { id: 'str_ax_spall_1', kind: 'spallation_vent', tileX: 6, tileY: 10, width: 6, height: 4, z: 0, phaseOffsetSec: 0 },
      { id: 'str_ax_spall_2', kind: 'spallation_vent', tileX: 16, tileY: 14, width: 5, height: 4, z: 0, phaseOffsetSec: 1.4, deactivatedBySwitchId: 'str_annex_optical_sw' },
    ],
    enemySpawns: [
      { id: 'str_ax_e1', name: 'Ordnance Sapper', archetype: 'pirate', tileX: 19, tileY: 7, z: 1, patrolRadiusPx: 42, hp: 32, attack: 8, xpReward: 34 },
      { id: 'str_ax_e2', name: 'Spallation Mite', archetype: 'basalt_mite', tileX: 17, tileY: 18, z: 0, patrolRadiusPx: 48, hp: 28, attack: 8, xpReward: 28 },
    ],
    keySpawns: [],
    chestSpawns: [
      {
        id: 'chest_stratoa_particle_lance',
        tileX: 26,
        tileY: 17,
        z: 0,
        reward: { kind: 'equipment', item: SYNDICATE_PARTICLE_BEAM },
      },
    ],
    zoneLabels: [
      { text: 'OPTICAL INTERLOCK', subtext: 'Requires Spallation-Rated Visor', tileX: 11, tileY: 9.2, z: 0 },
      { text: 'ORDNANCE LOCKER', subtext: 'Syndicate Particle Lance (Lv 3)', tileX: 25.5, tileY: 13.3, z: 0 },
    ],
  };
}

/**
 * UW2 Annex: Aquatis — Sunken Cold-Sink Vault (34 x 24).
 * Accessed behind Corsair-Quartermaster Vane's mini-boss gate in Aquatis.
 * Puzzle: 5 toggleable ON/OFF busbar switches (32 combinations) whose exact pattern
 * is printed on the lost paper hidden under a bridge in Aquatis (`lore_aquatis_switch_slip`).
 * Reward: Lv 5 Basin-Quench Cleaver (counters Magmasa Mini-Boss Kiln-Warden Korv).
 */
export function createAquatisAnnexMap(): MapDefinition {
  const W = 34;
  const H = 24;
  const z0 = createLayer(W, H, 'water');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  addPerimeterWalls(z0, W, H);

  // Dry-mounted entry deck & 5-switch busbar console hall (z = 0)
  fillRect(z0, 1, 7, 21, 17, (x, y) => ({ kind: 'ground', variant: (x + y) % 3 }));
  placePortalTiles(z0, 1, 11, 1, 2, 0);

  // Console row of 5 toggleable ON/OFF busbar switches at y = 9 (x = 7, 10, 13, 16, 19)
  const switchXs = [7, 10, 13, 16, 19];
  switchXs.forEach((sx, i) => {
    z0[9][sx] = {
      kind: 'switch',
      switchMeta: {
        switchId: AQUATIS_COMBO_SWITCH_IDS[i],
        dungeonId: AQUATIS_DUNGEON_ID,
        label: `Busbar Switch #${i + 1}`,
        toggleable: true,
      },
    };
  });

  // Sealed Cold-Sink Vault bulkhead at x = 22 requiring the exact 5-switch combination!
  for (let y = 1; y <= H - 2; y++) {
    z0[y][22] = { kind: 'wall' };
  }
  fillRect(z0, 23, 7, 31, 17, () => ({ kind: 'accent', variant: 1 }));
  for (const dy of [11, 12]) {
    z0[dy][22] = {
      kind: 'door',
      door: {
        doorId: 'aquatis_combo_door',
        dungeonId: AQUATIS_DUNGEON_ID,
        requiredSwitchCombo: AQUATIS_COMBO_REQ,
      },
    };
  }

  return {
    id: 'aquatis_annex',
    dungeonId: AQUATIS_DUNGEON_ID,
    name: 'Aquatis — Sunken Cold-Sink Vault',
    subtitle: '5-Switch Busbar Combination • Cryo-Coolant Armory',
    theme: 'aquatis',
    width: W,
    height: H,
    playerSpawn: { tileX: 3, tileY: 11, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'aquatis_annex_back',
        tileX: 1,
        tileY: 11,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'aquatis',
        targetTileX: 54,
        targetTileY: 19,
        targetZ: 1,
        targetFacing: 'left',
        label: 'Return to Aquatis Offshore Rig',
      },
    ],
    readables: [
      {
        id: 'read_aquatis_annex_log',
        loreId: 'lore_aquatis_annex_log',
        kind: 'log',
        tileX: 25,
        tileY: 9,
        z: 0,
        storesInInventory: true,
      },
    ],
    hazards: [
      { id: 'aq_ax_arc_1', kind: 'dielectric_arc', tileX: 11, tileY: 14, width: 6, height: 3, z: 0, phaseOffsetSec: 0.4 },
    ],
    enemySpawns: [
      { id: 'aq_ax_e1', name: 'Vault Corsair', archetype: 'pirate', tileX: 15, tileY: 13, z: 0, patrolRadiusPx: 48, hp: 40, attack: 11, xpReward: 42 },
    ],
    keySpawns: [],
    chestSpawns: [
      {
        id: 'chest_aquatis_quench_cleaver',
        tileX: 28,
        tileY: 12,
        z: 0,
        reward: { kind: 'equipment', item: BASIN_QUENCH_CLEAVER },
      },
    ],
    zoneLabels: [
      { text: '5-SWITCH BUSBAR BANK', subtext: 'Set Switches 1–5 to Lost Slip Pattern', tileX: 13, tileY: 7.4, z: 0 },
      { text: 'COLD-SINK ARMORY', subtext: 'Basin-Quench Cleaver (Lv 5)', tileX: 27, tileY: 7.4, z: 0 },
    ],
  };
}

/**
 * UW3 Annex: Magmasa — Slag-Forge Annex (34 x 24).
 * Accessed behind Kiln-Warden Korv's mini-boss gate in Magmasa.
 * Puzzle: 5 toggleable ON/OFF thermal bleed valves whose Gen-2 sequence is known only
 * by the hidden hermit at The Blind (`[A2]` on The Flank Summit).
 * Reward: Lv 7 Kiln-Forged Magnetic Railgun (counters Quartis Mini-Boss Sael).
 */
export function createMagmasaAnnexMap(): MapDefinition {
  const W = 34;
  const H = 24;
  const z0 = createLayer(W, H, 'lava');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  addPerimeterWalls(z0, W, H);

  fillRect(z0, 1, 6, 21, 18, (x, y) => ({ kind: 'ground', variant: (x + y) % 4 }));
  placePortalTiles(z0, 1, 11, 1, 2, 0);

  // 5 toggleable Gen-2 thermal bleed valves (x = 7, 10, 13, 16, 19 at y = 8)
  const valveXs = [7, 10, 13, 16, 19];
  valveXs.forEach((vx, i) => {
    z0[8][vx] = {
      kind: 'switch',
      switchMeta: {
        switchId: MAGMASA_HERMIT_SWITCH_IDS[i],
        dungeonId: MAGMASA_DUNGEON_ID,
        label: `Kiln Bleed Valve #${i + 1}`,
        toggleable: true,
      },
    };
  });

  // Sealed Slag-Forge Armory bulkhead at x = 22 requiring the Hermit's 5-valve sequence
  for (let y = 1; y <= H - 2; y++) {
    z0[y][22] = { kind: 'wall' };
  }
  fillRect(z0, 23, 6, 31, 18, () => ({ kind: 'accent', variant: 2 }));
  for (const dy of [11, 12]) {
    z0[dy][22] = {
      kind: 'door',
      door: {
        doorId: 'magmasa_hermit_door',
        dungeonId: MAGMASA_DUNGEON_ID,
        requiredSwitchCombo: MAGMASA_HERMIT_COMBO_REQ,
      },
    };
  }

  return {
    id: 'magmasa_annex',
    dungeonId: MAGMASA_DUNGEON_ID,
    name: 'Magmasa — Slag-Forge Annex',
    subtitle: 'Gen-2 Kiln Bleed Console • Railgun Prototype Vault',
    theme: 'magmasa',
    width: W,
    height: H,
    playerSpawn: { tileX: 3, tileY: 11, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'magmasa_annex_back',
        tileX: 1,
        tileY: 11,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'magmasa',
        targetTileX: 52,
        targetTileY: 15,
        targetZ: 1,
        targetFacing: 'left',
        label: 'Return to Magmasa East Terrace',
      },
    ],
    readables: [
      {
        id: 'read_magmasa_annex_log',
        loreId: 'lore_magmasa_annex_log',
        kind: 'note',
        tileX: 25,
        tileY: 8,
        z: 0,
        storesInInventory: true,
      },
    ],
    hazards: [
      { id: 'mag_ax_hyst_1', kind: 'hysteresis_pylon', tileX: 10, tileY: 14, width: 6, height: 3, z: 0, phaseOffsetSec: 0.5 },
    ],
    enemySpawns: [
      { id: 'mag_ax_e1', name: 'Slag-Forge Drone', archetype: 'kiln_drone', tileX: 15, tileY: 13, z: 0, patrolRadiusPx: 48, hp: 52, attack: 13, xpReward: 54 },
    ],
    keySpawns: [],
    chestSpawns: [
      {
        id: 'chest_magmasa_railgun',
        tileX: 28,
        tileY: 12,
        z: 0,
        reward: { kind: 'equipment', item: MAGNETIC_SLUG_RAILGUN },
      },
    ],
    zoneLabels: [
      { text: 'GEN-2 BLEED CONSOLE', subtext: 'Seek The Blind Hermit [A2] for Sequence', tileX: 13, tileY: 6.4, z: 0 },
      { text: 'PROTOTYPE FORGE', subtext: 'Magnetic Slug Railgun (Lv 7)', tileX: 27, tileY: 6.4, z: 0 },
    ],
  };
}

/**
 * UW4 Annex: Quartis — Crystal Seam Vault (34 x 24).
 * Accessed behind Warden-Subcommandant Sael's mini-boss gate in Quartis Depths.
 * Puzzle: Requires Matter Printer `annealed_heat_sink_liner` + upper resonance damper
 * across a flux-slip chasm to claim the Lv 9 Annealed Quartis Edge.
 */
export function createQuartisAnnexMap(): MapDefinition {
  const W = 34;
  const H = 24;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);
  placePortalTiles(z0, 1, 11, 1, 2, 0);

  // Rare-drop thermal bulkhead at x = 12 requiring Annealed Heat-Sink Liner
  for (let y = 1; y <= H - 2; y++) {
    z0[y][12] = { kind: 'wall' };
  }
  for (const dy of [11, 12]) {
    z0[dy][12] = {
      kind: 'door',
      door: {
        doorId: 'quartis_annex_liner_gate',
        dungeonId: QUARTIS_DUNGEON_ID,
        requiredKeyTool: 'annealed_heat_sink_liner',
        requiredKeyToolName: 'Annealed Heat-Sink Liner',
      },
    };
  }

  // Elevated crystal shelf (z = 1, x = 15..28, y = 4..9) with seam resonance damper switch
  buildPlateau(z0, z1, 15, 4, 28, 9, true);
  placeStairs(z0, z1, 16, 10, 18, 10, 0, 1, 'up');
  placeSwitch(
    z1,
    25,
    6,
    'q_annex_damper_sw',
    QUARTIS_DUNGEON_ID,
    'Tune Seam Resonance Damper (Unseals Annealed Quartis Edge Vault)',
  );

  // Inner Crystal Vault (z = 0, x = 23..31, y = 14..21)
  for (let x = 23; x <= 31; x++) {
    z0[14][x] = { kind: 'wall' };
    z0[21][x] = { kind: 'wall' };
  }
  for (let y = 14; y <= 21; y++) {
    z0[y][23] = { kind: 'wall' };
    z0[y][31] = { kind: 'wall' };
  }
  fillRect(z0, 24, 15, 30, 20, () => ({ kind: 'accent', variant: 1 }));
  z0[17][23] = {
    kind: 'door',
    door: {
      doorId: 'quartis_annex_vault_door',
      dungeonId: QUARTIS_DUNGEON_ID,
      requiredSwitchId: 'q_annex_damper_sw',
    },
  };

  return {
    id: 'quartis_annex',
    dungeonId: QUARTIS_DUNGEON_ID,
    name: 'Quartis — Crystal Seam Vault',
    subtitle: 'Heat-Sink Bulkhead • Resonance Damper • Annealed Blade',
    theme: 'quartis',
    width: W,
    height: H,
    playerSpawn: { tileX: 3, tileY: 11, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'quartis_annex_back',
        tileX: 1,
        tileY: 11,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'quartis_depths',
        targetTileX: 53,
        targetTileY: 21,
        targetZ: 1,
        targetFacing: 'left',
        label: 'Return to Quartis Extraction Terrace',
      },
    ],
    readables: [
      {
        id: 'read_quartis_annex_log',
        loreId: 'lore_quartis_annex_log',
        kind: 'log',
        tileX: 9,
        tileY: 8,
        z: 0,
        storesInInventory: true,
      },
    ],
    hazards: [
      { id: 'q_ax_flux_1', kind: 'flux_slip', tileX: 15, tileY: 14, width: 6, height: 5, z: 0, pullX: 54, pullY: 0 },
      { id: 'q_ax_eddy_1', kind: 'eddy_hotspot', tileX: 20, tileY: 5, width: 5, height: 3, z: 1, phaseOffsetSec: 0.5, deactivatedBySwitchId: 'q_annex_damper_sw' },
    ],
    enemySpawns: [
      { id: 'q_ax_e1', name: 'Seam Enforcer', archetype: 'karst_sentinel', tileX: 19, tileY: 17, z: 0, patrolRadiusPx: 50, hp: 78, attack: 19, defense: 4, xpReward: 84 },
    ],
    keySpawns: [],
    chestSpawns: [
      {
        id: 'chest_quartis_edge',
        tileX: 27,
        tileY: 17,
        z: 0,
        reward: { kind: 'equipment', item: ANNEALED_QUARTIS_EDGE },
      },
    ],
    zoneLabels: [
      { text: 'THERMAL SEAM SEAL', subtext: 'Requires Annealed Heat-Sink Liner', tileX: 10, tileY: 9.2, z: 0 },
      { text: 'CRYSTAL SEAM VAULT', subtext: 'Annealed Quartis Edge (Lv 9)', tileX: 27, tileY: 13.3, z: 0 },
    ],
  };
}

/**
 * END Annex: Dead Drop — Scuttle-Charge Sub-Array (34 x 26).
 * Accessed from Dead Drop's West Relay Ring behind the Aperture-Grade Housing bulkhead.
 * Houses Dead Drop Mini-Boss Relay Praetorian Halvek (vulnerable only to Lv 9 Annealed Quartis Edge)
 * and the Scuttle-Charge Disarm Interlock (`dd_scuttle_disarm`) that makes Dead Drop's Focal Core
 * safe to breach without triggering an instant lethal detonation!
 */
export function createDeadDropAnnexMap(): MapDefinition {
  const W = 34;
  const H = 26;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // South exit portal back to Dead Drop West Ring (ALWAYS open so player can flee)
  placePortalTiles(z0, 16, 24, 2, 1, 0);
  fillRect(z0, 13, 15, 20, 23, () => ({ kind: 'accent', variant: 0 }));

  // Mini-Boss Forward Progress Gate along row y = 14 (unseals when Halvek is defeated!)
  for (let x = 1; x <= W - 2; x++) {
    z0[14][x] = { kind: 'wall' };
  }
  for (const dx of [16, 17]) {
    z0[14][dx] = {
      kind: 'door',
      door: {
        doorId: 'dd_annex_miniboss_gate',
        dungeonId: DEAD_DROP_DUNGEON_ID,
        requiresMiniBossDefeated: true,
      },
    };
  }

  // Upper Detonator Disarm Deck (z = 1, x = 8..25, y = 3..10)
  buildPlateau(z0, z1, 8, 3, 25, 10, true);
  placeStairs(z0, z1, 16, 11, 17, 11, 0, 1, 'up');

  // Primary Scuttle-Charge Disarm Switch (`dd_scuttle_disarm`)!
  placeSwitch(
    z1,
    16,
    5,
    'dd_scuttle_disarm',
    DEAD_DROP_DUNGEON_ID,
    'DISARM SCUTTLE CHARGE — Focal Core Blast Doors Now Safe to Breach!',
  );

  return {
    id: 'dead_drop_annex',
    dungeonId: DEAD_DROP_DUNGEON_ID,
    name: 'Dead Drop — Scuttle-Charge Sub-Array',
    subtitle: 'Relay Praetorian Halvek • Quench-Bomb Disarm Interlock',
    theme: 'dead_drop',
    width: W,
    height: H,
    playerSpawn: { tileX: 16, tileY: 22, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'dead_drop_annex_back',
        tileX: 16,
        tileY: 24,
        width: 2,
        height: 1,
        z: 0,
        targetMapId: 'dead_drop',
        targetTileX: 8,
        targetTileY: 14,
        targetZ: 1,
        targetFacing: 'down',
        label: 'Return to Dead Drop West Ring',
      },
    ],
    readables: [
      {
        id: 'read_dead_drop_scuttle_warn',
        loreId: 'lore_dead_drop_scuttle_warn',
        kind: 'note',
        tileX: 14,
        tileY: 21,
        z: 0,
        storesInInventory: true,
      },
    ],
    hazards: [
      { id: 'dd_ax_spall_1', kind: 'spallation_vent', tileX: 10, tileY: 6, width: 5, height: 3, z: 1, phaseOffsetSec: 0, deactivatedBySwitchId: 'dd_scuttle_disarm' },
      { id: 'dd_ax_arc_1', kind: 'dielectric_arc', tileX: 19, tileY: 6, width: 5, height: 3, z: 1, phaseOffsetSec: 1.0, deactivatedBySwitchId: 'dd_scuttle_disarm' },
    ],
    enemySpawns: [
      {
        id: 'dd_miniboss_halvek',
        name: 'Relay Praetorian Halvek',
        archetype: 'karst_sentinel',
        tileX: 16,
        tileY: 17,
        z: 0,
        patrolRadiusPx: 48,
        hp: 165,
        attack: 25,
        defense: 5,
        speed: 74,
        xpReward: 210,
        isMiniBoss: true,
        vulnerableWeaponIds: [ANNEALED_QUARTIS_EDGE.id],
        immunityHint:
          'Flux-Slip Deflector Rig bends standard strikes — needs the Lv 9 Annealed Quartis Edge from Quartis Seam Vault!',
        miniBossArtifact: 'Praetorian Flux Coil',
      },
    ],
    keySpawns: [],
    chestSpawns: [
      { id: 'chest_dd_annex_orbs', tileX: 22, tileY: 4, z: 1, reward: { kind: 'astralOrb', amount: 2 } },
    ],
    zoneLabels: [
      { text: 'PRAETORIAN GATE', subtext: 'Defeat Halvek (Needs Lv 9 Quartis Edge)', tileX: 16.5, tileY: 15.2, z: 0 },
      { text: 'SCUTTLE-CHARGE DISARM', subtext: 'Flip to Make Focal Core Safe!', tileX: 16.5, tileY: 3.3, z: 1 },
    ],
  };
}
