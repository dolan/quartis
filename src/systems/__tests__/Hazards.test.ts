import { describe, expect, it, vi } from 'vitest';
import type { PlayerEntity } from '../../types/entities.ts';
import type { HazardDef, MapDefinition } from '../../types/world.ts';
import { createLayer } from '../../world/mapBuilders.ts';
import { TileMap } from '../../world/TileMap.ts';
import { evaluateHazardPhase, updateHazardsOnPlayer } from '../Hazards.ts';
import { createIdleHop } from '../Physics.ts';
import { createInitialDungeonState, createInitialPlayerState, triggerDungeonSwitch } from '../Progression.ts';

function makeHazardMap(): TileMap {
  const z0 = createLayer(12, 10, 'ground');
  const z1 = createLayer(12, 10, 'empty');
  const z2 = createLayer(12, 10, 'empty');
  const def: MapDefinition = {
    id: 'test_hazards',
    dungeonId: 'test_hazards',
    name: 'Hazard Test Chamber',
    width: 12,
    height: 10,
    playerSpawn: { tileX: 2, tileY: 2, z: 0, facing: 'right' },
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
    beamCooldownMs: 0,
    railgunCooldownMs: 0,
    spinChargeMs: 0,
    spinCooldownMs: 0,
    animTime: 0,
    moving: false,
  };
}

describe('Five Failure Mode Hazards (Micro-Scale Cycles, Key-Tool Counters & Switch Shutoffs)', () => {
  it('runs crisp micro-scale cycles (<3s) and widens hysteresis_pylon safe window with Hysteresis-Reset Frame', () => {
    const eddy: HazardDef = { id: 'h1', kind: 'eddy_hotspot', tileX: 2, tileY: 2, width: 3, height: 3, z: 0 };
    expect(evaluateHazardPhase(eddy, 0.5).phase).toBe('cool');
    expect(evaluateHazardPhase(eddy, 1.5).phase).toBe('warning');
    expect(evaluateHazardPhase(eddy, 2.0).phase).toBe('active');
    expect(evaluateHazardPhase(eddy, 2.5).phase).toBe('cool'); // Wrapped cleanly at 2.4s

    const hyst: HazardDef = { id: 'h2', kind: 'hysteresis_pylon', tileX: 2, tileY: 2, width: 3, height: 3, z: 0 };
    // At t = 1.25s: warning without Reset Frame, still safely cool with Reset Frame
    expect(evaluateHazardPhase(hyst, 1.25, false).phase).toBe('warning');
    expect(evaluateHazardPhase(hyst, 1.25, true).phase).toBe('cool');
  });

  it('applies spallation blindness/damage, dielectric arc immunity with Passivation Cladding, and switch shutoffs', () => {
    const map = makeHazardMap();
    const player = makePlayer(3 * 32 + 16, 3 * 32 + 16);
    const pState = createInitialPlayerState('female');
    const dState = createInitialDungeonState('test_hazards');

    const spall: HazardDef = {
      id: 'h_spall',
      kind: 'spallation_vent',
      tileX: 2,
      tileY: 2,
      width: 4,
      height: 4,
      z: 0,
    };
    const arc: HazardDef = {
      id: 'h_arc',
      kind: 'dielectric_arc',
      tileX: 2,
      tileY: 2,
      width: 4,
      height: 4,
      z: 0,
      deactivatedBySwitchId: 'sw_ground',
    };

    const onDmg = vi.fn();
    // Active spallation (t = 2.2s) blinds & damages without visor
    const resNoVisor = updateHazardsOnPlayer([spall], player, pState, map, dState, 2.2, 1 / 60, onDmg);
    expect(resNoVisor.spallationBlindAlpha).toBeGreaterThan(0);
    expect(onDmg).toHaveBeenCalledWith(3, 'SPALLATION!', '#fde047', 'spallation_vent');

    // Equipping Spallation-Rated Visor eliminates blindness & damage
    onDmg.mockClear();
    pState.keyTools.push('spallation_rated_visor');
    const resWithVisor = updateHazardsOnPlayer([spall], player, pState, map, dState, 2.2, 1 / 60, onDmg);
    expect(resWithVisor.spallationBlindAlpha).toBe(0);
    expect(onDmg).not.toHaveBeenCalled();

    // Active dielectric arc (t = 1.8s) shocks without cladding, ignored after tripping sw_ground
    updateHazardsOnPlayer([arc], player, pState, map, dState, 1.8, 1 / 60, onDmg);
    expect(onDmg).toHaveBeenCalledWith(5, 'ARC SHOCK!', '#38bdf8', 'dielectric_arc');

    onDmg.mockClear();
    triggerDungeonSwitch(dState, 'test_hazards', 'sw_ground');
    updateHazardsOnPlayer([arc], player, pState, map, dState, 1.8, 1 / 60, onDmg);
    expect(onDmg).not.toHaveBeenCalled();
  });

  it('pulls the player laterally inside a flux_slip zone', () => {
    const map = makeHazardMap();
    const player = makePlayer(4 * 32 + 16, 4 * 32 + 16);
    const pState = createInitialPlayerState('male');
    const dState = createInitialDungeonState('test_hazards');

    const flux: HazardDef = {
      id: 'h_flux',
      kind: 'flux_slip',
      tileX: 3,
      tileY: 3,
      width: 4,
      height: 4,
      z: 0,
      pullX: 90,
      pullY: 0,
    };

    const startX = player.x;
    updateHazardsOnPlayer([flux], player, pState, map, dState, 0.5, 0.1, vi.fn());
    expect(player.x).toBeGreaterThan(startX + 5);
  });
});
