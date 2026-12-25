import type { Direction } from '../types/world.ts';
import { getRiverCenterX } from '../world/overworld/sectorBuilder.ts';

export type FerryDockId = 'west' | 'east' | 'south' | 'south_west';

export interface FerryDockDef {
  id: FerryDockId;
  name: string;
  shortLabel: string;
  mapId: string;
  coord: string;
  col: number;
  row: number;
  bank: 'west' | 'east';
  dockTileX: number;
  dockTileY: number;
  landingTileX: number;
  landingTileY: number;
  landingFacing: Direction;
  requiredFlags: readonly string[];
}

export const FERRY_DOCKS: readonly FerryDockDef[] = [
  {
    id: 'west',
    name: 'West River Dock',
    shortLabel: 'D4 West',
    mapId: 'ow_D4',
    coord: 'D4',
    col: 4,
    row: 3,
    bank: 'west',
    dockTileX: getRiverCenterX(3, 13) - 3,
    dockTileY: 13,
    landingTileX: getRiverCenterX(3, 13) - 4,
    landingTileY: 13,
    landingFacing: 'left',
    requiredFlags: ['boat_repaired'],
  },
  {
    id: 'east',
    name: 'East River Dock',
    shortLabel: 'D4 East',
    mapId: 'ow_D4',
    coord: 'D4',
    col: 4,
    row: 3,
    bank: 'east',
    dockTileX: getRiverCenterX(3, 13) + 3,
    dockTileY: 13,
    landingTileX: getRiverCenterX(3, 13) + 4,
    landingTileY: 13,
    landingFacing: 'right',
    requiredFlags: [], // Pre-working landing on the East bank so repairing any West dock lets you cross!
  },
  {
    id: 'south_west',
    name: 'South West Dock',
    shortLabel: 'E4 West',
    mapId: 'ow_E4',
    coord: 'E4',
    col: 4,
    row: 4,
    bank: 'west',
    dockTileX: getRiverCenterX(4, 13) - 3,
    dockTileY: 13,
    landingTileX: getRiverCenterX(4, 13) - 4,
    landingTileY: 13,
    landingFacing: 'left',
    requiredFlags: ['dock_south_repaired'],
  },
  {
    id: 'south',
    name: 'South Cove Dock',
    shortLabel: 'E4 East',
    mapId: 'ow_E4',
    coord: 'E4',
    col: 4,
    row: 4,
    bank: 'east',
    dockTileX: getRiverCenterX(4, 13) + 3,
    dockTileY: 13,
    landingTileX: getRiverCenterX(4, 13) + 4,
    landingTileY: 13,
    landingFacing: 'right',
    requiredFlags: ['dock_south_repaired'],
  },
];

export function getFerryDockById(id: FerryDockId): FerryDockDef {
  return FERRY_DOCKS.find((d) => d.id === id) ?? FERRY_DOCKS[0];
}

export function isFerryDockWorking(dock: FerryDockDef, worldFlags: readonly string[]): boolean {
  return dock.requiredFlags.every((flag) => worldFlags.includes(flag));
}

/**
 * Returns every OTHER working dock the player can ferry to from `fromDockId`.
 */
export function getAvailableFerryDestinations(
  fromDockId: FerryDockId,
  worldFlags: readonly string[],
): FerryDockDef[] {
  return FERRY_DOCKS.filter((d) => d.id !== fromDockId && isFerryDockWorking(d, worldFlags));
}

/**
 * Picks the next destination dock when pressing an arrow/D-pad direction in the Ferry Map Modal.
 * Prefers spatial movement along the river grid (west/east bank, north/south sector),
 * falling back to clean wrap-around cycling so arrow keys never feel stuck.
 */
export function selectNextFerryDock(
  currentId: FerryDockId,
  available: readonly FerryDockDef[],
  dir: Direction,
): FerryDockId {
  if (available.length === 0) return currentId;
  if (available.length === 1) return available[0].id;

  const curIdx = available.findIndex((d) => d.id === currentId);
  const cur = curIdx >= 0 ? available[curIdx] : available[0];

  if (dir === 'left' || dir === 'right') {
    const targetBank = dir === 'left' ? 'west' : 'east';
    const sameRow = available.find((d) => d.id !== cur.id && d.row === cur.row && d.bank === targetBank);
    if (sameRow) return sameRow.id;
    const anyBank = available.find((d) => d.id !== cur.id && d.bank === targetBank);
    if (anyBank) return anyBank.id;
  } else {
    const wantSmallerRow = dir === 'up';
    const sameBank = available.find(
      (d) =>
        d.id !== cur.id &&
        d.bank === cur.bank &&
        (wantSmallerRow ? d.row < cur.row : d.row > cur.row),
    );
    if (sameBank) return sameBank.id;
    const anyRow = available.find(
      (d) => d.id !== cur.id && (wantSmallerRow ? d.row < cur.row : d.row > cur.row),
    );
    if (anyRow) return anyRow.id;
  }

  const step = dir === 'right' || dir === 'down' ? 1 : -1;
  const baseIdx = curIdx >= 0 ? curIdx : 0;
  return available[(baseIdx + step + available.length) % available.length].id;
}
