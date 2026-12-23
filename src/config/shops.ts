import type { EnemyEntity } from '../types/entities.ts';
import type { MapDefinition, RegionTheme } from '../types/world.ts';

export interface FoodItemDef {
  id: string;
  name: string;
  healHp: number;
  price: number;
  minAreaTier: number;
  description: string;
}

/**
 * Diegetic Terresla Field Kitchen dishes (INV-PHYS-02 / INV-ENV-01).
 * Carried in PlayerState.foodInventory and eaten in Inventory or mid-battle.
 */
export const FOOD_CATALOG: readonly FoodItemDef[] = [
  {
    id: 'amber_jerky',
    name: 'Amber Root Jerky',
    healHp: 18,
    price: 15,
    minAreaTier: 1,
    description: 'Cured Terresla tuber strips. Compact emergency trail ration.',
  },
  {
    id: 'spiced_broth',
    name: 'Spiced Grain Broth',
    healHp: 36,
    price: 30,
    minAreaTier: 1,
    description: 'Warm Breadbasket millet broth with salt-cured olive greens.',
  },
  {
    id: 'basin_skewer',
    name: 'Basin Kelp & Skewer',
    healHp: 60,
    price: 52,
    minAreaTier: 3,
    description: 'High-protein Sumpwell basin skewer. Restores heavy combat fatigue.',
  },
  {
    id: 'kiln_stew',
    name: 'Kiln-Roasted Terresla Stew',
    healHp: 95,
    price: 85,
    minAreaTier: 6,
    description: 'Dense Cinderstep thermal-ration stew packed for deep karst runs.',
  },
];

export function getFoodItemById(foodId: string): FoodItemDef | undefined {
  return FOOD_CATALOG.find((item) => item.id === foodId);
}

const MAP_AREA_MOB_LEVEL: Record<string, number> = {
  // Tier 1: Safe home region (mobs Lv 1-2)
  village_charterdown: 1,
  village_breadbasket: 1,
  int_player_quarters: 1,
  int_vance_office: 1,
  int_longevity_clinic: 1,
  test_courtyard: 1,

  // Tier 2-3: Locksmouth & Stratoa foothills (mobs Lv 2-4)
  village_locksmouth: 2,
  int_locksmouth_fab: 2,
  stratoa: 3,

  // Tier 4-5: Tollgate, Sumpwell & Weir's Edge (mobs Lv 4-6)
  village_weirs_edge: 5,
  int_weirs_tavern: 5,
  int_the_blind_cottage: 4,
  aquatis: 5,

  // Tier 6-8: The Flank, Cinderstep & Magmasa (mobs Lv 6-8)
  int_zero_sum_cottage: 6,
  int_cinderstep_forge: 7,
  magmasa: 7,

  // Tier 9-10: Karstwatch, Quartis Depths & Dead Drop (mobs Lv 8-10)
  int_karstwatch_lab: 9,
  quartis: 9,
  dead_drop: 10,
};

const THEME_AREA_MOB_LEVEL: Record<RegionTheme, number> = {
  test_courtyard: 1,
  terresla_overworld: 2,
  terresla_grassland: 1,
  terresla_village: 2,
  interior: 2,
  terresla_forest: 2,
  stratoa: 3,
  terresla_badlands: 4,
  terresla_wetland: 5,
  aquatis: 5,
  terresla_mountain: 6,
  terresla_volcanic: 7,
  magmasa: 7,
  terresla_karst: 9,
  quartis: 9,
  dead_drop: 10,
};

/**
 * Estimates the surrounding mob difficulty tier (1..10) for a map so Refuel/Bunk stay
 * pricing and Field Kitchen stock scale naturally with regional danger.
 */
export function getAreaMobLevel(
  mapDef: Pick<MapDefinition, 'id' | 'theme'>,
  enemies: readonly Pick<EnemyEntity, 'maxHp' | 'attack' | 'isMiniBoss'>[] = [],
): number {
  let baseTier = MAP_AREA_MOB_LEVEL[mapDef.id];
  if (baseTier === undefined) {
    baseTier = THEME_AREA_MOB_LEVEL[mapDef.theme ?? 'terresla_overworld'] ?? 2;
  }

  // If live regular enemies exist on this map (e.g. rough frontier outposts), scale up if they are tougher
  const regularEnemies = enemies.filter((e) => !e.isMiniBoss);
  if (regularEnemies.length > 0) {
    const avgPower =
      regularEnemies.reduce((sum, e) => sum + e.attack * 2.2 + e.maxHp * 0.25, 0) /
      regularEnemies.length;
    const derivedLevel = Math.max(1, Math.min(10, Math.round((avgPower - 10) / 3.8)));
    return Math.max(baseTier, derivedLevel);
  }

  return baseTier;
}

/**
 * Calculates the Gold (Ledger Scrip) cost to rest & refuel (100% HP + 100% Nanite Fuel)
 * at a Refuel Station. Scales directly with the level of mobs around the area:
 * Lv 1 -> 12 G, Lv 2 -> 24 G, Lv 4 -> 48 G, Lv 5 -> 60 G, Lv 7 -> 84 G, Lv 9 -> 108 G.
 */
export function getRefuelStayCost(
  mapDef: Pick<MapDefinition, 'id' | 'theme'>,
  enemies: readonly Pick<EnemyEntity, 'maxHp' | 'attack' | 'isMiniBoss'>[] = [],
): number {
  const areaMobLevel = getAreaMobLevel(mapDef, enemies);
  return areaMobLevel * 12;
}

/**
 * High-voltage Magnetic Railgun power unit recharge cost (intentionally expensive!).
 * Scales from 180 G in early hubs up to 270 G in deep frontier outposts.
 */
export function getRailgunRechargeCost(
  mapDef: Pick<MapDefinition, 'id' | 'theme'>,
  enemies: readonly Pick<EnemyEntity, 'maxHp' | 'attack' | 'isMiniBoss'>[] = [],
): number {
  const areaMobLevel = getAreaMobLevel(mapDef, enemies);
  return 170 + areaMobLevel * 10;
}

/**
 * Returns the Field Kitchen dishes stocked for a given area danger tier.
 */
export function getKitchenMenuForArea(areaMobLevel: number): FoodItemDef[] {
  return FOOD_CATALOG.filter((item) => item.minAreaTier <= areaMobLevel);
}
