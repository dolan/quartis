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

function isProtectedCorridor(x: number, y: number): boolean {
  // Keep central N-S & E-W crossing lanes and center landmark plaza unobstructed by random scatter
  const onNS = x >= 17 && x <= 22;
  const onEW = y >= 11 && y <= 16;
  const inCenterPlaza = x >= 13 && x <= 26 && y >= 8 && y <= 19;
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

  // 1. Carve seamless 4-tile border crossings to every adjacent sector on the 8x6 grid
  const northNeighbor = getSectorAt(spec.col, spec.row - 1);
  const southNeighbor = getSectorAt(spec.col, spec.row + 1);
  const westNeighbor = getSectorAt(spec.col - 1, spec.row);
  const eastNeighbor = getSectorAt(spec.col + 1, spec.row);

  if (northNeighbor) {
    const b = carveBorderCrossing(z0, 'up', 18, 4, SECTOR_W, SECTOR_H);
    fillRect(z0, 18, 1, 21, 14, () => ({ kind: 'accent', variant: 0 }));
    portals.push({
      id: `${spec.id}_to_${northNeighbor.id}`,
      ...b,
      z: 0,
      targetMapId: northNeighbor.id,
      targetTileX: 19,
      targetTileY: SECTOR_H - 3,
      targetZ: 0,
      targetFacing: 'up',
      label: `North → ${northNeighbor.name}`,
      isBorder: true,
      preserveAxis: 'x',
    });
  }
  if (southNeighbor) {
    const b = carveBorderCrossing(z0, 'down', 18, 4, SECTOR_W, SECTOR_H);
    fillRect(z0, 18, 13, 21, SECTOR_H - 2, () => ({ kind: 'accent', variant: 0 }));
    portals.push({
      id: `${spec.id}_to_${southNeighbor.id}`,
      ...b,
      z: 0,
      targetMapId: southNeighbor.id,
      targetTileX: 19,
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
    fillRect(z0, 1, 12, 20, 15, () => ({ kind: 'accent', variant: 0 }));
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
    fillRect(z0, 19, 12, SECTOR_W - 2, 15, () => ({ kind: 'accent', variant: 0 }));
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

  // 2. Biome-specific terrain features (Streams, Ponds, Mesas, Bridges, Canopy Forests, Crystals, Lava)
  if (spec.landmark === 'none') {
    if (spec.hasStream) {
      // Winding coolant creek or marsh pool in northwest/southeast quadrants
      fillRect(z0, 4, 4, 12, 7, () => ({ kind: 'water' }));
      fillRect(z0, 27, 20, 35, 23, () => ({ kind: 'water' }));
    }

    if (spec.hasBridge) {
      // Dramatic 2.5D overpass bridge (z=1) spanning over the central N-S highway!
      buildPlateau(z0, z1, 8, 6, 15, 10, true);
      buildPlateau(z0, z1, 24, 6, 31, 10, true);
      placeStairs(z0, z1, 11, 11, 12, 11, 0, 1, 'up');
      placeStairs(z0, z1, 27, 11, 28, 11, 0, 1, 'up');
      placeHorizontalBridge(z0, z1, 16, 23, 7, 9, true);
      // One-way cliff drop ledges off the bridge mesas
      z1[10][9] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
      z1[10][30] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };
    } else if (spec.hasMesa) {
      // Elevated 2.5D plateau lookout (z=1) in one quadrant with stairs & one-way drop ledge
      const westSide = (spec.col + spec.row) % 2 === 0;
      const mx0 = westSide ? 4 : 25;
      const mx1 = westSide ? 14 : 35;
      buildPlateau(z0, z1, mx0, 18, mx1, 23, true);
      placeStairs(z0, z1, mx0 + 4, 24, mx0 + 5, 24, 0, 1, 'up');
      z1[23][mx0 + 2] = { kind: 'ledge', ledge: { dropDir: 'down', dropDistanceTiles: 2 } };

      // Reward exploration on distant mesas with occasional meteor/orb chests
      if (spec.tier >= 3 && (spec.col + spec.row) % 3 === 0) {
        chestSpawns.push({
          id: `chest_${spec.id}_mesa`,
          tileX: mx0 + 7,
          tileY: 20,
          z: 1,
          reward: spec.tier >= 4 ? { kind: 'astralOrb', amount: 1 } : { kind: 'meteor', amount: 1 },
        });
      }
    }

    // Biome-distinct natural scatter
    applyBiomeScatter(spec, z0, z1, hazards, rng);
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

  // Also add an elevated bridge/mesa guardian on Tier 2+ bridge sectors
  if (spec.hasBridge && spec.landmark === 'none' && spec.tier >= 2) {
    enemySpawns.push(makeTierMob(`${spec.id}_bridge_mob`, spec.biome, spec.tier, 19, 8, 1));
  }

  // Ensure safe default playerSpawn inside this sector
  const spawnX = 19;
  const spawnY = spec.landmark === 'village_charterdown' ? 16 : 14;
  if (z0[spawnY][spawnX].kind !== 'ground' && z0[spawnY][spawnX].kind !== 'accent') {
    z0[spawnY][spawnX] = { kind: 'accent', variant: 0 };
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
      // Lush walk-under Canopy Forests! Players weave under z=1 overhanging russet-olive-bronze canopies
      for (let i = 0; i < 42; i++) {
        const tx = 3 + Math.floor(rng() * (SECTOR_W - 6));
        const ty = 4 + Math.floor(rng() * (SECTOR_H - 7));
        if (isProtectedCorridor(tx, ty)) continue;
        // Keep canopies from overhanging the main road centerline
        if (tx >= 16 && tx <= 23 && ty >= 11 && ty <= 17) continue;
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
