import { DEFAULT_DROP_TABLE, type DropTableConfig } from '../config/game.ts';
import { MATTER_PRINTER_RECIPES, type MatterPrinterRecipe } from '../config/recipes.ts';
import { getFoodItemById, type FoodItemDef } from '../config/shops.ts';
import type { DropEntity } from '../types/entities.ts';
import type {
  DungeonLocalState,
  DungeonProgress,
  EquipmentItem,
  PlayerState,
} from '../types/state.ts';
import type { BountyQuestDef, Elevation } from '../types/world.ts';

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
 * Level 3 Particle Beam weapon hidden in Stratoa: Ordnance Annex behind Voss's gate.
 * Consumes pressurized nanite fuel per collimated shot (INV-PHYS-02).
 * Pierces Passivated Ceramic-Laminate armor (Aquatis Mini-Boss Vane).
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
  description:
    'Level 3 collimated particle beam carbine. Consumes 8% nanite fuel per shot; burns through ceramic-laminate rigs.',
};

/**
 * Level 5 Cryo-Cooled Melee Cleaver hidden in Aquatis: Sunken Cold-Sink Vault behind Vane's gate.
 * Triggers thermal-shock spallation against Superheated Basalt-Slag armor (Magmasa Mini-Boss Korv).
 */
export const BASIN_QUENCH_CLEAVER: EquipmentItem = {
  id: 'basin_quench_cleaver',
  name: 'Basin-Quench Cleaver',
  slot: 'weapon',
  weaponKind: 'melee',
  minLevel: 5,
  attackBonus: 12,
  defenseBonus: 0,
  description:
    'Level 5 cryo-coolant channel blade. Zero fuel draw; induces thermal-shock spallation in superheated slag plating.',
};

/**
 * Level 7 Magnetic Slug Railgun hidden in Magmasa: Slag-Forge Annex behind Korv's gate.
 * Draws 25% of its expensive high-voltage capacitor cell per hypersonic slug.
 * Shatters Laminated Raw Quartis armor along its cleavage planes (Quartis Depths Mini-Boss Sael).
 */
export const MAGNETIC_SLUG_RAILGUN: EquipmentItem = {
  id: 'magnetic_slug_railgun',
  name: 'Kiln-Forged Magnetic Railgun',
  slot: 'weapon',
  weaponKind: 'railgun',
  railgunChargeCost: 25,
  minLevel: 7,
  attackBonus: 18,
  defenseBonus: 0,
  description:
    'Level 7 electromagnetic slug launcher. Consumes 25% expensive capacitor charge per shot; shatters laminated Quartis armor.',
};

/**
 * Level 9 Diamagnetically Tuned Melee Blade hidden in Quartis: Crystal Seam Vault behind Sael's gate.
 * Cuts cleanly through portable Flux-Slip Deflector Rigs (Dead Drop Mini-Boss Halvek).
 */
export const ANNEALED_QUARTIS_EDGE: EquipmentItem = {
  id: 'annealed_quartis_edge',
  name: 'Annealed Quartis Edge',
  slot: 'weapon',
  weaponKind: 'melee',
  minLevel: 9,
  attackBonus: 22,
  defenseBonus: 0,
  description:
    'Level 9 annealed Quartis resonance blade. Zero fuel draw; bypasses high-gradient flux-slip deflector rigs.',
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
    railgunCharge: 100,
    worldFlags: [],
    enemyKills: {},
    surveyTowersPinged: [],
    completedQuests: [],
  };
}

/**
 * Logarithmic level progression curve (exponential XP-per-level):
 * Lv 1->2: 60, Lv 2->3: 105, Lv 3->4: 184;
 * Starting at Level 4 (Lv 4->5), the curve doubles and continues at 1.75× per level:
 * Lv 4->5: 643, Lv 5->6: 1125, Lv 6->7: 1970, Lv 7->8: 3447, Lv 8->9: 6033, Lv 9->10: 10558 (~24,125 cumulative).
 * Encourages broad overworld exploration and dungeon runs rather than quick grinding.
 */
