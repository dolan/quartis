import type {
  ChestSpawn,
  EnemySpawn,
  HazardDef,
  MapDefinition,
  NpcSpawn,
  PortalDef,
  ReadableSpawn,
  ZoneLabel,
} from '../../types/world.ts';
import {
  addPerimeterWalls,
  buildPlateau,
  carveBorderCrossing,
  createLayer,
  fillRect,
  paintGroundVariants,
  placeBuilding,
  placeCanopyTree,
  placeHorizontalBridge,
  placePortalTiles,
  placeStairs,
  placeVillageGate,
} from '../mapBuilders.ts';
import {
  getSectorAt,
  OVERWORLD_COLS,
  OVERWORLD_ROWS,
  type OverworldBiome,
  type OverworldSectorSpec,
} from './OverworldAtlas.ts';

export const SECTOR_W = 40;
export const SECTOR_H = 28;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HIGHWAY_SECTORS = new Set<string>([
  'D1', 'D2', 'D3', 'D4',
  'C2', 'B2', 'B1',
  'E1', 'E2', 'E3', 'E4',
  'C5', 'C6', 'A5', 'F6', 'A7',
]);

const RIVER_CURVE_SECTORS = new Set<string>(['A4', 'B4', 'C4', 'D4', 'E4', 'F4']);
const RAILROAD_SECTORS = new Set<string>(['B1', 'B2', 'B3', 'B4', 'B5', 'A5']);

/**
 * Continuous sinuous river centerline across column 4 (Rows A -> F, y = 0..27).
 * Guarantees seamless continuity across sector boundaries and zero walkable gaps!
 */
export function getRiverCenterX(row: number, y: number): number {
  const globalY = row * SECTOR_H + y;
  return 19 + Math.round(Math.sin(globalY * 0.085) * 4);
}

const SURVEY_TOWER_SPECS: Record<string, { id: string; name: string; x: number; y: number; z: 0 | 1 }> = {
  B0: { id: 'tower_nw', name: 'Timberline Survey Mast', x: 10, y: 8, z: 0 },
  A3: { id: 'tower_flank', name: 'Flank Scree Survey Mast', x: 29, y: 7, z: 1 },
  C5: { id: 'tower_wetland', name: 'Sumpwell Weir Survey Mast', x: 29, y: 20, z: 1 },
  E5: { id: 'tower_badlands', name: 'Sinkhole Rim Survey Mast', x: 29, y: 20, z: 1 },
  F2: { id: 'tower_south', name: 'Amber Steppe Survey Mast', x: 30, y: 20, z: 1 },
  F7: { id: 'tower_karst', name: 'Abyssal Karst Survey Mast', x: 29, y: 7, z: 1 },
};

const ESCAPED_GRAZER_SPECS: Record<string, { flagId: string; name: string; x: number; y: number }> = {
  D1: { flagId: 'grazer_1', name: 'Stray Amber-Back #1', x: 7, y: 7 },
  E0: { flagId: 'grazer_2', name: 'Stray Amber-Back #2', x: 8, y: 21 },
  E2: { flagId: 'grazer_3', name: 'Stray Amber-Back #3', x: 31, y: 21 },
  F1: { flagId: 'grazer_4', name: 'Stray Amber-Back #4', x: 9, y: 20 },
  F2: { flagId: 'grazer_5', name: 'Stray Amber-Back #5', x: 8, y: 7 },
};

const SNIPER_NEST_SECTORS = new Set<string>(['B3', 'E5', 'F3']);

function isProtectedCorridor(x: number, y: number): boolean {
  // Keep border entry aprons and center landmark plaza unobstructed by random scatter
  const onNS = x >= 17 && x <= 22 && (y <= 5 || y >= SECTOR_H - 6);
  const onEW = y >= 11 && y <= 16 && (x <= 5 || x >= SECTOR_W - 6);
  const inCenterPlaza = x >= 15 && x <= 24 && y >= 10 && y <= 17;
  return onNS || onEW || inCenterPlaza;
}

function makeTierMob(
  id: string,
  biome: OverworldBiome,
  tier: 1 | 2 | 3 | 4 | 5,
  tileX: number,
  tileY: number,
  z: 0 | 1 | 2 = 0,
): EnemySpawn {
  const hp = 14 + tier * 7;
  const attack = 4 + tier * 2;
  const defense = Math.max(0, tier - 1);
  const xpReward = 10 + tier * 9;
  const speed = 54 + tier * 4;

  const catalog: Record<OverworldBiome, { name: string; archetype: NonNullable<EnemySpawn['archetype']> }> = {
    grassland: { name: tier === 1 ? 'Russet Grazer' : 'Amber Ravager', archetype: 'stalker' },
    forest: { name: 'Canopy Stalker', archetype: 'basalt_mite' },
    wetland: { name: 'Basin Splicer', archetype: 'basin_leviathan' },
    coast: { name: 'Shore Leviathan', archetype: 'basin_leviathan' },
    badlands: { name: 'Syndicate Raider', archetype: 'pirate' },
    mountain: { name: 'Crag Skimmer', archetype: 'basalt_mite' },
    volcanic: { name: 'Kiln Drone', archetype: 'kiln_drone' },
    karst: { name: 'Karst Sentinel', archetype: 'karst_sentinel' },
    highlands: { name: 'Relay Vanguard', archetype: 'karst_sentinel' },
  };
  const info = catalog[biome];

  return {
    id,
    name: info.name,
    archetype: info.archetype,
    tileX,
    tileY,
    z,
    patrolRadiusPx: 62,
    hp,
    attack,
    defense,
    xpReward,
    speed,
  };
}

/**
 * Deterministically builds any of the 48 Terresla Overworld sectors (40 x 28 tiles each)
 * from the 8x6 OverworldAtlas, with seamless N/S/E/W border crossings, authentic biomes
 * (grasslands, walk-under canopy forests, wetlands, badlands, mountains, volcanic, karst),
 * Dragon-Warrior-style village gates, rough monster-infested outposts, and escalating mobs.
 */
