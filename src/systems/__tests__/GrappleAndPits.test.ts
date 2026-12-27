import { describe, expect, it, vi } from 'vitest';
import type {
  DropEntity,
  EnemyEntity,
  EnemyOrdnanceEffect,
  PlayerEntity,
  ProjectileEntity,
} from '../../types/entities.ts';
import type { MapDefinition } from '../../types/world.ts';
import { createLayer } from '../../world/mapBuilders.ts';
import { TileMap } from '../../world/TileMap.ts';
import {
  fireParticleBeam,
  launchGrappleReel,
  updateEnemies,
  updateEnemyOrdnance,
  updateProjectiles,
  type CombatCallbacks,
} from '../Combat.ts';
import { createIdleHop } from '../Physics.ts';
import {
  addOwnedEquipment,
  awardXp,
  createInitialDungeonState,
  createInitialPlayerState,
  selectOwnedWeapon,
  SYNDICATE_PARTICLE_BEAM,
} from '../Progression.ts';

function makePitTestMap(): TileMap {
  const z0 = createLayer(14, 10, 'ground');
  const z1 = createLayer(14, 10, 'empty');
  const z2 = createLayer(14, 10, 'empty');

  // Open 2-tile pit chasm at x = 5..6, y = 3..6
  for (let y = 3; y <= 6; y++) {
    z0[y][5] = { kind: 'pit' };
    z0[y][6] = { kind: 'pit' };
  }
  // Solid anchor pillar on the far side of the pit at (9, 5)
  z0[5][9] = { kind: 'pillar' };
  // Remote breaker switch on the far side of the pit at (8, 4)
  z0[4][8] = {
    kind: 'switch',
    switchMeta: { switchId: 'sw_remote', dungeonId: 'test_pit', label: 'Remote Breaker' },
  };

  const def: MapDefinition = {
    id: 'test_pit_map',
    dungeonId: 'test_pit',
    name: 'Pit & Grapple Test',
    width: 14,
    height: 10,
    playerSpawn: { tileX: 3, tileY: 5, z: 0, facing: 'right' },
    layers: [z0, z1, z2],
    enemySpawns: [],
    keySpawns: [],
    chestSpawns: [],
  };
  return new TileMap(def);
}

function makePlayer(x: number, y: number): PlayerEntity {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    facing: 'right',
    radius: 9,
    hop: createIdleHop(),
    attack: { active: false, kind: 'slash', phase: 'idle', timerMs: 0, facing: 'right', hitEnemyIds: new Set() },
    iFramesMs: 0,
    hitStunMs: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    grappleCooldownMs: 0,
    grappleReel: null,
    pitFall: null,
    safeAnchor: { x, y, z: 0 },
    beamCooldownMs: 0,
    railgunCooldownMs: 0,
    spinChargeMs: 0,
    spinCooldownMs: 0,
    animTime: 0,
    moving: false,
  };
}

function makeEnemy(x: number, y: number, isFlying = false): EnemyEntity {
  return {
    id: 'e_test',
    name: 'Test Guard',
    archetype: 'pirate',
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    facing: 'left',
    radius: 10,
    hp: 30,
    maxHp: 30,
    attack: 6,
    defense: 1,
    xpReward: 20,
    speed: 60,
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
    isFlying,
  };
}

