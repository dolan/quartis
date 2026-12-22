import { describe, expect, it } from 'vitest';
import {
  addDungeonKey,
  awardXp,
  createInitialDungeonState,
  createInitialPlayerState,
  equipItem,
  getEffectiveAttack,
  rollEnemyDrops,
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
});
