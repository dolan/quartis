import type { RegionTheme } from '../../types/world.ts';

export const OVERWORLD_COLS = 8;
export const OVERWORLD_ROWS = 6;
export const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export type OverworldBiome =
  | 'grassland'
  | 'forest'
  | 'wetland'
  | 'badlands'
  | 'mountain'
  | 'volcanic'
  | 'karst'
  | 'highlands'
  | 'coast';

export type SectorLandmarkKind =
  | 'none'
  | 'village_charterdown'
  | 'village_breadbasket'
  | 'village_locksmouth'
  | 'village_weirs_edge'
  | 'rough_tollgate'
  | 'rough_cinderstep'
  | 'rough_karstwatch'
  | 'flank_summit'
  | 'zero_sum_grove'
  | 'dead_drop_summit';

export interface OverworldSectorSpec {
  col: number;
  row: number;
  coord: string; // e.g. 'D2'
  id: string; // e.g. 'ow_D2'
  name: string;
  subtitle: string;
  biome: OverworldBiome;
  theme: RegionTheme;
  tier: 1 | 2 | 3 | 4 | 5;
  landmark: SectorLandmarkKind;
  hasBridge?: boolean;
  hasMesa?: boolean;
  hasStream?: boolean;
}

const BIOME_TO_THEME: Record<OverworldBiome, RegionTheme> = {
  grassland: 'terresla_grassland',
  forest: 'terresla_forest',
  wetland: 'terresla_wetland',
  badlands: 'terresla_badlands',
  mountain: 'terresla_mountain',
  volcanic: 'terresla_volcanic',
  karst: 'terresla_karst',
  highlands: 'dead_drop',
  coast: 'terresla_wetland',
};

interface RawCell {
  name: string;
  subtitle: string;
  biome: OverworldBiome;
  tier: 1 | 2 | 3 | 4 | 5;
  landmark?: SectorLandmarkKind;
  hasBridge?: boolean;
  hasMesa?: boolean;
  hasStream?: boolean;
}

/**
 * 8 x 6 Terresla Overworld Continent Atlas (48 distinct 40x28 scrolling sectors = 53,760 tiles).
 * Escalates smoothly from Tier 1 Grasslands around Charterdown [D2] across open prairies,
 * dense walk-under Canopy Forests, Sumpwell Wetlands, and Badlands toward distant Tier 4–5
 * Volcanic Mountains, Deep Karst Sinkholes, Rough Outposts, and Dead Drop Highlands.
 */
