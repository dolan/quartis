import { TILE_SIZE } from '../config/game.ts';
import type { Elevation, RegionTheme, TileCell } from '../types/world.ts';
import type { TileMap } from '../world/TileMap.ts';
import { getTerrainTile, getThemeGroundTile } from './SpriteAssets.ts';

export interface NeighborMask {
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
  nw: boolean;
  ne: boolean;
  sw: boolean;
  se: boolean;
  allSame: boolean;
}

/**
 * Deterministic 32-bit integer hash for stable per-tile variation without flicker.
 */
export function tileHash(tx: number, ty: number, salt = 0): number {
  let h = (Math.imul(tx, 374761393) + Math.imul(ty, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Samples 8-way neighbors on layer `z` using `matches`. Out-of-bounds tiles are treated
 * as matching so terrain reaching the map edge remains flush with the border.
 */
export function getNeighborMask(
  map: TileMap,
  tx: number,
  ty: number,
  z: Elevation,
  matches: (cell: TileCell) => boolean,
): NeighborMask {
  const check = (dx: number, dy: number): boolean => {
    const nx = tx + dx;
    const ny = ty + dy;
    if (!map.inBounds(nx, ny)) return true;
    return matches(map.getTile(nx, ny, z));
  };

  const n = check(0, -1);
  const s = check(0, 1);
  const e = check(1, 0);
  const w = check(-1, 0);
  const nw = check(-1, -1);
  const ne = check(1, -1);
  const sw = check(-1, 1);
  const se = check(1, 1);

  return {
    n,
    s,
    e,
    w,
    nw,
    ne,
    sw,
    se,
    allSame: n && s && e && w && nw && ne && sw && se,
  };
}

/**
 * Draws a tile image with deterministic flip/rotation variation so large open floors
 * never look like a stamped checkerboard grid.
 */
export function drawVariedTileImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  px: number,
  py: number,
  tx: number,
  ty: number,
  options: { allowFlip?: boolean; allowRotate?: boolean } = {},
): void {
  const { allowFlip = true, allowRotate = true } = options;
  if (!allowFlip && !allowRotate) {
    ctx.drawImage(img, px, py, TILE_SIZE, TILE_SIZE);
    return;
  }

  const h = tileHash(tx, ty, 17);
  const flipX = allowFlip && (h & 1) === 1 ? -1 : 1;
  const flipY = allowFlip && (h & 2) === 2 ? -1 : 1;
  const rotSteps = allowRotate ? (h >>> 2) & 3 : 0;

  if (flipX === 1 && flipY === 1 && rotSteps === 0) {
    ctx.drawImage(img, px, py, TILE_SIZE, TILE_SIZE);
    return;
  }

  ctx.save();
  ctx.translate(px + TILE_SIZE / 2, py + TILE_SIZE / 2);
  if (rotSteps !== 0) {
    ctx.rotate((rotSteps * Math.PI) / 2);
  }
  ctx.scale(flipX, flipY);
  ctx.drawImage(img, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
  ctx.restore();
}

/**
 * Draws base ground tile with randomized orientation (for organic biomes) and sparse,
 * low-contrast pixel micro-details so wide terrain stretches feel natural rather than tiled.
 */
export function drawOrganicGround(
  ctx: CanvasRenderingContext2D,
  theme: RegionTheme,
  fallbackColors: readonly string[],
  px: number,
  py: number,
  z: Elevation,
  tx: number,
  ty: number,
): void {
  const groundImg = getThemeGroundTile(theme);
  const isArchitectural =
    theme === 'terresla_village' ||
    theme === 'interior' ||
    theme === 'aquatis' ||
    theme === 'dead_drop';

  if (groundImg) {
    drawVariedTileImage(ctx, groundImg, px, py, tx, ty, {
      allowFlip: !isArchitectural,
      allowRotate: !isArchitectural,
    });

    // Subtle elevation lift on z=1 and z=2 plateaus (no checkerboard darkening!)
    if (z === 1) {
      ctx.fillStyle = 'rgba(255, 245, 214, 0.10)';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    } else if (z === 2) {
      ctx.fillStyle = 'rgba(255, 248, 224, 0.19)';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    }
  } else {
    const h = tileHash(tx, ty, 3);
    ctx.fillStyle = fallbackColors[h % fallbackColors.length];
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  }

  drawGroundMicroDetails(ctx, theme, px, py, tx, ty);
}

/**
 * Sparse deterministic pixel-art surface variation (pebbles, faint grass blades,
 * notched slab wear, or basalt micro-cracks) applied to ~32% of tiles.
 */
function drawGroundMicroDetails(
  ctx: CanvasRenderingContext2D,
  theme: RegionTheme,
  px: number,
  py: number,
  tx: number,
  ty: number,
): void {
  const h = tileHash(tx, ty, 53);
  const roll = h % 100;
  if (roll >= 34) return;

  const ox = 5 + ((h >>> 8) % 18);
  const oy = 5 + ((h >>> 14) % 18);
  const style = (h >>> 20) % 4;

  if (theme === 'terresla_grassland' || theme === 'terresla_forest') {
    if (style === 0) {
      // Soft amber-olive soil/moss patch
      ctx.fillStyle = 'rgba(62, 52, 28, 0.22)';
      ctx.fillRect(px + ox, py + oy, 6, 4);
      ctx.fillRect(px + ox + 1, py + oy - 1, 4, 6);
    } else if (style === 1) {
      // Tiny olive/russet pebble pair
      ctx.fillStyle = 'rgba(42, 36, 22, 0.34)';
      ctx.fillRect(px + ox, py + oy, 3, 2);
      ctx.fillStyle = 'rgba(182, 162, 108, 0.32)';
      ctx.fillRect(px + ox, py + oy, 2, 1);
      ctx.fillStyle = 'rgba(42, 36, 22, 0.28)';
      ctx.fillRect(px + ox + 5, py + oy + 3, 2, 2);
    } else if (style === 2) {
      // Subtle fallen russet leaf / dry tuft
      ctx.fillStyle = 'rgba(138, 72, 36, 0.35)';
      ctx.fillRect(px + ox, py + oy, 2, 2);
      ctx.fillRect(px + ox + 2, py + oy + 1, 2, 1);
    } else {
      // Light sun-dappled grass blades
      ctx.fillStyle = 'rgba(196, 186, 106, 0.28)';
      ctx.fillRect(px + ox, py + oy, 1, 3);
      ctx.fillRect(px + ox + 2, py + oy + 1, 1, 2);
      ctx.fillRect(px + ox + 4, py + oy, 1, 2);
    }
    return;
  }

  if (theme === 'terresla_village') {
    if (style === 0) {
      // Subtle weathered mortar notch / hairline crack
      ctx.fillStyle = 'rgba(66, 48, 32, 0.25)';
      ctx.fillRect(px + ox, py + oy, 4, 1);
      ctx.fillRect(px + ox + 3, py + oy + 1, 2, 1);
    } else if (style === 1) {
      // Soft dust drift over flagstone corner
      ctx.fillStyle = 'rgba(188, 158, 114, 0.22)';
      ctx.fillRect(px + ox, py + oy, 5, 3);
    } else {
      // Tiny worn pebble
      ctx.fillStyle = 'rgba(72, 54, 38, 0.26)';
      ctx.fillRect(px + ox, py + oy, 2, 2);
    }
    return;
  }

  if (theme === 'terresla_wetland') {
    ctx.fillStyle = style < 2 ? 'rgba(18, 44, 48, 0.32)' : 'rgba(116, 168, 150, 0.22)';
    ctx.fillRect(px + ox, py + oy, 5, 2);
    ctx.fillRect(px + ox + 1, py + oy + 2, 3, 1);
    return;
  }

  if (theme === 'terresla_badlands' || theme === 'terresla_overworld') {
    ctx.fillStyle = style < 2 ? 'rgba(54, 34, 22, 0.30)' : 'rgba(176, 128, 84, 0.24)';
    ctx.fillRect(px + ox, py + oy, 4, 2);
    ctx.fillRect(px + ox + 5, py + oy + 2, 2, 2);
    return;
  }

  if (
    theme === 'terresla_mountain' ||
    theme === 'terresla_volcanic' ||
    theme === 'stratoa' ||
    theme === 'magmasa'
  ) {
    // Basalt fracture / ash fleck
    ctx.fillStyle = 'rgba(12, 10, 14, 0.35)';
    ctx.fillRect(px + ox, py + oy, 5, 1);
    ctx.fillRect(px + ox + 4, py + oy + 1, 3, 1);
    if (theme === 'magmasa' || theme === 'terresla_volcanic') {
      if (style === 3) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
        ctx.fillRect(px + ox + 1, py + oy + 1, 2, 1);
      }
    }
    return;
  }

  if (theme === 'terresla_karst' || theme === 'quartis') {
    ctx.fillStyle = style === 0 ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.32)';
    ctx.fillRect(px + ox, py + oy, 4, 2);
    ctx.fillRect(px + ox + 2, py + oy + 2, 2, 1);
  }
}

/**
 * Traces a pixel-stepped organic polygon for a tile with rounded/notched outer corners
 * and deterministic notched indentations along exposed edges (breaking square edges).
 */
export function traceOrganicTilePath(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tx: number,
  ty: number,
  mask: NeighborMask,
  cornerRadius = 8,
  notchDepth = 3,
): void {
  const s = TILE_SIZE;
  const h = tileHash(tx, ty, 97);

  const roundNW = !mask.n && !mask.w;
  const roundNE = !mask.n && !mask.e;
  const roundSE = !mask.s && !mask.e;
  const roundSW = !mask.s && !mask.w;

  const rNW = roundNW ? cornerRadius + (h & 1) : 0;
  const rNE = roundNE ? cornerRadius + ((h >>> 1) & 1) : 0;
  const rSE = roundSE ? cornerRadius + ((h >>> 2) & 1) : 0;
  const rSW = roundSW ? cornerRadius + ((h >>> 3) & 1) : 0;

  // Deterministic edge notch offsets (inward 1..notchDepth px)
  const n1 = !mask.n ? 1 + ((h >>> 4) % notchDepth) : 0;
  const n2 = !mask.n ? 1 + ((h >>> 6) % notchDepth) : 0;
  const e1 = !mask.e ? 1 + ((h >>> 8) % notchDepth) : 0;
  const e2 = !mask.e ? 1 + ((h >>> 10) % notchDepth) : 0;
  const s1 = !mask.s ? 1 + ((h >>> 12) % notchDepth) : 0;
  const s2 = !mask.s ? 1 + ((h >>> 14) % notchDepth) : 0;
  const w1 = !mask.w ? 1 + ((h >>> 16) % notchDepth) : 0;
  const w2 = !mask.w ? 1 + ((h >>> 18) % notchDepth) : 0;

  const topBase = !mask.n ? 2 : 0;
  const rightBase = !mask.e ? s - 2 : s;
  const bottomBase = !mask.s ? s - 2 : s;
  const leftBase = !mask.w ? 2 : 0;

  ctx.beginPath();

  // Start at top-left (after NW corner notch)
  if (rNW > 0) {
    ctx.moveTo(px + rNW, py + topBase);
  } else {
    ctx.moveTo(px + leftBase, py + topBase);
  }

  // Top edge (notched if exposed)
  if (!mask.n) {
    ctx.lineTo(px + 11, py + topBase + n1);
    ctx.lineTo(px + 16, py + topBase);
    ctx.lineTo(px + 21, py + topBase + n2);
  }

  // NE corner
  if (rNE > 0) {
    ctx.lineTo(px + s - rNE, py + topBase);
    ctx.lineTo(px + s - Math.round(rNE * 0.5), py + Math.round(rNE * 0.45));
    ctx.lineTo(px + rightBase, py + rNE);
  } else {
    ctx.lineTo(px + rightBase, py + topBase);
  }

  // Right edge (notched if exposed)
  if (!mask.e) {
    ctx.lineTo(px + rightBase - e1, py + 11);
    ctx.lineTo(px + rightBase, py + 17);
    ctx.lineTo(px + rightBase - e2, py + 22);
  }

  // SE corner
  if (rSE > 0) {
    ctx.lineTo(px + rightBase, py + s - rSE);
    ctx.lineTo(px + s - Math.round(rSE * 0.45), py + s - Math.round(rSE * 0.5));
    ctx.lineTo(px + s - rSE, py + bottomBase);
  } else {
    ctx.lineTo(px + rightBase, py + bottomBase);
  }

  // Bottom edge (notched if exposed)
  if (!mask.s) {
    ctx.lineTo(px + 21, py + bottomBase - s1);
    ctx.lineTo(px + 15, py + bottomBase);
    ctx.lineTo(px + 10, py + bottomBase - s2);
  }

  // SW corner
  if (rSW > 0) {
    ctx.lineTo(px + rSW, py + bottomBase);
    ctx.lineTo(px + Math.round(rSW * 0.5), py + s - Math.round(rSW * 0.45));
    ctx.lineTo(px + leftBase, py + s - rSW);
  } else {
    ctx.lineTo(px + leftBase, py + bottomBase);
  }

  // Left edge (notched if exposed)
  if (!mask.w) {
    ctx.lineTo(px + leftBase + w1, py + 21);
    ctx.lineTo(px + leftBase, py + 15);
    ctx.lineTo(px + leftBase + w2, py + 10);
  }

  // NW corner close
  if (rNW > 0) {
    ctx.lineTo(px + leftBase, py + rNW);
    ctx.lineTo(px + Math.round(rNW * 0.45), py + Math.round(rNW * 0.5));
  }

  ctx.closePath();
}

/**
 * Traces ONLY the exposed outer edges and rounded outer corners of a tile (never internal
 * edges shared with neighboring tiles of the same terrain) so stroking shorelines, basalt
 * rims, foam, or road borders produces one seamless contiguous boundary with zero internal grid lines.
 */
export function traceExposedBoundary(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tx: number,
  ty: number,
  mask: NeighborMask,
  cornerRadius = 8,
  notchDepth = 3,
): void {
  const s = TILE_SIZE;
  const h = tileHash(tx, ty, 97);

  const roundNW = !mask.n && !mask.w;
  const roundNE = !mask.n && !mask.e;
  const roundSE = !mask.s && !mask.e;
  const roundSW = !mask.s && !mask.w;

  const rNW = roundNW ? cornerRadius + (h & 1) : 0;
  const rNE = roundNE ? cornerRadius + ((h >>> 1) & 1) : 0;
  const rSE = roundSE ? cornerRadius + ((h >>> 2) & 1) : 0;
  const rSW = roundSW ? cornerRadius + ((h >>> 3) & 1) : 0;

  const n1 = !mask.n ? 1 + ((h >>> 4) % notchDepth) : 0;
  const n2 = !mask.n ? 1 + ((h >>> 6) % notchDepth) : 0;
  const e1 = !mask.e ? 1 + ((h >>> 8) % notchDepth) : 0;
  const e2 = !mask.e ? 1 + ((h >>> 10) % notchDepth) : 0;
  const s1 = !mask.s ? 1 + ((h >>> 12) % notchDepth) : 0;
  const s2 = !mask.s ? 1 + ((h >>> 14) % notchDepth) : 0;
  const w1 = !mask.w ? 1 + ((h >>> 16) % notchDepth) : 0;
  const w2 = !mask.w ? 1 + ((h >>> 18) % notchDepth) : 0;

  const topBase = 2;
  const rightBase = s - 2;
  const bottomBase = s - 2;
  const leftBase = 2;

  ctx.beginPath();

  // Exposed North edge
  if (!mask.n) {
    ctx.moveTo(px + (roundNW ? rNW : 0), py + topBase);
    ctx.lineTo(px + 11, py + topBase + n1);
    ctx.lineTo(px + 16, py + topBase);
    ctx.lineTo(px + 21, py + topBase + n2);
    ctx.lineTo(px + (roundNE ? s - rNE : s), py + topBase);
  }

  // Exposed NE outer corner
  if (roundNE) {
    ctx.moveTo(px + s - rNE, py + topBase);
    ctx.lineTo(px + s - Math.round(rNE * 0.5), py + Math.round(rNE * 0.45));
    ctx.lineTo(px + rightBase, py + rNE);
  }

  // Exposed East edge
  if (!mask.e) {
    ctx.moveTo(px + rightBase, py + (roundNE ? rNE : 0));
    ctx.lineTo(px + rightBase - e1, py + 11);
    ctx.lineTo(px + rightBase, py + 17);
    ctx.lineTo(px + rightBase - e2, py + 22);
    ctx.lineTo(px + rightBase, py + (roundSE ? s - rSE : s));
  }

  // Exposed SE outer corner
  if (roundSE) {
    ctx.moveTo(px + rightBase, py + s - rSE);
    ctx.lineTo(px + s - Math.round(rSE * 0.45), py + s - Math.round(rSE * 0.5));
    ctx.lineTo(px + s - rSE, py + bottomBase);
  }

  // Exposed South edge
  if (!mask.s) {
    ctx.moveTo(px + (roundSE ? s - rSE : s), py + bottomBase);
    ctx.lineTo(px + 21, py + bottomBase - s1);
    ctx.lineTo(px + 15, py + bottomBase);
    ctx.lineTo(px + 10, py + bottomBase - s2);
    ctx.lineTo(px + (roundSW ? rSW : 0), py + bottomBase);
  }

  // Exposed SW outer corner
  if (roundSW) {
    ctx.moveTo(px + rSW, py + bottomBase);
    ctx.lineTo(px + Math.round(rSW * 0.5), py + s - Math.round(rSW * 0.45));
    ctx.lineTo(px + leftBase, py + s - rSW);
  }

  // Exposed West edge
  if (!mask.w) {
    ctx.moveTo(px + leftBase, py + (roundSW ? s - rSW : s));
    ctx.lineTo(px + leftBase + w1, py + 21);
    ctx.lineTo(px + leftBase, py + 15);
    ctx.lineTo(px + leftBase + w2, py + 10);
    ctx.lineTo(px + leftBase, py + (roundNW ? rNW : 0));
  }

  // Exposed NW outer corner
  if (roundNW) {
    ctx.moveTo(px + leftBase, py + rNW);
    ctx.lineTo(px + Math.round(rNW * 0.45), py + Math.round(rNW * 0.5));
    ctx.lineTo(px + rNW, py + topBase);
  }
}

/**
 * Renders organic water tiles with notched shorelines, rounded outer/inner corners,
 * shoreline foam, and varied pixel-art wave crests — completely seamless across contiguous tiles.
 */
export function drawWaterTile(
  ctx: CanvasRenderingContext2D,
  map: TileMap,
  tx: number,
  ty: number,
  z: Elevation,
  px: number,
  py: number,
  timeSec: number,
  drawBaseGround: () => void,
): void {
  const mask = getNeighborMask(map, tx, ty, z, (c) => c.kind === 'water');
  const hasExposedEdge = !mask.n || !mask.s || !mask.e || !mask.w;

  if (!mask.allSame) {
    drawBaseGround();
  }

  // Wet-bank shadow rim ONLY along exposed shoreline edges (never internal water seams)
  if (hasExposedEdge) {
    ctx.save();
    traceExposedBoundary(ctx, px, py, tx, ty, mask, 8, 3);
    ctx.strokeStyle = 'rgba(10, 24, 34, 0.48)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Clipped organic water fill
  ctx.save();
  if (hasExposedEdge) {
    traceOrganicTilePath(ctx, px, py, tx, ty, mask, 8, 3);
    ctx.clip();
  }

  // Unified seamless deep teal water base (avoids hard tile-edge seams inside lakes)
  ctx.fillStyle = '#0a3a4a';
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

  // Soft organic underwater depth current patches (elliptical, never square tile edges)
  const h = tileHash(tx, ty, 131);
  if ((h % 100) < 42) {
    const cx = px + 10 + (h % 12);
    const cy = py + 10 + ((h >>> 6) % 12);
    ctx.fillStyle = (h & 1) === 0 ? 'rgba(6, 30, 42, 0.28)' : 'rgba(20, 108, 134, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shallow turquoise shelf & broken foam ONLY along exposed shoreline edges
  if (hasExposedEdge) {
    traceExposedBoundary(ctx, px, py, tx, ty, mask, 8, 3);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Pixel-art wave crests (varied per tile with gentle horizontal drift)
  const drift = Math.round(Math.sin(timeSec * 1.9 + tx * 0.8 + ty * 0.5) * 1.5);
  const waveCount = 1 + (h % 2);
  for (let i = 0; i < waveCount; i++) {
    const wh = tileHash(tx, ty, 200 + i * 31);
    const wx = px + 6 + (wh % 14) + (i === 0 ? drift : -drift);
    const wy = py + (i === 0 ? 9 + ((wh >>> 5) % 6) : 20 + ((wh >>> 5) % 6));

    // Wave trough shadow
    ctx.fillStyle = 'rgba(7, 36, 52, 0.62)';
    ctx.fillRect(wx + 1, wy + 2, 9, 1);

    // Curved pixel-art wave crest (~ shape)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(wx, wy + 1, 2, 1);
    ctx.fillRect(wx + 2, wy, 3, 1);
    ctx.fillRect(wx + 5, wy + 1, 3, 1);
    ctx.fillRect(wx + 8, wy, 2, 1);

    // Bright specular highlight pixel on crest
    ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.fillRect(wx + 3, wy, 2, 1);
  }

  ctx.restore();

  // Inner corner shore wedges (for curved L-bends & coves where diagonal is land)
  drawWaterInnerCorner(ctx, px, py, mask.n && mask.w && !mask.nw, 0, 0);
  drawWaterInnerCorner(ctx, px, py, mask.n && mask.e && !mask.ne, TILE_SIZE, 0);
  drawWaterInnerCorner(ctx, px, py, mask.s && mask.e && !mask.se, TILE_SIZE, TILE_SIZE);
  drawWaterInnerCorner(ctx, px, py, mask.s && mask.w && !mask.sw, 0, TILE_SIZE);
}

function drawWaterInnerCorner(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  needed: boolean,
  cx: number,
  cy: number,
): void {
  if (!needed) return;
  const dx = cx === 0 ? 1 : -1;
  const dy = cy === 0 ? 1 : -1;
  ctx.save();
  // Soft foam curve hugging the inner corner
  ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
  ctx.fillRect(px + cx + (dx > 0 ? 0 : -6), py + cy + (dy > 0 ? 0 : -6), 6, 6);
  ctx.fillStyle = 'rgba(14, 30, 38, 0.72)';
  ctx.fillRect(px + cx + (dx > 0 ? 0 : -4), py + cy + (dy > 0 ? 0 : -4), 4, 4);
  ctx.restore();
}

/**
 * Renders organic lava pools with jagged cooled basalt rims, glowing ember lips,
 * and varied rising magma bubbles — completely seamless across contiguous lava tiles.
 */
export function drawLavaTile(
  ctx: CanvasRenderingContext2D,
  map: TileMap,
  tx: number,
  ty: number,
  z: Elevation,
  px: number,
  py: number,
  timeSec: number,
  drawBaseGround: () => void,
): void {
  const mask = getNeighborMask(map, tx, ty, z, (c) => c.kind === 'lava');
  const hasExposedEdge = !mask.n || !mask.s || !mask.e || !mask.w;
  const lavaImg = getTerrainTile('lava_molten');

  if (!mask.allSame) {
    drawBaseGround();
  }

  // Cooled dark basalt lip ONLY along exposed pool edges (never internal lava seams)
  if (hasExposedEdge) {
    ctx.save();
    traceExposedBoundary(ctx, px, py, tx, ty, mask, 7, 4);
    ctx.strokeStyle = '#261410';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  if (hasExposedEdge) {
    traceOrganicTilePath(ctx, px, py, tx, ty, mask, 7, 4);
    ctx.clip();
  }

  const poolPulse = 0.78 + Math.sin(timeSec * 2.4) * 0.12;
  if (lavaImg) {
    drawVariedTileImage(ctx, lavaImg, px, py, tx, ty, { allowFlip: true, allowRotate: true });
    ctx.fillStyle = `rgba(253, 224, 71, ${(poolPulse - 0.62) * 0.28})`;
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  } else {
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = `rgba(249, 115, 22, ${poolPulse})`;
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  }

  // Glowing inner ember rim ONLY along exposed basalt edges
  if (hasExposedEdge) {
    traceExposedBoundary(ctx, px, py, tx, ty, mask, 7, 4);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Varied magma bubbles & dark slag flecks
  const h = tileHash(tx, ty, 307);
  if (h % 100 < 72) {
    const bubbleCount = 1 + (h % 2);
    for (let i = 0; i < bubbleCount; i++) {
      const bh = tileHash(tx, ty, 401 + i * 53);
      const bx = px + 7 + (bh % 18);
      const by = py + 7 + ((bh >>> 6) % 18);
      const baseR = 2.2 + ((bh >>> 12) % 3) * 0.8;
      const swell = 0.85 + Math.sin(timeSec * 2.6 + (bh % 17)) * 0.2;
      const r = baseR * swell;

      // Dark cooled magma ring
      ctx.fillStyle = 'rgba(124, 28, 12, 0.82)';
      ctx.beginPath();
      ctx.arc(bx, by, r + 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Bright orange bubble dome
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();

      // Hot yellow-white specular top pixel
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(bx - r * 0.45), Math.round(by - r * 0.45), 2, 2);
    }
  } else {
    // Occasional dark floating cooled slag crust patch
    const sx = px + 8 + (h % 12);
    const sy = py + 9 + ((h >>> 6) % 12);
    ctx.fillStyle = 'rgba(48, 22, 16, 0.65)';
    ctx.fillRect(sx, sy, 6, 4);
    ctx.fillRect(sx + 2, sy - 1, 4, 6);
  }

  ctx.restore();

  // Inner corner basalt crust wedges
  drawLavaInnerCorner(ctx, px, py, mask.n && mask.w && !mask.nw, 0, 0);
  drawLavaInnerCorner(ctx, px, py, mask.n && mask.e && !mask.ne, TILE_SIZE, 0);
  drawLavaInnerCorner(ctx, px, py, mask.s && mask.e && !mask.se, TILE_SIZE, TILE_SIZE);
  drawLavaInnerCorner(ctx, px, py, mask.s && mask.w && !mask.sw, 0, TILE_SIZE);
}

function drawLavaInnerCorner(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  needed: boolean,
  cx: number,
  cy: number,
): void {
  if (!needed) return;
  const dx = cx === 0 ? 1 : -1;
  const dy = cy === 0 ? 1 : -1;
  ctx.save();
  ctx.fillStyle = 'rgba(251, 146, 60, 0.72)';
  ctx.fillRect(px + cx + (dx > 0 ? 0 : -6), py + cy + (dy > 0 ? 0 : -6), 6, 6);
  ctx.fillStyle = '#261410';
  ctx.fillRect(px + cx + (dx > 0 ? 0 : -4), py + cy + (dy > 0 ? 0 : -4), 4, 4);
  ctx.restore();
}

/**
 * Renders roads (`variant === 0`) and outdoor village plazas (`variant === 1`) with
 * notched multi-tile borders and rounded outer corners so they blend organically into grass/dirt.
 */
export function drawOrganicAccentTile(
  ctx: CanvasRenderingContext2D,
  map: TileMap,
  tx: number,
  ty: number,
  z: Elevation,
  px: number,
  py: number,
  theme: RegionTheme,
  variant: number,
  fallbackRoad: string,
  fallbackRoadTile: string,
  fallbackPad: string,
  drawBaseGround: () => void,
): void {
  const isOutdoorOrVillage = theme.startsWith('terresla_');
  const isRoad = variant === 0;

  // Match same accent variant, plus road border portals & bridges/stairs for seamless transitions
  const mask = getNeighborMask(map, tx, ty, z, (c) => {
    if (c.kind === 'accent' && (c.variant ?? 0) === variant) return true;
    if (isRoad && (c.kind === 'bridge' || c.kind === 'stairs')) return true;
    if (isRoad && c.kind === 'portal' && (c.variant ?? 0) >= 10) return true;
    if (!isRoad && isOutdoorOrVillage && c.kind === 'portal' && (c.variant ?? 0) >= 20) return true;
    return false;
  });

  if (!mask.allSame) {
    drawBaseGround();
  }

  ctx.save();
  if (!mask.allSame) {
    traceOrganicTilePath(ctx, px, py, tx, ty, mask, isRoad ? 7 : 6, 2);
    ctx.clip();
  }

  if (isRoad) {
    const isMetalRoad =
      theme === 'stratoa' || theme === 'aquatis' || theme === 'quartis' || theme === 'dead_drop';
    const roadImg = getTerrainTile(isMetalRoad ? 'relay_deck' : 'road_stone');
    if (roadImg) {
      drawVariedTileImage(ctx, roadImg, px, py, tx, ty, {
        allowFlip: !isMetalRoad,
        allowRotate: !isMetalRoad,
      });
      if (z > 0) {
        ctx.fillStyle = z === 1 ? 'rgba(255, 245, 214, 0.10)' : 'rgba(255, 248, 224, 0.18)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    } else {
      ctx.fillStyle = fallbackRoad;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.fillStyle = fallbackRoadTile;
      ctx.fillRect(px + 2, py + 2, 12, 12);
      ctx.fillRect(px + 18, py + 16, 12, 12);
    }
  } else {
    const isInterior = theme === 'interior';
    const padImg = getTerrainTile(
      isOutdoorOrVillage ? 'village_cobble' : isInterior ? 'interior_deck' : 'relay_deck',
    );
    if (padImg) {
      ctx.drawImage(padImg, px, py, TILE_SIZE, TILE_SIZE);
    } else {
      ctx.fillStyle = fallbackPad;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    }
    if (isInterior) {
      ctx.fillStyle = 'rgba(120, 62, 42, 0.24)';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    } else if (!isOutdoorOrVillage) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    }
  }

  // Subtle notched border edging ONLY where road/plaza meets grass or dirt (never internal seams)
  if (!mask.n || !mask.s || !mask.e || !mask.w) {
    traceExposedBoundary(ctx, px, py, tx, ty, mask, isRoad ? 7 : 6, 2);
    ctx.strokeStyle = 'rgba(42, 30, 18, 0.28)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Sparse weathered pebble / slab variation inside roads & plazas
  const h = tileHash(tx, ty, 521);
  if (h % 100 < 28) {
    const ox = 6 + ((h >>> 8) % 16);
    const oy = 6 + ((h >>> 14) % 16);
    ctx.fillStyle = 'rgba(54, 40, 26, 0.24)';
    ctx.fillRect(px + ox, py + oy, 3, 2);
    ctx.fillStyle = 'rgba(206, 182, 138, 0.22)';
    ctx.fillRect(px + ox, py + oy, 2, 1);
  }

  ctx.restore();
}
