import { DEFAULT_DROP_TABLE, type DropTableConfig } from '../config/game.ts';
import type { MatterPrinterRecipe } from '../config/recipes.ts';
import { getFoodItemById, type FoodItemDef } from '../config/shops.ts';
import type { DropEntity } from '../types/entities.ts';
import type {
  DungeonLocalState,
  DungeonProgress,
  EquipmentItem,
  PlayerState,
} from '../types/state.ts';
import type { Elevation } from '../types/world.ts';

let nextDropId = 1;

export const STARTER_UTILITY_BLADE: EquipmentItem = {
  id: 'colonial_utility_blade',
  name: 'Colonial Utility Blade',
  slot: 'weapon',
  weaponKind: 'melee',
  minLevel: 1,
  attackBonus: 0,
  defenseBonus: 0,
  description: 'Standard Charterdown basalt-cleaving utility blade. Zero fuel draw.',
};

/**
 * Level 3 Particle Beam weapon dropped by the Stratoa Mini-Boss Syndicate Soldier.
 * Consumes pressurized nanite fuel per collimated shot (INV-PHYS-02).
 */
export const SYNDICATE_PARTICLE_BEAM: EquipmentItem = {
  id: 'syndicate_particle_beam',
  name: 'Syndicate Particle Lance',
  slot: 'weapon',
  weaponKind: 'particle_beam',
  naniteCost: 8,
  minLevel: 3,
  attackBonus: 8,
  defenseBonus: 0,
  description: 'Level 3 collimated particle beam carbine. Consumes 8% nanite fuel per discharge.',
};

export function createInitialPlayerState(avatar: 'male' | 'female' = 'male'): PlayerState {
  // Identical base stats regardless of avatar choice
  return {
    avatar,
    level: 1,
    xp: 0,
    xpToNext: xpForLevel(2),
    rebirthCount: 0,
    stats: {
      maxHp: 30,
      hp: 30,
      attack: 7,
      defense: 2,
      speed: 122,
    },
    gold: 0,
    rareDrops: {
      meteors: 0,
      astralOrbs: 0,
    },
    equipment: {
      weapon: STARTER_UTILITY_BLADE,
      armor: null,
    },
    ownedWeapons: [STARTER_UTILITY_BLADE],
    ownedArmor: [],
    keyTools: [],
    readLoreIds: [],
    sunStoneFragments: 0,
    salvage: {},
    foodInventory: {},
    naniteFuel: 50,
  };
}

export function xpForLevel(targetLevel: number): number {
  return Math.round(35 * Math.pow(targetLevel - 1, 1.35));
}

export function getEffectiveAttack(player: PlayerState): number {
  return (
    player.stats.attack +
    (player.equipment.weapon?.attackBonus ?? 0) +
    (player.equipment.armor?.attackBonus ?? 0)
  );
}

export function getEffectiveDefense(player: PlayerState): number {
  return (
    player.stats.defense +
    (player.equipment.weapon?.defenseBonus ?? 0) +
    (player.equipment.armor?.defenseBonus ?? 0)
  );
}

export function canEquipItem(player: PlayerState, item: EquipmentItem): boolean {
  return player.level >= item.minLevel;
}

export function addOwnedEquipment(player: PlayerState, item: EquipmentItem): boolean {
  const list = item.slot === 'weapon' ? player.ownedWeapons : player.ownedArmor;
  if (list.some((existing) => existing.id === item.id)) {
    return false;
  }
  list.push(item);
  return true;
}

export function equipItem(player: PlayerState, item: EquipmentItem): boolean {
  addOwnedEquipment(player, item);
  if (!canEquipItem(player, item)) {
    return false;
  }
  player.equipment[item.slot] = item;
  return true;
}

export type EquipSelectResult =
  | { ok: true; item: EquipmentItem }
  | { ok: false; reason: 'not_owned' | 'level_too_low'; requiredLevel?: number };

/**
 * Selects an active weapon from the player's permanently owned weapon inventory.
 */