const ATLAS_GRID: RawCell[][] = [
  // Row A (Far North: Shield Volcano Range, Scorched Ashlands, Rough Cinderstep, Dead Drop Highlands)
  [
    { name: 'The Bolide Scar', subtitle: 'Impact Crater Basin • High-Yield Meteors', biome: 'mountain', tier: 5 },
    { name: 'Flank West Slope', subtitle: 'Volcanic Ascent', biome: 'mountain', tier: 4, hasMesa: true, hasBridge: true },
    { name: 'The Flank Summit', subtitle: 'Inactive Shield Volcano • The Blind', biome: 'mountain', tier: 4, landmark: 'flank_summit' },
    { name: 'Flank East Scree', subtitle: 'Basalt Ridges', biome: 'volcanic', tier: 4, hasMesa: true },
    { name: 'Ashland Steppes', subtitle: 'Hotspot Plume Margin', biome: 'volcanic', tier: 4, hasBridge: true },
    { name: 'Cinderstep Outpost', subtitle: 'Rough Kiln Settlement → Magmasa', biome: 'volcanic', tier: 4, landmark: 'rough_cinderstep' },
    { name: 'Relay High Pass', subtitle: 'Wind-Scoured Ridge', biome: 'highlands', tier: 5, hasMesa: true, hasBridge: true },
    { name: 'Dead Drop Ridge', subtitle: 'Endgame Ascent → Dead Drop', biome: 'highlands', tier: 5, landmark: 'dead_drop_summit' },
  ],
  // Row B (North-Mid: Locksmouth Forest Rim, Northern Canopy Woods, Dry Badlands, Slag Wastes, Highlands)
  [
    { name: 'Deep Basalt Timber', subtitle: 'Dense Canopy Woods', biome: 'forest', tier: 2, hasStream: true },
    { name: 'Locksmouth Woods', subtitle: 'Village Gate → Locksmouth & Stratoa', biome: 'forest', tier: 2, landmark: 'village_locksmouth' },
    { name: 'Northern Canopy', subtitle: 'Russet-Bronze Forest', biome: 'forest', tier: 2, hasBridge: true },
    { name: 'Foothill Downs', subtitle: 'Open Approach to The Flank', biome: 'badlands', tier: 3, hasMesa: true },
    { name: 'Red Dust Badlands', subtitle: 'Syndicate Patrol Grounds', biome: 'badlands', tier: 3, hasBridge: true },
    { name: 'Slag Wastes', subtitle: 'Scorched Kiln Approach', biome: 'volcanic', tier: 4, hasMesa: true },
    { name: 'Highland Overlook', subtitle: 'Austere Basalt Steps', biome: 'highlands', tier: 5, hasMesa: true },
    { name: 'Eastern Rim Crags', subtitle: 'High-Altitude Frontier', biome: 'highlands', tier: 5, hasBridge: true },
  ],
  // Row C (Upper-Central: Bronze Canopy Forests, North Amber Downs, Sumpwell Wetlands, Weir's Edge)
  [
    { name: 'Bronze Canopy West', subtitle: 'Shaded Timber Trails', biome: 'forest', tier: 2, hasMesa: true },
    { name: 'Canopy Glade', subtitle: 'Walk Under Russet Trees', biome: 'forest', tier: 2, hasStream: true },
    { name: 'North Amber Downs', subtitle: 'Open Grassland Roaming', biome: 'grassland', tier: 1, hasStream: true },
    { name: 'Central Prairies', subtitle: 'Wind-Swept Olive Steppe', biome: 'grassland', tier: 2, hasMesa: true },
    { name: 'Sumpwell West', subtitle: 'Industrial Coolant Canals', biome: 'wetland', tier: 3, hasBridge: true },
    { name: 'Sumpwell East', subtitle: 'Catchment Reservoirs', biome: 'wetland', tier: 3, hasStream: true, hasBridge: true },
    { name: "Weir's Edge Shore", subtitle: "Village Gate → Weir's Edge & Aquatis", biome: 'coast', tier: 3, landmark: 'village_weirs_edge' },
    { name: 'Aquatis Outer Bay', subtitle: 'Flooded Basin Coastline', biome: 'coast', tier: 3, hasBridge: true },
  ],
  // Row D (Central Spine: Russet Woods, Charterdown Heartlands, Canal Road, Weir Flats)
  [
    { name: 'Russet Timberline', subtitle: 'Western Forest Edge', biome: 'forest', tier: 2, hasMesa: true },
    { name: 'West Amber Plains', subtitle: 'Olive-Bronze Grasslands', biome: 'grassland', tier: 1, hasStream: true },
    { name: 'Charterdown Plains', subtitle: 'Village Gate → Charterdown Hub', biome: 'grassland', tier: 1, landmark: 'village_charterdown' },
    { name: 'East Amber Plains', subtitle: 'Open Colony Grasslands', biome: 'grassland', tier: 1, hasBridge: true },
    { name: 'Coolant Canal Road', subtitle: 'Bridged Aqueduct Plains', biome: 'wetland', tier: 2, hasStream: true, hasBridge: true },
    { name: 'Sumpwell Marshes', subtitle: 'Flooded Basin Flats', biome: 'wetland', tier: 3, hasMesa: true },
    { name: 'Weir Basin Flats', subtitle: 'Coolant Sluice Causeways', biome: 'wetland', tier: 3, hasBridge: true },
    { name: 'Eastern Salt Flats', subtitle: 'Tidal Basin Rim', biome: 'coast', tier: 3, hasMesa: true },
  ],
  // Row E (Lower-Central: Old Grove, Breadbasket, Rough Tollgate, Freight Badlands, Karst Rim)
  [
    { name: 'Old Bronze Grove', subtitle: 'Deep Canopy Trail', biome: 'forest', tier: 2, hasStream: true },
    { name: 'Breadbasket Valley', subtitle: 'Village Gate → Breadbasket Hamlet', biome: 'grassland', tier: 1, landmark: 'village_breadbasket' },
    { name: 'South Amber Downs', subtitle: 'Rolling Olive Grasslands', biome: 'grassland', tier: 1, hasMesa: true },
    { name: 'Tollgate Crossroads', subtitle: 'Rough Bandit-Contested Freight Hub', biome: 'badlands', tier: 3, landmark: 'rough_tollgate' },
    { name: 'Freight Haul Road', subtitle: 'Syndicate Convoy Badlands', biome: 'badlands', tier: 3, hasBridge: true },
    { name: 'West Sinkhole Rim', subtitle: 'Fractured Crystal Badlands', biome: 'karst', tier: 4, hasMesa: true },
    { name: 'Karst High Rim', subtitle: 'Quartis Spire Outcrops', biome: 'karst', tier: 5, hasBridge: true },
    { name: 'Southeast Cliffs', subtitle: 'Exposed Crystal Fault', biome: 'karst', tier: 5, hasMesa: true },
  ],
  // Row F (Far South: Zero-Sum Canopy Woods, South Pastures, Badlands Gorge, Rough Karstwatch)
  [
    { name: 'Zero-Sum Canopy', subtitle: 'Deep Forest • Outlier Cottage', biome: 'forest', tier: 2, landmark: 'zero_sum_grove' },
    { name: 'South Pastures', subtitle: 'Wild Grazer Meadows', biome: 'grassland', tier: 1, hasStream: true },
    { name: 'Amber Steppe South', subtitle: 'Open Frontier Grasslands', biome: 'grassland', tier: 2, hasMesa: true },
    { name: 'Southern Gorge', subtitle: 'Canyon Overpass & Bandits', biome: 'badlands', tier: 3, hasBridge: true },
    { name: 'West Crystal Fault', subtitle: 'Deep Karst Sinkholes', biome: 'karst', tier: 4, hasMesa: true },
    { name: 'South Sinkhole Basin', subtitle: 'Syndicate Patrol Rim', biome: 'karst', tier: 5, hasBridge: true },
    { name: 'Karstwatch Camp', subtitle: 'Rough Crystal Outpost → Quartis', biome: 'karst', tier: 5, landmark: 'rough_karstwatch' },
    { name: 'Crystal Sea Edge', subtitle: 'Far Karst Abyssal Spires', biome: 'karst', tier: 5, hasMesa: true },
  ],
];

