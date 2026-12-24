import { TILE_SIZE } from '../config/game.ts';
import type { DungeonLocalState } from '../types/state.ts';
import type {
  Direction,
  Elevation,
  LedgeMeta,
  MapDefinition,
  PortalDef,
  StairMeta,
  SwitchComboRequirement,
  TileCell,
} from '../types/world.ts';

export const RAILING_THICKNESS_PX = 4;

export interface LedgeHopTarget {
  targetX: number;
  targetY: number;
  fromZ: Elevation;
  toZ: Elevation;
}

export interface LockedDoorHit {
  tileX: number;
  tileY: number;
  z: Elevation;
  doorId: string;
  dungeonId: string;
  requiredSwitchId?: string;
  requiredSwitchCombo?: SwitchComboRequirement;
  requiredKeyTool?: string;
  requiredKeyToolName?: string;
  requiresMiniBossDefeated?: boolean;
}

export interface SwitchHit {
  tileX: number;
  tileY: number;
  z: Elevation;
  switchId: string;
  dungeonId: string;
  label: string;
  toggleable?: boolean;
}

export function directionVector(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case 'up':
      return { dx: 0, dy: -1 };
    case 'down':
      return { dx: 0, dy: 1 };
    case 'left':
      return { dx: -1, dy: 0 };
    case 'right':
      return { dx: 1, dy: 0 };
  }
}

export function oppositeDirection(dir: Direction): Direction {
  switch (dir) {
    case 'up':
      return 'down';
    case 'down':
      return 'up';
    case 'left':
      return 'right';
    case 'right':
      return 'left';
  }
}

export class TileMap {
  readonly data: MapDefinition;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  private readonly stairIndex = new Map<string, StairMeta>();

  constructor(data: MapDefinition) {
    this.data = data;
    this.pixelWidth = data.width * TILE_SIZE;
    this.pixelHeight = data.height * TILE_SIZE;

    for (let z = 0; z < 3; z++) {
      const layer = data.layers[z as Elevation];
      for (let ty = 0; ty < data.height; ty++) {
        for (let tx = 0; tx < data.width; tx++) {
          const cell = layer[ty]?.[tx];
          if (cell?.kind === 'stairs' && cell.stairs) {
            this.stairIndex.set(`${tx},${ty}`, cell.stairs);
          }
        }
      }
    }
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.data.width && ty < this.data.height;
  }

  getTile(tx: number, ty: number, z: Elevation): TileCell {
    if (!this.inBounds(tx, ty)) {
      return { kind: 'wall' };
    }
    return this.data.layers[z][ty][tx];
  }

  getStairAt(tx: number, ty: number): StairMeta | undefined {
    return this.stairIndex.get(`${tx},${ty}`);
  }

  worldToTile(px: number, py: number): { tx: number; ty: number } {
    return {
      tx: Math.floor(px / TILE_SIZE),
      ty: Math.floor(py / TILE_SIZE),
    };
  }

  tileCenter(tx: number, ty: number): { x: number; y: number } {
    return {
      x: tx * TILE_SIZE + TILE_SIZE / 2,
      y: ty * TILE_SIZE + TILE_SIZE / 2,
    };
  }

  isSwitchTriggered(switchId: string, dungeonId: string, dungeonState: DungeonLocalState): boolean {
    const progress = dungeonState[dungeonId];
    return Boolean(progress && progress.triggeredSwitches.includes(switchId));
  }

  isDoorOpen(
    doorId: string,
    dungeonId: string,
    dungeonState: DungeonLocalState,
    requiredSwitchId?: string,
    requiredKeyTool?: string,
    playerKeyTools: readonly string[] = [],
    requiresMiniBossDefeated?: boolean,
    requiredSwitchCombo?: SwitchComboRequirement,
  ): boolean {
    if (requiredKeyTool) {
      return playerKeyTools.includes(requiredKeyTool);
    }
    const progress = dungeonState[dungeonId];
    if (!progress) return false;
    if (requiresMiniBossDefeated) {
      return progress.miniBossDefeated;
    }
    if (requiredSwitchCombo) {
      return requiredSwitchCombo.switchIds.every(
        (swId, idx) =>
          progress.triggeredSwitches.includes(swId) === Boolean(requiredSwitchCombo.targetPattern[idx]),
      );
    }
    if (requiredSwitchId && progress.triggeredSwitches.includes(requiredSwitchId)) {
      return true;
    }
    return progress.openedDoors.includes(doorId);
  }

  isPitTile(tx: number, ty: number, z: Elevation): boolean {
    if (!this.inBounds(tx, ty)) return false;
    return this.getTile(tx, ty, z).kind === 'pit';
  }

  isOverPit(x: number, y: number, z: Elevation): boolean {
    const { tx, ty } = this.worldToTile(x, y);
    return this.isPitTile(tx, ty, z);
  }

