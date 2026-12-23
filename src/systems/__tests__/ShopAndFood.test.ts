import { describe, expect, it } from 'vitest';
import {
  getAreaMobLevel,
  getKitchenMenuForArea,
  getRefuelStayCost,
} from '../../config/shops.ts';
import {
  buyFoodItem,
  createInitialPlayerState,
  eatBestFoodInBattle,
  eatFoodItem,
  getTotalFoodCount,
  payForRefuelStay,
  restInHomeBed,
} from '../Progression.ts';
import { createMapById } from '../../world/WorldRegistry.ts';

describe('Field Kitchen Shop, Carryable Food & Area-Scaled Refuel Stations', () => {
  it('requires gold to buy food rations, stores them in inventory, and lets the player eat in battle', () => {
    const p = createInitialPlayerState('male');
    p.gold = 20;

    // Cannot buy 30 G Spiced Grain Broth with only 20 G
    const failBuy = buyFoodItem(p, 'spiced_broth');
    expect(failBuy).toEqual({ ok: false, reason: 'insufficient_gold', requiredGold: 30 });
    expect(p.gold).toBe(20);

    // Can buy 15 G Amber Root Jerky -> leaves 5 G and 1 carried ration
    const buyJerky = buyFoodItem(p, 'amber_jerky');
    expect(buyJerky.ok).toBe(true);
    expect(p.gold).toBe(5);
    expect(p.foodInventory.amber_jerky).toBe(1);
    expect(getTotalFoodCount(p)).toBe(1);

    // Cannot eat at full HP
    expect(eatFoodItem(p, 'amber_jerky')).toEqual({ ok: false, reason: 'full_hp' });

    // Take damage in battle and eat ration -> heals up to +18 HP and consumes ration
    p.stats.hp = 10;
    const ate = eatBestFoodInBattle(p);
    expect(ate.ok).toBe(true);
    if (ate.ok) {
      expect(ate.healedAmount).toBe(18);
      expect(ate.remainingQty).toBe(0);
    }
    expect(p.stats.hp).toBe(28);
    expect(getTotalFoodCount(p)).toBe(0);
  });

  it('scales Refuel Station stay pricing upward with the level of mobs around the area', () => {
    const charterdown = createMapById('village_charterdown');
    const locksmouth = createMapById('village_locksmouth');
    const weirsEdge = createMapById('village_weirs_edge');
    const cinderstepInterior = createMapById('int_cinderstep_forge');
    const karstwatchLab = createMapById('int_karstwatch_lab');

    const costCharterdown = getRefuelStayCost(charterdown);
    const costLocksmouth = getRefuelStayCost(locksmouth);
    const costWeirsEdge = getRefuelStayCost(weirsEdge);
    const costCinderstep = getRefuelStayCost(cinderstepInterior);
    const costKarstwatch = getRefuelStayCost(karstwatchLab);

    expect(costCharterdown).toBeLessThan(costLocksmouth);
    expect(costLocksmouth).toBeLessThan(costWeirsEdge);
    expect(costWeirsEdge).toBeLessThan(costCinderstep);
    expect(costCinderstep).toBeLessThan(costKarstwatch);

    // Higher-tier areas also stock stronger Field Kitchen dishes
    expect(getKitchenMenuForArea(getAreaMobLevel(charterdown)).length).toBeLessThan(
      getKitchenMenuForArea(getAreaMobLevel(karstwatchLab)).length,
    );

    // Live high-level mobs in a rough area increase the local stay price
    const weakCost = getRefuelStayCost({ id: 'ow_test', theme: 'terresla_grassland' }, [
      { maxHp: 18, attack: 5 },
    ]);
    const strongCost = getRefuelStayCost({ id: 'ow_test', theme: 'terresla_grassland' }, [
      { maxHp: 80, attack: 16 },
    ]);
    expect(strongCost).toBeGreaterThan(weakCost);
  });

  it('charges gold for staying at a Refuel Station and restores both HP and Nanite Fuel to 100%', () => {
    const p = createInitialPlayerState('female');
    p.stats.hp = 12;
    p.naniteFuel = 20;
    p.gold = 20;

    // Cannot afford a 36 G stay
    expect(payForRefuelStay(p, 36)).toEqual({
      ok: false,
      reason: 'insufficient_gold',
      requiredGold: 36,
    });
    expect(p.stats.hp).toBe(12);
    expect(p.naniteFuel).toBe(20);

    // Earn gold and pay for stay
    p.gold = 50;
    const stayed = payForRefuelStay(p, 36);
    expect(stayed.ok).toBe(true);
    expect(p.gold).toBe(14);
    expect(p.stats.hp).toBe(p.stats.maxHp);
    expect(p.naniteFuel).toBe(100);

    // Refuses to double-charge if already at 100% HP and 100% Fuel
    expect(payForRefuelStay(p, 36)).toEqual({ ok: false, reason: 'already_full' });
    expect(p.gold).toBe(14);
  });

  it('lets the player rest in their own bed for free, restoring HP without restoring nanites or railgun charge', () => {
    const quarters = createMapById('int_player_quarters');
    const bed = (quarters.npcs ?? []).find((n) => n.id === 'int_quarters_cot');
    expect(bed?.role).toBe('home_bed');

    const p = createInitialPlayerState('male');
    p.stats.hp = 9;
    p.naniteFuel = 24;
    p.railgunCharge = 50;
    p.gold = 0;

    const rested = restInHomeBed(p);
    expect(rested).toEqual({ ok: true, hpRestored: p.stats.maxHp - 9 });
    expect(p.stats.hp).toBe(p.stats.maxHp);
    expect(p.naniteFuel).toBe(24);
    expect(p.railgunCharge).toBe(50);
    expect(p.gold).toBe(0);

    // Already at full HP -> no-op
    expect(restInHomeBed(p)).toEqual({ ok: false, reason: 'already_full' });
  });
});