export function selectOwnedWeapon(player: PlayerState, weaponId: string): EquipSelectResult {
  const item = player.ownedWeapons.find((w) => w.id === weaponId);
  if (!item) {
    return { ok: false, reason: 'not_owned' };
  }
  if (!canEquipItem(player, item)) {
    return { ok: false, reason: 'level_too_low', requiredLevel: item.minLevel };
  }
  player.equipment.weapon = item;
  return { ok: true, item };
}

export interface XpGainResult {
  leveledUp: boolean;
  levelsGained: number;
  newLevel: number;
}

export function awardXp(player: PlayerState, amount: number): XpGainResult {
  if (amount <= 0) {
    return { leveledUp: false, levelsGained: 0, newLevel: player.level };
  }

  player.xp += amount;
  let levelsGained = 0;

  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    levelsGained += 1;
    player.xpToNext = xpForLevel(player.level + 1);

    // Meaningful ARPG stat growth per level
    player.stats.maxHp += 6;
    player.stats.hp = player.stats.maxHp; // Full heal on level-up
    player.stats.attack += 2;
    player.stats.defense += 1;
    player.stats.speed = Math.min(165, player.stats.speed + 2);
  }

  return {
    leveledUp: levelsGained > 0,
    levelsGained,
    newLevel: player.level,
  };
}

export function ensureDungeonProgress(
  dungeonState: DungeonLocalState,
  dungeonId: string,
): DungeonProgress {
  if (!dungeonState[dungeonId]) {
    dungeonState[dungeonId] = {
      keysHeld: 0,
      openedDoors: [],
      triggeredSwitches: [],
      artifacts: [],
      miniBossDefeated: false,
      mainBossDefeated: false,
    };
  } else if (!dungeonState[dungeonId].artifacts) {
    dungeonState[dungeonId].artifacts = [];
  }
  return dungeonState[dungeonId];
}

export function createInitialDungeonState(dungeonId: string): DungeonLocalState {
  const state: DungeonLocalState = {};
  ensureDungeonProgress(state, dungeonId);
  return state;
}

/**
 * Zero-Softlock Rule: dungeon keys are stored strictly under `dungeonState[dungeonId].keysHeld`
 * and never enter general player inventory.
 */
export function addDungeonKey(dungeonState: DungeonLocalState, dungeonId: string): number {
  const progress = ensureDungeonProgress(dungeonState, dungeonId);
  progress.keysHeld += 1;
  return progress.keysHeld;
}

export type UnlockDoorResult = 'unlocked' | 'already_open' | 'no_key';

/**
 * Zero-Softlock Rule: a door inside `doorDungeonId` may ONLY consume a key from
 * `dungeonState[doorDungeonId].keysHeld`. Keys held for any other dungeon are ignored.
 */
export function tryUnlockDoor(
  dungeonState: DungeonLocalState,
  doorDungeonId: string,
  doorId: string,
): UnlockDoorResult {
  const progress = ensureDungeonProgress(dungeonState, doorDungeonId);
  if (progress.openedDoors.includes(doorId)) {
    return 'already_open';
  }
  if (progress.keysHeld <= 0) {
    return 'no_key';
  }
  progress.keysHeld -= 1;
  progress.openedDoors.push(doorId);
  return 'unlocked';
}

export function triggerDungeonSwitch(
  dungeonState: DungeonLocalState,
  dungeonId: string,
  switchId: string,
): boolean {
  const progress = ensureDungeonProgress(dungeonState, dungeonId);
  if (progress.triggeredSwitches.includes(switchId)) {
    return false;
  }
  progress.triggeredSwitches.push(switchId);
  return true;
}

export function awardDungeonArtifact(
  dungeonState: DungeonLocalState,
  dungeonId: string,
  artifactName: string,
  isMainBoss = false,
): boolean {
  const progress = ensureDungeonProgress(dungeonState, dungeonId);
  if (isMainBoss) {
    progress.mainBossDefeated = true;
  }
  if (!progress.artifacts) {
    progress.artifacts = [];
  }
  if (progress.artifacts.includes(artifactName)) {
    return false;
  }
  progress.artifacts.push(artifactName);
  return true;
}

