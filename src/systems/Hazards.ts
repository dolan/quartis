import { TILE_SIZE } from '../config/game.ts';
import type { PlayerEntity } from '../types/entities.ts';
import type { DungeonLocalState, PlayerState } from '../types/state.ts';
import type { HazardDef, HazardKind } from '../types/world.ts';
import type { TileMap } from '../world/TileMap.ts';
import { moveEntityWithCollision } from './Physics.ts';

export type HazardPhase = 'cool' | 'warning' | 'active';

export interface HazardStateSample {
  phase: HazardPhase;
  intensity: number; // 0..1
}

/**
 * Evaluates the live cycle phase of a Five Failure Mode hazard at timeSec.
 */
export function evaluateHazardPhase(
  hazard: HazardDef,
  timeSec: number,
  hasHysteresisResetFrame = false,
): HazardStateSample {
  const t = timeSec + (hazard.phaseOffsetSec ?? 0);

  switch (hazard.kind) {
    case 'eddy_hotspot': {
      // Micro-scale 2.4s thermal cycle (no slow macro waiting)
      const cycle = ((t % 2.4) + 2.4) % 2.4;
      if (cycle < 1.3) return { phase: 'cool', intensity: 0.12 };
      if (cycle < 1.85) return { phase: 'warning', intensity: (cycle - 1.3) / 0.55 };
      return { phase: 'active', intensity: 1 };
    }

    case 'spallation_vent': {
      // Micro-scale 2.6s plasma-snow pulse
      const cycle = ((t % 2.6) + 2.6) % 2.6;
      if (cycle < 1.45) return { phase: 'cool', intensity: 0.1 };
      if (cycle < 2.0) return { phase: 'warning', intensity: (cycle - 1.45) / 0.55 };
      return { phase: 'active', intensity: 1 };
    }

    case 'dielectric_arc': {
      // Micro-scale 2.2s wet-busbar arc snap
      const cycle = ((t % 2.2) + 2.2) % 2.2;
      if (cycle < 1.15) return { phase: 'cool', intensity: 0.1 };
      if (cycle < 1.65) return { phase: 'warning', intensity: (cycle - 1.15) / 0.5 };
      return { phase: 'active', intensity: 1 };
    }

    case 'hysteresis_pylon': {
      // Compact 2.2s micro-telegraph (widened safe margin with Hysteresis-Reset Frame; can also be shut down via relay switches)
      const period = 2.2;
      const safeWindow = hasHysteresisResetFrame ? 1.45 : 1.05;
      const cycle = ((t % period) + period) % period;
      if (cycle < safeWindow) return { phase: 'cool', intensity: 0.15 };
      if (cycle < safeWindow + 0.45) {
        return { phase: 'warning', intensity: (cycle - safeWindow) / 0.45 };
      }
      return { phase: 'active', intensity: 1 };
    }

    case 'flux_slip':
      return { phase: 'active', intensity: 0.6 + Math.sin(t * 5) * 0.25 };
  }
}

export function isPointInHazard(x: number, y: number, z: number, hazard: HazardDef): boolean {
  if (z !== hazard.z) return false;
  const x0 = hazard.tileX * TILE_SIZE;
  const y0 = hazard.tileY * TILE_SIZE;
  const x1 = x0 + hazard.width * TILE_SIZE;
  const y1 = y0 + hazard.height * TILE_SIZE;
  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

export interface HazardTickResult {
  spallationBlindAlpha: number;
}

export function updateHazardsOnPlayer(
  hazards: HazardDef[],
  player: PlayerEntity,
  playerState: PlayerState,
  map: TileMap,
  dungeonState: DungeonLocalState,
  timeSec: number,
  dt: number,
  onHazardDamage: (damage: number, label: string, color: string, kind?: HazardKind) => void,
): HazardTickResult {
  let spallationBlindAlpha = 0;

  if (player.hop.active || hazards.length === 0) {
    return { spallationBlindAlpha };
  }

  const hasVisor = playerState.keyTools.includes('spallation_rated_visor');
  const hasCladding = playerState.keyTools.includes('passivation_cladding_kit');
  const hasHeatSink = playerState.keyTools.includes('annealed_heat_sink_liner');
  const hasResetFrame = playerState.keyTools.includes('hysteresis_reset_frame');

  for (const h of hazards) {
    if (
      h.deactivatedBySwitchId &&
      map.isSwitchTriggered(h.deactivatedBySwitchId, map.data.dungeonId, dungeonState)
    ) {
      continue;
    }
    if (!isPointInHazard(player.x, player.y, player.z, h)) continue;

    const sample = evaluateHazardPhase(h, timeSec, hasResetFrame);

    if (h.kind === 'flux_slip') {
      const px = (h.pullX ?? 0) * dt;
      const py = (h.pullY ?? 0) * dt;
      if (px !== 0 || py !== 0) {
        moveEntityWithCollision(player, px, py, map, dungeonState, playerState.keyTools);
      }
      continue;
    }

    if (sample.phase !== 'active') continue;

    if (h.kind === 'spallation_vent') {
      if (!hasVisor) {
        spallationBlindAlpha = Math.max(spallationBlindAlpha, 0.45);
        if (player.iFramesMs <= 0) {
          onHazardDamage(3, 'SPALLATION!', '#fde047', h.kind);
        }
      }
      continue;
    }

    if (h.kind === 'dielectric_arc') {
      if (!hasCladding && player.iFramesMs <= 0) {
        onHazardDamage(5, 'ARC SHOCK!', '#38bdf8', h.kind);
      }
      continue;
    }

    if (h.kind === 'eddy_hotspot') {
      if (player.iFramesMs <= 0) {
        const dmg = hasHeatSink ? 1 : 4;
        onHazardDamage(dmg, 'QUENCH SPIKE!', '#fb923c', h.kind);
      }
      continue;
    }

    if (h.kind === 'hysteresis_pylon') {
      if (player.iFramesMs <= 0) {
        const dmg = hasResetFrame ? 1 : 3;
        onHazardDamage(dmg, 'HYSTERESIS!', '#f472b6', h.kind);
      }
    }
  }

  return { spallationBlindAlpha };
}
