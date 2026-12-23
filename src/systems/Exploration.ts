/**
 * Tracks fog-of-war exploration across both the 8x6 Terresla Overworld and every
 * individual Dungeon / Village / Interior map at tile resolution.
 */
export interface MapVisibilityGrid {
  width: number;
  height: number;
  /** 1 = visited/revealed, 0 = shrouded in fog-of-war. */
  cells: Uint8Array;
}

export interface SerializedExplorationState {
  lastOverworldCoord: string;
  visitedMaps: string[];
  /** Map ID -> bit-packed hex visibility mask (1 bit per tile). */
  grids: Record<string, { width: number; height: number; bitsHex: string }>;
}

function packCellsToHex(cells: Uint8Array): string {
  const byteLen = Math.ceil(cells.length / 8);
  let hex = '';
  for (let b = 0; b < byteLen; b++) {
    let byte = 0;
    const base = b * 8;
    for (let bit = 0; bit < 8 && base + bit < cells.length; bit++) {
      if (cells[base + bit] === 1) {
        byte |= 1 << bit;
      }
    }
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

function unpackHexToCells(hex: string, length: number): Uint8Array {
  const cells = new Uint8Array(length);
  const byteLen = Math.min(Math.floor(hex.length / 2), Math.ceil(length / 8));
  for (let b = 0; b < byteLen; b++) {
    const byte = Number.parseInt(hex.slice(b * 2, b * 2 + 2), 16);
    if (Number.isNaN(byte)) continue;
    const base = b * 8;
    for (let bit = 0; bit < 8 && base + bit < length; bit++) {
      if ((byte & (1 << bit)) !== 0) {
        cells[base + bit] = 1;
      }
    }
  }
  return cells;
}

export class ExplorationTracker {
  private readonly visitedMaps = new Set<string>();
  private readonly grids = new Map<string, MapVisibilityGrid>();
  private lastOverworldCoord = 'D2';

  reset(): void {
    this.visitedMaps.clear();
    this.grids.clear();
    this.lastOverworldCoord = 'D2';
  }

  markMapEntered(mapId: string, width: number, height: number, gridCoord?: string): void {
    this.visitedMaps.add(mapId);
    if (gridCoord) {
      this.lastOverworldCoord = gridCoord;
    }
    if (!this.grids.has(mapId)) {
      this.grids.set(mapId, {
        width,
        height,
        cells: new Uint8Array(width * height),
      });
    }
  }

  /**
   * Reveals 100% of a sector/map's fog-of-war (used when pinging a Colonial Survey Tower
   * to uncover the surrounding 3x3 overworld block).
   */
  revealEntireMap(mapId: string, width: number, height: number): void {
    this.visitedMaps.add(mapId);
    const cells = new Uint8Array(width * height);
    cells.fill(1);
    this.grids.set(mapId, { width, height, cells });
  }

  /**
   * Reveals a circular fog-of-war radius (in tiles) around (tileX, tileY) on mapId.
   */
  revealAround(
    mapId: string,
    width: number,
    height: number,
    tileX: number,
    tileY: number,
    radiusTiles: number,
  ): void {
    let grid = this.grids.get(mapId);
    if (!grid) {
      grid = { width, height, cells: new Uint8Array(width * height) };
      this.grids.set(mapId, grid);
      this.visitedMaps.add(mapId);
    }

    const rSq = radiusTiles * radiusTiles;
    const minY = Math.max(0, tileY - radiusTiles);
    const maxY = Math.min(height - 1, tileY + radiusTiles);
    const minX = Math.max(0, tileX - radiusTiles);
    const maxX = Math.min(width - 1, tileX + radiusTiles);

    for (let y = minY; y <= maxY; y++) {
      const dy = y - tileY;
      const rowOffset = y * width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - tileX;
        if (dx * dx + dy * dy <= rSq) {
          grid.cells[rowOffset + x] = 1;
        }
      }
    }
  }

  hasVisitedMap(mapId: string): boolean {
    return this.visitedMaps.has(mapId);
  }

  isTileRevealed(mapId: string, tx: number, ty: number): boolean {
    const grid = this.grids.get(mapId);
    if (!grid) return false;
    if (tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height) return false;
    return grid.cells[ty * grid.width + tx] === 1;
  }

  getGrid(mapId: string): MapVisibilityGrid | undefined {
    return this.grids.get(mapId);
  }

  getVisitedOverworldCount(): number {
    let count = 0;
    for (const id of this.visitedMaps) {
      if (id.startsWith('ow_')) count += 1;
    }
    return count;
  }

  getExploredPercentage(mapId: string): number {
    const grid = this.grids.get(mapId);
    if (!grid || grid.cells.length === 0) return 0;
    let revealed = 0;
    for (let i = 0; i < grid.cells.length; i++) {
      if (grid.cells[i] === 1) revealed += 1;
    }
    return Math.round((revealed / grid.cells.length) * 100);
  }

  getLastOverworldCoord(): string {
    return this.lastOverworldCoord;
  }

  serialize(): SerializedExplorationState {
    const grids: SerializedExplorationState['grids'] = {};
    for (const [mapId, grid] of this.grids.entries()) {
      grids[mapId] = {
        width: grid.width,
        height: grid.height,
        bitsHex: packCellsToHex(grid.cells),
      };
    }
    return {
      lastOverworldCoord: this.lastOverworldCoord,
      visitedMaps: Array.from(this.visitedMaps),
      grids,
    };
  }

  deserialize(data: SerializedExplorationState | null | undefined): void {
    this.reset();
    if (!data) return;
    if (typeof data.lastOverworldCoord === 'string' && data.lastOverworldCoord.length > 0) {
      this.lastOverworldCoord = data.lastOverworldCoord;
    }
    if (Array.isArray(data.visitedMaps)) {
      for (const mapId of data.visitedMaps) {
        if (typeof mapId === 'string') {
          this.visitedMaps.add(mapId);
        }
      }
    }
    if (data.grids && typeof data.grids === 'object') {
      for (const [mapId, entry] of Object.entries(data.grids)) {
        if (!entry || typeof entry.width !== 'number' || typeof entry.height !== 'number') continue;
        const size = entry.width * entry.height;
        if (size <= 0 || size > 200_000) continue;
        this.visitedMaps.add(mapId);
        this.grids.set(mapId, {
          width: entry.width,
          height: entry.height,
          cells: unpackHexToCells(typeof entry.bitsHex === 'string' ? entry.bitsHex : '', size),
        });
      }
    }
  }
}
