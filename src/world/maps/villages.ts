import type { MapDefinition } from '../../types/world.ts';
import {
  addPerimeterWalls,
  buildPlateau,
  carveBorderCrossing,
  createLayer,
  fillRect,
  paintGroundVariants,
  placeBuilding,
  placeCanopyTree,
  placePortalTiles,
  placeStairs,
} from '../mapBuilders.ts';

/**
 * Dedicated Dragon-Warrior-style safe Village Map: CHARTERDOWN (32 x 24).
 * Entered from Overworld [D2]. Contains 3 enterable buildings (Your House, Vance's Office, Clinic).
 */
export function createCharterdownVillageMap(): MapDefinition {
  const W = 32;
  const H = 24;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // South exit back to Overworld [D2] Charterdown Plains
  const exit = carveBorderCrossing(z0, 'down', 14, 4, W, H);

  // Civic avenues & central drydock plaza
  fillRect(z0, 14, 7, 17, H - 2, () => ({ kind: 'accent', variant: 0 }));
  fillRect(z0, 5, 11, 26, 14, () => ({ kind: 'accent', variant: 0 }));
  fillRect(z0, 11, 9, 20, 16, () => ({ kind: 'accent', variant: 1 }));

  // Building 1 (West): Protagonist's Quarters ("Your House")
  const house = placeBuilding(z0, 4, 6, 5, 4, 2, 0);
  // Building 2 (North-Center): Drydock Chief Vance's Operations Office
  const office = placeBuilding(z0, 13, 3, 6, 4, 3, 2);
  // Building 3 (East): Charterdown Longevity Clinic
  const clinic = placeBuilding(z0, 23, 6, 5, 4, 2, 3);

  // Shade canopy trees in civic planters
  for (const [tx, ty] of [[5, 19], [9, 19], [23, 19], [27, 19]] as Array<[number, number]>) {
    placeCanopyTree(z0, z1, tx, ty, (tx + ty) % 3);
  }

  return {
    id: 'village_charterdown',
    dungeonId: 'village_charterdown',
    name: 'Charterdown Colony',
    subtitle: 'Safe Hub • Stasis Drydock • Enterable Buildings',
    theme: 'terresla_village',
    width: W,
    height: H,
    playerSpawn: { tileX: 16, tileY: 21, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'exit_charterdown',
        ...exit,
        z: 0,
        targetMapId: 'ow_D2',
        targetTileX: 19,
        targetTileY: 13,
        targetZ: 0,
        targetFacing: 'down',
        label: 'Exit to Terresla Overworld [D2]',
        isBorder: true,
      },
      {
        id: 'enter_player_quarters',
        tileX: house.doorTileX,
        tileY: house.doorTileY,
        z: 0,
        targetMapId: 'int_player_quarters',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Your Quarters",
      },
      {
        id: 'enter_vance_office',
        tileX: office.doorTileX,
        tileY: office.doorTileY,
        z: 0,
        targetMapId: 'int_vance_office',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Chief Vance's Drydock Office",
      },
      {
        id: 'enter_longevity_clinic',
        tileX: clinic.doorTileX,
        tileY: clinic.doorTileY,
        z: 0,
        targetMapId: 'int_longevity_clinic',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Longevity Clinic',
      },
    ],
    npcs: [
      {
        id: 'vil_charter_kitchen',
        name: 'Charter Mess',
        role: 'field_kitchen',
        interactionMode: 'realtime',
        tileX: 12,
        tileY: 16,
        z: 0,
        facing: 'right',
        dialogue: 'Hot bronze-grain colony stew served—full HP restored!',
      },
      {
        id: 'vil_charter_fuel',
        name: 'Vat Tech Orin',
        role: 'fuel_vendor',
        interactionMode: 'realtime',
        tileX: 19,
        tileY: 16,
        z: 0,
        facing: 'left',
        dialogue: 'Primary nanite vats topped off—fuel canisters at 100%!',
      },
      {
        id: 'vil_registrar_mei',
        name: 'Registrar Mei',
        role: 'npc',
        interactionMode: 'modal',
        tileX: 16,
        tileY: 12,
        z: 0,
        facing: 'down',
        dialogue:
          'Charterdown Square: Step through the south gate to roam the Terresla Grasslands. Locksmouth lies far Northwest through the Canopy Forests; Weir\'s Edge is far East across Sumpwell; The Flank volcano rises far to the North.',
      },
    ],
    enemySpawns: [],
    keySpawns: [],
    chestSpawns: [],
    zoneLabels: [
      { text: 'YOUR QUARTERS', tileX: 6.5, tileY: 5.2, z: 0 },
      { text: "VANCE'S DRYDOCK", tileX: 16, tileY: 2.2, z: 0 },
      { text: 'LONGEVITY CLINIC', tileX: 25.5, tileY: 5.2, z: 0 },
    ],
  };
}

