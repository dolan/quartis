import type { Direction, Elevation, TileCell } from '../types/world.ts';

export function createLayer(width: number, height: number, fill: TileCell['kind']): TileCell[][] {
  return Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ kind: fill })),
  );
}

export function fillRect(
  layer: TileCell[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  factory: (x: number, y: number) => TileCell,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (y >= 0 && y < layer.length && x >= 0 && x < layer[0].length) {
        layer[y][x] = factory(x, y);
      }
    }
  }
}

export function addPerimeterWalls(layer: TileCell[][], width: number, height: number): void {
  for (let x = 0; x < width; x++) {
    layer[0][x] = { kind: 'wall' };
    layer[height - 1][x] = { kind: 'wall' };
  }
  for (let y = 0; y < height; y++) {
    layer[y][0] = { kind: 'wall' };
    layer[y][width - 1] = { kind: 'wall' };
  }
}

export function paintGroundVariants(
  layer: TileCell[][],
  width: number,
  height: number,
  mod = 4,
): void {
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      layer[y][x] = { kind: 'ground', variant: (x * 7 + y * 13) % mod };
    }
  }
}

/**
 * Carves an elevated plateau on `highLayer` (`highZ = lowZ + 1`), placing solid wall fill
 * under the plateau on `lowLayer` and a south-facing cliff row on `y1 + 1` of `lowLayer`.
 */
export function buildPlateau(
  lowLayer: TileCell[][],
  highLayer: TileCell[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  withSouthCliff = true,
): void {
  fillRect(lowLayer, x0, y0, x1, y1, () => ({ kind: 'wall' }));
  if (withSouthCliff) {
    fillRect(lowLayer, x0, y1 + 1, x1, y1 + 1, () => ({ kind: 'cliff' }));
  }
  fillRect(highLayer, x0, y0, x1, y1, (x, y) => ({
    kind: 'ground',
    variant: (x * 5 + y * 11) % 3,
  }));
}

export function placeStairs(
  lowLayer: TileCell[][],
  highLayer: TileCell[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lowZ: Elevation,
  highZ: Elevation,
  upDir: Direction,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      lowLayer[y][x] = {
        kind: 'stairs',
        stairs: { lowZ, highZ, upDir },
      };
      highLayer[y][x] = { kind: 'empty' };
    }
  }
}

export function placeHorizontalBridge(
  z0: TileCell[][],
  z1: TileCell[][],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  addCornerPillars = true,
): void {
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      z1[y][x] = {
        kind: 'bridge',
        railings: {
          north: y === y0,
          south: y === y1,
        },
      };
    }
  }
  if (addCornerPillars) {
    z0[y0][x0] = { kind: 'pillar' };
    z0[y1][x0] = { kind: 'pillar' };
    z0[y0][x1] = { kind: 'pillar' };
    z0[y1][x1] = { kind: 'pillar' };
  }
}

export function placeVerticalBridge(
  z0: TileCell[][],
  z1: TileCell[][],
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  addCornerPillars = true,
): void {
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      z1[y][x] = {
        kind: 'bridge',
        railings: {
          west: x === x0,
          east: x === x1,
        },
      };
    }
  }
  if (addCornerPillars) {
    z0[y0][x0] = { kind: 'pillar' };
    z0[y0][x1] = { kind: 'pillar' };
    z0[y1][x0] = { kind: 'pillar' };
    z0[y1][x1] = { kind: 'pillar' };
  }
}

export function placePortalTiles(
  layer: TileCell[][],
  tileX: number,
  tileY: number,
  width = 1,
  height = 1,
  variant = 0,
): void {
  for (let y = tileY; y < tileY + height; y++) {
    for (let x = tileX; x < tileX + width; x++) {
      layer[y][x] = { kind: 'portal', variant };
    }
  }
}

/**
 * Carves a clean 4-tile-wide seamless overworld border crossing on the specified map edge
 * (`variant = 10..13` encodes directional road chevrons: 10=N, 11=S, 12=W, 13=E).
 */
