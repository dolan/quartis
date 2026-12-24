import { SYNDICATE_PARTICLE_BEAM } from '../../systems/Progression.ts';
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
  placeVerticalBridge,
} from '../mapBuilders.ts';

export const AQUATIS_DUNGEON_ID = 'aquatis';

/**
 * Aquatis — Flooded Cold-Sink Basin (60 x 44, multi-chamber puzzle dungeon).
 * Features:
 * - Dry-Mount Busbar Isolator Switch (`aq_isolate_sw`) disabling the wet dielectric spillway arcs
 * - Dry-mounted catwalk bridge network (z = 1) over flooded cold-sink waters (z = 0)
 * - Flux-Slip Decoy Buoy Island & Offshore Hostage Rig (z = 1 -> z = 2)
 */
export function createAquatisMap(): MapDefinition {
  const W = 60;
  const H = 44;

  const z0 = createLayer(W, H, 'water');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  addPerimeterWalls(z0, W, H);

  // West Entry Dock (z = 0): x = 1..11, y = 16..27
  fillRect(z0, 1, 16, 11, 27, (x, y) => ({ kind: 'ground', variant: (x + y) % 3 }));
  placePortalTiles(z0, 1, 20, 1, 2, 0);

  // Hidden low-tide under-bridge causeway (z = 0): runs east from Entry Dock, then NORTH
  // directly UNDER the z = 1 west overpass bridge (x = 19..25, y = 8..10) into a tucked back corner!
  fillRect(z0, 12, 17, 23, 18, () => ({ kind: 'ground', variant: 1 }));
  fillRect(z0, 21, 3, 23, 17, () => ({ kind: 'ground', variant: 2 }));
  fillRect(z0, 20, 2, 24, 5, () => ({ kind: 'accent', variant: 1 }));

  // Southern Wet-Busbar Spillway Causeway (z = 0): dielectric arcing until isolated by `aq_isolate_sw`!
  fillRect(z0, 11, 31, 44, 34, () => ({ kind: 'accent', variant: 0 }));
  fillRect(z0, 6, 27, 10, 34, () => ({ kind: 'accent', variant: 0 }));

  // East Wet-Dock Island (z = 0): x = 42..56, y = 27..38
  fillRect(z0, 42, 27, 56, 38, (x, y) => ({ kind: 'ground', variant: (x + y) % 3 }));
  // Open drainage shaft pit + grapple anchor pillar on East Wet-Dock
  fillRect(z0, 45, 30, 46, 32, () => ({ kind: 'pit' }));
  z0[31][48] = { kind: 'pillar' };

  // =========================================================================
  // NORTHWEST DRY-MOUNTED PIER (z = 1): x = 5..18, y = 5..14
  // Holds Dry-Mount Isolation Switch (`aq_isolate_sw`)!
  // =========================================================================
  buildPlateau(z0, z1, 5, 5, 18, 14, true);
  // Open intake shaft pit + grapple anchor pillar on NW Pier (z = 1)
  fillRect(z1, 12, 9, 13, 11, () => ({ kind: 'pit' }));
  z1[10][15] = { kind: 'pillar' };
  placeStairs(z0, z1, 7, 15, 9, 15, 0, 1, 'up');
  placeSwitch(
    z1,
    8,
    7,
    'aq_isolate_sw',
    AQUATIS_DUNGEON_ID,
    'Isolate Wet Spillway Busbars (Kills Dielectric Arcs on South Pier)',
  );

  // =========================================================================
  // DRY-MOUNTED OVERPASS BRIDGES (z = 1): connecting NW Pier -> Central Hub -> East Rig!
  // =========================================================================
  placeHorizontalBridge(z0, z1, 19, 25, 8, 10, true);
  // Central Switchboard Platform (z = 1): x = 26..34, y = 6..14
  buildPlateau(z0, z1, 26, 6, 34, 14, true);
  placeHorizontalBridge(z0, z1, 35, 42, 8, 10, true);

  // Vertical catwalk south from Central Hub to Flux-Slip Decoy Buoy Island (z = 1)!
  buildPlateau(z0, z1, 25, 20, 35, 26, true);
  placeVerticalBridge(z0, z1, 29, 31, 15, 19, false);

  // =========================================================================
  // OFFSHORE HOSTAGE RIG (z = 1 lower deck: x = 43..56, y = 5..25)
  // Stairs up from east wet dock at x = 49..51, y = 26
  // =========================================================================
  buildPlateau(z0, z1, 43, 5, 56, 25, true);
  placeStairs(z0, z1, 49, 26, 51, 26, 0, 1, 'up');
  for (const lx of [45, 46]) {
    z1[25][lx] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
  }

  // Locked Hostage Command Bulkhead enclosing north section of the rig (y = 5..14, x = 45..56)
  for (let x = 45; x <= 56; x++) {
    z1[14][x] = { kind: 'wall' };
  }
  for (let y = 5; y <= 14; y++) {
    z1[y][45] = { kind: 'wall' };
  }
  z1[14][50] = {
    kind: 'door',
    door: { doorId: 'aquatis_rig_door', dungeonId: AQUATIS_DUNGEON_ID },
  };

  // Mini-Boss Forward Gate sealing the Sunken Cold-Sink Vault hatch (x = 53..56, y = 17..22)
  // until Pirate Mini-Boss Corsair-Quartermaster Vane is defeated with the Lv 3 Particle Lance!
  for (let y = 17; y <= 22; y++) {
    z1[y][53] = { kind: 'wall' };
  }
  for (let x = 53; x <= 56; x++) {
    z1[17][x] = { kind: 'wall' };
    z1[22][x] = { kind: 'wall' };
  }
  z1[19][53] = {
    kind: 'door',
    door: {
      doorId: 'aquatis_miniboss_gate',
      dungeonId: AQUATIS_DUNGEON_ID,
      requiresMiniBossDefeated: true,
    },
  };
  placePortalTiles(z1, 55, 19, 1, 2, 0);

  // Hostage Rig Upper Command Deck (z = 2): x = 47..55, y = 3..9
  fillRect(z0, 47, 3, 55, 9, () => ({ kind: 'wall' }));
  buildPlateau(z1, z2, 47, 3, 55, 9, true);
  placeStairs(z1, z2, 50, 10, 51, 10, 1, 2, 'up');

  return {
    id: 'aquatis',
    dungeonId: AQUATIS_DUNGEON_ID,
    name: 'Aquatis — Flooded Basin',
    subtitle: 'Multi-Deck Offshore Rig • Busbar Isolation • Decoy Buoy',
    theme: 'aquatis',
    width: W,
    height: H,
    playerSpawn: { tileX: 3, tileY: 21, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'aquatis_exit',
        tileX: 1,
        tileY: 20,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'village_weirs_edge',
        targetTileX: 27,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'left',
        label: "Return to Weir's Edge Docks",
      },
      {
        id: 'aquatis_to_annex',
        tileX: 55,
        tileY: 19,
        width: 1,
        height: 2,
        z: 1,
        targetMapId: 'aquatis_annex',
        targetTileX: 3,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'right',
        label: 'Enter Sunken Cold-Sink Vault',
      },
    ],
    readables: [
      // Lost combination paper tucked in the back corner UNDER the z = 1 west overpass bridge!
      {
        id: 'read_aquatis_switch_slip',
        loreId: 'lore_aquatis_switch_slip',
        kind: 'note',
        tileX: 22,
        tileY: 3,
        z: 0,
        storesInInventory: true,
      },
    ],
    npcs: [
      {
        id: 'npc_hostage_lin',
        name: 'Cadre Lead Lin',
        role: 'npc',
        interactionMode: 'modal',
        tileX: 51,
        tileY: 5,
        z: 2,
        facing: 'down',
        dialogue:
          'Hostage Rig Secured! Isolating the wet busbars and luring the sea beasts with the flux-slip buoy broke the pirate blockade. Take the Sunken Relay Core and Basin Ceramic back to Reyes inside Weir\'s Edge!',
      },
    ],
    hazards: [
      // Wet-busbar dielectric arcs on south spillway (killed by `aq_isolate_sw` OR Passivation Cladding Kit!)
      { id: 'aq_arc_1', kind: 'dielectric_arc', tileX: 14, tileY: 31, width: 7, height: 4, z: 0, phaseOffsetSec: 0, deactivatedBySwitchId: 'aq_isolate_sw' },
      { id: 'aq_arc_2', kind: 'dielectric_arc', tileX: 28, tileY: 31, width: 7, height: 4, z: 0, phaseOffsetSec: 1.3, deactivatedBySwitchId: 'aq_isolate_sw' },
      // Tethered Flux-Slip decoy buoy pull on central island
      { id: 'aq_flux_decoy', kind: 'flux_slip', tileX: 27, tileY: 21, width: 6, height: 4, z: 1, pullX: 56, pullY: 0 },
    ],
    enemySpawns: [
      { id: 'aq_e1', name: 'Basin Leviathan', archetype: 'basin_leviathan', tileX: 22, tileY: 32, z: 0, patrolRadiusPx: 72, hp: 32, attack: 8, xpReward: 28 },
      { id: 'aq_e2', name: 'Spillway Eel', archetype: 'basin_leviathan', tileX: 37, tileY: 32, z: 0, patrolRadiusPx: 72, hp: 32, attack: 8, xpReward: 28 },
      { id: 'aq_e3', name: 'Dock Raider', archetype: 'pirate', tileX: 48, tileY: 32, z: 0, patrolRadiusPx: 68, hp: 32, attack: 8, xpReward: 30 },
      { id: 'aq_e4', name: 'Catwalk Buccaneer', archetype: 'pirate', tileX: 29, tileY: 9, z: 1, patrolRadiusPx: 64, hp: 30, attack: 8, xpReward: 28 },
      { id: 'aq_e5', name: 'Decoy Lookout', archetype: 'pirate', tileX: 30, tileY: 23, z: 1, patrolRadiusPx: 54, hp: 32, attack: 8, xpReward: 30 },
      { id: 'aq_e6', name: 'Boarding Chief', archetype: 'pirate', tileX: 50, tileY: 19, z: 1, patrolRadiusPx: 64, hp: 135, attack: 16, defense: 4, speed: 72, xpReward: 135, isMainBoss: true },
      { id: 'aq_e7', name: 'Rig Sniper', archetype: 'pirate', tileX: 44, tileY: 18, z: 1, patrolRadiusPx: 46, hp: 34, attack: 9, xpReward: 32 },
      // AQUATIS MINI-BOSS: Pirate Corsair-Quartermaster Vane — Ceramic-Laminate Rig only vulnerable to Lv 3 Particle Lance!
      {
        id: 'aq_miniboss_vane',
        name: 'Corsair-Quartermaster Vane',
        archetype: 'pirate',
        tileX: 49,
        tileY: 21,
        z: 1,
        patrolRadiusPx: 46,
        hp: 95,
        attack: 13,
        defense: 3,
        speed: 70,
        xpReward: 110,
        isMiniBoss: true,
        vulnerableWeaponIds: [SYNDICATE_PARTICLE_BEAM.id],
        immunityHint:
          'Passivated Ceramic-Laminate Rig shrugs off blades — needs the Lv 3 Syndicate Particle Lance (hidden in Stratoa Ordnance Annex)!',
        miniBossArtifact: 'Corsair Ceramic Buckler',
      },
    ],
    keySpawns: [
      { id: 'aquatis_key_01', dungeonId: AQUATIS_DUNGEON_ID, tileX: 30, tileY: 24, z: 1 },
    ],
    salvageSpawns: [
      { id: 'salv_ceramic_1', salvageId: 'basin_ceramic', name: 'Basin Ceramic', tileX: 53, tileY: 35, z: 0, amount: 1 },
      { id: 'salv_relay_core', salvageId: 'sunken_relay_core', name: 'Sunken Relay Core', tileX: 54, tileY: 5, z: 2, amount: 1 },
    ],
    chestSpawns: [
      { id: 'chest_aquatis_rig', tileX: 48, tileY: 5, z: 2, reward: { kind: 'astralOrb', amount: 2 } },
      { id: 'chest_aquatis_nw', tileX: 15, tileY: 7, z: 1, reward: { kind: 'meteor', amount: 1 } },
    ],
    zoneLabels: [
      { text: 'ISOLATION PIER', subtext: 'Flip Breaker to Kill South Arcs', tileX: 11, tileY: 4.3, z: 1 },
      { text: 'FLUX-SLIP DECOY BUOY', subtext: 'Aquatis Key (z=1)', tileX: 30, tileY: 19.3, z: 1 },
      { text: 'WET BUSBAR SPILLWAY', subtext: 'Dielectric Arcs (z=0)', tileX: 27, tileY: 30.2, z: 0 },
      { text: 'OFFSHORE HOSTAGE RIG', subtext: 'Command Deck (z=2)', tileX: 51, tileY: 2.3, z: 2 },
    ],
  };
}
