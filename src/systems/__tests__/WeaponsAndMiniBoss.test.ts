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
import { fireParticleBeam } from '../Combat.ts';
import { createIdleHop } from '../Physics.ts';
import type { PlayerEntity, ProjectileEntity } from '../../types/entities.ts';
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