export const OVERWORLD_SECTORS: OverworldSectorSpec[] = [];
const SECTOR_BY_ID = new Map<string, OverworldSectorSpec>();
const SECTOR_BY_COORD = new Map<string, OverworldSectorSpec>();

for (let row = 0; row < OVERWORLD_ROWS; row++) {
  for (let col = 0; col < OVERWORLD_COLS; col++) {
    const raw = ATLAS_GRID[row][col];
    const coord = `${ROW_LETTERS[row]}${col}`;
    const id = `ow_${coord}`;
    const spec: OverworldSectorSpec = {
      col,
      row,
      coord,
      id,
      name: `[${coord}] ${raw.name}`,
      subtitle: `${raw.subtitle} (Tier ${raw.tier})`,
      biome: raw.biome,
      theme: BIOME_TO_THEME[raw.biome],
      tier: raw.tier,
      landmark: raw.landmark ?? 'none',
      hasBridge: raw.hasBridge,
      hasMesa: raw.hasMesa,
      hasStream: raw.hasStream,
    };
    OVERWORLD_SECTORS.push(spec);
    SECTOR_BY_ID.set(id, spec);
    SECTOR_BY_COORD.set(coord, spec);
  }
}

export function getSectorById(id: string): OverworldSectorSpec | undefined {
  return SECTOR_BY_ID.get(id);
}

export function getSectorAt(col: number, row: number): OverworldSectorSpec | undefined {
  if (col < 0 || col >= OVERWORLD_COLS || row < 0 || row >= OVERWORLD_ROWS) return undefined;
  return SECTOR_BY_COORD.get(`${ROW_LETTERS[row]}${col}`);
}