/**
 * Dedicated Safe Village Map: BREADBASKET HAMLET (28 x 22).
 * Entered from Overworld [E1].
 */
export function createBreadbasketVillageMap(): MapDefinition {
  const W = 28;
  const H = 22;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  const exit = carveBorderCrossing(z0, 'down', 12, 4, W, H);
  fillRect(z0, 12, 7, 15, H - 2, () => ({ kind: 'accent', variant: 0 }));
  fillRect(z0, 5, 11, 22, 13, () => ({ kind: 'accent', variant: 0 }));

  // Olive/russet/bronze orchard trees around the hamlet
  for (const [tx, ty] of [[5, 6], [9, 6], [19, 6], [23, 6], [5, 17], [22, 17]] as Array<[number, number]>) {
    placeCanopyTree(z0, z1, tx, ty, (tx + ty) % 3);
  }

  return {
    id: 'village_breadbasket',
    dungeonId: 'village_breadbasket',
    name: 'Breadbasket Hamlet',
    subtitle: 'Safe Agricultural Settlement • Orchards & Stores',
    theme: 'terresla_village',
    width: W,
    height: H,
    playerSpawn: { tileX: 14, tileY: 19, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'exit_breadbasket',
        ...exit,
        z: 0,
        targetMapId: 'ow_E1',
        targetTileX: 19,
        targetTileY: 13,
        targetZ: 0,
        targetFacing: 'down',
        label: 'Exit to Breadbasket Valley [E1]',
        isBorder: true,
      },
    ],
    npcs: [
      {
        id: 'vil_bread_toma',
        name: 'Grower Toma',
        role: 'field_kitchen',
        interactionMode: 'realtime',
        tileX: 11,
        tileY: 10,
        z: 0,
        facing: 'down',
        dialogue: 'Warm russet-grain flatbread straight off the skillet—full HP restored!',
      },
      {
        id: 'vil_bread_elder',
        name: 'Steward Kora',
        role: 'npc',
        interactionMode: 'modal',
        tileX: 17,
        tileY: 10,
        z: 0,
        facing: 'down',
        dialogue:
          'Breadbasket Hamlet: Under our calm K-type orange dwarf, olive and bronze crops thrive without tectonic shifts. Rumor says an Outlier hermit hides deep in the Southwest Canopy Woods [F0].',
      },
    ],
    enemySpawns: [],
    keySpawns: [],
    chestSpawns: [
      { id: 'chest_breadbasket_barn', tileX: 14, tileY: 5, z: 0, reward: { kind: 'meteor', amount: 1 } },
    ],
    zoneLabels: [{ text: 'BREADBASKET SQUARE', tileX: 14, tileY: 8, z: 0 }],
  };
}

/**
 * Dedicated Safe Staging Village Map: LOCKSMOUTH (32 x 24).
 * Entered from Overworld [B1]. Hosts Old Gus's Workshop interior & Stratoa Entrance!
 */