export function buildOverworldSector(spec: OverworldSectorSpec): MapDefinition {
  const z0 = createLayer(SECTOR_W, SECTOR_H, 'ground');
  const z1 = createLayer(SECTOR_W, SECTOR_H, 'empty');
  const z2 = createLayer(SECTOR_W, SECTOR_H, 'empty');

  paintGroundVariants(z0, SECTOR_W, SECTOR_H, 4);
  addPerimeterWalls(z0, SECTOR_W, SECTOR_H);

  const rng = mulberry32((spec.row + 1) * 9176 + (spec.col + 1) * 1301 + 42);

  const portals: PortalDef[] = [];
  const npcs: NpcSpawn[] = [];
  const readables: ReadableSpawn[] = [];
  const hazards: HazardDef[] = [];
  const enemySpawns: EnemySpawn[] = [];
  const chestSpawns: ChestSpawn[] = [];
  const zoneLabels: ZoneLabel[] = [];

  // 1. Carve seamless 4-tile border crossings to every adjacent sector on the 8x6 grid.
  // Only paint paved stone roads on the canonical Colonial Freight Spine (HIGHWAY_SECTORS);
  // off-highway sectors remain wild natural terrain!
  // On River-Divide sectors (col 4: A4..F4), N/S crossings sit on the West Bank (x = 7..10)
  // so the curving river flows unbroken from y = 0..27 with ZERO walkable land-bridge around it!
  const isHighway = HIGHWAY_SECTORS.has(spec.coord);
  const isRiverCol = RIVER_CURVE_SECTORS.has(spec.coord);
  const nsStartX = isRiverCol ? 7 : 18;
  const nsTargetX = isRiverCol ? 8 : 19;
  const northNeighbor = getSectorAt(spec.col, spec.row - 1);
  const southNeighbor = getSectorAt(spec.col, spec.row + 1);
  const westNeighbor = getSectorAt(spec.col - 1, spec.row);
  const eastNeighbor = getSectorAt(spec.col + 1, spec.row);

  if (northNeighbor) {
    const b = carveBorderCrossing(z0, 'up', nsStartX, 4, SECTOR_W, SECTOR_H);
    if (isHighway && HIGHWAY_SECTORS.has(northNeighbor.coord) && !isRiverCol) {
      fillRect(z0, 18, 1, 21, 14, () => ({ kind: 'accent', variant: 0 }));
    }
    portals.push({
      id: `${spec.id}_to_${northNeighbor.id}`,
      ...b,
      z: 0,
      targetMapId: northNeighbor.id,
      targetTileX: nsTargetX,
      targetTileY: SECTOR_H - 3,
      targetZ: 0,
      targetFacing: 'up',
      label: `North → ${northNeighbor.name}`,
      isBorder: true,
      preserveAxis: 'x',
    });
  }
  if (southNeighbor) {
    const b = carveBorderCrossing(z0, 'down', nsStartX, 4, SECTOR_W, SECTOR_H);
    if (isHighway && HIGHWAY_SECTORS.has(southNeighbor.coord) && !isRiverCol) {
      fillRect(z0, 18, 13, 21, SECTOR_H - 2, () => ({ kind: 'accent', variant: 0 }));
    }
    portals.push({
      id: `${spec.id}_to_${southNeighbor.id}`,
      ...b,
      z: 0,
      targetMapId: southNeighbor.id,
      targetTileX: nsTargetX,
      targetTileY: 2,
      targetZ: 0,
      targetFacing: 'down',
      label: `South → ${southNeighbor.name}`,
      isBorder: true,
      preserveAxis: 'x',
    });
  }
  if (westNeighbor) {
    const b = carveBorderCrossing(z0, 'left', 12, 4, SECTOR_W, SECTOR_H);
    if (isHighway && HIGHWAY_SECTORS.has(westNeighbor.coord)) {
      fillRect(z0, 1, 12, isRiverCol ? 11 : 20, 15, () => ({ kind: 'accent', variant: 0 }));
    }
    portals.push({
      id: `${spec.id}_to_${westNeighbor.id}`,
      ...b,
      z: 0,
      targetMapId: westNeighbor.id,
      targetTileX: SECTOR_W - 3,
      targetTileY: 13,
      targetZ: 0,
      targetFacing: 'left',
      label: `West → ${westNeighbor.name}`,
      isBorder: true,
      preserveAxis: 'y',
    });
  }
  if (eastNeighbor) {
    const b = carveBorderCrossing(z0, 'right', 12, 4, SECTOR_W, SECTOR_H);
    if (isHighway && HIGHWAY_SECTORS.has(eastNeighbor.coord)) {
      fillRect(z0, isRiverCol ? 28 : 19, 12, SECTOR_W - 2, 15, () => ({ kind: 'accent', variant: 0 }));
    }
    portals.push({
      id: `${spec.id}_to_${eastNeighbor.id}`,
      ...b,
      z: 0,
      targetMapId: eastNeighbor.id,
      targetTileX: 2,
      targetTileY: 13,
      targetZ: 0,
      targetFacing: 'right',
      label: `East → ${eastNeighbor.name}`,
      isBorder: true,
      preserveAxis: 'y',
    });
  }

  // 2. Biome-specific purposeful terrain layouts (zero empty filler mesas!)
  if (spec.landmark === 'none') {
    const towerSpec = SURVEY_TOWER_SPECS[spec.coord];
    const isSniperNest = SNIPER_NEST_SECTORS.has(spec.coord);

    if (spec.coord === 'A0') {
      // THE BOLIDE SCAR: High-Yield Meteor Impact Basin with cratered metallic basalt & Apex mobs!
      fillRect(z0, 2, 2, SECTOR_W - 3, SECTOR_H - 3, () => ({ kind: 'ground', variant: 9 }));
      // Impact crater rings (lava fissures & basalt walls) creating rugged tactical cover
      fillRect(z0, 7, 5, 11, 8, () => ({ kind: 'lava' }));
      fillRect(z0, 27, 17, 32, 21, () => ({ kind: 'lava' }));
      fillRect(z0, 14, 19, 16, 22, () => ({ kind: 'wall' }));
      fillRect(z0, 24, 5, 26, 8, () => ({ kind: 'wall' }));
      enemySpawns.push(
        { id: 'bolide_apex_1', name: 'Bolide Apex Stalker', archetype: 'karst_sentinel', tileX: 14, tileY: 10, z: 0, patrolRadiusPx: 64, hp: 115, attack: 22, defense: 5, speed: 74, xpReward: 130 },
        { id: 'bolide_apex_2', name: 'Crater Iron-Mite', archetype: 'kiln_drone', tileX: 26, tileY: 12, z: 0, patrolRadiusPx: 68, hp: 110, attack: 21, defense: 5, speed: 72, xpReward: 125 },
        { id: 'bolide_wing_1', name: 'Bolide Amber-Wing', archetype: 'amber_wing', tileX: 20, tileY: 8, z: 0, patrolRadiusPx: 88, hp: 92, attack: 20, defense: 3, speed: 82, xpReward: 120, isFlying: true },
        { id: 'bolide_wing_2', name: 'Bolide Amber-Wing', archetype: 'amber_wing', tileX: 10, tileY: 18, z: 0, patrolRadiusPx: 88, hp: 92, attack: 20, defense: 3, speed: 82, xpReward: 120, isFlying: true },
      );
      chestSpawns.push({ id: 'chest_bolide_scar', tileX: 5, tileY: 22, z: 0, reward: { kind: 'meteor', amount: 3 } });
      zoneLabels.push({ text: 'THE BOLIDE SCAR', subtext: 'High-Yield Meteor Basin (42% Drop • Apex Danger)', tileX: 19.5, tileY: 3.5, z: 0 });
    } else if (RIVER_CURVE_SECTORS.has(spec.coord)) {
      // CURVING TERRESLA RIVER: Unbroken impassable waterway from A4 (y=0) all the way to F4 (y=27)!
      // Players CANNOT walk around or across it on foot—must repair the Ferry Skiff at [D4]!
      for (let y = 0; y < SECTOR_H; y++) {
        const rx = getRiverCenterX(spec.row, y);
        for (let dx = -2; dx <= 2; dx++) {
          const tx = rx + dx;
          if (tx >= 12 && tx <= SECTOR_W - 7) {
            z0[y][tx] = { kind: 'water' };
          }
        }
      }

      if (spec.coord === 'D4') {
        // Place West & East Ferry Docks RIGHT UP AGAINST the curving river water edges!
        let westWaterMin = 99;
        let eastWaterMax = 0;
        for (let y = 12; y <= 15; y++) {
          const rx = getRiverCenterX(spec.row, y);
          westWaterMin = Math.min(westWaterMin, rx - 2);
          eastWaterMax = Math.max(eastWaterMax, rx + 2);
          // Flush dock planks directly touching water on each row!
          for (let dx = 1; dx <= 3; dx++) {
            z0[y][rx - 2 - dx] = { kind: 'dock', variant: 0 };
            z0[y][rx + 2 + dx] = { kind: 'dock', variant: 0 };
          }
        }
        const westDockX = getRiverCenterX(spec.row, 13) - 3;
        const eastDockX = getRiverCenterX(spec.row, 13) + 3;
        // Ensure clean ground approaches up to both docks
        fillRect(z0, 1, 12, westWaterMin - 4, 15, () => ({ kind: 'accent', variant: 0 }));
        fillRect(z0, eastWaterMax + 4, 12, SECTOR_W - 2, 15, () => ({ kind: 'accent', variant: 0 }));

        npcs.push(
          {
            id: 'npc_dock_west',
            name: 'West River Dock (Ferry Skiff)',
            role: 'boat_dock',
            interactionMode: 'modal',
            tileX: westDockX,
            tileY: 13,
            z: 0,
            facing: 'right',
            dockId: 'west',
            flagId: 'boat_repaired',
            dialogue:
              'Boatwright Callum: This curving river runs unbroken from the northern cliffs to the southern sea—no way across on foot. Patch my skiff hull with 60% nanites and 1 Astral Orb and I\'ll ferry you across forever!',
          },
          {
            id: 'npc_dock_east',
            name: 'East River Dock',
            role: 'boat_dock',
            interactionMode: 'modal',
            tileX: eastDockX,
            tileY: 13,
            z: 0,
            facing: 'left',
            dockId: 'east',
            flagId: 'boat_repaired',
            dialogue: 'East Bank Ferry Pier: Board the river skiff here to travel to any working dock along the Terresla River.',
          },
        );
        zoneLabels.push(
          { text: 'WEST FERRY DOCK', subtext: 'Repair Skiff (60% Nanites + 1 Orb)', tileX: westDockX - 1, tileY: 10.6, z: 0 },
          { text: 'EAST FERRY DOCK', subtext: 'Cross-River Landing', tileX: eastDockX + 1, tileY: 10.6, z: 0 },
        );
      } else if (spec.coord === 'E4') {
        // Southern River Cove Crossing: matching West & East Bank docks right up against the water edges!
        let westWaterMin = 99;
        let eastWaterMax = 0;
        for (let y = 12; y <= 15; y++) {
          const rx = getRiverCenterX(spec.row, y);
          westWaterMin = Math.min(westWaterMin, rx - 2);
          eastWaterMax = Math.max(eastWaterMax, rx + 2);
          for (let dx = 1; dx <= 3; dx++) {
            z0[y][rx - 2 - dx] = { kind: 'dock', variant: 0 };
            z0[y][rx + 2 + dx] = { kind: 'dock', variant: 0 };
          }
        }
        const southWestDockX = getRiverCenterX(spec.row, 13) - 3;
        const southEastDockX = getRiverCenterX(spec.row, 13) + 3;
        // Ensure clean road approaches up to both southern docks
        fillRect(z0, 1, 12, westWaterMin - 4, 15, () => ({ kind: 'accent', variant: 0 }));
        fillRect(z0, eastWaterMax + 4, 12, SECTOR_W - 2, 15, () => ({ kind: 'accent', variant: 0 }));

        npcs.push(
          {
            id: 'npc_dock_south_west',
            name: 'South West Dock',
            role: 'boat_dock',
            interactionMode: 'modal',
            tileX: southWestDockX,
            tileY: 13,
            z: 0,
            facing: 'right',
            dockId: 'south_west',
            flagId: 'dock_south_repaired',
            dialogue:
              'Collapsed Southern Crossing Pier: Supply 40% nanites + 1 Meteor to restore pilings and ferry directly across to South Cove Dock.',
          },
          {
            id: 'npc_dock_south',
            name: 'South Cove Dock',
            role: 'boat_dock',
            interactionMode: 'modal',
            tileX: southEastDockX,
            tileY: 13,
            z: 0,
            facing: 'left',
            dockId: 'south',
            flagId: 'dock_south_repaired',
            dialogue:
              'Collapsed Southern Cove Dock: Supply 40% nanites + 1 Meteor to restore pilings and ferry directly across to the West Bank.',
          },
        );
        zoneLabels.push(
          { text: 'SOUTH WEST DOCK', subtext: 'Cross-River Landing', tileX: southWestDockX - 1, tileY: 10.6, z: 0 },
          { text: 'SOUTH COVE DOCK', subtext: 'Repair Crossing (40% Nanites + 1 Meteor)', tileX: southEastDockX + 1, tileY: 10.6, z: 0 },
        );
      }
    } else if (isSniperNest) {
      // PURPOSEFUL BADLANDS SNIPER NEST: Elevated cliffside overlook with asymmetric drop & flanking stairs!
      const nestWest = spec.col % 2 === 0;
      const nx0 = nestWest ? 5 : 24;
      const nx1 = nestWest ? 15 : 34;
      buildPlateau(z0, z1, nx0, 17, nx1, 23, true);
      // Back-trail stairs on the side so player must flank around canyon rocks
      placeStairs(z0, z1, nestWest ? nx1 + 1 : nx0 - 1, 20, nestWest ? nx1 + 1 : nx0 - 1, 21, 0, 1, nestWest ? 'left' : 'right');
      // Asymmetric jump-off point on the NORTH face of the cliff!
      z1[17][nx0 + 4] = { kind: 'ledge', ledge: { dropDir: 'up', dropDistanceTiles: 2 } };
      // Canyon chokepoint walls below
      fillRect(z0, nestWest ? 17 : 12, 18, nestWest ? 18 : 13, 24, () => ({ kind: 'wall' }));
      enemySpawns.push(
        { id: `${spec.id}_sniper_1`, name: 'Syndicate Ridge Sniper', archetype: 'pirate', tileX: nx0 + 3, tileY: 19, z: 1, patrolRadiusPx: 36, hp: 52, attack: 14, defense: 3, speed: 68, xpReward: 62 },
        { id: `${spec.id}_skimmer_1`, name: 'Magneto-Skimmer Drone', archetype: 'magneto_skimmer', tileX: nx0 + 7, tileY: 19, z: 1, patrolRadiusPx: 84, hp: 48, attack: 13, defense: 2, speed: 78, xpReward: 60, isFlying: true },
      );
      chestSpawns.push({ id: `chest_${spec.id}_sniper`, tileX: nx0 + 8, tileY: 21, z: 1, reward: { kind: 'meteor', amount: 2 } });
      zoneLabels.push({ text: 'SNIPER NEST', subtext: 'Flank Rear Trail • Clear for Cache', tileX: nx0 + 5, tileY: 15.8, z: 1 });
    } else if (towerSpec && towerSpec.z === 1) {
      // PURPOSEFUL SURVEY TOWER CLIFF: Distinct asymmetric elevation built specifically to house the Survey Mast!
      const tx0 = Math.max(4, towerSpec.x - 4);
      const tx1 = Math.min(SECTOR_W - 5, towerSpec.x + 4);
      const ty0 = Math.max(4, towerSpec.y - 3);
      const ty1 = Math.min(SECTOR_H - 5, towerSpec.y + 3);
      buildPlateau(z0, z1, tx0, ty0, tx1, ty1, true);
      if (ty1 < SECTOR_H - 5) {
        placeStairs(z0, z1, tx0 + 3, ty1 + 1, tx0 + 4, ty1 + 1, 0, 1, 'up');
      } else {
        placeStairs(z0, z1, tx0 + 3, ty0 - 1, tx0 + 4, ty0 - 1, 0, 1, 'down');
      }
      // Asymmetric east or west jump-off point!
      if (tx0 > 5) {
        z1[ty0 + 2][tx0] = { kind: 'ledge', ledge: { dropDir: 'left', dropDistanceTiles: 2 } };
      } else {
        z1[ty0 + 2][tx1] = { kind: 'ledge', ledge: { dropDir: 'right', dropDistanceTiles: 2 } };
      }
    } else if (spec.biome === 'grassland') {
      // BUSH-HEDGED GRASSLANDS: Winding olive-thorn bush thickets forming natural obstacle paths & secret pockets!
      const pattern = (spec.col + spec.row) % 3;
      if (pattern === 0) {
        fillRect(z0, 5, 5, 13, 6, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 13, 5, 14, 11, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 25, 18, 34, 19, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 25, 14, 26, 19, () => ({ kind: 'bush_hedge' }));
      } else if (pattern === 1) {
        fillRect(z0, 6, 18, 15, 19, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 6, 10, 7, 19, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 26, 6, 34, 7, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 33, 6, 34, 14, () => ({ kind: 'bush_hedge' }));
      } else {
        fillRect(z0, 8, 7, 15, 8, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 24, 7, 32, 8, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 8, 20, 15, 21, () => ({ kind: 'bush_hedge' }));
        fillRect(z0, 24, 20, 32, 21, () => ({ kind: 'bush_hedge' }));
      }
      if ((spec.col + spec.row) % 2 === 0) {
        chestSpawns.push({ id: `chest_${spec.id}_bush`, tileX: 9, tileY: 8, z: 0, reward: { kind: 'meteor', amount: 1 } });
      }
      // Compact optional landmark pocket in North Amber Downs [C2]: colony supply cache
      if (spec.coord === 'C2') {
        chestSpawns.push({ id: 'chest_C2_supply_pocket', tileX: 30, tileY: 21, z: 0, reward: { kind: 'meteor', amount: 2 } });
        zoneLabels.push({ text: 'SURVEY CACHE', subtext: 'Transponder Beacon', tileX: 30, tileY: 19.2, z: 0 });
      }
    } else if (spec.coord === 'D5') {
      // Optional Grapple-Reel Culvert Cache pocket in Sumpwell Marshes [D5]
      fillRect(z0, 27, 18, 35, 24, () => ({ kind: 'ground', variant: 1 }));
      fillRect(z0, 28, 19, 29, 23, () => ({ kind: 'pit' }));
      z0[21][26] = { kind: 'pillar' };
      z0[21][31] = { kind: 'pillar' };
      chestSpawns.push({ id: 'chest_D5_grapple_orb', tileX: 33, tileY: 21, z: 0, reward: { kind: 'astralOrb', amount: 1 } });
      zoneLabels.push({ text: 'CULVERT CACHE', subtext: 'Grapple-Reel Across Pit', tileX: 31, tileY: 17.5, z: 0 });
    } else if (spec.coord === 'E6') {
      // Optional Karst Fissure Grapple Cache pocket in Karst High Rim [E6]
      fillRect(z0, 5, 18, 13, 24, () => ({ kind: 'ground', variant: 2 }));
      fillRect(z0, 8, 19, 9, 23, () => ({ kind: 'pit' }));
      z0[21][6] = { kind: 'pillar' };
      z0[21][11] = { kind: 'pillar' };
      chestSpawns.push({ id: 'chest_E6_fissure_meteors', tileX: 12, tileY: 20, z: 0, reward: { kind: 'meteor', amount: 2 } });
      zoneLabels.push({ text: 'KARST FISSURE', subtext: 'Grapple Anchor Cache', tileX: 9, tileY: 17.5, z: 0 });
    } else if (spec.hasBridge && (spec.biome === 'wetland' || spec.biome === 'coast' || spec.biome === 'karst')) {
      // PURPOSEFUL VIADUCT BRIDGE over water/chasm (only in wetland/coast/karst, with asymmetric drop + chest)
      fillRect(z0, 16, 4, 23, 10, () => ({ kind: spec.biome === 'karst' ? 'lava' : 'water' }));
      buildPlateau(z0, z1, 8, 5, 15, 9, true);
      buildPlateau(z0, z1, 24, 5, 31, 9, true);
      placeStairs(z0, z1, 11, 10, 12, 10, 0, 1, 'up');
      placeHorizontalBridge(z0, z1, 16, 23, 6, 8, true);
      // One-way jump-off on the far east side only (so climbing is a purposeful traversal shortcut!)
      z1[7][31] = { kind: 'ledge', ledge: { dropDir: 'right', dropDistanceTiles: 2 } };
      chestSpawns.push({
        id: `chest_${spec.id}_viaduct`,
        tileX: 28,
        tileY: 7,
        z: 1,
        reward: { kind: 'meteor', amount: 1 },
      });
    } else if (spec.biome === 'volcanic' || spec.biome === 'mountain') {
      // GEOTHERMAL FISSURES + FLYING AMBER-WINGS gliding over lava & cliffs!
      fillRect(z0, 6, 18, 15, 21, () => ({ kind: 'lava' }));
      fillRect(z0, 25, 6, 33, 9, () => ({ kind: 'lava' }));
      enemySpawns.push({
        id: `${spec.id}_amber_wing`,
        name: 'Basalt Amber-Wing',
        archetype: 'amber_wing',
        tileX: 28,
        tileY: 12,
        z: 0,
        patrolRadiusPx: 92,
        hp: 46 + spec.tier * 8,
        attack: 12 + spec.tier * 2,
        defense: 2,
        speed: 80,
        xpReward: 55 + spec.tier * 12,
        isFlying: true,
      });
    }

    // Place Colonial Survey Tower if assigned to this sector
    if (towerSpec) {
      npcs.push({
        id: `npc_${towerSpec.id}`,
        name: towerSpec.name,
        role: 'survey_tower',
        interactionMode: 'modal',
        tileX: towerSpec.x,
        tileY: towerSpec.y,
        z: towerSpec.z,
        facing: 'down',
        flagId: towerSpec.id,
        dialogue: `${towerSpec.name}: Ping beacon to map surrounding 3×3 Terresla sectors and claim Chief Varen's Survey Bounty.`,
      });
      zoneLabels.push({
        text: 'SURVEY TOWER',
        subtext: 'Ping to Reveal 3×3 Sectors',
        tileX: towerSpec.x,
        tileY: Math.max(1.5, towerSpec.y - 1.4),
        z: towerSpec.z,
      });
    }

    // Place Escaped Breadbasket Amber-Back Grazer if assigned to this sector
    const grazerSpec = ESCAPED_GRAZER_SPECS[spec.coord];
    if (grazerSpec) {
      npcs.push({
        id: `npc_${grazerSpec.flagId}`,
        name: grazerSpec.name,
        role: 'grazer_animal',
        interactionMode: 'realtime',
        tileX: grazerSpec.x,
        tileY: grazerSpec.y,
        z: 0,
        facing: 'down',
        patrolRadiusPx: 32,
        speed: 20,
        flagId: grazerSpec.flagId,
        dialogue: 'Tagged stray Amber-Back Grazer — heading safely back to Breadbasket Farm!',
      });
    }

    // Biome-distinct natural scatter
    if (spec.coord !== 'A0') {
      applyBiomeScatter(spec, z0, z1, hazards, rng);
      // Guarantee every chest tile stays walkable and unobstructed by random scatter
      for (const c of chestSpawns) {
        if (c.z === 0 && z0[c.tileY]?.[c.tileX] && z0[c.tileY][c.tileX].kind !== 'ground' && z0[c.tileY][c.tileX].kind !== 'accent') {
          z0[c.tileY][c.tileX] = { kind: 'ground', variant: 0 };
        }
      }
    }
  } else {
    // 3. Hand-crafted Major Landmarks (Dragon-Warrior Village Gates, Rough Outposts, Volcano, Outliers)
    applySectorLandmark(
      spec,
      z0,
      z1,
      z2,
      portals,
      npcs,
      readables,
      hazards,
      enemySpawns,
      chestSpawns,
      zoneLabels,
      rng,
    );

    // Add Breadbasket Amber-Back Grazer Farm paddocks directly in [E1] Breadbasket Valley!
    if (spec.coord === 'E1') {
      for (let x = 4; x <= 14; x++) {
        z0[18][x] = { kind: 'farm_fence' };
        z0[24][x] = { kind: 'farm_fence' };
      }
      for (let y = 18; y <= 24; y++) {
        z0[y][4] = { kind: 'farm_fence' };
        if (y !== 21) z0[y][14] = { kind: 'farm_fence' };
      }
      npcs.push(
        {
          id: 'npc_farm_grazer_a',
          name: 'Amber-Back Grazer',
          role: 'grazer_animal',
          interactionMode: 'realtime',
          tileX: 8,
          tileY: 21,
          z: 0,
          facing: 'right',
          patrolRadiusPx: 38,
          speed: 18,
          dialogue: 'A docile armored Amber-Back Grazer chewing olive-thorn shoots.',
        },
        {
          id: 'npc_farm_rancher',
          name: 'Rancher Mylo',
          role: 'npc',
          interactionMode: 'modal',
          tileX: 15,
          tileY: 21,
          z: 0,
          facing: 'left',
          dialogue:
            'Rancher Mylo: Five of my tagged Amber-Back Grazers bolted through the hedges into the neighboring plains and woods ([D1], [E0], [E2], [F1], [F2])! Tag all five to send them home and I\'ll pay you 1 Astral Orb + 150 G!',
        },
      );
      zoneLabels.push({ text: 'AMBER-BACK FARM', subtext: 'Find 5 Stray Grazers for 1 Orb', tileX: 9, tileY: 17.2, z: 0 });
    }
  }

  // 3B. STRATOA-TO-VOLCANO FOOTHILLS COLONIAL RAILROAD ([B1] -> [B2] -> [B3] -> [B4] -> [B5] -> [A5])
  if (RAILROAD_SECTORS.has(spec.coord)) {
    const railY = spec.coord === 'A5' ? 23 : 4;
    // Clear any stray forest trees/canopies along the railroad right-of-way so repaired tracks are completely clear!
    for (let x = 2; x <= SECTOR_W - 3; x++) {
      for (let dy = -1; dy <= 1; dy++) {
        const ty = railY + dy;
        if (ty < 1 || ty >= SECTOR_H - 1) continue;
        if (z0[ty][x].kind === 'tree_trunk' || z0[ty][x].kind === 'flora' || z0[ty][x].kind === 'bush_hedge') {
          z0[ty][x] = { kind: 'ground', variant: 0 };
        }
        if (z1[ty][x].kind === 'canopy') {
          z1[ty][x] = { kind: 'empty' };
        }
      }
      // On [B4], keep the curving river water impassable (never pave walkable track over water!)
      if (z0[railY][x].kind === 'ground' || z0[railY][x].kind === 'accent') {
        let variant = 0;
        if (spec.coord === 'B2' && x >= 17 && x <= 22) variant = 1; // rail_seg_1
        else if (spec.coord === 'B4' && x >= 6 && x <= 11) variant = 2; // rail_seg_2 (West Bank approach)
        else if (spec.coord === 'B5' && x >= 17 && x <= 22) variant = 3; // rail_seg_3
        z0[railY][x] = { kind: 'rail_track', variant };
      }
    }
    if (spec.coord === 'B1') {
      npcs.push({
        id: 'npc_rail_west_depot',
        name: 'Locksmouth Rail Hauler',
        role: 'rail_crew',
        interactionMode: 'modal',
        tileX: 11,
        tileY: 5,
        z: 0,
        facing: 'down',
        dialogue: 'Locksmouth–Cinderstep Rail Express: Repair all 3 broken track segments ([B2], [B4], [B5]) with Astral Orbs & nanites for instant transit to Cinderstep!',
      });
      zoneLabels.push({ text: 'COLONIAL RAILHEAD', subtext: '→ Volcano Foothills Express', tileX: 11, tileY: 2.8, z: 0 });
    } else if (spec.coord === 'A5') {
      npcs.push({
        id: 'npc_rail_east_depot',
        name: 'Cinderstep Rail Hauler',
        role: 'rail_crew',
        interactionMode: 'modal',
        tileX: 11,
        tileY: 22,
        z: 0,
        facing: 'up',
        dialogue: 'Cinderstep–Locksmouth Rail Express: Repair all 3 track segments ([B2], [B4], [B5]) for instant return to Stratoa\'s entrance!',
      });
    } else if (spec.coord === 'B2' || spec.coord === 'B4' || spec.coord === 'B5') {
      const segId =
        spec.coord === 'B2' ? 'rail_seg_1' : spec.coord === 'B4' ? 'rail_seg_2' : 'rail_seg_3';
      const foremanX = spec.coord === 'B4' ? 12 : 16;
      npcs.push({
        id: `npc_${segId}`,
        name: `Rail Foreman (${spec.coord})`,
        role: 'rail_crew',
        interactionMode: 'modal',
        tileX: foremanX,
        tileY: 5,
        z: 0,
        facing: 'right',
        railSegmentId: segId,
        flagId: segId,
        dialogue:
          spec.coord === 'B4'
            ? `Rail Crew Foreman: Track bed's buckled here in [B4]. Bring 1 Astral Orb + 30% nanites to weld it. To reach the 3rd segment across the river in [B5], take the River Ferry at [D4] or [E4] to the East Bank and head north through [D5] → [C5] → [B5].`
            : `Rail Crew Foreman: Track bed's buckled and overgrown here in [${spec.coord}]. Bring 1 Astral Orb + 30% nanites to clear and weld this segment back online.`,
      });
    }
  }

  // 4. Populate open-world roaming mobs scaled by difficulty tier
  const targetMobCount =
    spec.landmark === 'village_charterdown' || spec.landmark === 'village_breadbasket'
      ? 2
      : spec.landmark.startsWith('rough_')
        ? 5
        : spec.landmark === 'none'
          ? 3 + (spec.tier >= 4 ? 1 : 0)
          : 3;

  const candidateSpots: Array<[number, number]> = [
    [8, 6],
    [31, 6],
    [8, 21],
    [31, 21],
    [12, 18],
    [28, 18],
    [13, 8],
    [27, 8],
    [6, 13],
    [34, 13],
  ];

  let added = 0;
  for (let i = 0; i < candidateSpots.length && added < targetMobCount; i++) {
    const [cx, cy] = candidateSpots[(i + spec.col * 2 + spec.row) % candidateSpots.length];
    const cell = z0[cy][cx];
    if (cell.kind === 'ground' || cell.kind === 'accent') {
      enemySpawns.push(makeTierMob(`${spec.id}_mob_${added}`, spec.biome, spec.tier, cx, cy, 0));
      added += 1;
    }
  }

  // Also add an elevated bridge guardian only when that tile is actually walkable on z=1
  if (spec.hasBridge && spec.landmark === 'none' && spec.tier >= 2 && z1[7][19].kind === 'bridge') {
    enemySpawns.push(makeTierMob(`${spec.id}_bridge_mob`, spec.biome, spec.tier, 19, 7, 1));
  }

  // Ensure safe default playerSpawn inside this sector
  const spawnX = RIVER_CURVE_SECTORS.has(spec.coord) ? 8 : 19;
  const spawnY = spec.landmark === 'village_charterdown' ? 16 : 14;
  if (z0[spawnY][spawnX].kind !== 'ground' && z0[spawnY][spawnX].kind !== 'accent') {
    z0[spawnY][spawnX] = { kind: 'ground', variant: 0 };
  }

  return {
    id: spec.id,
    dungeonId: 'terresla_overworld',
    gridCoord: spec.coord,
    name: spec.name,
    subtitle: spec.subtitle,
    theme: spec.theme,
    width: SECTOR_W,
    height: SECTOR_H,
    playerSpawn: { tileX: spawnX, tileY: spawnY, z: 0, facing: 'up' },
    layers: [z0, z1, z2],
    portals,
    npcs,
    readables,
    hazards,
    enemySpawns,
    dropTableOverride: spec.coord === 'A0' ? 'bolide_scar' : undefined,
    keySpawns: [],
    chestSpawns,
    zoneLabels,
  };
}