  isTileWalkableAtZ(
    tx: number,
    ty: number,
    z: Elevation,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[] = [],
    allowPits = true,
  ): boolean {
    if (!this.inBounds(tx, ty)) {
      return false;
    }

    const stair = this.getStairAt(tx, ty);
    if (stair && (z === stair.lowZ || z === stair.highZ)) {
      return true;
    }

    const cell = this.getTile(tx, ty, z);
    switch (cell.kind) {
      case 'ground':
      case 'bridge':
      case 'ledge':
      case 'accent':
      case 'portal':
      case 'switch':
      case 'rail_track':
      case 'dock':
        return true;
      case 'pit':
        return allowPits;
      case 'stairs':
        return Boolean(cell.stairs && (z === cell.stairs.lowZ || z === cell.stairs.highZ));
      case 'door':
        if (!cell.door) return false;
        return this.isDoorOpen(
          cell.door.doorId,
          cell.door.dungeonId,
          dungeonState,
          cell.door.requiredSwitchId,
          cell.door.requiredKeyTool,
          playerKeyTools,
          cell.door.requiresMiniBossDefeated,
          cell.door.requiredSwitchCombo,
        );
      case 'empty':
      case 'wall':
      case 'cliff':
      case 'pillar':
      case 'water':
      case 'lava':
      case 'flora':
      case 'crystal':
      case 'tree_trunk':
      case 'canopy':
      case 'building':
      case 'furniture':
      default:
        return false;
    }
  }

  /**
   * Computes normalized progress along a stair tile (0 = lowZ edge, 1 = highZ edge).
   */
  getStairProgress(x: number, y: number, tx: number, ty: number, stair: StairMeta): number {
    const localX = (x - tx * TILE_SIZE) / TILE_SIZE;
    const localY = (y - ty * TILE_SIZE) / TILE_SIZE;
    switch (stair.upDir) {
      case 'up':
        return 1 - localY;
      case 'down':
        return localY;
      case 'right':
        return localX;
      case 'left':
        return 1 - localX;
    }
  }

  /**
   * Resolves an entity's elevation z if its center is currently on a stair tile.
   */
  resolveElevationOnStairs(x: number, y: number, currentZ: Elevation): Elevation {
    const { tx, ty } = this.worldToTile(x, y);
    const stair = this.getStairAt(tx, ty);
    if (!stair) return currentZ;
    if (currentZ !== stair.lowZ && currentZ !== stair.highZ) return currentZ;

    const progress = this.getStairProgress(x, y, tx, ty, stair);
    return progress >= 0.5 ? stair.highZ : stair.lowZ;
  }

  /**
   * Validates whether an entity AABB centered at (x, y) with half-extent `radius`
   * can legally occupy this position at elevation `z`.
   * Handles solid walls, bridge pillars (z=0), bridge railings (z=1), locked doors,
   * and seamless bidirectional stair crossings.
   */
  canOccupy(
    x: number,
    y: number,
    radius: number,
    z: Elevation,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[] = [],
    allowPits = true,
  ): boolean {
    const left = x - radius;
    const right = x + radius;
    const top = y - radius;
    const bottom = y + radius;

    if (left < 0 || top < 0 || right > this.pixelWidth || bottom > this.pixelHeight) {
      return false;
    }

    const { tx: ctx, ty: cty } = this.worldToTile(x, y);
    const centerStair = this.getStairAt(ctx, cty);
    const onActiveStair =
      centerStair && (z === centerStair.lowZ || z === centerStair.highZ) ? centerStair : undefined;

    const minTx = Math.floor(left / TILE_SIZE);
    const maxTx = Math.floor((right - 0.001) / TILE_SIZE);
    const minTy = Math.floor(top / TILE_SIZE);
    const maxTy = Math.floor((bottom - 0.001) / TILE_SIZE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        let checkZ: Elevation = z;

        if (onActiveStair) {
          const { dx: upDx, dy: upDy } = directionVector(onActiveStair.upDir);
          const relX = tx - ctx;
          const relY = ty - cty;
          const dot = relX * upDx + relY * upDy;
          if (dot > 0) {
            checkZ = onActiveStair.highZ;
          } else if (dot < 0) {
            checkZ = onActiveStair.lowZ;
          }
        }

        if (!this.isTileWalkableAtZ(tx, ty, checkZ, dungeonState, playerKeyTools, allowPits)) {
          return false;
        }

        // Check bridge railings on this elevation
        const cell = this.getTile(tx, ty, checkZ);
        if (cell.kind === 'bridge' && cell.railings) {
          const tileLeft = tx * TILE_SIZE;
          const tileRight = tileLeft + TILE_SIZE;
          const tileTop = ty * TILE_SIZE;
          const tileBottom = tileTop + TILE_SIZE;

          if (cell.railings.north && top < tileTop + RAILING_THICKNESS_PX) {
            return false;
          }
          if (cell.railings.south && bottom > tileBottom - RAILING_THICKNESS_PX) {
            return false;
          }
          if (cell.railings.west && left < tileLeft + RAILING_THICKNESS_PX) {
            return false;
          }
          if (cell.railings.east && right > tileRight - RAILING_THICKNESS_PX) {
            return false;
          }
        }
      }
    }