export function addSalvage(player: PlayerState, salvageId: string, amount: number): number {
  player.salvage[salvageId] = (player.salvage[salvageId] ?? 0) + amount;
  return player.salvage[salvageId];
}

/**
 * Permanently archives a readable lore document (book, diary, note, field log) in PlayerState.
 * Informational NPCs must NEVER call this—they must be met in person.
 */
export function archiveReadableLore(player: PlayerState, loreId: string): boolean {
  if (player.readLoreIds.includes(loreId)) {
    return false;
  }
  player.readLoreIds.push(loreId);
  return true;
}

export function canPrintRecipe(player: PlayerState, recipe: MatterPrinterRecipe): boolean {
  if (recipe.isPermanentUnlock && player.keyTools.includes(recipe.id)) {
    return false;
  }
  const hasSalvage = (player.salvage[recipe.salvageId] ?? 0) >= recipe.salvageAmount;
  return (
    player.rareDrops.meteors >= recipe.meteors &&
    player.rareDrops.astralOrbs >= recipe.astralOrbs &&
    hasSalvage
  );
}

export function tryPrintRecipe(player: PlayerState, recipe: MatterPrinterRecipe): boolean {
  if (!canPrintRecipe(player, recipe)) return false;
  player.rareDrops.meteors -= recipe.meteors;
  player.rareDrops.astralOrbs -= recipe.astralOrbs;
  player.salvage[recipe.salvageId] -= recipe.salvageAmount;
  if (recipe.isPermanentUnlock) {
    player.keyTools.push(recipe.id);
  } else {
    player.naniteFuel = Math.min(100, player.naniteFuel + 40);
  }
  return true;
}

export function rollEnemyDrops(
  x: number,
  y: number,
  z: Elevation,
  table: DropTableConfig = DEFAULT_DROP_TABLE,
  rng: () => number = Math.random,
): DropEntity[] {
  const drops: DropEntity[] = [];

  const scatter = (index: number): { ox: number; oy: number } => {
    if (index === 0) return { ox: 0, oy: 0 };
    const angle = index * 2.2 + rng() * 0.5;
    const dist = 12 + index * 3;
    return { ox: Math.cos(angle) * dist, oy: Math.sin(angle) * dist };
  };

  if (rng() < table.goldChance) {
    const amount =
      table.goldMin + Math.floor(rng() * Math.max(1, table.goldMax - table.goldMin + 1));
    const { ox, oy } = scatter(drops.length);
    drops.push({
      id: `drop_${nextDropId++}`,
      kind: 'gold',
      x: x + ox,
      y: y + oy,
      z,
      amount,
      spawnAnimMs: 220,
      bobPhase: rng() * Math.PI * 2,
      collected: false,
    });
  }

  if (rng() < table.meteorChance) {
    const { ox, oy } = scatter(drops.length);
    drops.push({
      id: `drop_${nextDropId++}`,
      kind: 'meteor',
      x: x + ox,
      y: y + oy,
      z,
      amount: 1,
      spawnAnimMs: 280,
      bobPhase: rng() * Math.PI * 2,
      collected: false,
    });
  }

  if (rng() < table.astralOrbChance) {
    const { ox, oy } = scatter(drops.length);
    drops.push({
      id: `drop_${nextDropId++}`,
      kind: 'astralOrb',
      x: x + ox,
      y: y + oy,
      z,
      amount: 1,
      spawnAnimMs: 320,
      bobPhase: rng() * Math.PI * 2,
      collected: false,
    });
  }

  return drops;
}

export type BuyFoodResult =
  | { ok: true; item: FoodItemDef; cost: number; newQty: number }
  | { ok: false; reason: 'unknown_item' | 'insufficient_gold'; requiredGold?: number };