describe('Magnetic Grapple-Reel & Z-Level Pit Falls', () => {
  it('scoops drops across pits and latches onto far anchor pillars to reel the player across', () => {
    const map = makePitTestMap();
    const player = makePlayer(4 * 32 + 16, 5 * 32 + 16); // West lip of pit (tile 4,5)
    const pState = createInitialPlayerState('male');
    const dState = createInitialDungeonState('test_pit');
    const projectiles: ProjectileEntity[] = [];
    const drops: DropEntity[] = [
      {
        id: 'd1',
        kind: 'gold',
        x: 6 * 32 + 16,
        y: 5 * 32 + 16,
        z: 0,
        amount: 10,
        spawnAnimMs: 0,
        bobPhase: 0,
        collected: false,
      },
    ];

    const onDropCollected = vi.fn((d: DropEntity) => {
      d.collected = true;
    });
    const onGrappleLatch = vi.fn();
    const callbacks: CombatCallbacks = {
      onEnemyDamaged: vi.fn(),
      onEnemyKilled: vi.fn(),
      onPlayerDamaged: vi.fn(),
      onDropCollected,
      onGrappleLatch,
    };

    expect(launchGrappleReel(player, pState, projectiles)).toBe(true);
    expect(projectiles[0].kind).toBe('grapple_hook');

    for (let i = 0; i < 40; i++) {
      updateProjectiles(projectiles, player, [], drops, map, dState, 1 / 60, callbacks);
    }

    expect(onDropCollected).toHaveBeenCalledTimes(1);
    expect(onGrappleLatch).toHaveBeenCalledTimes(1);
    const [landX, landY] = onGrappleLatch.mock.calls[0];
    expect(landX).toBeGreaterThan(7 * 32);
    expect(map.isOverPit(landX, landY, 0)).toBe(false);
  });

  it('trips distant mechanical breaker switches across gaps', () => {
    const map = makePitTestMap();
    const player = makePlayer(4 * 32 + 16, 4 * 32 + 16); // Aligned with switch at (8,4)
    const pState = createInitialPlayerState('male');
    const dState = createInitialDungeonState('test_pit');
    const projectiles: ProjectileEntity[] = [];

    const onSwitchHit = vi.fn();
    const callbacks: CombatCallbacks = {
      onEnemyDamaged: vi.fn(),
      onEnemyKilled: vi.fn(),
      onPlayerDamaged: vi.fn(),
      onDropCollected: vi.fn(),
      onSwitchHit,
    };

    expect(launchGrappleReel(player, pState, projectiles)).toBe(true);
    for (let i = 0; i < 40; i++) {
      updateProjectiles(projectiles, player, [], [], map, dState, 1 / 60, callbacks);
    }

    expect(onSwitchHit).toHaveBeenCalledTimes(1);
    expect(onSwitchHit.mock.calls[0][0].switchId).toBe('sw_remote');
  });

  it('shoves knocked-back grounded enemies into open pits for ring-out defeats while flying foes stay safe', () => {
    const map = makePitTestMap();
    const player = makePlayer(3 * 32 + 16, 5 * 32 + 16);
    const pState = createInitialPlayerState('male');
    const dState = createInitialDungeonState('test_pit');

    const groundEnemy = makeEnemy(4 * 32 + 24, 5 * 32 + 16, false);
    groundEnemy.hitStunMs = 260;
    groundEnemy.knockbackVx = 280; // Shoved east straight into pit at tile x = 5

    const flyingEnemy = makeEnemy(4 * 32 + 24, 4 * 32 + 16, true);
    flyingEnemy.id = 'e_fly';
    flyingEnemy.hitStunMs = 260;
    flyingEnemy.knockbackVx = 280;

    const onEnemyPitFall = vi.fn();
    const callbacks: CombatCallbacks = {
      onEnemyDamaged: vi.fn(),
      onEnemyKilled: vi.fn(),
      onEnemyPitFall,
      onPlayerDamaged: vi.fn(),
      onDropCollected: vi.fn(),
    };

    for (let i = 0; i < 15; i++) {
      updateEnemies([groundEnemy, flyingEnemy], player, pState, map, dState, 1 / 60, 1000 / 60, callbacks);
    }

    expect(onEnemyPitFall).toHaveBeenCalledTimes(1);
    expect(groundEnemy.hp).toBe(0);
    expect(flyingEnemy.hp).toBe(30);
  });

  it('triggers telegraphed enemy industrial ordnance (repulsor mine & thermal lance) with knockback', () => {
    const player = makePlayer(160, 160);
    const pState = createInitialPlayerState('male');
    const onPlayerDamaged = vi.fn();
    const callbacks: CombatCallbacks = {
      onEnemyDamaged: vi.fn(),
      onEnemyKilled: vi.fn(),
      onPlayerDamaged,
      onDropCollected: vi.fn(),
    };

    const effects: EnemyOrdnanceEffect[] = [
      {
        id: 'ord_mine_1',
        kind: 'repulsor_mine',
        sourceEnemyId: 'e1',
        x: 148,
        y: 160,
        dirX: 1,
        dirY: 0,
        z: 0,
        radius: 38,
        damage: 8,
        knockbackMultiplier: 1.65,
        phase: 'telegraph',
        timerMs: 50,
        durationMs: 50,
        hitPlayer: false,
      },
    ];

    // Before telegraph finishes: no damage
    updateEnemyOrdnance(effects, player, pState, 30, callbacks);
    expect(onPlayerDamaged).not.toHaveBeenCalled();

    // Telegraph finishes -> active pulse deals damage and pushes player strongly east
    updateEnemyOrdnance(effects, player, pState, 30, callbacks);
    expect(onPlayerDamaged).toHaveBeenCalledTimes(1);
    expect(player.knockbackVx).toBeGreaterThan(250);
  });

  it('allows Particle Lance energy shots to trip distant mechanical breaker switches across pits', () => {
    const map = makePitTestMap();
    const player = makePlayer(4 * 32 + 16, 4 * 32 + 16); // Aligned with remote switch at (8, 4)
    const pState = createInitialPlayerState('male');
    awardXp(pState, 300); // reach Lv 3+
    addOwnedEquipment(pState, SYNDICATE_PARTICLE_BEAM);
    expect(selectOwnedWeapon(pState, SYNDICATE_PARTICLE_BEAM.id).ok).toBe(true);

    const dState = createInitialDungeonState('test_pit');
    const projectiles: ProjectileEntity[] = [];
    const onSwitchHit = vi.fn();
    const callbacks: CombatCallbacks = {
      onEnemyDamaged: vi.fn(),
      onEnemyKilled: vi.fn(),
      onPlayerDamaged: vi.fn(),
      onDropCollected: vi.fn(),
      onSwitchHit,
    };

    expect(fireParticleBeam(player, pState, projectiles)).toBe('fired');
    for (let i = 0; i < 30; i++) {
      updateProjectiles(projectiles, player, [], [], map, dState, 1 / 60, callbacks);
    }

    expect(onSwitchHit).toHaveBeenCalledTimes(1);
    expect(onSwitchHit.mock.calls[0][0].switchId).toBe('sw_remote');
  });

  it('enforces thermal_lance directional cone geometry (hits in front, misses behind)', () => {
    const pState = createInitialPlayerState('male');
    const onPlayerDamaged = vi.fn();
    const callbacks: CombatCallbacks = {
      onEnemyDamaged: vi.fn(),
      onEnemyKilled: vi.fn(),
      onPlayerDamaged,
      onDropCollected: vi.fn(),
    };

    const playerBehind = makePlayer(110, 160); // West of lance pointing East
    const lanceBehind: EnemyOrdnanceEffect[] = [
      {
        id: 'ord_lance_1',
        kind: 'thermal_lance',
        sourceEnemyId: 'e1',
        x: 150,
        y: 160,
        dirX: 1,
        dirY: 0,
        z: 0,
        radius: 66,
        damage: 10,
        knockbackMultiplier: 1,
        phase: 'active',
        timerMs: 120,
        durationMs: 220,
        hitPlayer: false,
      },
    ];
    updateEnemyOrdnance(lanceBehind, playerBehind, pState, 16, callbacks);
    expect(onPlayerDamaged).not.toHaveBeenCalled();

    const playerInFront = makePlayer(190, 160); // East, directly inside cone
    updateEnemyOrdnance(lanceBehind, playerInFront, pState, 16, callbacks);
    expect(onPlayerDamaged).toHaveBeenCalledTimes(1);
  });
});