export function createLocksmouthVillageMap(): MapDefinition {
  const W = 32;
  const H = 24;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  const exit = carveBorderCrossing(z0, 'down', 14, 4, W, H);
  fillRect(z0, 14, 10, 17, H - 2, () => ({ kind: 'accent', variant: 0 }));
  fillRect(z0, 6, 13, 25, 16, () => ({ kind: 'accent', variant: 0 }));

  // Enterable Building: Old Gus's Matter Printer Workshop (east plaza)
  const workshop = placeBuilding(z0, 21, 9, 5, 4, 2, 2);

  // Elevated North Basalt Rim (z=1) with Stratoa Lava-Tube Descent Portal!
  buildPlateau(z0, z1, 6, 2, 24, 7, true);
  placeStairs(z0, z1, 14, 8, 16, 8, 0, 1, 'up');
  fillRect(z1, 8, 3, 22, 6, () => ({ kind: 'accent', variant: 1 }));
  placePortalTiles(z1, 14, 3, 2, 1, 1);

  for (const [tx, ty] of [[5, 18], [9, 19], [23, 19], [27, 18]] as Array<[number, number]>) {
    placeCanopyTree(z0, z1, tx, ty, (tx + ty) % 3);
  }

  return {
    id: 'village_locksmouth',
    dungeonId: 'village_locksmouth',
    name: 'Locksmouth Village',
    subtitle: 'Safe Staging Village → Stratoa Lava Tubes',
    theme: 'terresla_village',
    width: W,
    height: H,
    playerSpawn: { tileX: 16, tileY: 20, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'exit_locksmouth',
        ...exit,
        z: 0,
        targetMapId: 'ow_B1',
        targetTileX: 19,
        targetTileY: 12,
        targetZ: 0,
        targetFacing: 'down',
        label: 'Exit to Locksmouth Woods [B1]',
        isBorder: true,
      },
      {
        id: 'enter_locksmouth_fab',
        tileX: workshop.doorTileX,
        tileY: workshop.doorTileY,
        z: 0,
        targetMapId: 'int_locksmouth_fab',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Old Gus's Matter Printer Workshop",
      },
      {
        id: 'locksmouth_to_stratoa',
        tileX: 14,
        tileY: 3,
        width: 2,
        height: 1,
        z: 1,
        targetMapId: 'stratoa',
        targetTileX: 29,
        targetTileY: 41,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Descend into Stratoa (Lava Tubes)',
      },
    ],
    npcs: [
      {
        id: 'vil_halloway',
        name: 'Foreman Halloway',
        role: 'npc',
        interactionMode: 'modal',
        tileX: 11,
        tileY: 5,
        z: 1,
        facing: 'right',
        villageId: 'locksmouth',
        dialogue:
          'Foreman Halloway: Stratoa\'s basalt lava tubes stretch deep underground. Flip the secondary busbar grounding switches inside to calm quench spikes, and bring Tinted Silica back to Old Gus\'s workshop.',
      },
      {
        id: 'vil_pippa',
        name: 'Pippa (Fuel)',
        role: 'fuel_vendor',
        interactionMode: 'realtime',
        tileX: 8,
        tileY: 13,
        z: 0,
        facing: 'down',
        villageId: 'locksmouth',
        dialogue: 'Pippa: Pressurized nanite canisters filled to 100%!',
      },
      {
        id: 'vil_lock_kitchen',
        name: 'Tube-Rim Kitchen',
        role: 'field_kitchen',
        interactionMode: 'realtime',
        tileX: 11,
        tileY: 13,
        z: 0,
        facing: 'down',
        villageId: 'locksmouth',
        dialogue: 'Hot basalt-pot stew served—full HP restored!',
      },
    ],
    enemySpawns: [],
    keySpawns: [],
    chestSpawns: [],
    zoneLabels: [
      { text: 'STRATOA TUBE MOUTH', subtext: 'Enter Underworld (z=1)', tileX: 15, tileY: 5.5, z: 1 },
      { text: "OLD GUS'S FAB", subtext: 'Matter Printer Inside', tileX: 23.5, tileY: 8.2, z: 0 },
    ],
  };
}

/**
 * Dedicated Safe Staging Village Map: WEIR'S EDGE (32 x 24).
 * Entered from Overworld [C6]. Hosts Splicer Jin & Reyes's Press Room + Aquatis Dock Entrance!
 */
