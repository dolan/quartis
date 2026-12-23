import { describe, expect, it } from 'vitest';
import {
  addOwnedEquipment,
  awardXp,
  createInitialDungeonState,
  createInitialPlayerState,
  selectOwnedWeapon,
  STARTER_UTILITY_BLADE,
  SYNDICATE_PARTICLE_BEAM,
} from '../Progression.ts';
import { COMBAT_CONFIG } from '../../config/game.ts';
import { fireParticleBeam, updatePlayerAttack, updateSpinCharge } from '../Combat.ts';
import { createIdleHop } from '../Physics.ts';
import type { EnemyEntity, PlayerEntity, ProjectileEntity } from '../../types/entities.ts';
import { createMapById } from '../../world/WorldRegistry.ts';
import { TileMap } from '../../world/TileMap.ts';

function makePlayerEntity(): PlayerEntity {
  return {
    x: 100,
    y: 100,
    vx: 0,
    vy: 0,
    z: 0,
    facing: 'right',
    radius: 9,
    hop: createIdleHop(),
    attack: {
      active: false,
      kind: 'slash',
      phase: 'idle',
      timerMs: 0,
      facing: 'right',
      hitEnemyIds: new Set(),
    },
    iFramesMs: 0,
    hitStunMs: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    boomerangCooldownMs: 0,
    beamCooldownMs: 0,
    spinChargeMs: 0,
    spinCooldownMs: 0,
    animTime: 0,
    moving: false,
  };
}

describe('Weapon Switching, Level 3 Particle Beam & Stratoa Mini-Boss', () => {
  it('allows switching active weapons from inventory and enforces Level 3 requirement on Particle Beam', () => {
    const state = createInitialPlayerState('female');
    addOwnedEquipment(state, SYNDICATE_PARTICLE_BEAM);

    // At Level 1, cannot equip Level 3 Particle Beam yet
    const blocked = selectOwnedWeapon(state, SYNDICATE_PARTICLE_BEAM.id);
    expect(blocked).toEqual({ ok: false, reason: 'level_too_low', requiredLevel: 3 });
    expect(state.equipment.weapon?.id).toBe(STARTER_UTILITY_BLADE.id);

    // Level up to Level 3
    awardXp(state, 500);
    expect(state.level).toBeGreaterThanOrEqual(3);

    // Now switch freely between Particle Beam and Starter Blade!
    const equipped = selectOwnedWeapon(state, SYNDICATE_PARTICLE_BEAM.id);
    expect(equipped.ok).toBe(true);
    expect(state.equipment.weapon?.id).toBe(SYNDICATE_PARTICLE_BEAM.id);

    const switchedBack = selectOwnedWeapon(state, STARTER_UTILITY_BLADE.id);
    expect(switchedBack.ok).toBe(true);
    expect(state.equipment.weapon?.id).toBe(STARTER_UTILITY_BLADE.id);
  });

  it('consumes naniteFuel when firing the Particle Beam and blocks firing when empty', () => {
    const state = createInitialPlayerState('male');
    awardXp(state, 500);
    addOwnedEquipment(state, SYNDICATE_PARTICLE_BEAM);
    selectOwnedWeapon(state, SYNDICATE_PARTICLE_BEAM.id);

    state.naniteFuel = 12;
    const player = makePlayerEntity();
    const projectiles: ProjectileEntity[] = [];

    // First shot consumes 8 nanites (12 -> 4)
    expect(fireParticleBeam(player, state, projectiles)).toBe('fired');
    expect(state.naniteFuel).toBe(4);
    expect(projectiles).toHaveLength(1);
    expect(projectiles[0].kind).toBe('particle_beam');

    // Clear cooldown and try again with only 4 nanites (< 8 cost) -> refused!
    player.beamCooldownMs = 0;
    expect(fireParticleBeam(player, state, projectiles)).toBe('insufficient_nanites');
    expect(state.naniteFuel).toBe(4);
    expect(projectiles).toHaveLength(1);
  });

  it('verifies Stratoa mini-boss drops Lv3 Particle Beam, gates forward progress, and leaves exit open to flee', () => {
    const stratoa = createMapById('stratoa');
    const miniBoss = stratoa.enemySpawns.find((e) => e.isMiniBoss);
    expect(miniBoss).toBeDefined();
    expect(miniBoss?.weaponDrop?.id).toBe(SYNDICATE_PARTICLE_BEAM.id);
    expect(miniBoss?.weaponDrop?.minLevel).toBe(3);
    expect(stratoa.ambientSpawns).toBeDefined();

    // Helper BFS on Stratoa tiles
    const reach = (miniBossDefeated: boolean): Set<string> => {
      const tm = new TileMap(stratoa);
      const dState = createInitialDungeonState('stratoa');
      dState['stratoa'].miniBossDefeated = miniBossDefeated;
      const seen = new Set<string>([`${stratoa.playerSpawn.tileX},${stratoa.playerSpawn.tileY},0`]);
      const q: Array<[number, number, 0 | 1 | 2]> = [
        [stratoa.playerSpawn.tileX, stratoa.playerSpawn.tileY, 0],
      ];
      while (q.length > 0) {
        const [x, y, z] = q.shift()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (!tm.isTileWalkableAtZ(nx, ny, z, dState)) continue;
          const key = `${nx},${ny},${z}`;
          if (!seen.has(key)) {
            seen.add(key);
            q.push([nx, ny, z]);
          }
        }
      }
      return seen;
    };

    // Before defeating mini-boss:
    const before = reach(false);
    // Player CAN flee back south to the exit portal (29, 42, 0)
    expect(before.has('29,42,0')).toBe(true);
    // Player CAN reach the mini-boss and existing approach enemies
    expect(before.has(`${miniBoss!.tileX},${miniBoss!.tileY},0`)).toBe(true);
    // Player CANNOT advance north past the mini-boss gate (e.g. central tube at 29, 25, 0)
    expect(before.has('29,25,0')).toBe(false);

    // After defeating mini-boss: forward progress opens cleanly!
    const after = reach(true);
    expect(after.has('29,25,0')).toBe(true);
  });
});