function applyBiomeScatter(
  spec: OverworldSectorSpec,
  z0: ReturnType<typeof createLayer>,
  z1: ReturnType<typeof createLayer>,
  hazards: HazardDef[],
  rng: () => number,
): void {
  switch (spec.biome) {
    case 'forest': {
      // Dense, varied walk-under Canopy Forests! Players weave under overhanging russet-olive-bronze canopies
      for (let i = 0; i < 58; i++) {
        const tx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const ty = 4 + Math.floor(rng() * (SECTOR_H - 7));
        if (isProtectedCorridor(tx, ty)) continue;
        // Keep railroad corridor clear of permanent canopy trees!
        if (RAILROAD_SECTORS.has(spec.coord) && ty >= 2 && ty <= 7) continue;
        if (z0[ty][tx].kind !== 'ground') continue;
        placeCanopyTree(z0, z1, tx, ty, i % 3);
      }
      // Understory olive/russet shrubs
      for (let i = 0; i < 16; i++) {
        const fx = 2 + Math.floor(rng() * (SECTOR_W - 4));
        const fy = 2 + Math.floor(rng() * (SECTOR_H - 4));
        if (!isProtectedCorridor(fx, fy) && z0[fy][fx].kind === 'ground') {
          z0[fy][fx] = { kind: 'flora', variant: i % 3 };
        }
      }
      break;
    }

    case 'grassland': {
      // Wide open roaming olive-amber prairies with occasional shade canopy trees and scrub tufts
      for (let i = 0; i < 10; i++) {
        const tx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const ty = 4 + Math.floor(rng() * (SECTOR_H - 7));
        if (!isProtectedCorridor(tx, ty)) {
          placeCanopyTree(z0, z1, tx, ty, i % 3);
        }
      }
      for (let i = 0; i < 20; i++) {
        const fx = 2 + Math.floor(rng() * (SECTOR_W - 4));
        const fy = 2 + Math.floor(rng() * (SECTOR_H - 4));
        if (!isProtectedCorridor(fx, fy) && z0[fy][fx].kind === 'ground') {
          z0[fy][fx] = { kind: 'flora', variant: i % 3 };
        }
      }
      break;
    }

    case 'wetland':
    case 'coast': {
      // Coolant pools & marsh basins around the dry causeways
      fillRect(z0, 3, 19, 13, 24, () => ({ kind: 'water' }));
      if (spec.col === OVERWORLD_COLS - 1) {
        // Far eastern Aquatis sea coastline
        fillRect(z0, 32, 2, SECTOR_W - 2, SECTOR_H - 2, () => ({ kind: 'water' }));
      }
      for (let i = 0; i < 10; i++) {
        const fx = 3 + Math.floor(rng() * (SECTOR_W - 8));
        const fy = 3 + Math.floor(rng() * (SECTOR_H - 6));
        if (!isProtectedCorridor(fx, fy) && z0[fy][fx].kind === 'ground') {
          z0[fy][fx] = { kind: 'flora', variant: 0 }; // Olive reeds
        }
      }
      break;
    }

    case 'volcanic': {
      // Active hotspot magma cracks & localized eddy-hotspot thermal tiles
      fillRect(z0, 3, 2, 12, 4, () => ({ kind: 'lava' }));
      fillRect(z0, 27, 23, 36, 25, () => ({ kind: 'lava' }));
      hazards.push({
        id: `${spec.id}_eddy`,
        kind: 'eddy_hotspot',
        tileX: 18,
        tileY: 18,
        width: 4,
        height: 2,
        z: 0,
        phaseOffsetSec: (spec.col + spec.row) * 0.6,
      });
      break;
    }

    case 'karst': {
      // Jagged Quartis crystal karst outcrops & occasional flux-slip leaks
      for (let i = 0; i < 26; i++) {
        const cx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const cy = 3 + Math.floor(rng() * (SECTOR_H - 6));
        if (!isProtectedCorridor(cx, cy) && z0[cy][cx].kind === 'ground') {
          z0[cy][cx] = { kind: 'crystal', variant: i % 3 };
        }
      }
      if (spec.tier >= 5) {
        hazards.push({
          id: `${spec.id}_flux`,
          kind: 'flux_slip',
          tileX: 24,
          tileY: 12,
          width: 4,
          height: 4,
          z: 0,
          pullX: 0,
          pullY: 46,
        });
      }
      break;
    }

    case 'mountain':
    case 'highlands':
    case 'badlands':
    default: {
      // Rocky basalt outcrops & sparse bronze scrub
      for (let i = 0; i < 16; i++) {
        const rx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const ry = 3 + Math.floor(rng() * (SECTOR_H - 6));
        if (!isProtectedCorridor(rx, ry) && z0[ry][rx].kind === 'ground') {
          z0[ry][rx] = { kind: i % 3 === 0 ? 'flora' : 'pillar', variant: i % 3 };
        }
      }
      break;
    }
  }
}