export function xpForLevel(targetLevel: number): number {
  if (targetLevel <= 1) return 0;
  const base = targetLevel >= 5 ? 120 : 60;
  return Math.round(base * Math.pow(1.75, targetLevel - 2));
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

/**
 * Flips a toggleable combination switch ON or OFF in `DungeonProgress.triggeredSwitches`.
 * Returns `true` if the switch is now ON, `false` if now OFF.
 */
export function toggleDungeonSwitch(
  dungeonState: DungeonLocalState,
  dungeonId: string,
  switchId: string,
): boolean {
  const progress = ensureDungeonProgress(dungeonState, dungeonId);
  const idx = progress.triggeredSwitches.indexOf(switchId);
  if (idx >= 0) {
    progress.triggeredSwitches.splice(idx, 1);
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

  // Never print a Railgun Capacitor Cell unless the player owns a railgun AND its cell is actually depleted
  if (recipe.refillsRailgunCharge) {
    const ownsRailgun = player.ownedWeapons.some((w) => w.weaponKind === 'railgun');
    if (!ownsRailgun || player.railgunCharge >= 100) {
      return false;
    }
  }

  // Zero-softlock guard: consumables may never consume limited salvage still needed by unprinted permanent unlocks
  let reservedForPermanent = 0;
  if (!recipe.isPermanentUnlock) {
    for (const r of MATTER_PRINTER_RECIPES) {
      if (
        r.isPermanentUnlock &&
        r.salvageId === recipe.salvageId &&
        !player.keyTools.includes(r.id)
      ) {
        reservedForPermanent += r.salvageAmount;
      }
    }
  }

  const availableSalvage = (player.salvage[recipe.salvageId] ?? 0) - reservedForPermanent;
  const hasSalvage = availableSalvage >= recipe.salvageAmount;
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
  } else if (recipe.refillsRailgunCharge) {
    player.railgunCharge = 100;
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

export type HomeBedRestResult =
  | { ok: true; hpRestored: number }
  | { ok: false; reason: 'already_full' };

/**
 * Free rest in the player's own bed (`int_player_quarters`): restores HP to 100%
 * for 0 G, without refilling pressurized nanite canisters or Railgun capacitor charge.
 */
export function restInHomeBed(player: PlayerState): HomeBedRestResult {
  const missing = Math.max(0, player.stats.maxHp - player.stats.hp);
  if (missing <= 0) {
    return { ok: false, reason: 'already_full' };
  }
  player.stats.hp = player.stats.maxHp;
  return { ok: true, hpRestored: missing };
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

export type RailgunRechargeResult =
  | { ok: true; cost: number; chargeRestored: number }
  | { ok: false; reason: 'insufficient_gold' | 'already_full'; requiredGold?: number };

/**
 * Pays a steep Ledger Scrip fee to recharge the Magnetic Railgun's high-voltage power unit to 100%.
 * Intentionally separate from cheap bunk/nanite refuels.
 */
export function payForRailgunRecharge(player: PlayerState, cost: number): RailgunRechargeResult {
  const missing = Math.max(0, 100 - player.railgunCharge);
  if (missing <= 0) {
    return { ok: false, reason: 'already_full' };
  }
  if (player.gold < cost) {
    return { ok: false, reason: 'insufficient_gold', requiredGold: cost };
  }
  player.gold -= cost;
  player.railgunCharge = 100;
  return { ok: true, cost, chargeRestored: missing };
}

export type OrbSynthesisResult =
  | { ok: true; meteorsSpent: number; nanitesSpent: number; totalOrbs: number }
  | { ok: false; reason: 'insufficient_meteors' | 'insufficient_nanites'; needed: number };

/**
 * Orb Factory synthesis (only 2 factories in Terresla, on opposite sides of the continent):
 * Compresses 5 Meteors + 15% pressurized nanite fuel into 1 Astral Orb.
 */
export function synthesizeAstralOrb(player: PlayerState): OrbSynthesisResult {
  const meteorCost = 5;
  const naniteCost = 15;
  if (player.rareDrops.meteors < meteorCost) {
    return { ok: false, reason: 'insufficient_meteors', needed: meteorCost };
  }
  if (player.naniteFuel < naniteCost) {
    return { ok: false, reason: 'insufficient_nanites', needed: naniteCost };
  }
  player.rareDrops.meteors -= meteorCost;
  player.naniteFuel = Math.max(0, player.naniteFuel - naniteCost);
  player.rareDrops.astralOrbs += 1;
  return {
    ok: true,
    meteorsSpent: meteorCost,
    nanitesSpent: naniteCost,
    totalOrbs: player.rareDrops.astralOrbs,
  };
}

export type WorldRepairResult =
  | { ok: true; flagId: string }
  | {
      ok: false;
      reason: 'already_done' | 'insufficient_nanites' | 'insufficient_orbs' | 'insufficient_meteors';
      needed?: number;
    };

/**
 * Repairs world infrastructure (ferry boat, river docks, railroad segments, Matter Printer vats)
 * using nanites, Astral Orbs, and/or Meteors, recording the permanent flag in `worldFlags`.
 */
export function tryWorldRepair(
  player: PlayerState,
  flagId: string,
  costs: { nanites?: number; orbs?: number; meteors?: number },
): WorldRepairResult {
  if (player.worldFlags.includes(flagId)) {
    return { ok: false, reason: 'already_done' };
  }
  const naniteCost = costs.nanites ?? 0;
  const orbCost = costs.orbs ?? 0;
  const meteorCost = costs.meteors ?? 0;
  if (player.naniteFuel < naniteCost) {
    return { ok: false, reason: 'insufficient_nanites', needed: naniteCost };
  }
  if (player.rareDrops.astralOrbs < orbCost) {
    return { ok: false, reason: 'insufficient_orbs', needed: orbCost };
  }
  if (player.rareDrops.meteors < meteorCost) {
    return { ok: false, reason: 'insufficient_meteors', needed: meteorCost };
  }
  player.naniteFuel = Math.max(0, player.naniteFuel - naniteCost);
  player.rareDrops.astralOrbs -= orbCost;
  player.rareDrops.meteors -= meteorCost;
  player.worldFlags.push(flagId);
  return { ok: true, flagId };
}

export function recordEnemyKill(player: PlayerState, archetype: string): number {
  const next = (player.enemyKills[archetype] ?? 0) + 1;
  player.enemyKills[archetype] = next;
  return next;
}

export type BountyClaimResult =
  | { ok: true; rewardOrbs: number; rewardMeteors: number; rewardGold: number }
  | { ok: false; reason: 'already_completed' | 'incomplete'; currentKills: number; targetCount: number };

export function tryClaimBountyQuest(
  player: PlayerState,
  bounty: BountyQuestDef,
): BountyClaimResult {
  const currentKills = player.enemyKills[bounty.targetArchetype] ?? 0;
  if (player.completedQuests.includes(bounty.id)) {
    return { ok: false, reason: 'already_completed', currentKills, targetCount: bounty.targetCount };
  }
  if (currentKills < bounty.targetCount) {
    return { ok: false, reason: 'incomplete', currentKills, targetCount: bounty.targetCount };
  }
  player.completedQuests.push(bounty.id);
  player.rareDrops.astralOrbs += bounty.rewardOrbs;
  player.rareDrops.meteors += bounty.rewardMeteors;
  player.gold += bounty.rewardGold;
  return {
    ok: true,
    rewardOrbs: bounty.rewardOrbs,
    rewardMeteors: bounty.rewardMeteors,
    rewardGold: bounty.rewardGold,
  };
}
