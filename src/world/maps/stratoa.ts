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

export const STRATOA_DUNGEON_ID = 'stratoa';

/**
 * Stratoa — Ancient Basalt Lava Tubes (60 x 44, multi-chamber puzzle dungeon).
 * Features:
 * - Multi-tier z = 0 <-> 1 <-> 2 basalt catwalks & twin overpass bridges
 * - Secondary Busbar Grounding Switch (`str_ground_sw`) that deactivates quench vault hazards
 *   and opens the north coolant-duct bulkhead (STORYPLAY.md beat #2)
 * - Spallation vents, paramagnetic Flux Slip hall, and locked Warlord Storage Cache
 */
export function createStratoaMap(): MapDefinition {
  const W = 60;
  const H = 44;

  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // Basalt tube wall partitions giving distinct cavernous chambers
  fillRect(z0, 1, 35, 22, 42, () => ({ kind: 'wall' }));
  fillRect(z0, 37, 35, 58, 42, () => ({ kind: 'wall' }));

  // South exit portal back to Locksmouth Village (z = 1 tube mouth) — ALWAYS OPEN so player can flee!
  placePortalTiles(z0, 29, 42, 2, 1, 0);

  // Main central lava-tube floor running under twin z = 1 overpass bridges
  fillRect(z0, 25, 10, 34, 41, () => ({ kind: 'accent', variant: 0 }));

  // =========================================================================
  // MINI-BOSS FORWARD PROGRESS GATE (z = 0, row y = 34 across approach tube)
  // Seals forward progress north until Syndicate Soldier Mini-Boss (Vanguard Lancer Voss)
  // is defeated, while keeping the south entrance corridor open for tactical retreat!
  // =========================================================================
  for (let x = 1; x <= 39; x++) {
    z0[34][x] = { kind: 'wall' };
  }
  for (const dx of [29, 30]) {
    z0[34][dx] = {
      kind: 'door',
      door: {
        doorId: 'stratoa_miniboss_gate',
        dungeonId: STRATOA_DUNGEON_ID,
        requiresMiniBossDefeated: true,
      },
    };
  }

  // =========================================================================
  // WEST BASALT CATWALK WING (z = 1): x = 4..21, y = 13..31
  // Houses Busbar Grounding Breaker Switch (`str_ground_sw`)!
  // =========================================================================
  buildPlateau(z0, z1, 4, 13, 21, 31, true);
  placeStairs(z0, z1, 11, 32, 14, 32, 0, 1, 'up');
  // One-way escape ledges down to z = 0
  for (const lx of [6, 7, 17, 18]) {
    z1[31][lx] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  }
  // Open ventilation shaft pit + grapple anchor pillar on West Wing (z = 1)
  fillRect(z1, 15, 20, 16, 22, () => ({ kind: 'pit' }));
  z1[21][18] = { kind: 'pillar' };
  // Busbar Grounding Breaker Switch on west wing (z = 1)
  placeSwitch(
    z1,
    7,
    16,
    'str_ground_sw',
    STRATOA_DUNGEON_ID,
    'Ground Secondary Busbar (Calms Quench Cache & Opens Exhaust Bulkhead)',
  );

  // =========================================================================
  // TWIN CENTRAL OVERPASS BRIDGES (z = 1): spanning x = 22..37 over z = 0 lava tube!
  // =========================================================================
  placeHorizontalBridge(z0, z1, 22, 37, 15, 17, true);
  placeHorizontalBridge(z0, z1, 22, 37, 25, 27, true);

  // =========================================================================
  // EAST PARAMAGNETIC TAILINGS WING (z = 1): x = 38..55, y = 13..28
  // Holds Stratoa Dungeon Key guarded by Flux Slip pull zone + Ordnance Annex portal
  // =========================================================================
  buildPlateau(z0, z1, 38, 13, 55, 28, true);
  // Open tailings shaft pit + grapple anchor pillar on East Wing (z = 1)
  fillRect(z1, 42, 19, 43, 21, () => ({ kind: 'pit' }));
  z1[20][45] = { kind: 'pillar' };
  placePortalTiles(z1, 54, 15, 1, 2, 0);
  for (const lx of [43, 44, 45, 50, 51]) {
    z1[28][lx] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  }

  // =========================================================================
  // NORTH EXHAUST GALLERY (z = 1 rim -> Switch Bulkhead -> z = 2 Chamber)
  // =========================================================================
  fillRect(z0, 16, 2, 43, 12, () => ({ kind: 'wall' }));
  fillRect(z1, 16, 9, 43, 12, () => ({ kind: 'ground', variant: 1 }));
  // Switch-controlled Coolant Duct Bulkhead sealing the north stairs until `str_ground_sw` is flipped!
  for (let x = 24; x <= 35; x++) {
    z1[11][x] = { kind: 'wall' };
  }
  for (let y = 9; y <= 11; y++) {
    z1[y][24] = { kind: 'wall' };
    z1[y][35] = { kind: 'wall' };
  }
  z1[11][29] = {
    kind: 'door',
    door: {
      doorId: 'stratoa_exhaust_bulkhead',
      dungeonId: STRATOA_DUNGEON_ID,
      requiredSwitchId: 'str_ground_sw',
    },
  };
  // z = 2 Exhaust Deck (x = 20..39, y = 2..7)
  buildPlateau(z1, z2, 20, 2, 39, 7, true);
  placeStairs(z1, z2, 29, 8, 30, 8, 1, 2, 'up');
  z2[7][22] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  z2[7][37] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };

  // =========================================================================
  // WARLORD STORAGE-CACHE QUENCH VAULT (z = 0, southeast x = 40..56, y = 31..40)
  // Locked by `stratoa_cache_door` (consumes Stratoa dungeon key)
  // =========================================================================
  // Carve walkable interior floor inside the basalt wall mass first
  fillRect(z0, 41, 32, 55, 39, (x, y) => ({ kind: 'ground', variant: (x + y) % 4 }));
  for (let x = 40; x <= 56; x++) {
    z0[31][x] = { kind: 'wall' };
    z0[40][x] = { kind: 'wall' };
  }
  for (let y = 31; y <= 40; y++) {
    z0[y][40] = { kind: 'wall' };
    z0[y][56] = { kind: 'wall' };
  }
  // Open approach corridor on z = 0 strictly NORTH of the Mini-Boss Gate (y <= 33)
  fillRect(z0, 35, 31, 39, 33, () => ({ kind: 'accent', variant: 0 }));
  z0[33][40] = {
    kind: 'door',
    door: { doorId: 'stratoa_cache_door', dungeonId: STRATOA_DUNGEON_ID },
  };
  // Cool, evenly annealed safe cover pallets inside the quench vault!
  fillRect(z0, 45, 34, 48, 37, () => ({ kind: 'accent', variant: 2 }));

  return {
    id: 'stratoa',
    dungeonId: STRATOA_DUNGEON_ID,
    name: 'Stratoa — Basalt Lava Tubes',
    subtitle: 'Multi-Chamber Dungeon • Grounding Switch • Quench Cache',
    theme: 'stratoa',
    width: W,
    height: H,
    playerSpawn: { tileX: 29, tileY: 40, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'stratoa_exit',
        tileX: 29,
        tileY: 42,
        width: 2,
        height: 1,
        z: 0,
        targetMapId: 'village_locksmouth',
        targetTileX: 14,
        targetTileY: 5,
        targetZ: 1,
        targetFacing: 'down',
        label: 'Return to Locksmouth Village',
      },
      {
        id: 'stratoa_to_annex',
        tileX: 54,
        tileY: 15,
        width: 1,
        height: 2,
        z: 1,
        targetMapId: 'stratoa_annex',
        targetTileX: 3,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'right',
        label: 'Enter Stratoa Ordnance Annex',
      },
    ],
    readables: [
      {
        id: 'read_stratoa_quench',
        loreId: 'lore_stratoa_quench',
        kind: 'note',
        tileX: 27,
        tileY: 38,
        z: 0,
        storesInInventory: true,
      },
    ],
    hazards: [
      // Spallation vents on lower tube & twin bridges
      { id: 'str_spall_1', kind: 'spallation_vent', tileX: 27, tileY: 32, width: 5, height: 3, z: 0, phaseOffsetSec: 0 },
      { id: 'str_spall_2', kind: 'spallation_vent', tileX: 28, tileY: 25, width: 4, height: 3, z: 1, phaseOffsetSec: 1.4 },
      { id: 'str_spall_3', kind: 'spallation_vent', tileX: 28, tileY: 15, width: 4, height: 3, z: 1, phaseOffsetSec: 2.7 },
      // Paramagnetic Flux Slip zone on east wing
      { id: 'str_flux_1', kind: 'flux_slip', tileX: 41, tileY: 16, width: 10, height: 6, z: 1, pullX: 0, pullY: 56 },
      // Quench Cache Eddy-Hotspots (DEACTIVATED when player flips `str_ground_sw`!)
      { id: 'str_quench_1', kind: 'eddy_hotspot', tileX: 41, tileY: 32, width: 4, height: 8, z: 0, phaseOffsetSec: 0.2, deactivatedBySwitchId: 'str_ground_sw' },
      { id: 'str_quench_2', kind: 'eddy_hotspot', tileX: 49, tileY: 32, width: 5, height: 8, z: 0, phaseOffsetSec: 1.5, deactivatedBySwitchId: 'str_ground_sw' },
    ],
    enemySpawns: [
      // Approach mobs present before engaging the Mini-Boss (remain alive when Mini-Boss spawns halt!)
      { id: 'str_e1', name: 'Basalt Mite', archetype: 'basalt_mite', tileX: 24, tileY: 38, z: 0, patrolRadiusPx: 54, hp: 20, attack: 6, xpReward: 20 },
      { id: 'str_e_approach', name: 'Tube Crawler', archetype: 'basalt_mite', tileX: 35, tileY: 38, z: 0, patrolRadiusPx: 54, hp: 20, attack: 6, xpReward: 20 },

      // STRATOA MINI-BOSS: Syndicate Soldier guarding the forward gate (Particle Lance hidden in Ordnance Annex behind!)
      {
        id: 'str_miniboss_voss',
        name: 'Vanguard Lancer Voss',
        archetype: 'pirate',
        tileX: 29,
        tileY: 36,
        z: 0,
        patrolRadiusPx: 48,
        hp: 68,
        attack: 10,
        defense: 2,
        xpReward: 65,
        speed: 68,
        isMiniBoss: true,
        miniBossArtifact: 'Vanguard Emitter Core',
      },

      { id: 'str_e2', name: 'Tube Crawler', archetype: 'basalt_mite', tileX: 29, tileY: 21, z: 0, patrolRadiusPx: 72, hp: 24, attack: 7, xpReward: 22 },
      { id: 'str_e3', name: 'Tailings Hauler', archetype: 'pirate', tileX: 12, tileY: 22, z: 1, patrolRadiusPx: 64, hp: 26, attack: 7, xpReward: 24 },
      { id: 'str_e4', name: 'Busbar Guard', archetype: 'pirate', tileX: 11, tileY: 16, z: 1, patrolRadiusPx: 54, hp: 28, attack: 8, xpReward: 26 },
      { id: 'str_e5', name: 'Bridge Sapper', archetype: 'pirate', tileX: 30, tileY: 16, z: 1, patrolRadiusPx: 76, hp: 28, attack: 8, xpReward: 26 },
      { id: 'str_e6', name: 'East Wing Warden', archetype: 'pirate', tileX: 46, tileY: 22, z: 1, patrolRadiusPx: 68, hp: 32, attack: 8, xpReward: 30 },
      { id: 'str_e7', name: 'Exhaust Stalker', archetype: 'basalt_mite', tileX: 30, tileY: 5, z: 2, patrolRadiusPx: 64, hp: 34, attack: 9, xpReward: 32 },
      { id: 'str_e8', name: 'Cache Enforcer', archetype: 'pirate', tileX: 52, tileY: 35, z: 0, patrolRadiusPx: 48, hp: 96, attack: 14, defense: 3, speed: 70, xpReward: 95, isMainBoss: true },
    ],
    // Ambient lava-tube mite spawning: pauses immediately whenever the Mini-Boss is engaged!
    ambientSpawns: {
      intervalMs: 12000,
      maxActive: 12,
      points: [
        { tileX: 24, tileY: 40, z: 0 },
        { tileX: 35, tileY: 40, z: 0 },
        { tileX: 29, tileY: 23, z: 0 },
      ],
      template: {
        name: 'Basalt Mite',
        archetype: 'basalt_mite',
        hp: 20,
        attack: 6,
        defense: 1,
        xpReward: 18,
        speed: 62,
        patrolRadiusPx: 64,
      },
    },
    keySpawns: [
      { id: 'stratoa_key_01', dungeonId: STRATOA_DUNGEON_ID, tileX: 52, tileY: 15, z: 1 },
    ],
    salvageSpawns: [
      { id: 'salv_basalt_1', salvageId: 'raw_basalt_slag', name: 'Raw Basalt Slag', tileX: 23, tileY: 4, z: 2, amount: 1 },
      { id: 'salv_silica_1', salvageId: 'tinted_silica', name: 'Tinted Silica', tileX: 54, tileY: 35, z: 0, amount: 1 },
    ],
    chestSpawns: [
      { id: 'chest_stratoa_cache', tileX: 54, tileY: 38, z: 0, reward: { kind: 'meteor', amount: 2 } },
      { id: 'chest_stratoa_exhaust', tileX: 36, tileY: 4, z: 2, reward: { kind: 'astralOrb', amount: 1 } },
    ],
    zoneLabels: [
      { text: 'MINI-BOSS GATE', subtext: 'Defeat Lancer Voss (Retreat Open South)', tileX: 29.5, tileY: 35.1, z: 0 },
      { text: 'WEST BREAKER WING', subtext: 'Flip Grounding Switch (z=1)', tileX: 11, tileY: 14, z: 1 },
      { text: 'TAILINGS SLIP HALL', subtext: 'Stratoa Key Inside (z=1)', tileX: 46, tileY: 14, z: 1 },
      { text: 'EXHAUST GALLERY', subtext: 'Switch-Sealed Bulkhead (z=2)', tileX: 29.5, tileY: 1.5, z: 2 },
      { text: 'QUENCH CACHE VAULT', subtext: 'Annealed Pallet = Safe Cover', tileX: 48, tileY: 30.4, z: 0 },
    ],
  };
}
