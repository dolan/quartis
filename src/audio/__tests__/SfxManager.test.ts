import { describe, expect, it } from 'vitest';
import {
  resolveFootstepSurfaceForMap,
  SFX_FILES,
  SfxManager,
  type SfxId,
} from '../SfxManager.ts';
import { resolveEnemyDamageKind } from '../../systems/Combat.ts';
import { SYNDICATE_PARTICLE_BEAM } from '../../systems/Progression.ts';
import type { EnemyEntity } from '../../types/entities.ts';

function makeEnemy(overrides: Partial<EnemyEntity>): EnemyEntity {
  return {
    id: 'test_enemy',
    name: 'Test Enemy',
    archetype: 'pirate',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    z: 0,
    facing: 'down',
    radius: 10,
    hp: 20,
    maxHp: 20,
    attack: 5,
    defense: 1,
    xpReward: 10,
    speed: 60,
    spawnX: 0,
    spawnY: 0,
    patrolRadiusPx: 32,
    patrolTargetX: 0,
    patrolTargetY: 0,
    patrolWaitMs: 0,
    aiState: 'patrol',
    stateTimerMs: 0,
    lungeDirX: 0,
    lungeDirY: 0,
    hitFlashMs: 0,
    hitStunMs: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    hop: {
      active: false,
      startX: 0,
      startY: 0,
      targetX: 0,
      targetY: 0,
      fromZ: 0,
      toZ: 0,
      elapsed: 0,
      duration: 0.28,
      visualHeightPx: 0,
    },
    animTime: 0,
    ...overrides,
  };
}

describe('SfxManager', () => {
  it('registers all 35 Quartis MP3 sound effects under assets/sfx/', () => {
    const entries = Object.entries(SFX_FILES) as Array<[SfxId, string]>;
    expect(entries.length).toBe(35);

    const uniquePaths = new Set<string>();
    for (const [, relPath] of entries) {
      expect(relPath.startsWith('assets/sfx/')).toBe(true);
      expect(relPath.endsWith('.mp3')).toBe(true);
      uniquePaths.add(relPath);
    }
    expect(uniquePaths.size).toBe(35);
  });

  it('resolves Aquatis concrete echo footsteps, dungeon stone footsteps, and overworld footsteps', () => {
    expect(resolveFootstepSurfaceForMap('aquatis', 'aquatis')).toBe('aquatis');
    expect(resolveFootstepSurfaceForMap('stratoa', 'stratoa')).toBe('stone');
    expect(resolveFootstepSurfaceForMap('magmasa', 'magmasa')).toBe('stone');
    expect(resolveFootstepSurfaceForMap('quartis_depths', 'quartis')).toBe('stone');
    expect(resolveFootstepSurfaceForMap('village_charterdown', 'terresla_village')).toBe('stone');
    expect(resolveFootstepSurfaceForMap('int_player_quarters', 'interior')).toBe('stone');
    expect(resolveFootstepSurfaceForMap('ow_B1', 'terresla_grassland')).toBe('overworld');
    expect(resolveFootstepSurfaceForMap('ow_C2', 'terresla_forest')).toBe('overworld');
  });

  it('classifies enemy contact damage into beam, bite, and touch SFX categories', () => {
    expect(resolveEnemyDamageKind(makeEnemy({ archetype: 'stalker' }))).toBe('bite');
    expect(resolveEnemyDamageKind(makeEnemy({ archetype: 'basin_leviathan' }))).toBe('bite');
    expect(resolveEnemyDamageKind(makeEnemy({ archetype: 'basalt_mite' }))).toBe('bite');
    expect(resolveEnemyDamageKind(makeEnemy({ archetype: 'kiln_drone' }))).toBe('beam');
    expect(resolveEnemyDamageKind(makeEnemy({ archetype: 'karst_sentinel' }))).toBe('beam');
    expect(
      resolveEnemyDamageKind(
        makeEnemy({ archetype: 'pirate', isMiniBoss: true, weaponDrop: SYNDICATE_PARTICLE_BEAM }),
      ),
    ).toBe('beam');
    expect(resolveEnemyDamageKind(makeEnemy({ archetype: 'pirate' }))).toBe('touch');
  });

  it('safely operates in headless Node environments without crashing', () => {
    const sfx = new SfxManager();
    expect(() => sfx.play('melee_swing')).not.toThrow();
    expect(() => sfx.setFootstepLoop('aquatis')).not.toThrow();
    expect(() => sfx.setFootstepLoop(null)).not.toThrow();
    sfx.setVolume(0.5);
    expect(sfx.getVolume()).toBe(0.5);
    sfx.setVolume(1.5);
    expect(sfx.getVolume()).toBe(1);
    expect(sfx.toggleMute()).toBe(true);
    expect(sfx.isMuted()).toBe(true);
    expect(sfx.toggleMute()).toBe(false);
    expect(() => sfx.destroy()).not.toThrow();
  });
});
