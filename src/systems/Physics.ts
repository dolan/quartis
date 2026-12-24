import type { HopState } from '../types/entities.ts';
import type { DungeonLocalState } from '../types/state.ts';
import type { Direction, Elevation } from '../types/world.ts';
import type { LedgeHopTarget, TileMap } from '../world/TileMap.ts';

export interface MovableEntity {
  x: number;
  y: number;
  z: Elevation;
  radius: number;
  hop: HopState;
}

export function createIdleHop(): HopState {
  return {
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
  };
}

export function startLedgeHop(entity: MovableEntity, target: LedgeHopTarget): void {
  entity.hop = {
    active: true,
    startX: entity.x,
    startY: entity.y,
    targetX: target.targetX,
    targetY: target.targetY,
    fromZ: target.fromZ,
    toZ: target.toZ,
    elapsed: 0,
    duration: 0.28,
    visualHeightPx: 0,
  };
}

/**
 * Advances an active one-way ledge hop arc. Returns true on the exact tick the entity lands.
 */
export function updateLedgeHop(entity: MovableEntity, dt: number): boolean {
  const hop = entity.hop;
  if (!hop.active) return false;

  hop.elapsed += dt;
  const t = Math.min(1, hop.elapsed / hop.duration);

  // Smooth horizontal/vertical travel with parabolic arc height
  entity.x = hop.startX + (hop.targetX - hop.startX) * t;
  entity.y = hop.startY + (hop.targetY - hop.startY) * t;
  hop.visualHeightPx = Math.sin(t * Math.PI) * 20;

  if (t >= 1) {
    entity.x = hop.targetX;
    entity.y = hop.targetY;
    entity.z = hop.toZ;
    hop.active = false;
    hop.visualHeightPx = 0;
    return true;
  }

  return false;
}

/**
 * Moves an entity using axis-separated collision against the 2.5D tilemap
 * with gentle corner assist and seamless bidirectional stair elevation updates.
 */
export function moveEntityWithCollision(
  entity: MovableEntity,
  dx: number,
  dy: number,
  map: TileMap,
  dungeonState: DungeonLocalState,
  playerKeyTools: readonly string[] = [],
  allowPits = true,
): { blockedX: boolean; blockedY: boolean } {
  let blockedX = false;
  let blockedY = false;

  // Resolve X axis
  if (dx !== 0) {
    const nextX = entity.x + dx;
    if (map.canOccupy(nextX, entity.y, entity.radius, entity.z, dungeonState, playerKeyTools, allowPits)) {
      entity.x = nextX;
    } else {
      blockedX = true;
      // Gentle corner-nudge when moving horizontally (e.g. aligning with a doorway)
      if (dy === 0) {
        const nudge = findCornerNudgeY(entity, nextX, map, dungeonState, playerKeyTools, allowPits);
        if (nudge !== 0) {
          entity.y += nudge * Math.min(Math.abs(dx), 2.5);
        }
      }
    }
  }

  // Update elevation if crossing a horizontal stair midpoint
  entity.z = map.resolveElevationOnStairs(entity.x, entity.y, entity.z);

  // Resolve Y axis
  if (dy !== 0) {
    const nextY = entity.y + dy;
    if (map.canOccupy(entity.x, nextY, entity.radius, entity.z, dungeonState, playerKeyTools, allowPits)) {
      entity.y = nextY;
    } else {
      blockedY = true;
      // Gentle corner-nudge when moving vertically (e.g. aligning with stair entrance)
      if (dx === 0) {
        const nudge = findCornerNudgeX(entity, nextY, map, dungeonState, playerKeyTools, allowPits);
        if (nudge !== 0) {
          entity.x += nudge * Math.min(Math.abs(dy), 2.5);
        }
      }
    }
  }

  // Update elevation if crossing a vertical stair midpoint
  entity.z = map.resolveElevationOnStairs(entity.x, entity.y, entity.z);

  return { blockedX, blockedY };
}

function findCornerNudgeX(
  entity: MovableEntity,
  targetY: number,
  map: TileMap,
  dungeonState: DungeonLocalState,
  playerKeyTools: readonly string[] = [],
  allowPits = true,
): number {
  const maxProbe = 10;
  for (let offset = 2; offset <= maxProbe; offset += 2) {
    if (
      map.canOccupy(entity.x - offset, targetY, entity.radius, entity.z, dungeonState, playerKeyTools, allowPits)
    ) {
      return -1;
    }
    if (
      map.canOccupy(entity.x + offset, targetY, entity.radius, entity.z, dungeonState, playerKeyTools, allowPits)
    ) {
      return 1;
    }
  }
  return 0;
}

function findCornerNudgeY(
  entity: MovableEntity,
  targetX: number,
  map: TileMap,
  dungeonState: DungeonLocalState,
  playerKeyTools: readonly string[] = [],
  allowPits = true,
): number {
  const maxProbe = 10;
  for (let offset = 2; offset <= maxProbe; offset += 2) {
    if (
      map.canOccupy(targetX, entity.y - offset, entity.radius, entity.z, dungeonState, playerKeyTools, allowPits)
    ) {
      return -1;
    }
    if (
      map.canOccupy(targetX, entity.y + offset, entity.radius, entity.z, dungeonState, playerKeyTools, allowPits)
    ) {
      return 1;
    }
  }
  return 0;
}

/**
 * Locks 4-way cardinal facing from free 8-directional movement vector.
 */
export function resolveCardinalFacing(
  moveX: number,
  moveY: number,
  currentFacing: Direction,
): Direction {
  if (moveX === 0 && moveY === 0) return currentFacing;
  if (Math.abs(moveX) > Math.abs(moveY)) {
    return moveX > 0 ? 'right' : 'left';
  }
  if (Math.abs(moveY) > Math.abs(moveX)) {
    return moveY > 0 ? 'down' : 'up';
  }
  // Exact diagonal: keep current axis if still aligned, else prefer horizontal/vertical cleanly
  if (
    (currentFacing === 'left' && moveX < 0) ||
    (currentFacing === 'right' && moveX > 0) ||
    (currentFacing === 'up' && moveY < 0) ||
    (currentFacing === 'down' && moveY > 0)
  ) {
    return currentFacing;
  }
  return moveY > 0 ? 'down' : 'up';
}