function makeEnemy(id: string, x: number, y: number, z: 0 | 1 | 2 = 0, hp = 30): EnemyEntity {
  return {
    id,
    name: 'Test Stalker',
    archetype: 'stalker',
    x,
    y,
    vx: 0,
    vy: 0,
    z,
    facing: 'down',
    radius: 10,
    hp,
    maxHp: hp,
    attack: 5,
    defense: 0,
    xpReward: 10,
    speed: 60,
    spawnX: x,
    spawnY: y,
    patrolRadiusPx: 32,
    patrolTargetX: x,
    patrolTargetY: y,
    patrolWaitMs: 200,
    aiState: 'patrol',
    stateTimerMs: 0,
    lungeDirX: 0,
    lungeDirY: 0,
    hitFlashMs: 0,
    hitStunMs: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    hop: createIdleHop(),
    animTime: 0,
  };
}

describe('Charged Spin Attack (Inductive Spin Cleave)', () => {
  it('requires full charge-up hold before releasing, cancels on early release, and enforces thermal cooldown', () => {
    const state = createInitialPlayerState('male');
    const player = makePlayerEntity();

    // Hold for half the charge duration -> charging, not ready
    expect(updateSpinCharge(player, state, true, COMBAT_CONFIG.spinChargeDurationMs / 2)).toBe('charging');
    expect(player.spinChargeMs).toBeGreaterThan(0);

    // Early release cancels charge cleanly without triggering spin
    expect(updateSpinCharge(player, state, false, 16)).toBe('none');
    expect(player.spinChargeMs).toBe(0);
    expect(player.attack.active).toBe(false);

    // Hold for full charge duration -> ready
    expect(updateSpinCharge(player, state, true, COMBAT_CONFIG.spinChargeDurationMs)).toBe('ready');

    // Release -> triggers 360-degree spin attack and sets cooldown
    expect(updateSpinCharge(player, state, false, 16)).toBe('released_spin');
    expect(player.attack.active).toBe(true);
    expect(player.attack.kind).toBe('spin');
    expect(player.spinCooldownMs).toBe(COMBAT_CONFIG.spinCooldownMs);

    // During cooldown, holding attack cannot start charging again
    player.attack.active = false;
    player.attack.phase = 'idle';
    expect(updateSpinCharge(player, state, true, 200)).toBe('none');
    expect(player.spinChargeMs).toBe(0);

    // Once cooldown expires, charging works again
    player.spinCooldownMs = 0;
    expect(updateSpinCharge(player, state, true, 200)).toBe('charging');
    expect(player.spinChargeMs).toBe(200);
  });

  it('cleaves all nearby enemies in 360 degrees on the same z-layer with 2x damage and ignores other z-layers', () => {
    const state = createInitialPlayerState('female');
    const player = makePlayerEntity();
    player.facing = 'right';

    // Surround player in all 4 directions within spinRangePx (50px), plus one on z=1 and one out of range
    const north = makeEnemy('north', 100, 62, 0, 12);
    const south = makeEnemy('south', 100, 138, 0, 12);
    const west = makeEnemy('west', 60, 100, 0, 30); // Directly behind player!
    const east = makeEnemy('east', 140, 100, 0, 30);
    const upperLayer = makeEnemy('upper', 110, 100, 1, 30);
    const farAway = makeEnemy('far', 200, 100, 0, 30);
    const enemies = [north, south, west, east, upperLayer, farAway];

    const damaged: string[] = [];
    const killed: string[] = [];
    const callbacks = {
      onEnemyDamaged: (e: EnemyEntity) => damaged.push(e.id),
      onEnemyKilled: (e: EnemyEntity) => killed.push(e.id),
      onPlayerDamaged: () => {},
      onDropCollected: () => {},
    };

    // Charge & release spin
    updateSpinCharge(player, state, true, COMBAT_CONFIG.spinChargeDurationMs);
    expect(updateSpinCharge(player, state, false, 16)).toBe('released_spin');

    // Run active spin tick
    updatePlayerAttack(player, state, enemies, 50, callbacks);

    expect(damaged.sort()).toEqual(['east', 'north', 'south', 'west']);
    // 2x damage should slay the 12-HP enemies in one spin
    expect(killed.sort()).toEqual(['north', 'south']);
    // Upper z-layer and out-of-range enemies are untouched
    expect(upperLayer.hp).toBe(30);
    expect(farAway.hp).toBe(30);
    // Each enemy is only hit once per spin
    updatePlayerAttack(player, state, enemies, 50, callbacks);
    expect(damaged).toHaveLength(4);
  });

  it('does not charge melee spin when a particle_beam weapon is equipped', () => {
    const state = createInitialPlayerState('male');
    awardXp(state, 500);
    addOwnedEquipment(state, SYNDICATE_PARTICLE_BEAM);
    selectOwnedWeapon(state, SYNDICATE_PARTICLE_BEAM.id);

    const player = makePlayerEntity();
    expect(updateSpinCharge(player, state, true, COMBAT_CONFIG.spinChargeDurationMs)).toBe('none');
    expect(player.spinChargeMs).toBe(0);
  });
});