function applySectorLandmark(
  spec: OverworldSectorSpec,
  z0: ReturnType<typeof createLayer>,
  z1: ReturnType<typeof createLayer>,
  z2: ReturnType<typeof createLayer>,
  portals: PortalDef[],
  npcs: NpcSpawn[],
  readables: ReadableSpawn[],
  hazards: HazardDef[],
  _enemySpawns: EnemySpawn[],
  _chestSpawns: ChestSpawn[],
  zoneLabels: ZoneLabel[],
  rng: () => number,
): void {
  switch (spec.landmark) {
    // -------------------------------------------------------------------------
    // DRAGON-WARRIOR STYLE SAFE VILLAGE GATES (Enter dedicated separate village maps!)
    // -------------------------------------------------------------------------
    case 'village_charterdown': {
      fillRect(z0, 16, 10, 23, 15, () => ({ kind: 'accent', variant: 1 }));
      const gate = placeVillageGate(z0, 18, 10, 0);
      portals.push({
        id: 'enter_village_charterdown',
        tileX: gate.gateTileX,
        tileY: gate.gateTileY,
        z: 0,
        targetMapId: 'village_charterdown',
        targetTileX: 16,
        targetTileY: 22,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Charterdown Colony',
      });
      // Pleasant starter grassland canopy trees around outskirts
      for (const [tx, ty] of [[6, 7], [9, 9], [31, 8], [34, 10], [7, 22], [32, 22]] as Array<[number, number]>) {
        placeCanopyTree(z0, z1, tx, ty, (tx + ty) % 3);
      }
      zoneLabels.push({
        text: 'CHARTERDOWN',
        subtext: 'Step on Gate to Enter Colony',
        tileX: 19.5,
        tileY: 8.8,
        z: 0,
      });
      readables.push({
        id: 'sign_d2_crossroads',
        loreId: 'sign_charterdown_crossroads',
        kind: 'sign',
        tileX: 22,
        tileY: 14,
        z: 0,
        storesInInventory: false,
      });
      break;
    }

    case 'village_breadbasket': {
      fillRect(z0, 16, 10, 23, 15, () => ({ kind: 'accent', variant: 1 }));
      const gate = placeVillageGate(z0, 18, 10, 1);
      portals.push({
        id: 'enter_village_breadbasket',
        tileX: gate.gateTileX,
        tileY: gate.gateTileY,
        z: 0,
        targetMapId: 'village_breadbasket',
        targetTileX: 14,
        targetTileY: 19,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Breadbasket Hamlet',
      });
      for (const [tx, ty] of [[5, 7], [10, 6], [30, 7], [34, 9], [6, 21], [31, 21]] as Array<[number, number]>) {
        placeCanopyTree(z0, z1, tx, ty, (tx + ty) % 3);
      }
      zoneLabels.push({
        text: 'BREADBASKET HAMLET',
        subtext: 'Step on Gate to Enter Village',
        tileX: 19.5,
        tileY: 8.8,
        z: 0,
      });
      break;
    }

    case 'village_locksmouth': {
      // Surrounded by dense walk-under russet canopy forest!
      for (let i = 0; i < 30; i++) {
        const tx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const ty = 4 + Math.floor(rng() * (SECTOR_H - 7));
        if (!isProtectedCorridor(tx, ty)) {
          placeCanopyTree(z0, z1, tx, ty, i % 3);
        }
      }
      fillRect(z0, 16, 9, 23, 14, () => ({ kind: 'accent', variant: 1 }));
      const gate = placeVillageGate(z0, 18, 9, 2);
      portals.push({
        id: 'enter_village_locksmouth',
        tileX: gate.gateTileX,
        tileY: gate.gateTileY,
        z: 0,
        targetMapId: 'village_locksmouth',
        targetTileX: 16,
        targetTileY: 21,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Locksmouth (→ Stratoa)',
      });
      zoneLabels.push({
        text: 'LOCKSMOUTH',
        subtext: 'Staging Village → Stratoa',
        tileX: 19.5,
        tileY: 7.8,
        z: 0,
      });
      break;
    }

    case 'village_weirs_edge': {
      fillRect(z0, 29, 2, SECTOR_W - 2, SECTOR_H - 2, () => ({ kind: 'water' }));
      // Keep eastern coastal causeway open across the water to [C7] Aquatis Outer Bay
      fillRect(z0, 28, 12, SECTOR_W - 2, 15, () => ({ kind: 'accent', variant: 0 }));
      fillRect(z0, 16, 9, 23, 14, () => ({ kind: 'accent', variant: 1 }));
      const gate = placeVillageGate(z0, 18, 9, 3);
      portals.push({
        id: 'enter_village_weirs_edge',
        tileX: gate.gateTileX,
        tileY: gate.gateTileY,
        z: 0,
        targetMapId: 'village_weirs_edge',
        targetTileX: 16,
        targetTileY: 21,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Weir's Edge (→ Aquatis)",
      });
      zoneLabels.push({
        text: "WEIR'S EDGE",
        subtext: 'Docks Village → Aquatis',
        tileX: 19.5,
        tileY: 7.8,
        z: 0,
      });
      break;
    }

    // -------------------------------------------------------------------------
    // ROUGHER FRONTIER OUTPOSTS (Buildings sit RIGHT INSIDE monster-infested regions!)
    // -------------------------------------------------------------------------
    case 'rough_tollgate': {
      // Bandit-contested Freight Overpass right in the open badlands!
      buildPlateau(z0, z1, 7, 17, 14, 22, true);
      buildPlateau(z0, z1, 25, 17, 32, 22, true);
      placeStairs(z0, z1, 10, 23, 12, 23, 0, 1, 'up');
      placeStairs(z0, z1, 27, 23, 29, 23, 0, 1, 'up');
      placeHorizontalBridge(z0, z1, 15, 24, 18, 20, true);

      // Rough outlaw freight station + Broker Solis standing right in the frontier
      fillRect(z0, 6, 5, 14, 10, () => ({ kind: 'accent', variant: 2 }));
      npcs.push({
        id: 'npc_solis_rough',
        name: 'Broker Solis',
        role: 'npc',
        tileX: 10,
        tileY: 9,
        z: 0,
        facing: 'down',
        dialogue:
          'Broker Solis: No polite walls out here, kid. Scrip talks, and the Warlord\'s boys own the dust east of the bridge. Funny how they never rob the kilns—just poison the relays.',
      });
      npcs.push({
        id: 'npc_toll_drifter',
        name: 'Tollgate Drifter',
        role: 'npc',
        tileX: 12,
        tileY: 7,
        z: 0,
        facing: 'right',
        patrolRadiusPx: 52,
        speed: 25,
        dialogue:
          'Tollgate Drifter: Saw a Syndicate runner bragging about a "beam rifle" down in the Stratoa tubes. Eats fuel canisters like candy, though.',
      });
      npcs.push({
        id: 'npc_toll_cart',
        name: 'Convoy Noodle Cart',
        role: 'field_kitchen',
        tileX: 29,
        tileY: 8,
        z: 0,
        facing: 'down',
        dialogue: 'Spiced road rations—pay in scrip and pack \'em before the raiders jump you.',
      });
      zoneLabels.push({
        text: 'TOLLGATE (ROUGH HUB)',
        subtext: 'Bandit-Contested Overpass',
        tileX: 19.5,
        tileY: 16.5,
        z: 1,
      });
      readables.push({
        id: 'sign_e3_tollgate',
        loreId: 'sign_tollgate_warning',
        kind: 'sign',
        tileX: 22,
        tileY: 12,
        z: 0,
        storesInInventory: false,
      });
      break;
    }

    case 'rough_cinderstep': {
      // Rough volcanic outpost right inside active Tier 4 lava & kiln drone territory!
      fillRect(z0, 3, 1, 14, 3, () => ({ kind: 'lava' }));
      fillRect(z0, 25, 1, 36, 3, () => ({ kind: 'lava' }));
      fillRect(z0, 11, 5, 28, 11, () => ({ kind: 'accent', variant: 2 }));

      // Enterable Building right in the monster-infested zone: Tarek's Annealing House & The Forge!
      const bld = placeBuilding(z0, 22, 6, 5, 4, 2, 2);
      portals.push({
        id: 'enter_cinderstep_forge',
        tileX: bld.doorTileX,
        tileY: bld.doorTileY,
        z: 0,
        targetMapId: 'int_cinderstep_forge',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Tarek's Annealing House & Forge",
      });

      // Sole Magmasa Underworld Shaft right on the scorched north rim
      placePortalTiles(z0, 18, 2, 2, 1, 3);
      fillRect(z0, 18, 3, 20, 5, () => ({ kind: 'accent', variant: 0 }));
      portals.push({
        id: 'cinderstep_to_magmasa',
        tileX: 18,
        tileY: 2,
        width: 2,
        height: 1,
        z: 0,
        targetMapId: 'magmasa',
        targetTileX: 29,
        targetTileY: 41,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Descend into Magmasa (Hotspot Kilns)',
      });

      npcs.push({
        id: 'npc_nadia_rough',
        name: 'Nadia (Cooling Rig)',
        role: 'fuel_vendor',
        tileX: 13,
        tileY: 8,
        z: 0,
        facing: 'right',
        villageId: 'cinderstep',
        dialogue: 'Cooled bunks and fresh canisters. Out here in the ash, staying alive costs real scrip.',
      });
      npcs.push({
        id: 'npc_cinder_mikk',
        name: 'Ash-Walker Mikk',
        role: 'npc',
        tileX: 18,
        tileY: 9,
        z: 0,
        facing: 'down',
        patrolRadiusPx: 56,
        speed: 24,
        dialogue:
          'Ash-Walker Mikk: Don\'t trust the glowing bridges down in Magmasa. Every hop makes the safe timer shorter—like the stone remembers every step until you reset it.',
      });
      hazards.push({
        id: 'a5_eddy_rough',
        kind: 'eddy_hotspot',
        tileX: 10,
        tileY: 19,
        width: 4,
        height: 3,
        z: 0,
        phaseOffsetSec: 0.3,
      });
      zoneLabels.push({
        text: 'CINDERSTEP (ROUGH OUTPOST)',
        subtext: 'Annealing House • Magmasa Shaft',
        tileX: 19.5,
        tileY: 4.2,
        z: 0,
      });
      break;
    }

    case 'rough_karstwatch': {
      // Rough Tier 5 besieged crystal outpost right amid Karst Sentinels & flux leaks!
      for (const [cx, cy] of [[28, 6], [31, 5], [35, 7], [36, 17], [33, 21], [28, 20]] as Array<[number, number]>) {
        z0[cy][cx] = { kind: 'crystal', variant: (cx + cy) % 3 };
      }
      fillRect(z0, 10, 6, 24, 11, () => ({ kind: 'accent', variant: 1 }));

      // Enterable Building right inside monster-infested Karstwatch: Chief Okafor's Refining Lab!
      const lab = placeBuilding(z0, 11, 6, 5, 4, 2, 3);
      portals.push({
        id: 'enter_karstwatch_lab',
        tileX: lab.doorTileX,
        tileY: lab.doorTileY,
        z: 0,
        targetMapId: 'int_karstwatch_lab',
        targetTileX: 7,
        targetTileY: 11,
        targetZ: 0,
        targetFacing: 'up',
        label: "Enter Okafor's Refining Lab & Last Fab",
      });

      // Sole Quartis Depths Sinkhole Portal
      placePortalTiles(z0, 32, 13, 2, 2, 4);
      portals.push({
        id: 'karstwatch_to_quartis',
        tileX: 32,
        tileY: 13,
        width: 2,
        height: 2,
        z: 0,
        targetMapId: 'quartis_depths',
        targetTileX: 3,
        targetTileY: 21,
        targetZ: 0,
        targetFacing: 'right',
        label: 'Descend into Quartis (Deep Crystal Karst)',
      });

      npcs.push({
        id: 'npc_bell_rough',
        name: 'QM Bell (Field Supply)',
        role: 'fuel_vendor',
        tileX: 22,
        tileY: 9,
        z: 0,
        facing: 'down',
        villageId: 'karstwatch',
        dialogue: 'Last bunk before the pit. Sentinels out here chew through gear, so the rate isn\'t cheap.',
      });
      npcs.push({
        id: 'npc_karst_yara',
        name: 'Prospector Yara',
        role: 'npc',
        tileX: 18,
        tileY: 9,
        z: 0,
        facing: 'left',
        patrolRadiusPx: 54,
        speed: 24,
        dialogue:
          'Prospector Yara: Everyone thinks the Warlord wants the crystal for himself. Nope. He just wants the ridge dish dead forever so nobody from the Rim ever comes knocking.',
      });
      zoneLabels.push({
        text: 'KARSTWATCH (ROUGH OUTPOST)',
        subtext: "Okafor's Lab • Quartis Sinkhole",
        tileX: 20,
        tileY: 4.8,
        z: 0,
      });
      readables.push({
        id: 'sign_f6_karstwatch',
        loreId: 'sign_karstwatch_danger',
        kind: 'sign',
        tileX: 27,
        tileY: 13,
        z: 0,
        storesInInventory: false,
      });
      break;
    }

    // -------------------------------------------------------------------------
    // DISTANT VOLCANO SUMMIT, OUTLIER HOUSES & DEAD DROP ASCENT
    // -------------------------------------------------------------------------
    case 'flank_summit': {
      // Huge tiered inactive shield volcano (z=0 -> z=1 -> z=2) with enterable Outlier Cottage "The Blind"!
      buildPlateau(z0, z1, 6, 4, 33, 10, true);
      placeStairs(z0, z1, 18, 11, 21, 11, 0, 1, 'up');
      z1[10][9] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
      z1[10][30] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };

      fillRect(z0, 12, 2, 27, 5, () => ({ kind: 'wall' }));
      buildPlateau(z1, z2, 13, 2, 26, 6, true);
      placeStairs(z1, z2, 19, 7, 20, 7, 1, 2, 'up');

      // Enterable Hermit House on z=2 summit: "The Blind"
      const hut = placeBuilding(z2, 17, 2, 5, 3, 2, 1);
      portals.push({
        id: 'enter_the_blind_cottage',
        tileX: hut.doorTileX,
        tileY: hut.doorTileY,
        z: 2,
        targetMapId: 'int_the_blind_cottage',
        targetTileX: 7,
        targetTileY: 10,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Outlier Cottage "The Blind"',
      });
      zoneLabels.push({
        text: 'THE FLANK SUMMIT (z=2)',
        subtext: 'Outlier Cottage "The Blind"',
        tileX: 19.5,
        tileY: 1.5,
        z: 2,
      });
      break;
    }

    case 'zero_sum_grove': {
      // Deep southwest canopy woods hiding Outlier Cottage "Zero-Sum"!
      for (let i = 0; i < 36; i++) {
        const tx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const ty = 4 + Math.floor(rng() * (SECTOR_H - 7));
        if (!isProtectedCorridor(tx, ty) && !(tx >= 5 && tx <= 15 && ty >= 17 && ty <= 25)) {
          placeCanopyTree(z0, z1, tx, ty, i % 3);
        }
      }
      fillRect(z0, 6, 18, 13, 23, () => ({ kind: 'accent', variant: 2 }));
      const hut = placeBuilding(z0, 7, 18, 5, 4, 2, 1);
      portals.push({
        id: 'enter_zero_sum_cottage',
        tileX: hut.doorTileX,
        tileY: hut.doorTileY,
        z: 0,
        targetMapId: 'int_zero_sum_cottage',
        targetTileX: 7,
        targetTileY: 10,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Outlier Cottage "Zero-Sum"',
      });
      zoneLabels.push({
        text: 'OUTLIER "ZERO-SUM"',
        subtext: 'Hidden Deep Canopy Hermitage',
        tileX: 9.5,
        tileY: 17,
        z: 0,
      });
      break;
    }

    case 'dead_drop_summit': {
      // Far northeast Tier 5 ascent (z=0 -> z=1 -> z=2) to Dead Drop Primary Lattice Relay!
      buildPlateau(z0, z1, 10, 4, 35, 10, true);
      placeStairs(z0, z1, 13, 11, 15, 11, 0, 1, 'up');
      z1[10][31] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };

      fillRect(z0, 21, 2, 34, 5, () => ({ kind: 'wall' }));
      buildPlateau(z1, z2, 22, 2, 33, 5, true);
      placeStairs(z1, z2, 24, 6, 26, 6, 1, 2, 'up');
      fillRect(z2, 26, 2, 32, 4, () => ({ kind: 'accent', variant: 1 }));

      placePortalTiles(z2, 29, 2, 2, 1, 5);
      portals.push({
        id: 'ridge_to_dead_drop',
        tileX: 29,
        tileY: 2,
        width: 2,
        height: 1,
        z: 2,
        targetMapId: 'dead_drop',
        targetTileX: 27,
        targetTileY: 39,
        targetZ: 0,
        targetFacing: 'up',
        label: 'Enter Dead Drop (Primary Lattice Relay)',
      });
      hazards.push({
        id: 'a7_flux_ridge',
        kind: 'flux_slip',
        tileX: 17,
        tileY: 7,
        width: 4,
        height: 3,
        z: 1,
        pullX: 0,
        pullY: 50,
      });
      zoneLabels.push({
        text: 'DEAD DROP RELAY GATE',
        subtext: 'Endgame Summit (z=2)',
        tileX: 29.5,
        tileY: 4.5,
        z: 2,
      });
      readables.push({
        id: 'sign_a7_dead_drop',
        loreId: 'sign_dead_drop_gate',
        kind: 'sign',
        tileX: 16,
        tileY: 13,
        z: 0,
        storesInInventory: false,
      });
      break;
    }

    case 'none':
    default:
      break;
  }
}

export function getOverworldRowColCount(): { cols: number; rows: number } {
  return { cols: OVERWORLD_COLS, rows: OVERWORLD_ROWS };
}