export function carveBorderCrossing(
  layer: TileCell[][],
  edge: Direction,
  startCoord: number,
  span: number,
  width: number,
  height: number,
): { tileX: number; tileY: number; width: number; height: number } {
  if (edge === 'up') {
    placePortalTiles(layer, startCoord, 0, span, 1, 10);
    return { tileX: startCoord, tileY: 0, width: span, height: 1 };
  }
  if (edge === 'down') {
    placePortalTiles(layer, startCoord, height - 1, span, 1, 11);
    return { tileX: startCoord, tileY: height - 1, width: span, height: 1 };
  }
  if (edge === 'left') {
    placePortalTiles(layer, 0, startCoord, 1, span, 12);
    return { tileX: 0, tileY: startCoord, width: 1, height: span };
  }
  placePortalTiles(layer, width - 1, startCoord, 1, span, 13);
  return { tileX: width - 1, tileY: startCoord, width: 1, height: span };
}

/**
 * Places scattered olive/russet/bronze Terresla flora clusters (INV-ENV-01) safely on open ground.
 */
export function scatterTerreslaFlora(
  layer: TileCell[][],
  coords: Array<[number, number]>,
): void {
  for (const [x, y] of coords) {
    if (y > 0 && y < layer.length - 1 && x > 0 && x < layer[0].length - 1) {
      if (layer[y][x].kind === 'ground') {
        layer[y][x] = { kind: 'flora', variant: (x * 3 + y * 5) % 3 };
      }
    }
  }
}

/**
 * Places a Terresla canopy tree: solid trunk on z = 0, and overhanging foliage canopy on z = 1
 * so entities at z = 0 naturally walk underneath partial tree canopy cover!
 */
export function placeCanopyTree(
  z0: TileCell[][],
  z1: TileCell[][],
  tx: number,
  ty: number,
  variant = 0,
): void {
  const h = z0.length;
  const w = z0[0].length;
  if (tx <= 1 || tx >= w - 2 || ty <= 2 || ty >= h - 2) return;
  if (z0[ty][tx].kind !== 'ground') return;

  z0[ty][tx] = { kind: 'tree_trunk', variant };

  // Overhanging 3x2 canopy on z=1 above trunk (entities walk under rows ty-2 and ty-1!)
  for (let cy = ty - 2; cy <= ty - 1; cy++) {
    for (let cx = tx - 1; cx <= tx + 1; cx++) {
      if (cy >= 0 && cy < h && cx >= 0 && cx < w && z1[cy][cx].kind === 'empty') {
        z1[cy][cx] = { kind: 'canopy', variant };
      }
    }
  }
}

/**
 * Places a colonial-industrial building footprint on a layer, with an enterable doorway portal
 * centered along its southern facade (variant = 20).
 */
export function placeBuilding(
  layer: TileCell[][],
  x: number,
  y: number,
  w: number,
  h: number,
  doorOffsetX = Math.floor(w / 2),
  roofVariant = 0,
): { doorTileX: number; doorTileY: number } {
  for (let by = y; by < y + h; by++) {
    for (let bx = x; bx < x + w; bx++) {
      if (by >= 0 && by < layer.length && bx >= 0 && bx < layer[0].length) {
        const isRoof = by < y + h - 1;
        layer[by][bx] = {
          kind: 'building',
          variant: isRoof ? roofVariant : roofVariant + 10,
        };
      }
    }
  }
  const doorTileX = x + doorOffsetX;
  const doorTileY = y + h - 1;
  layer[doorTileY][doorTileX] = { kind: 'portal', variant: 20 };
  return { doorTileX, doorTileY };
}

/**
 * Places a Dragon-Warrior-style Overworld Settlement Gate emblem (variant = 30) on the world map.
 */
export function placeVillageGate(
  layer: TileCell[][],
  x: number,
  y: number,
  roofVariant = 0,
): { gateTileX: number; gateTileY: number } {
  // Compact 3x2 town miniature cluster with enterable south gate tile
  for (let by = y; by < y + 2; by++) {
    for (let bx = x; bx < x + 3; bx++) {
      layer[by][bx] = { kind: 'building', variant: by === y ? roofVariant : roofVariant + 10 };
    }
  }
  layer[y + 1][x + 1] = { kind: 'portal', variant: 30 };
  return { gateTileX: x + 1, gateTileY: y + 1 };
}

/**
 * Places an interactive industrial breaker switch on a layer (Floor/Wall Breaker).
 */
export function placeSwitch(
  layer: TileCell[][],
  tx: number,
  ty: number,
  switchId: string,
  dungeonId: string,
  label: string,
): void {
  layer[ty][tx] = {
    kind: 'switch',
    switchMeta: { switchId, dungeonId, label },
  };
}