export function buyFoodItem(player: PlayerState, foodId: string, quantity = 1): BuyFoodResult {
  const item = getFoodItemById(foodId);
  if (!item || quantity <= 0) {
    return { ok: false, reason: 'unknown_item' };
  }
  const cost = item.price * quantity;
  if (player.gold < cost) {
    return { ok: false, reason: 'insufficient_gold', requiredGold: cost };
  }
  player.gold -= cost;
  const nextQty = (player.foodInventory[foodId] ?? 0) + quantity;
  player.foodInventory[foodId] = nextQty;
  return { ok: true, item, cost, newQty: nextQty };
}

export type EatFoodResult =
  | { ok: true; item: FoodItemDef; healedAmount: number; remainingQty: number }
  | { ok: false; reason: 'unknown_item' | 'not_owned' | 'full_hp' };

export function eatFoodItem(player: PlayerState, foodId: string): EatFoodResult {
  const item = getFoodItemById(foodId);
  if (!item) {
    return { ok: false, reason: 'unknown_item' };
  }
  const qty = player.foodInventory[foodId] ?? 0;
  if (qty <= 0) {
    return { ok: false, reason: 'not_owned' };
  }
  const missingHp = player.stats.maxHp - player.stats.hp;
  if (missingHp <= 0) {
    return { ok: false, reason: 'full_hp' };
  }
  const healedAmount = Math.min(missingHp, item.healHp);
  player.stats.hp += healedAmount;
  const remainingQty = qty - 1;
  if (remainingQty <= 0) {
    delete player.foodInventory[foodId];
  } else {
    player.foodInventory[foodId] = remainingQty;
  }
  return { ok: true, item, healedAmount, remainingQty };
}

/**
 * Picks the best carried food ration for quick-eating in battle (smallest dish that
 * fully tops up missing HP, or the strongest dish available if heavily wounded).
 */
export function eatBestFoodInBattle(player: PlayerState): EatFoodResult {
  const missingHp = player.stats.maxHp - player.stats.hp;
  if (missingHp <= 0) {
    return { ok: false, reason: 'full_hp' };
  }

  const ownedItems: FoodItemDef[] = [];
  for (const [id, qty] of Object.entries(player.foodInventory)) {
    if (qty > 0) {
      const def = getFoodItemById(id);
      if (def) ownedItems.push(def);
    }
  }
  if (ownedItems.length === 0) {
    return { ok: false, reason: 'not_owned' };
  }

  ownedItems.sort((a, b) => a.healHp - b.healHp);
  const chosen = ownedItems.find((item) => item.healHp >= missingHp) ?? ownedItems[ownedItems.length - 1];
  return eatFoodItem(player, chosen.id);
}

export function getTotalFoodCount(player: PlayerState): number {
  let total = 0;
  for (const qty of Object.values(player.foodInventory)) {
    if (qty > 0) total += qty;
  }
  return total;
}

export type RefuelStayResult =
  | { ok: true; cost: number; hpRestored: number; fuelRestored: number }
  | { ok: false; reason: 'insufficient_gold' | 'already_full'; requiredGold?: number };

/**
 * Pays Ledger Scrip (gold) to rest & refuel at a Refuel Station, restoring HP to 100%
 * and pressurized nanite fuel to 100%.
 */
export function payForRefuelStay(player: PlayerState, cost: number): RefuelStayResult {
  const hpMissing = Math.max(0, player.stats.maxHp - player.stats.hp);
  const fuelMissing = Math.max(0, 100 - player.naniteFuel);
  if (hpMissing <= 0 && fuelMissing <= 0) {
    return { ok: false, reason: 'already_full' };
  }
  if (player.gold < cost) {
    return { ok: false, reason: 'insufficient_gold', requiredGold: cost };
  }
  player.gold -= cost;
  player.stats.hp = player.stats.maxHp;
  player.naniteFuel = 100;
  return { ok: true, cost, hpRestored: hpMissing, fuelRestored: fuelMissing };
}
