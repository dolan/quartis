import { describe, expect, it } from 'vitest';
import { BOLIDE_SCAR_DROP_TABLE, DEFAULT_DROP_TABLE } from '../../config/game.ts';
import { ExplorationTracker } from '../Exploration.ts';
import {
  createInitialPlayerState,
  recordEnemyKill,
  synthesizeAstralOrb,
  tryClaimBountyQuest,
  tryWorldRepair,
} from '../Progression.ts';
import { createMapById, WORLD_MAPS } from '../../world/WorldRegistry.ts';

describe('Terresla World & Economy Expansion (Modules A–H)', () => {
  it('rebalances global drop rates and configures high-yield Meteor drops in The Bolide Scar [A0]', () => {
    expect(DEFAULT_DROP_TABLE.meteorChance).toBeLessThanOrEqual(0.03);
    expect(DEFAULT_DROP_TABLE.astralOrbChance).toBeLessThanOrEqual(0.005);
    expect(BOLIDE_SCAR_DROP_TABLE.meteorChance).toBeGreaterThanOrEqual(0.4);

    const bolide = createMapById('ow_A0');
    expect(bolide.dropTableOverride).toBe('bolide_scar');
    expect(bolide.enemySpawns.some((e) => e.isFlying && e.archetype === 'amber_wing')).toBe(true);
  });

  it('places exactly 2 Orb Factories on opposite sides of Terresla and synthesizes 5 Meteors -> 1 Astral Orb', () => {
    const orbFactories: string[] = [];
    for (const entry of WORLD_MAPS) {
      const def = entry.create();
      if ((def.npcs ?? []).some((n) => n.role === 'orb_factory')) {
        orbFactories.push(def.id);
      }
    }
    expect(orbFactories.sort()).toEqual(['village_breadbasket', 'village_weirs_edge']);

    const p = createInitialPlayerState('female');
    p.rareDrops.meteors = 4;
    p.naniteFuel = 50;
    expect(synthesizeAstralOrb(p)).toEqual({
      ok: false,
      reason: 'insufficient_meteors',
      needed: 5,
    });

    p.rareDrops.meteors = 5;
    const ok = synthesizeAstralOrb(p);
    expect(ok).toEqual({ ok: true, meteorsSpent: 5, nanitesSpent: 15, totalOrbs: 1 });
    expect(p.rareDrops.meteors).toBe(0);
    expect(p.rareDrops.astralOrbs).toBe(1);
    expect(p.naniteFuel).toBe(35);
  });

  it('tracks enemy kills and awards Astral Orbs on NPC bounty completion', () => {
    const p = createInitialPlayerState('male');
    const charterdown = createMapById('village_charterdown');
    const bountyNpc = (charterdown.npcs ?? []).find((n) => n.role === 'bounty_giver');
    expect(bountyNpc?.bountyQuest).toBeDefined();

    for (let i = 0; i < 19; i++) {
      recordEnemyKill(p, 'stalker');
    }
    expect(tryClaimBountyQuest(p, bountyNpc!.bountyQuest!).ok).toBe(false);

    recordEnemyKill(p, 'stalker');
    const claimed = tryClaimBountyQuest(p, bountyNpc!.bountyQuest!);
    expect(claimed).toEqual({ ok: true, rewardOrbs: 1, rewardMeteors: 0, rewardGold: 100 });
    expect(p.rareDrops.astralOrbs).toBe(1);
    expect(p.gold).toBe(100);
    expect(tryClaimBountyQuest(p, bountyNpc!.bountyQuest!).ok).toBe(false);
  });

  it('validates curving river docks, railroad segments, Breadbasket farm, 6 Survey Towers, Sniper Nests, and raised bosses', () => {
    // Boat & dock repair
    const p = createInitialPlayerState('male');
    p.naniteFuel = 80;
    p.rareDrops.astralOrbs = 1;
    expect(tryWorldRepair(p, 'boat_repaired', { nanites: 60, orbs: 1 })).toEqual({
      ok: true,
      flagId: 'boat_repaired',
    });
    expect(p.worldFlags).toContain('boat_repaired');

    // Curving river docks in [D4] & [E5]
    expect((createMapById('ow_D4').npcs ?? []).some((n) => n.role === 'boat_dock' && n.dockId === 'west')).toBe(true);
    expect((createMapById('ow_D4').npcs ?? []).some((n) => n.role === 'boat_dock' && n.dockId === 'east')).toBe(true);
    expect((createMapById('ow_E5').npcs ?? []).some((n) => n.role === 'boat_dock' && n.dockId === 'south')).toBe(true);

    // Railroad depots & 3 repairable segments
    expect((createMapById('ow_B1').npcs ?? []).some((n) => n.role === 'rail_crew')).toBe(true);
    expect((createMapById('ow_A5').npcs ?? []).some((n) => n.role === 'rail_crew')).toBe(true);
    expect((createMapById('ow_B2').npcs ?? []).some((n) => n.railSegmentId === 'rail_seg_1')).toBe(true);
    expect((createMapById('ow_B4').npcs ?? []).some((n) => n.railSegmentId === 'rail_seg_2')).toBe(true);
    expect((createMapById('ow_B5').npcs ?? []).some((n) => n.railSegmentId === 'rail_seg_3')).toBe(true);

    // 6 Colonial Survey Towers + full sector reveal helper
    let towerCount = 0;
    for (const entry of WORLD_MAPS) {
      if (entry.category !== 'overworld') continue;
      const def = entry.create();
      towerCount += (def.npcs ?? []).filter((n) => n.role === 'survey_tower').length;
    }
    expect(towerCount).toBe(6);

    const tracker = new ExplorationTracker();
    tracker.revealEntireMap('ow_C5', 40, 28);
    expect(tracker.getExploredPercentage('ow_C5')).toBe(100);

    // Breadbasket Grazer Farm + Sniper Nest flying Magneto-Skimmers + Raised Main Bosses
    expect((createMapById('ow_E1').npcs ?? []).some((n) => n.role === 'grazer_animal')).toBe(true);
    expect(createMapById('ow_E4').enemySpawns.some((e) => e.isFlying && e.archetype === 'magneto_skimmer')).toBe(true);
    expect(createMapById('dead_drop').enemySpawns.find((e) => e.id === 'dd_boss_warlord')?.isMainBoss).toBe(true);
    expect(createMapById('dead_drop').enemySpawns.find((e) => e.id === 'dd_boss_warlord')?.hp).toBeGreaterThanOrEqual(250);
  });
});
