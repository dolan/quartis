import { describe, expect, it } from 'vitest';
import { createTestDungeonMap, TEST_DUNGEON_ID } from '../../world/testDungeon.ts';
import { TileMap } from '../../world/TileMap.ts';
import { TILE_SIZE } from '../../config/game.ts';
import {
  createIdleHop,
  moveEntityWithCollision,
  startLedgeHop,
  updateLedgeHop,
} from '../Physics.ts';
import { createInitialDungeonState, createInitialPlayerState } from '../Progression.ts';
import { startMeleeAttack, updateEnemies, updatePlayerAttack } from '../Combat.ts';
import type { EnemyEntity, PlayerEntity } from '../../types/entities.ts';

function makePlayer(x: number, y: number, z: 0 | 1 | 2): PlayerEntity {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    z,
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
    railgunCooldownMs: 0,
    spinChargeMs: 0,
    spinCooldownMs: 0,
    animTime: 0,
    moving: false,
  };
}

function makeEnemy(x: number, y: number, z: 0 | 1 | 2): EnemyEntity {
  return {
    id: 'test_enemy',
    name: 'Shard Stalker',
    archetype: 'stalker',
    x,
    y,
    vx: 0,
    vy: 0,
    z,
    facing: 'left',
    radius: 10,
    hp: 20,
    maxHp: 20,
    attack: 6,
    defense: 1,
    xpReward: 15,
    speed: 65,
    spawnX: x,
    spawnY: y,
    patrolRadiusPx: 40,
    patrolTargetX: x,
    patrolTargetY: y,
    patrolWaitMs: 0,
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

describe('2.5D Physics & Cross-Layer Combat Isolation', () => {
  const map = new TileMap(createTestDungeonMap());
  const dungeonState = createInitialDungeonState(TEST_DUNGEON_ID);

  it('walks smoothly up and down the west stairs (z=0 -> z=1 -> z=0)', () => {
    const entity = {
      x: 5 * TILE_SIZE + 16,
      y: 11 * TILE_SIZE + 16,
      z: 0 as 0 | 1 | 2,
      radius: 9,
      hop: createIdleHop(),
    };

    // Walk north 64px up onto z=1 plateau
    for (let i = 0; i < 32; i++) {
      moveEntityWithCollision(entity, 0, -2, map, dungeonState);
    }
    expect(entity.z).toBe(1);
    expect(entity.y).toBeLessThan(10 * TILE_SIZE);

    // Walk south 64px back down to z=0 courtyard
    for (let i = 0; i < 32; i++) {
      moveEntityWithCollision(entity, 0, 2, map, dungeonState);
    }
    expect(entity.z).toBe(0);
    expect(entity.y).toBeGreaterThan(11 * TILE_SIZE);
  });

  it('completes a parabolic one-way ledge hop from z=1 to z=0', () => {
    const entity = {
      x: 19 * TILE_SIZE + 16,
      y: 10 * TILE_SIZE + 26,
      z: 1 as 0 | 1 | 2,
      radius: 9,
      hop: createIdleHop(),
    };
    const hopTarget = map.checkLedgeHop(entity.x, entity.y, entity.z, 0, 1, dungeonState);
    expect(hopTarget).not.toBeNull();
    startLedgeHop(entity, hopTarget!);

    let peaked = false;
    let landed = false;
    for (let i = 0; i < 30; i++) {
      const done = updateLedgeHop(entity, 1 / 60);
      if (entity.hop.visualHeightPx > 10) peaked = true;
      if (done) {
        landed = true;
        break;
      }
    }
    expect(peaked).toBe(true);
    expect(landed).toBe(true);
    expect(entity.z).toBe(0);
    expect(entity.y).toBeCloseTo(12 * TILE_SIZE + 16, 1);
  });

  it('prevents combat collision and aggro between entities on different z layers (under vs over bridge)', () => {
    const bridgeCenter = map.tileCenter(12, 7);
    const playerUnderBridge = makePlayer(bridgeCenter.x, bridgeCenter.y, 0);
    const enemyOnBridge = makeEnemy(bridgeCenter.x + 4, bridgeCenter.y, 1);
    const playerState = createInitialPlayerState('male');

    const hits: number[] = [];
    const playerDmg: number[] = [];
    const callbacks = {
      onEnemyDamaged: (_e: EnemyEntity, dmg: number) => hits.push(dmg),
      onEnemyKilled: () => {},
      onPlayerDamaged: (dmg: number) => playerDmg.push(dmg),
      onDropCollected: () => {},
    };

    // Player swings directly beneath bridge enemy -> zero hits
    startMeleeAttack(playerUnderBridge);
    for (let i = 0; i < 20; i++) {
      updatePlayerAttack(playerUnderBridge, playerState, [enemyOnBridge], 16.67, callbacks);
    }
    expect(hits.length).toBe(0);

    // Bridge enemy updates right on top of player -> zero aggro, zero contact damage
    updateEnemies([enemyOnBridge], playerUnderBridge, playerState, map, dungeonState, 1 / 60, 16.67, callbacks);
    expect(enemyOnBridge.aiState).toBe('patrol');
    expect(playerDmg.length).toBe(0);

    // Move player to same z=1 layer -> melee hits and triggers knockback!
    playerUnderBridge.z = 1;
    playerUnderBridge.attack.active = false;
    startMeleeAttack(playerUnderBridge);
    for (let i = 0; i < 20; i++) {
      updatePlayerAttack(playerUnderBridge, playerState, [enemyOnBridge], 16.67, callbacks);
    }
    expect(hits.length).toBe(1);
    expect(enemyOnBridge.hp).toBeLessThan(20);
  });
});
