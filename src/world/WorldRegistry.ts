import type { MapDefinition } from '../types/world.ts';
import { createTestDungeonMap } from './testDungeon.ts';
import { OVERWORLD_SECTORS } from './overworld/OverworldAtlas.ts';
import { buildOverworldSector } from './overworld/sectorBuilder.ts';
import {
  createBreadbasketVillageMap,
  createCharterdownVillageMap,
  createLocksmouthVillageMap,
  createWeirsEdgeVillageMap,
} from './maps/villages.ts';
import { createAllInteriorMaps } from './maps/interiors.ts';
import { createStratoaMap } from './maps/stratoa.ts';
import { createAquatisMap } from './maps/aquatis.ts';
import { createMagmasaMap } from './maps/magmasa.ts';
import { createQuartisDepthsMap } from './maps/quartisDepths.ts';
import { createDeadDropMap } from './maps/deadDrop.ts';
import {
  createAquatisAnnexMap,
  createDeadDropAnnexMap,
  createMagmasaAnnexMap,
  createQuartisAnnexMap,
  createStratoaAnnexMap,
} from './maps/annexes.ts';

export type MapCategory = 'village' | 'overworld' | 'interior' | 'underworld' | 'test';

export interface WorldMapEntry {
  id: string;
  label: string;
  category: MapCategory;
  gridCoord?: string;
  featured?: boolean;
  create: () => MapDefinition;
}

export const DEFAULT_START_MAP_ID = 'int_player_quarters';

const interiorDefs = createAllInteriorMaps();

const overworldEntries: WorldMapEntry[] = OVERWORLD_SECTORS.map((spec) => ({
  id: spec.id,
  label: `${spec.name} (T${spec.tier})`,
  category: 'overworld',
  gridCoord: spec.coord,
  featured: spec.landmark !== 'none',
  create: () => buildOverworldSector(spec),
}));

const villageEntries: WorldMapEntry[] = [
  { id: 'village_charterdown', label: 'Village: Charterdown Colony', category: 'village', featured: true, create: createCharterdownVillageMap },
  { id: 'village_breadbasket', label: 'Village: Breadbasket Hamlet', category: 'village', featured: true, create: createBreadbasketVillageMap },
  { id: 'village_locksmouth', label: 'Village: Locksmouth (→ Stratoa)', category: 'village', featured: true, create: createLocksmouthVillageMap },
  { id: 'village_weirs_edge', label: "Village: Weir's Edge (→ Aquatis)", category: 'village', featured: true, create: createWeirsEdgeVillageMap },
];

const interiorEntries: WorldMapEntry[] = interiorDefs.map((def) => ({
  id: def.id,
  label: `House: ${def.name}`,
  category: 'interior',
  create: () => createAllInteriorMaps().find((m) => m.id === def.id)!,
}));

const underworldEntries: WorldMapEntry[] = [
  { id: 'stratoa', label: 'UW1: Stratoa (60×44 Lava Tubes)', category: 'underworld', featured: true, create: createStratoaMap },
  { id: 'stratoa_annex', label: 'UW1B: Stratoa Ordnance Annex', category: 'underworld', create: createStratoaAnnexMap },
  { id: 'aquatis', label: 'UW2: Aquatis (60×44 Flooded Basin)', category: 'underworld', featured: true, create: createAquatisMap },
  { id: 'aquatis_annex', label: 'UW2B: Aquatis Cold-Sink Vault', category: 'underworld', create: createAquatisAnnexMap },
  { id: 'magmasa', label: 'UW3: Magmasa (60×44 Hotspot Kilns)', category: 'underworld', featured: true, create: createMagmasaMap },
  { id: 'magmasa_annex', label: 'UW3B: Magmasa Slag-Forge Annex', category: 'underworld', create: createMagmasaAnnexMap },
  { id: 'quartis_depths', label: 'UW4: Quartis (60×44 Crystal Karst)', category: 'underworld', featured: true, create: createQuartisDepthsMap },
  { id: 'quartis_annex', label: 'UW4B: Quartis Crystal Seam Vault', category: 'underworld', create: createQuartisAnnexMap },
  { id: 'dead_drop', label: 'END: Dead Drop (56×42 Lattice Relay)', category: 'underworld', featured: true, create: createDeadDropMap },
  { id: 'dead_drop_annex', label: 'ENDB: Dead Drop Scuttle Sub-Array', category: 'underworld', create: createDeadDropAnnexMap },
];

const testEntries: WorldMapEntry[] = [
  { id: 'quartis_m1_courtyard', label: 'M1 Test Room', category: 'test', create: createTestDungeonMap },
];

/**
 * Full World Registry:
 * - 48 Overworld Sectors (8 x 6 Terresla Continent = 53,760 tiles)
 * - 4 Dragon-Warrior-style Safe Village Maps
 * - 9 Enterable Building Interior Maps
 * - 5 Sprawling 60x44 / 56x42 Underworlds & Endgame Relay
 * - 1 Milestone 1 Test Room
 */
export const WORLD_MAPS: WorldMapEntry[] = [
  ...overworldEntries,
  ...villageEntries,
  ...underworldEntries,
  ...interiorEntries,
  ...testEntries,
];

const MAP_BY_ID = new Map<string, WorldMapEntry>(WORLD_MAPS.map((m) => [m.id, m]));

export function createMapById(mapId: string): MapDefinition {
  const entry = MAP_BY_ID.get(mapId);
  if (!entry) {
    throw new Error(`Unknown map id: ${mapId}`);
  }
  return entry.create();
}
