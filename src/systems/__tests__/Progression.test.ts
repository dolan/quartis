import { describe, expect, it } from 'vitest';
import { getRecipesForVillage } from '../../config/recipes.ts';
import {
  addDungeonKey,
  addOwnedEquipment,
  awardXp,
  canPrintRecipe,
  createInitialDungeonState,
  createInitialPlayerState,
  equipItem,
  getEffectiveAttack,
  MAGNETIC_SLUG_RAILGUN,
  rollEnemyDrops,
  tryPrintRecipe,
  tryUnlockDoor,
} from '../Progression.ts';
import { BOOSTED_DROP_TABLE } from '../../config/game.ts';

describe('Progression & Anti-Softlock DungeonLocalState', () => {
  it('gives male and female avatars identical base stats', () => {
    const male = createInitialPlayerState('male');
    const female = createInitialPlayerState('female');
    expect(male.stats).toEqual(female.stats);
    expect(male.level).toBe(1);
    expect(female.level).toBe(1);
  });

  it('levels up on XP threshold, increases stats, and heals to full HP', () => {
    const player = createInitialPlayerState('female');
    player.stats.hp = 10;
    const baseAttack = player.stats.attack;
    const baseMaxHp = player.stats.maxHp;

    const result = awardXp(player, player.xpToNext + 5);
    expect(result.leveledUp).toBe(true);
    expect(result.newLevel).toBe(2);
    expect(player.xp).toBe(5);
    expect(player.stats.maxHp).toBeGreaterThan(baseMaxHp);
    expect(player.stats.hp).toBe(player.stats.maxHp);
    expect(player.stats.attack).toBeGreaterThan(baseAttack);
  });

  it('enforces level-gated equipment without gear upgrading', () => {
    const player = createInitialPlayerState('male');
    const highLevelSword = {
      id: 'sun_blade',
      name: 'Sun Blade',
      slot: 'weapon' as const,
      minLevel: 3,
      attackBonus: 10,
      defenseBonus: 0,
    };
    const starterSword = {
      id: 'quartz_blade',
      name: 'Quartz Blade',
      slot: 'weapon' as const,
      minLevel: 1,
      attackBonus: 4,
      defenseBonus: 0,
    };

    expect(equipItem(player, highLevelSword)).toBe(false);
    expect(player.equipment.weapon?.id).toBe('colonial_utility_blade');
    // Still stored in permanent ownedWeapons inventory until player reaches minLevel!
    expect(player.ownedWeapons.some((w) => w.id === 'sun_blade')).toBe(true);

    const baseAtk = getEffectiveAttack(player);
    expect(equipItem(player, starterSword)).toBe(true);
    expect(getEffectiveAttack(player)).toBe(baseAtk + 4);
  });

  it('enforces Zero-Softlock rule: keys are strictly scoped to their home dungeonId', () => {
    const dungeonState = createInitialDungeonState('test_dungeon_01');
    addDungeonKey(dungeonState, 'other_dungeon_99');

    // Key from another dungeon CANNOT unlock a door in test_dungeon_01
    expect(tryUnlockDoor(dungeonState, 'test_dungeon_01', 'vault_door_01')).toBe('no_key');
    expect(dungeonState['other_dungeon_99'].keysHeld).toBe(1);

    // Key from test_dungeon_01 unlocks vault_door_01 and consumes only test_dungeon_01 key
    addDungeonKey(dungeonState, 'test_dungeon_01');
    expect(tryUnlockDoor(dungeonState, 'test_dungeon_01', 'vault_door_01')).toBe('unlocked');
    expect(dungeonState['test_dungeon_01'].keysHeld).toBe(0);
    expect(dungeonState['test_dungeon_01'].openedDoors).toContain('vault_door_01');
    expect(dungeonState['other_dungeon_99'].keysHeld).toBe(1);

    // Re-checking already open door returns already_open without consuming another key
    expect(tryUnlockDoor(dungeonState, 'test_dungeon_01', 'vault_door_01')).toBe('already_open');
  });

  it('rolls Gold, Meteor, and Astral Orb drops according to drop table probabilities', () => {
    const alwaysRollLow = () => 0.01;
    const drops = rollEnemyDrops(100, 100, 1, BOOSTED_DROP_TABLE, alwaysRollLow);
    const kinds = drops.map((d) => d.kind);
    expect(kinds).toContain('gold');
    expect(kinds).toContain('meteor');
    expect(kinds).toContain('astralOrb');
    expect(drops.every((d) => d.z === 1)).toBe(true);
  });

  it('never lets Railgun Capacitor Cell consume Magmasa Vent Cores needed for permanent unlocks or when full/unowned', () => {
    const p = createInitialPlayerState('male');
    const cinderstepRecipes = getRecipesForVillage('cinderstep');
    const hysteresis = cinderstepRecipes.find((r) => r.id === 'hysteresis_reset_frame')!;
    const heatSink = cinderstepRecipes.find((r) => r.id === 'annealed_heat_sink_liner')!;
    const capCell = cinderstepRecipes.find((r) => r.id === 'railgun_capacitor_cell')!;

    // Player brings both Magmasa Vent Cores + 3 Meteors, 0 Orbs (not yet enough Orbs for Hysteresis-Reset Frame)
    p.salvage.magmasa_vent_core = 2;
    p.rareDrops.meteors = 3;
    p.rareDrops.astralOrbs = 0;

    // 1. Even with a depleted railgun, capCell cannot print while permanent unlocks still need those 2 cores
    addOwnedEquipment(p, MAGNETIC_SLUG_RAILGUN);
    p.railgunCharge = 50;
    expect(canPrintRecipe(p, capCell)).toBe(false);

    // 2. Annealed Heat-Sink Liner (permanent) prints cleanly using 1st core
    expect(tryPrintRecipe(p, heatSink)).toBe(true);
    expect(p.salvage.magmasa_vent_core).toBe(1);

    // 3. Remaining 1 Vent Core is still reserved for Hysteresis-Reset Frame -> capCell MUST NOT consume it!
    expect(canPrintRecipe(p, capCell)).toBe(false);
    expect(tryPrintRecipe(p, capCell)).toBe(false);
    expect(p.salvage.magmasa_vent_core).toBe(1);

    // 4. Once player brings 2 Astral Orbs, Hysteresis-Reset Frame prints using the preserved 2nd core
    p.rareDrops.astralOrbs = 2;
    expect(tryPrintRecipe(p, hysteresis)).toBe(true);
    expect(p.keyTools).toContain('hysteresis_reset_frame');
    expect(p.keyTools).toContain('annealed_heat_sink_liner');

    // 5. With both permanent unlocks owned and surplus core: capCell only prints if charge < 100
    p.salvage.magmasa_vent_core = 1;
    p.rareDrops.meteors = 1;
    p.railgunCharge = 100;
    expect(canPrintRecipe(p, capCell)).toBe(false);
    p.railgunCharge = 25;
    expect(canPrintRecipe(p, capCell)).toBe(true);
  });
});