export function createWeirsEdgeVillageMap(): MapDefinition {
  const W = 32;
  const H = 24;
  const z0 = createLayer(W, H, 'ground');
  const z1 = createLayer(W, H, 'empty');
  const z2 = createLayer(W, H, 'empty');

  paintGroundVariants(z0, W, H, 4);
  addPerimeterWalls(z0, W, H);

  // Eastern Basin Water inside the dock town
  fillRect(z0, 22, 2, W - 2, H - 2, () => ({ kind: 'water' }));
  // Long concrete pier out to the Aquatis Basin Descent Portal
  fillRect(z0, 21, 11, 29, 12, () => ({ kind: 'accent', variant: 0 }));
  placePortalTiles(z0, 29, 11, 1, 2, 2);

  const exit = carveBorderCrossing(z0, 'down', 12, 4, W, H);
  fillRect(z0, 12, 8, 15, H - 2, () => ({ kind: 'accent', variant: 0 }));
  fillRect(z0, 5, 11, 21, 13, () => ({ kind: 'accent', variant: 0 }));

  // Enterable Building: Splicer Jin's Dockside Kitchen & Two-Tone Reyes's Matter Printer
  const tavern = placeBuilding(z0, 6, 5, 6, 4, 3, 3);

  return {
    id: 'village_weirs_edge',
    dungeonId: 'village_weirs_edge',
    name: "Weir's Edge Docks",
    subtitle: 'Safe Docks Staging Village → Aquatis Flooded Basin',
    theme: 'terresla_village',
    width: W,
    height: H,
    playerSpawn: { tileX: 14, tileY: 20, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals: [
      {
        id: 'exit_weirs_edge',
        ...exit,
        z: 0,
        targetMapId: 'ow_C6',
        targetTileX: 19,
        targetTileY: 12,
        targetZ: 0,
        targetFacing: 'down',
        label: "Exit to Weir's Edge Shore [C6]",
        isBorder: true,
      },
      {
        id: 'enter_weirs_tavern',
        tileX: tavern.doorTileX,
        tileY: tavern.doorTileY,
        z: 0,
        targetMapId: 'int_weirs_tavern',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Jin's Kitchen & Reyes's Press Room",
      },
      {
        id: 'weirs_to_aquatis',
        tileX: 29,
        tileY: 11,
        width: 1,
        height: 2,
        z: 0,
        targetMapId: 'aquatis',
        targetTileX: 3,
        targetTileY: 21,
        targetZ: 0,
        targetFacing: 'right',
        label: 'Launch into Aquatis (Flooded Basin)',
      },
    ],
    npcs: [
      {
        id: 'vil_maren',
        name: 'Maren (Dockmaster)',
        role: 'npc',
        interactionMode: 'modal',
        tileX: 18,
        tileY: 9,
        z: 0,
        facing: 'down',
        villageId: 'weirs_edge',
        dialogue:
          'Dockmaster Maren: Pirates hold our passenger cadre out on the offshore Aquatis rig. Use dry-mounted catwalks and breaker switches to isolate wet dielectric arcs, and bring Basin Ceramic to Reyes inside the Press Room.',
      },
      {
        id: 'vil_weir_fuel',
        name: 'Pier Fuel Rig',
        role: 'fuel_vendor',
        interactionMode: 'realtime',
        tileX: 18,
        tileY: 15,
        z: 0,
        facing: 'left',
        villageId: 'weirs_edge',
        dialogue: 'Amphibious-rated nanite canisters pressurized to 100%!',
      },
    ],
    enemySpawns: [],
    keySpawns: [],
    chestSpawns: [],
    zoneLabels: [
      { text: "JIN'S & REYES'S", subtext: 'Kitchen & Printer Inside', tileX: 9, tileY: 4.2, z: 0 },
      { text: 'AQUATIS PIER', subtext: '→ Flooded Basin', tileX: 26, tileY: 10, z: 0 },
    ],
  };
}