    return true;
  }

  /**
   * Checks if an entity at (x, y, z) attempting to move along (moveX, moveY)
   * is stepping off a one-way ledge.
   */
  checkLedgeHop(
    x: number,
    y: number,
    z: Elevation,
    moveX: number,
    moveY: number,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[] = [],
  ): LedgeHopTarget | null {
    if (z === 0) return null;

    const { tx, ty } = this.worldToTile(x, y);
    const cell = this.getTile(tx, ty, z);
    if (cell.kind !== 'ledge' || !cell.ledge) return null;

    const ledge: LedgeMeta = cell.ledge;
    const { dx, dy } = directionVector(ledge.dropDir);

    // Must be actively moving in the ledge drop direction
    const dot = moveX * dx + moveY * dy;
    if (dot < 0.45) return null;

    // Must be close to the drop edge of the ledge tile
    const localX = (x - tx * TILE_SIZE) / TILE_SIZE;
    const localY = (y - ty * TILE_SIZE) / TILE_SIZE;
    const edgeThreshold = 0.62;

    const nearEdge =
      (ledge.dropDir === 'down' && localY >= edgeThreshold) ||
      (ledge.dropDir === 'up' && localY <= 1 - edgeThreshold) ||
      (ledge.dropDir === 'right' && localX >= edgeThreshold) ||
      (ledge.dropDir === 'left' && localX <= 1 - edgeThreshold);

    if (!nearEdge) return null;

    const targetTx = tx + dx * ledge.dropDistanceTiles;
    const targetTy = ty + dy * ledge.dropDistanceTiles;
    const toZ = (z - 1) as Elevation;

    if (!this.isTileWalkableAtZ(targetTx, targetTy, toZ, dungeonState, playerKeyTools)) {
      return null;
    }

    const landingCenter = this.tileCenter(targetTx, targetTy);
    // Preserve lateral alignment along the perpendicular axis
    const targetX = dx !== 0 ? landingCenter.x : x;
    const targetY = dy !== 0 ? landingCenter.y : y;

    return {
      targetX,
      targetY,
      fromZ: z,
      toZ,
    };
  }

  /**
   * Finds a locked door directly in front of or immediately touching an entity on layer z.
   */
  findNearbyLockedDoor(
    x: number,
    y: number,
    z: Elevation,
    facing: Direction,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[] = [],
  ): LockedDoorHit | null {
    const { dx, dy } = directionVector(facing);
    const probePoints = [
      { px: x + dx * 22, py: y + dy * 22 },
      { px: x + dx * 14, py: y + dy * 14 },
    ];

    for (const pt of probePoints) {
      const { tx, ty } = this.worldToTile(pt.px, pt.py);
      const cell = this.getTile(tx, ty, z);
      if (cell.kind === 'door' && cell.door) {
        if (
          !this.isDoorOpen(
            cell.door.doorId,
            cell.door.dungeonId,
            dungeonState,
            cell.door.requiredSwitchId,
            cell.door.requiredKeyTool,
            playerKeyTools,
            cell.door.requiresMiniBossDefeated,
            cell.door.requiredSwitchCombo,
          )
        ) {
          return {
            tileX: tx,
            tileY: ty,
            z,
            doorId: cell.door.doorId,
            dungeonId: cell.door.dungeonId,
            requiredSwitchId: cell.door.requiredSwitchId,
            requiredSwitchCombo: cell.door.requiredSwitchCombo,
            requiredKeyTool: cell.door.requiredKeyTool,
            requiredKeyToolName: cell.door.requiredKeyToolName,
            requiresMiniBossDefeated: cell.door.requiresMiniBossDefeated,
          };
        }
      }
    }

    return null;
  }

  /**
   * Finds an un-triggered or nearby industrial breaker switch at or adjacent to (x, y, z).
   */
  findNearbySwitch(x: number, y: number, z: Elevation): SwitchHit | null {
    const { tx: ctx, ty: cty } = this.worldToTile(x, y);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = ctx + dx;
        const ty = cty + dy;
        const cell = this.getTile(tx, ty, z);
        if (cell.kind === 'switch' && cell.switchMeta) {
          const center = this.tileCenter(tx, ty);
          if (Math.hypot(center.x - x, center.y - y) <= 26) {
            return {
              tileX: tx,
              tileY: ty,
              z,
              switchId: cell.switchMeta.switchId,
              dungeonId: cell.switchMeta.dungeonId,
              label: cell.switchMeta.label,
              toggleable: cell.switchMeta.toggleable,
            };
          }
        }
      }
    }
    return null;
  }

  /**
   * Returns the portal overlapping world position (x, y) at elevation z, if any.
   */
  findPortalAt(x: number, y: number, z: Elevation): PortalDef | null {
    const portals = this.data.portals;
    if (!portals || portals.length === 0) return null;
    const { tx, ty } = this.worldToTile(x, y);
    for (const p of portals) {
      if (p.z !== z) continue;
      const w = p.width ?? 1;
      const h = p.height ?? 1;
      if (tx >= p.tileX && tx < p.tileX + w && ty >= p.tileY && ty < p.tileY + h) {
        return p;
      }
    }
    return null;
  }
}
