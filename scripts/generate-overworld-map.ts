import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { getMiniTileColor } from '../src/render/MiniMapRenderer.ts';
import type { MapDefinition } from '../src/types/world.ts';
import {
  OVERWORLD_COLS,
  OVERWORLD_ROWS,
  OVERWORLD_SECTORS,
  ROW_LETTERS,
  type OverworldSectorSpec,
} from '../src/world/overworld/OverworldAtlas.ts';
import {
  buildOverworldSector,
  SECTOR_H,
  SECTOR_W,
} from '../src/world/overworld/sectorBuilder.ts';
import { createMapById } from '../src/world/WorldRegistry.ts';

const TILE_PX = 8;
const MAP_W = OVERWORLD_COLS * SECTOR_W * TILE_PX; // 2560
const MAP_H = OVERWORLD_ROWS * SECTOR_H * TILE_PX; // 1344
const SECTOR_PX_W = SECTOR_W * TILE_PX; // 320
const SECTOR_PX_H = SECTOR_H * TILE_PX; // 224

const MAP_X = 96;
const MAP_Y = 152;
const CANVAS_W = MAP_X + MAP_W + 64; // 2720
const CANVAS_H = MAP_Y + MAP_H + 540; // 2036

interface TierMeta {
  levelRange: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  label: string;
}

const TIER_META: Record<1 | 2 | 3 | 4 | 5, TierMeta> = {
  1: {
    levelRange: 'Lv 1–2',
    badgeBg: '#14532d',
    badgeBorder: '#4ade80',
    badgeText: '#dcfce7',
    label: 'Tier 1 • Starter Grasslands',
  },
  2: {
    levelRange: 'Lv 2–3',
    badgeBg: '#365314',
    badgeBorder: '#a3e635',
    badgeText: '#ecfccb',
    label: 'Tier 2 • Canopy Forests & Canal Road',
  },
  3: {
    levelRange: 'Lv 4–5',
    badgeBg: '#78350f',
    badgeBorder: '#fbbf24',
    badgeText: '#fef3c7',
    label: 'Tier 3 • Wetlands, Coast & Badlands',
  },
  4: {
    levelRange: 'Lv 6–7',
    badgeBg: '#7c2d12',
    badgeBorder: '#fb923c',
    badgeText: '#ffedd5',
    label: 'Tier 4 • Shield Volcano & Volcanic Ash',
  },
  5: {
    levelRange: 'Lv 8–9',
    badgeBg: '#7f1d1d',
    badgeBorder: '#f87171',
    badgeText: '#fee2e2',
    label: 'Tier 5 • Deep Karst & Relay Highlands',
  },
};

interface LandmarkBadge {
  borderColor: string;
  tagBg: string;
  tagText: string;
  headline: string;
  detail: string;
}

const LANDMARK_INFO: Record<string, LandmarkBadge> = {
  village_charterdown: {
    borderColor: '#facc15',
    tagBg: 'rgba(113, 63, 18, 0.94)',
    tagText: '#fef08a',
    headline: '★ START • SAFE TOWN: CHARTERDOWN',
    detail: '3 Interiors (Quarters + Father Diary, Vance, Clinic)',
  },
  village_breadbasket: {
    borderColor: '#facc15',
    tagBg: 'rgba(113, 63, 18, 0.94)',
    tagText: '#fef08a',
    headline: 'SAFE TOWN: BREADBASKET HAMLET',
    detail: 'Agri-Belt Hub • Kitchen & Fuel Services',
  },
  village_locksmouth: {
    borderColor: '#facc15',
    tagBg: 'rgba(113, 63, 18, 0.94)',
    tagText: '#fef08a',
    headline: 'SAFE TOWN: LOCKSMOUTH → STRATOA',
    detail: "UW1 Stratoa (Lv 2–4) • Gus's Fab • Voss (Lv3 Beam)",
  },
  village_weirs_edge: {
    borderColor: '#facc15',
    tagBg: 'rgba(113, 63, 18, 0.94)',
    tagText: '#fef08a',
    headline: "SAFE TOWN: WEIR'S EDGE → AQUATIS",
    detail: "UW2 Aquatis (Lv 4–5) • Jin's & Reyes's Fab",
  },
  rough_tollgate: {
    borderColor: '#f97316',
    tagBg: 'rgba(124, 45, 18, 0.94)',
    tagText: '#fed7aa',
    headline: '⚠ ROUGH HUB: TOLLGATE (HOSTILE)',
    detail: 'Bandit Overpass • Broker Solis • Noodle Cart',
  },
  rough_cinderstep: {
    borderColor: '#f97316',
    tagBg: 'rgba(124, 45, 18, 0.94)',
    tagText: '#fed7aa',
    headline: '⚠ ROUGH OUTPOST: CINDERSTEP → MAGMASA',
    detail: "UW3 Magmasa (Lv 5–7) • Tarek's Forge • Nadia Fuel",
  },
  rough_karstwatch: {
    borderColor: '#ef4444',
    tagBg: 'rgba(127, 29, 29, 0.94)',
    tagText: '#fecaca',
    headline: '⚠ ROUGH OUTPOST: KARSTWATCH → QUARTIS',
    detail: "UW4 Quartis (Lv 8–10) • Okafor's Lab • Phase Gate",
  },
  flank_summit: {
    borderColor: '#38bdf8',
    tagBg: 'rgba(12, 74, 110, 0.94)',
    tagText: '#bae6fd',
    headline: '▲ VOLCANO SUMMIT (z=2): THE FLANK',
    detail: 'Outlier Cottage "The Blind" • Geology Book',
  },
  zero_sum_grove: {
    borderColor: '#38bdf8',
    tagBg: 'rgba(12, 74, 110, 0.94)',
    tagText: '#bae6fd',
    headline: '◆ OUTLIER: "ZERO-SUM" HERMITAGE',
    detail: 'Hidden Forest Cottage • Syndicate Manifesto',
  },
  dead_drop_summit: {
    borderColor: '#c084fc',
    tagBg: 'rgba(88, 28, 135, 0.94)',
    tagText: '#f3e8ff',
    headline: '⚡ ENDGAME (z=2): DEAD DROP RELAY',
    detail: 'Dead Drop (Lv 10–12) • Gate: Aperture Housing',
  },
};

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Pure-Node PNG encoder (RGB8, zero dependencies)
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbPng(width: number, height: number, rgb: Uint8Array): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter: None
    raw.set(rgb.subarray(y * stride, y * stride + stride), rowStart + 1);
  }
  const compressed = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function setPixel(
  rgb: Uint8Array,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
): void {
  if (x < 0 || y < 0 || x >= width) return;
  const idx = (y * width + x) * 3;
  if (idx + 2 >= rgb.length) return;
  rgb[idx] = r;
  rgb[idx + 1] = g;
  rgb[idx + 2] = b;
}

function fillTilePixels(
  rgb: Uint8Array,
  pxX: number,
  pxY: number,
  size: number,
  baseHex: string,
  topElevation: number,
  tileKind: string,
): void {
  const [r, g, b] = hexToRgb(baseHex);
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      let cr = r;
      let cg = g;
      let cb = b;

      // Subtle bevel highlight on elevated z=1/z=2 plateaus & bridges for 2.5D readability
      if (topElevation >= 1 && (dy === 0 || dx === 0)) {
        cr = Math.min(255, cr + 20);
        cg = Math.min(255, cg + 20);
        cb = Math.min(255, cb + 20);
      } else if (topElevation >= 1 && (dy === size - 1 || dx === size - 1)) {
        cr = Math.max(0, cr - 22);
        cg = Math.max(0, cg - 22);
        cb = Math.max(0, cb - 22);
      }

      // Diagonal hatch hint for stairs
      if (tileKind === 'stairs' && (dx + dy) % 3 === 0) {
        cr = Math.max(0, cr - 45);
        cg = Math.max(0, cg - 45);
        cb = Math.max(0, cb - 45);
      }

      // Bright glint pixel on crystal/lava
      if (tileKind === 'crystal' && dx === 2 && dy === 2) {
        cr = 224;
        cg = 242;
        cb = 254;
      }

      setPixel(rgb, MAP_W, pxX + dx, pxY + dy, cr, cg, cb);
    }
  }
}

function getTopLayerInfo(def: MapDefinition, tx: number, ty: number): { z: number; kind: string } {
  for (const z of [2, 1, 0] as const) {
    const cell = def.layers[z]?.[ty]?.[tx];
    if (cell && cell.kind !== 'empty') {
      return { z, kind: cell.kind };
    }
  }
  return { z: 0, kind: 'empty' };
}

function summarizeSectorFeatures(spec: OverworldSectorSpec, def: MapDefinition): string {
  const tags: string[] = [];
  const biomeLabel = spec.biome.charAt(0).toUpperCase() + spec.biome.slice(1);
  tags.push(biomeLabel);

  if (spec.hasBridge) tags.push('Bridge(z1)');
  if (spec.hasMesa) tags.push('Mesa(z1)');
  if (spec.hasStream) tags.push('Water');
  if (def.chestSpawns.length > 0) {
    const rewards = def.chestSpawns
      .map((c) => (c.reward.kind === 'astralOrb' ? 'Orb' : c.reward.kind === 'meteor' ? 'Meteor' : 'Chest'))
      .join('/');
    tags.push(`★${rewards}`);
  }
  if ((def.hazards?.length ?? 0) > 0) {
    const hz = [...new Set((def.hazards ?? []).map((h) => (h.kind === 'eddy_hotspot' ? 'Eddy' : 'Flux')))].join('/');
    tags.push(`⚡${hz}`);
  }
  if ((def.readables?.length ?? 0) > 0) {
    tags.push('Sign');
  }
  return tags.join(' • ');
}

function summarizeSectorMobs(def: MapDefinition): string {
  if (def.enemySpawns.length === 0) return 'Safe (0 mobs)';
  const first = def.enemySpawns[0];
  const count = def.enemySpawns.length;
  const hp = first.hp ?? 0;
  const atk = first.attack ?? 0;
  const xp = first.xpReward ?? 0;
  return `${count}× ${first.name ?? 'Mob'} (HP ${hp} / ATK ${atk} / ${xp}XP)`;
}

function renderTerrainPng(sectorDefs: Map<string, MapDefinition>): Buffer {
  const rgb = new Uint8Array(MAP_W * MAP_H * 3);
  const emptyDungeonState = {};
  const emptyTools: string[] = [];

  for (const spec of OVERWORLD_SECTORS) {
    const def = sectorDefs.get(spec.id)!;
    const basePxX = spec.col * SECTOR_PX_W;
    const basePxY = spec.row * SECTOR_PX_H;

    for (let ty = 0; ty < SECTOR_H; ty++) {
      for (let tx = 0; tx < SECTOR_W; tx++) {
        const hex = getMiniTileColor(def, tx, ty, emptyDungeonState, emptyTools);
        const top = getTopLayerInfo(def, tx, ty);
        fillTilePixels(
          rgb,
          basePxX + tx * TILE_PX,
          basePxY + ty * TILE_PX,
          TILE_PX,
          hex,
          top.z,
          top.kind,
        );
      }
    }
  }

  return encodeRgbPng(MAP_W, MAP_H, rgb);
}

function buildDungeonSummaryRows(): Array<{
  name: string;
  entry: string;
  size: string;
  targetLv: string;
  mobs: string;
  notes: string;
}> {
  const specs = [
    {
      id: 'stratoa',
      name: 'UW1: Stratoa (Lava Tubes)',
      entry: '[B1] Locksmouth',
      targetLv: 'Lv 2–4',
      notes: 'Mini-Boss Voss (HP68) → Lv3 Particle Lance; Ground Switch',
    },
    {
      id: 'aquatis',
      name: 'UW2: Aquatis (Flooded Basin)',
      entry: "[C6] Weir's Edge",
      targetLv: 'Lv 4–5',
      notes: 'Wet Dielectric Arcs; Passivation Cladding + Decoy Rig',
    },
    {
      id: 'magmasa',
      name: 'UW3: Magmasa (Hotspot Kilns)',
      entry: '[A5] Cinderstep ⚠',
      targetLv: 'Lv 5–7',
      notes: 'Eddy-Hotspots & Hysteresis Creep Pylon Sprints',
    },
    {
      id: 'quartis_depths',
      name: 'UW4: Quartis (Crystal Karst)',
      entry: '[F6] Karstwatch ⚠',
      targetLv: 'Lv 8–10',
      notes: 'Early-accessible lethal entry; Phase Gate: Hysteresis Frame',
    },
    {
      id: 'dead_drop',
      name: 'END: Dead Drop (Lattice Relay)',
      entry: '[A7] Summit (z=2)',
      targetLv: 'Lv 10–12',
      notes: 'Early-accessible lethal entry; Phase Gate: Aperture Housing',
    },
  ];

  return specs.map((s) => {
    const def = createMapById(s.id);
    const hps = def.enemySpawns.map((e) => e.hp ?? 0);
    const atks = def.enemySpawns.map((e) => e.attack ?? 0);
    return {
      name: s.name,
      entry: s.entry,
      size: `${def.width}×${def.height}`,
      targetLv: s.targetLv,
      mobs: `${def.enemySpawns.length} mobs (HP ${Math.min(...hps)}–${Math.max(...hps)}, ATK ${Math.min(...atks)}–${Math.max(...atks)})`,
      notes: s.notes,
    };
  });
}

function generateSvg(terrainPngB64: string, sectorDefs: Map<string, MapDefinition>): string {
  const parts: string[] = [];

  parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_W}" height="${CANVAS_H}" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}">`,
  );
  parts.push(`<defs>
    <style>
      .sans { font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; }
      .mono { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
    </style>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="1" stdDeviation="1.4" flood-color="#000000" flood-opacity="0.85"/>
    </filter>
  </defs>`);

  // Page backdrop
  parts.push(`<rect x="0" y="0" width="${CANVAS_W}" height="${CANVAS_H}" fill="#090d16"/>`);

  // Header band
  parts.push(`<rect x="0" y="0" width="${CANVAS_W}" height="106" fill="#0f172a"/>`);
  parts.push(`<line x1="0" y1="106" x2="${CANVAS_W}" y2="106" stroke="#334155" stroke-width="2"/>`);
  parts.push(
    `<text x="36" y="44" class="sans" font-size="28" font-weight="800" fill="#f8fafc" letter-spacing="0.6">QUARTIS — TERRESLA OVERWORLD DEBUG ATLAS</text>`,
  );
  parts.push(
    `<text x="36" y="74" class="mono" font-size="14" fill="#94a3b8">8 × 6 Sectors (48 maps • 40×28 tiles/sector • 53,760 total tiles)  |  Start: [D2] Charterdown Plains  |  Generated live from src/world/overworld/</text>`,
  );
  parts.push(
    `<text x="36" y="94" class="mono" font-size="12.5" fill="#64748b">Regenerate anytime: npm run map:debug   •   Mob target levels calibrated to PlayerState growth (Lv1: 30HP/7ATK/2DEF, +6HP/+2ATK/+1DEF per level)</text>`,
  );

  // Header Tier Pill Strip (top right)
  const tiers: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];
  let txCursor = CANVAS_W - 36 - tiers.length * 144;
  for (const t of tiers) {
    const tm = TIER_META[t];
    parts.push(
      `<rect x="${txCursor}" y="26" width="134" height="52" rx="8" fill="${tm.badgeBg}" stroke="${tm.badgeBorder}" stroke-width="2"/>`,
    );
    parts.push(
      `<text x="${txCursor + 67}" y="47" text-anchor="middle" class="mono" font-size="13" font-weight="700" fill="${tm.badgeText}">TIER ${t} • ${tm.levelRange}</text>`,
    );
    const hp = 14 + t * 7;
    const atk = 4 + t * 2;
    const def = Math.max(0, t - 1);
    parts.push(
      `<text x="${txCursor + 67}" y="66" text-anchor="middle" class="mono" font-size="11" fill="${tm.badgeText}" opacity="0.9">HP ${hp}  ATK ${atk}  DEF ${def}</text>`,
    );
    txCursor += 144;
  }

  // Column coordinate headers (0..7)
  for (let col = 0; col < OVERWORLD_COLS; col++) {
    const cx = MAP_X + col * SECTOR_PX_W + SECTOR_PX_W / 2;
    parts.push(
      `<rect x="${cx - 28}" y="${MAP_Y - 34}" width="56" height="24" rx="5" fill="#1e293b" stroke="#475569" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${cx}" y="${MAP_Y - 17}" text-anchor="middle" class="mono" font-size="14" font-weight="700" fill="#e2e8f0">COL ${col}</text>`,
    );
  }

  // Row coordinate headers (A..F)
  const rowDescriptors = [
    'VOLCANO / RELAY',
    'TIMBER / SLAG',
    'FOREST / BASIN',
    'HEARTLANDS',
    'DOWNS / TOLLGATE',
    'PASTURES / KARST',
  ];
  for (let row = 0; row < OVERWORLD_ROWS; row++) {
    const cy = MAP_Y + row * SECTOR_PX_H + SECTOR_PX_H / 2;
    parts.push(
      `<rect x="18" y="${cy - 24}" width="64" height="48" rx="6" fill="#1e293b" stroke="#475569" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="50" y="${cy - 2}" text-anchor="middle" class="mono" font-size="18" font-weight="800" fill="#f8fafc">ROW ${ROW_LETTERS[row]}</text>`,
    );
    parts.push(
      `<text x="50" y="${cy + 15}" text-anchor="middle" class="mono" font-size="8" fill="#94a3b8">${escXml(rowDescriptors[row].split(' ')[0])}</text>`,
    );
  }

  // Outer Map Frame & Live Embedded Pixel Terrain
  parts.push(
    `<rect x="${MAP_X - 3}" y="${MAP_Y - 3}" width="${MAP_W + 6}" height="${MAP_H + 6}" fill="#020617" stroke="#64748b" stroke-width="3"/>`,
  );
  parts.push(
    `<image x="${MAP_X}" y="${MAP_Y}" width="${MAP_W}" height="${MAP_H}" image-rendering="pixelated" href="data:image/png;base64,${terrainPngB64}"/>`,
  );

  // Per-sector exact entity markers, grid lines, and crisp labels
  for (const spec of OVERWORLD_SECTORS) {
    const def = sectorDefs.get(spec.id)!;
    const ox = MAP_X + spec.col * SECTOR_PX_W;
    const oy = MAP_Y + spec.row * SECTOR_PX_H;
    const tm = TIER_META[spec.tier];
    const lm = LANDMARK_INFO[spec.landmark];

    // 1. Exact tile-level debug markers (hazards, chests, portals, NPCs, signs, enemies)
    for (const h of def.hazards ?? []) {
      const hx = ox + h.tileX * TILE_PX;
      const hy = oy + h.tileY * TILE_PX;
      const hw = h.width * TILE_PX;
      const hh = h.height * TILE_PX;
      const col = h.kind === 'eddy_hotspot' ? '#fb923c' : '#a855f7';
      parts.push(
        `<rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="1.5" stroke-dasharray="4,2"/>`,
      );
    }

    for (const portal of def.portals ?? []) {
      if (portal.isBorder) continue;
      const pw = (portal.width ?? 1) * TILE_PX;
      const ph = (portal.height ?? 1) * TILE_PX;
      const px = ox + portal.tileX * TILE_PX + pw / 2;
      const py = oy + portal.tileY * TILE_PX + ph / 2;
      const isDungeon =
        portal.targetMapId === 'magmasa' ||
        portal.targetMapId === 'quartis_depths' ||
        portal.targetMapId === 'dead_drop';
      const isVillage = portal.targetMapId.startsWith('village_');
      const fill = isDungeon ? '#38bdf8' : isVillage ? '#facc15' : '#fde047';
      parts.push(
        `<circle cx="${px}" cy="${py}" r="7.5" fill="${fill}" fill-opacity="0.35" stroke="${fill}" stroke-width="2"/>`,
      );
      parts.push(`<circle cx="${px}" cy="${py}" r="3" fill="#ffffff"/>`);
    }

    for (const chest of def.chestSpawns) {
      const cx = ox + (chest.tileX + 0.5) * TILE_PX;
      const cy = oy + (chest.tileY + 0.5) * TILE_PX;
      const col = chest.reward.kind === 'astralOrb' ? '#c084fc' : '#facc15';
      parts.push(
        `<polygon points="${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}" fill="${col}" stroke="#020617" stroke-width="1.5"/>`,
      );
    }

    for (const npc of def.npcs ?? []) {
      const nx = ox + (npc.tileX + 0.5) * TILE_PX;
      const ny = oy + (npc.tileY + 0.5) * TILE_PX;
      const col = npc.role === 'field_kitchen' ? '#4ade80' : npc.role === 'fuel_vendor' ? '#38bdf8' : '#f8fafc';
      parts.push(`<rect x="${nx - 4}" y="${ny - 4}" width="8" height="8" rx="1.5" fill="${col}" stroke="#020617" stroke-width="1.4"/>`);
    }

    for (const r of def.readables ?? []) {
      const rx = ox + (r.tileX + 0.5) * TILE_PX;
      const ry = oy + (r.tileY + 0.5) * TILE_PX;
      parts.push(`<rect x="${rx - 3.5}" y="${ry - 4.5}" width="7" height="9" rx="1" fill="#fef3c7" stroke="#78350f" stroke-width="1.3"/>`);
    }

    for (const mob of def.enemySpawns) {
      const mx = ox + (mob.tileX + 0.5) * TILE_PX;
      const my = oy + (mob.tileY + 0.5) * TILE_PX;
      parts.push(`<circle cx="${mx}" cy="${my}" r="3.6" fill="#ef4444" stroke="#090d16" stroke-width="1.3"/>`);
    }

    // Player Start marker on [D2]
    if (spec.id === 'ow_D2') {
      const sx = ox + (def.playerSpawn.tileX + 0.5) * TILE_PX;
      const sy = oy + (def.playerSpawn.tileY + 0.5) * TILE_PX;
      parts.push(`<circle cx="${sx}" cy="${sy}" r="11" fill="none" stroke="#4ade80" stroke-width="2.5"/>`);
      parts.push(`<circle cx="${sx}" cy="${sy}" r="4" fill="#ffffff" stroke="#15803d" stroke-width="1.5"/>`);
    }

    // 2. Sector Grid Border (highlighted border for Landmark sectors)
    if (lm) {
      parts.push(
        `<rect x="${ox + 1.5}" y="${oy + 1.5}" width="${SECTOR_PX_W - 3}" height="${SECTOR_PX_H - 3}" fill="none" stroke="${lm.borderColor}" stroke-width="3"/>`,
      );
    } else {
      parts.push(
        `<rect x="${ox + 0.5}" y="${oy + 0.5}" width="${SECTOR_PX_W - 1}" height="${SECTOR_PX_H - 1}" fill="none" stroke="rgba(226, 232, 240, 0.32)" stroke-width="1"/>`,
      );
    }

    // 3. Top-Left Pill: [Coord] Sector Name
    const cleanName = spec.name.replace(/^\[[A-F]\d\]\s*/, '');
    parts.push(
      `<rect x="${ox + 6}" y="${oy + 6}" width="224" height="22" rx="4" fill="rgba(2, 6, 23, 0.80)" stroke="rgba(148, 163, 184, 0.35)" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${ox + 12}" y="${oy + 21}" class="mono" font-size="11.5" font-weight="800" fill="#fde047">[${spec.coord}]</text>`,
    );
    parts.push(
      `<text x="${ox + 44}" y="${oy + 21}" class="sans" font-size="11.5" font-weight="700" fill="#f8fafc">${escXml(cleanName)}</text>`,
    );

    // 4. Top-Right Pill: Target Mob Level Badge
    parts.push(
      `<rect x="${ox + SECTOR_PX_W - 76}" y="${oy + 6}" width="70" height="22" rx="4" fill="${tm.badgeBg}" fill-opacity="0.92" stroke="${tm.badgeBorder}" stroke-width="1.4"/>`,
    );
    parts.push(
      `<text x="${ox + SECTOR_PX_W - 41}" y="${oy + 21}" text-anchor="middle" class="mono" font-size="11.5" font-weight="800" fill="${tm.badgeText}">${tm.levelRange}</text>`,
    );

    // 5. Landmark Callout Card (if landmark sector)
    if (lm) {
      parts.push(
        `<rect x="${ox + 8}" y="${oy + SECTOR_PX_H - 76}" width="${SECTOR_PX_W - 16}" height="38" rx="5" fill="${lm.tagBg}" stroke="${lm.borderColor}" stroke-width="1.5" filter="url(#shadow)"/>`,
      );
      parts.push(
        `<text x="${ox + 15}" y="${oy + SECTOR_PX_H - 59}" class="sans" font-size="10.8" font-weight="800" fill="${lm.tagText}">${escXml(lm.headline)}</text>`,
      );
      parts.push(
        `<text x="${ox + 15}" y="${oy + SECTOR_PX_H - 44}" class="mono" font-size="9" fill="#f8fafc" opacity="0.95">${escXml(lm.detail)}</text>`,
      );
    }

    // 6. Bottom Strip: Biome/Features + Mob Details
    const features = summarizeSectorFeatures(spec, def);
    const mobSummary = summarizeSectorMobs(def);
    parts.push(
      `<rect x="${ox + 6}" y="${oy + SECTOR_PX_H - 34}" width="${SECTOR_PX_W - 12}" height="28" rx="4" fill="rgba(2, 6, 23, 0.80)"/>`,
    );
    parts.push(
      `<text x="${ox + 12}" y="${oy + SECTOR_PX_H - 21}" class="mono" font-size="9.5" fill="#cbd5e1">${escXml(features)}</text>`,
    );
    parts.push(
      `<text x="${ox + 12}" y="${oy + SECTOR_PX_H - 9.5}" class="mono" font-size="9.5" fill="#fca5a5">${escXml(mobSummary)}</text>`,
    );
  }

  // Macro-Region Boundary Contours & Floating Region Name Banners
  const regionOf = (col: number, row: number): string => {
    const spec = OVERWORLD_SECTORS.find((s) => s.col === col && s.row === row);
    if (!spec) return '';
    if (spec.biome === 'coast') return 'wetland';
    return spec.biome;
  };

  for (let row = 0; row < OVERWORLD_ROWS; row++) {
    for (let col = 0; col < OVERWORLD_COLS; col++) {
      const r = regionOf(col, row);
      const x0 = MAP_X + col * SECTOR_PX_W;
      const y0 = MAP_Y + row * SECTOR_PX_H;
      if (col + 1 < OVERWORLD_COLS && regionOf(col + 1, row) !== r) {
        parts.push(
          `<line x1="${x0 + SECTOR_PX_W}" y1="${y0}" x2="${x0 + SECTOR_PX_W}" y2="${y0 + SECTOR_PX_H}" stroke="rgba(248, 250, 252, 0.55)" stroke-width="2.2" stroke-dasharray="7,4"/>`,
        );
      }
      if (row + 1 < OVERWORLD_ROWS && regionOf(col, row + 1) !== r) {
        parts.push(
          `<line x1="${x0}" y1="${y0 + SECTOR_PX_H}" x2="${x0 + SECTOR_PX_W}" y2="${y0 + SECTOR_PX_H}" stroke="rgba(248, 250, 252, 0.55)" stroke-width="2.2" stroke-dasharray="7,4"/>`,
        );
      }
    }
  }

  const macroRegions: Array<{ cx: number; cy: number; title: string; sub: string; accent: string }> = [
    { cx: MAP_X + 1.0 * SECTOR_PX_W, cy: MAP_Y + 0 * SECTOR_PX_H + 54, title: 'THE FLANK VOLCANO RANGE', sub: 'Mountains • Lv 6–7', accent: '#cbd5e1' },
    { cx: MAP_X + 4.0 * SECTOR_PX_W, cy: MAP_Y + 0 * SECTOR_PX_H + 54, title: 'VOLCANIC ASHLANDS', sub: 'Hotspot Plume • Lv 6–7', accent: '#fb923c' },
    { cx: MAP_X + 6.5 * SECTOR_PX_W, cy: MAP_Y + 1 * SECTOR_PX_H + 54, title: 'RELAY HIGHLANDS', sub: 'Endgame Rim • Lv 8–9', accent: '#c084fc' },
    { cx: MAP_X + 1.0 * SECTOR_PX_W, cy: MAP_Y + 2 * SECTOR_PX_H + 54, title: 'RUSSET CANOPY FORESTS', sub: 'Walk-Under Trees • Lv 2–3', accent: '#a3e635' },
    { cx: MAP_X + 2.5 * SECTOR_PX_W, cy: MAP_Y + 2 * SECTOR_PX_H + 54, title: 'AMBER GRASSLAND HEARTLANDS', sub: 'Starter Plains • Lv 1–3', accent: '#4ade80' },
    { cx: MAP_X + 5.5 * SECTOR_PX_W, cy: MAP_Y + 3 * SECTOR_PX_H + 54, title: 'SUMPWELL WETLANDS & COAST', sub: 'Coolant Basins • Lv 2–5', accent: '#38bdf8' },
    { cx: MAP_X + 3.5 * SECTOR_PX_W, cy: MAP_Y + 1 * SECTOR_PX_H + 54, title: 'RED DUST BADLANDS', sub: 'Syndicate Patrols • Lv 4–5', accent: '#fbbf24' },
    { cx: MAP_X + 5.5 * SECTOR_PX_W, cy: MAP_Y + 4 * SECTOR_PX_H + 54, title: 'DEEP CRYSTAL KARST', sub: 'Quartis Sinkholes • Lv 6–9', accent: '#f87171' },
  ];

  for (const mr of macroRegions) {
    const bw = Math.max(190, mr.title.length * 8.6 + 26);
    parts.push(
      `<rect x="${mr.cx - bw / 2}" y="${mr.cy - 18}" width="${bw}" height="34" rx="17" fill="rgba(9, 13, 22, 0.86)" stroke="${mr.accent}" stroke-width="1.6" filter="url(#shadow)"/>`,
    );
    parts.push(
      `<text x="${mr.cx}" y="${mr.cy - 2}" text-anchor="middle" class="sans" font-size="11.5" font-weight="800" fill="${mr.accent}" letter-spacing="0.8">${escXml(mr.title)}</text>`,
    );
    parts.push(
      `<text x="${mr.cx}" y="${mr.cy + 11}" text-anchor="middle" class="mono" font-size="9.2" fill="#e2e8f0">${escXml(mr.sub)}</text>`,
    );
  }

  // ===========================================================================
  // BOTTOM REFERENCE DECK (Legend + Towns/Interiors + Dungeons + Region Guide)
  // ===========================================================================
  const deckY = MAP_Y + MAP_H + 28;
  const deckH = 486;

  // Panel 1: Terrain & Debug Symbol Legend
  const p1X = MAP_X;
  const p1W = 620;
  parts.push(
    `<rect x="${p1X}" y="${deckY}" width="${p1W}" height="${deckH}" rx="10" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>`,
  );
  parts.push(
    `<text x="${p1X + 18}" y="${deckY + 28}" class="sans" font-size="15" font-weight="800" fill="#f8fafc">TERRAIN &amp; DEBUG SYMBOL LEGEND</text>`,
  );
  parts.push(`<line x1="${p1X + 16}" y1="${deckY + 38}" x2="${p1X + p1W - 16}" y2="${deckY + 38}" stroke="#1e293b" stroke-width="1.5"/>`);

  const terrainSwatches: Array<[string, string]> = [
    ['#636b36', 'Grassland (Olive-Amber Plains)'],
    ['#4c532e', 'Forest Floor + Canopy (z=1)'],
    ['#944125', 'Russet / Bronze Tree Canopy'],
    ['#3f544c', 'Sumpwell Wetlands / Marshes'],
    ['#0e4d69', 'Water / Aquatis Coast / Canals'],
    ['#704b35', 'Red Dust Badlands / Freight Roads'],
    ['#504742', 'Basalt Mountains / Mesas (z=1..2)'],
    ['#43302b', 'Volcanic Ashlands / Slag Wastes'],
    ['#f97316', 'Active Lava / Magma Fissures'],
    ['#3d4054', 'Deep Karst / Relay Highlands'],
    ['#38bdf8', 'Quartis Crystal Outcrops'],
    ['#6e5c48', 'Overworld Highway / Borders'],
    ['#d97706', '2.5D Overpass Bridge (z=1 over z=0)'],
    ['#cbd5e1', 'Stairs (z=0↔1↔2) • Yellow=Ledge'],
  ];

  terrainSwatches.forEach(([color, label], i) => {
    const col = i < 7 ? 0 : 1;
    const row = i % 7;
    const sx = p1X + 18 + col * 298;
    const sy = deckY + 54 + row * 28;
    parts.push(`<rect x="${sx}" y="${sy}" width="16" height="16" rx="3" fill="${color}" stroke="#020617" stroke-width="1"/>`);
    parts.push(`<text x="${sx + 24}" y="${sy + 12}" class="mono" font-size="10.4" fill="#e2e8f0">${escXml(label)}</text>`);
  });

  // Debug Overlay Markers sub-section
  const mkY = deckY + 264;
  parts.push(`<line x1="${p1X + 16}" y1="${mkY - 8}" x2="${p1X + p1W - 16}" y2="${mkY - 8}" stroke="#1e293b" stroke-width="1.5"/>`);
  parts.push(
    `<text x="${p1X + 18}" y="${mkY + 12}" class="sans" font-size="13" font-weight="700" fill="#cbd5e1">MAP OVERLAY MARKERS &amp; BORDER FRAMES</text>`,
  );

  const markers: Array<{ draw: (x: number, y: number) => string; label: string }> = [
    {
      draw: (x, y) => `<circle cx="${x + 8}" cy="${y + 8}" r="4.5" fill="#ef4444" stroke="#020617" stroke-width="1.4"/>`,
      label: 'Enemy Spawn (exact tile coord)',
    },
    {
      draw: (x, y) =>
        `<circle cx="${x + 8}" cy="${y + 8}" r="7" fill="none" stroke="#4ade80" stroke-width="2"/><circle cx="${x + 8}" cy="${y + 8}" r="3" fill="#fff"/>`,
      label: 'Player Start Spawn ([D2] 19,16)',
    },
    {
      draw: (x, y) =>
        `<circle cx="${x + 8}" cy="${y + 8}" r="6.5" fill="#facc15" fill-opacity="0.35" stroke="#facc15" stroke-width="2"/><circle cx="${x + 8}" cy="${y + 8}" r="2.5" fill="#fff"/>`,
      label: 'Safe Village Gate / Interior Door',
    },
    {
      draw: (x, y) =>
        `<circle cx="${x + 8}" cy="${y + 8}" r="6.5" fill="#38bdf8" fill-opacity="0.35" stroke="#38bdf8" stroke-width="2"/><circle cx="${x + 8}" cy="${y + 8}" r="2.5" fill="#fff"/>`,
      label: 'Underworld / Relay Shaft Portal',
    },
    {
      draw: (x, y) =>
        `<polygon points="${x + 8},${y + 2} ${x + 14},${y + 8} ${x + 8},${y + 14} ${x + 2},${y + 8}" fill="#facc15" stroke="#020617" stroke-width="1.3"/>`,
      label: 'Mesa Chest (Gold=Meteor, Purple=Orb)',
    },
    {
      draw: (x, y) =>
        `<rect x="${x + 2}" y="${y + 2}" width="12" height="12" fill="#fb923c" fill-opacity="0.25" stroke="#fb923c" stroke-width="1.5" stroke-dasharray="3,2"/>`,
      label: 'Hazard Zone (Orange=Eddy, Purple=Flux)',
    },
    {
      draw: (x, y) => `<rect x="${x + 4}" y="${y + 4}" width="8" height="8" rx="1.5" fill="#38bdf8" stroke="#020617" stroke-width="1.3"/>`,
      label: 'Rough Outpost NPC / Fuel / Kitchen',
    },
    {
      draw: (x, y) => `<rect x="${x + 4}" y="${y + 3}" width="8" height="10" rx="1" fill="#fef3c7" stroke="#78350f" stroke-width="1.3"/>`,
      label: 'Roadside Readable Sign',
    },
    {
      draw: (x, y) => `<rect x="${x + 1}" y="${y + 2}" width="14" height="12" fill="none" stroke="#facc15" stroke-width="2.5"/>`,
      label: 'Gold Frame = Safe Village Gate',
    },
    {
      draw: (x, y) => `<rect x="${x + 1}" y="${y + 2}" width="14" height="12" fill="none" stroke="#f97316" stroke-width="2.5"/>`,
      label: 'Orange/Red = Rough Hostile Outpost',
    },
    {
      draw: (x, y) => `<rect x="${x + 1}" y="${y + 2}" width="14" height="12" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`,
      label: 'Cyan/Purple = Outlier / Endgame',
    },
    {
      draw: (x, y) => `<rect x="${x + 1}" y="${y + 2}" width="14" height="12" fill="#7f1d1d" stroke="#f87171" stroke-width="1.5"/>`,
      label: 'Top-Right Pill = Target Mob Level',
    },
  ];

  markers.forEach((m, i) => {
    const col = i < 6 ? 0 : 1;
    const row = i % 6;
    const mx = p1X + 18 + col * 298;
    const my = mkY + 26 + row * 30;
    parts.push(m.draw(mx, my));
    parts.push(`<text x="${mx + 24}" y="${my + 12}" class="mono" font-size="10.2" fill="#cbd5e1">${escXml(m.label)}</text>`);
  });

  // Panel 2: Towns, Rough Outposts & Interiors Directory
  const p2X = p1X + p1W + 22;
  const p2W = 916;
  parts.push(
    `<rect x="${p2X}" y="${deckY}" width="${p2W}" height="${deckH}" rx="10" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>`,
  );
  parts.push(
    `<text x="${p2X + 18}" y="${deckY + 28}" class="sans" font-size="15" font-weight="800" fill="#f8fafc">TOWNS, ROUGH OUTPOSTS, OUTLIERS &amp; INTERIORS (17 MAPS)</text>`,
  );
  parts.push(`<line x1="${p2X + 16}" y1="${deckY + 38}" x2="${p2X + p2W - 16}" y2="${deckY + 38}" stroke="#1e293b" stroke-width="1.5"/>`);

  const settlements = [
    ['[D2]', 'SAFE', 'Charterdown Colony', 'Lv 1–2', 'village_charterdown • 3 Interiors: Your Quarters (Father Diary), Vance Office, Clinic'],
    ['[E1]', 'SAFE', 'Breadbasket Hamlet', 'Lv 1–2', 'village_breadbasket • Agricultural hub, Field Kitchen & Fuel'],
    ['[B1]', 'SAFE', 'Locksmouth Village', 'Lv 2–3', "village_locksmouth • Old Gus's Fab (Visor/Shim) • Entry → UW1 Stratoa"],
    ['[C6]', 'SAFE', "Weir's Edge Docks", 'Lv 4–5', "village_weirs_edge • Jin's & Reyes's (Cladding/Thruster) • Entry → UW2 Aquatis"],
    ['[E3]', 'ROUGH', 'Tollgate Crossroads', 'Lv 4–5', 'Hostile badlands overpass • Broker Solis, Convoy Noodle Cart, 5× Raiders'],
    ['[A5]', 'ROUGH', 'Cinderstep Outpost', 'Lv 6–7', "Hostile volcanic rim • Tarek's Annealing House & Forge, Nadia • → UW3 Magmasa"],
    ['[F6]', 'ROUGH', 'Karstwatch Camp', 'Lv 8–9', "Hostile crystal karst • Okafor's Lab & Last Fab, QM Bell • → UW4 Quartis"],
    ['[A2]', 'SUMMIT', 'The Flank Summit (z=2)', 'Lv 6–7', 'Inactive Shield Volcano • Outlier Cottage "The Blind" (Terresla Geology Book)'],
    ['[F0]', 'OUTLIER', 'Zero-Sum Canopy', 'Lv 2–3', 'Deep SW forest • Outlier Cottage "Zero-Sum" (Syndicate Manifesto)'],
    ['[A7]', 'ENDGAME', 'Dead Drop Ridge (z=2)', 'Lv 8–9', 'NE Relay Ascent • Portal → Dead Drop Primary Lattice Relay (Lv 10–12)'],
  ];

  settlements.forEach(([coord, kind, name, lv, desc], idx) => {
    const ry = deckY + 54 + idx * 41;
    const bg = idx % 2 === 0 ? '#111c33' : '#0d1526';
    parts.push(`<rect x="${p2X + 14}" y="${ry}" width="${p2W - 28}" height="36" rx="5" fill="${bg}"/>`);
    const badgeColor =
      kind === 'SAFE'
        ? '#facc15'
        : kind === 'ROUGH'
          ? '#fb923c'
          : kind === 'ENDGAME'
            ? '#c084fc'
            : '#38bdf8';
    parts.push(`<text x="${p2X + 24}" y="${ry + 16}" class="mono" font-size="12" font-weight="800" fill="#fde047">${coord}</text>`);
    parts.push(`<text x="${p2X + 64}" y="${ry + 16}" class="mono" font-size="10.5" font-weight="700" fill="${badgeColor}">${kind}</text>`);
    parts.push(`<text x="${p2X + 130}" y="${ry + 16}" class="sans" font-size="12" font-weight="700" fill="#f8fafc">${escXml(name)}</text>`);
    parts.push(`<text x="${p2X + p2W - 24}" y="${ry + 16}" text-anchor="end" class="mono" font-size="11" font-weight="700" fill="#94a3b8">Area: ${lv}</text>`);
    parts.push(`<text x="${p2X + 24}" y="${ry + 30}" class="mono" font-size="10" fill="#94a3b8">${escXml(desc)}</text>`);
  });

  // Panel 3: Underworlds, Endgame & Region Progression
  const p3X = p2X + p2W + 22;
  const p3W = MAP_X + MAP_W - p3X;
  parts.push(
    `<rect x="${p3X}" y="${deckY}" width="${p3W}" height="${deckH}" rx="10" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>`,
  );
  parts.push(
    `<text x="${p3X + 18}" y="${deckY + 28}" class="sans" font-size="15" font-weight="800" fill="#f8fafc">UNDERWORLDS, TARGET LEVELS &amp; PHASE GATES</text>`,
  );
  parts.push(`<line x1="${p3X + 16}" y1="${deckY + 38}" x2="${p3X + p3W - 16}" y2="${deckY + 38}" stroke="#1e293b" stroke-width="1.5"/>`);

  const dungeons = buildDungeonSummaryRows();
  dungeons.forEach((d, idx) => {
    const ry = deckY + 52 + idx * 66;
    parts.push(`<rect x="${p3X + 14}" y="${ry}" width="${p3W - 28}" height="58" rx="6" fill="#111c33" stroke="#1e293b" stroke-width="1"/>`);
    parts.push(`<text x="${p3X + 24}" y="${ry + 18}" class="sans" font-size="12.5" font-weight="800" fill="#38bdf8">${escXml(d.name)}</text>`);
    parts.push(`<text x="${p3X + p3W - 24}" y="${ry + 18}" text-anchor="end" class="mono" font-size="12" font-weight="800" fill="#fca5a5">${escXml(d.targetLv)}</text>`);
    parts.push(
      `<text x="${p3X + 24}" y="${ry + 35}" class="mono" font-size="10.5" fill="#e2e8f0">Entry: ${escXml(d.entry)}  •  Map: ${escXml(d.size)}  •  ${escXml(d.mobs)}</text>`,
    );
    parts.push(`<text x="${p3X + 24}" y="${ry + 50}" class="mono" font-size="10" fill="#94a3b8">${escXml(d.notes)}</text>`);
  });

  // Macro-Region Route Summary at bottom of Panel 3
  const routeY = deckY + 390;
  parts.push(`<rect x="${p3X + 14}" y="${routeY}" width="${p3W - 28}" height="82" rx="6" fill="#0b1324" stroke="#334155" stroke-width="1"/>`);
  parts.push(`<text x="${p3X + 24}" y="${routeY + 20}" class="sans" font-size="12" font-weight="800" fill="#fde047">RECOMMENDED PROGRESSION &amp; REGION BANDS</text>`);
  parts.push(`<text x="${p3X + 24}" y="${routeY + 38}" class="mono" font-size="9.8" fill="#cbd5e1">1. Start [D2] Charterdown (Lv1–2) → Canopy Forests [B1] Locksmouth → UW1 Stratoa (Lv2–4)</text>`);
  parts.push(`<text x="${p3X + 24}" y="${routeY + 54}" class="mono" font-size="9.8" fill="#cbd5e1">2. East Coolant Canals / Sumpwell → [C6] Weir's Edge → UW2 Aquatis (Lv4–5) &amp; [E3] Tollgate</text>`);
  parts.push(`<text x="${p3X + 24}" y="${routeY + 70}" class="mono" font-size="9.8" fill="#cbd5e1">3. Volcano [A2] &amp; [A5] Magmasa (Lv5–7) → [F6] Quartis (Lv8–10) → [A7] Dead Drop (Lv10–12)</text>`);

  parts.push(`</svg>`);
  return parts.join('\n');
}

function main(): void {
  const sectorDefs = new Map<string, MapDefinition>();
  for (const spec of OVERWORLD_SECTORS) {
    sectorDefs.set(spec.id, buildOverworldSector(spec));
  }

  const terrainPng = renderTerrainPng(sectorDefs);
  const svg = generateSvg(terrainPng.toString('base64'), sectorDefs);

  const outPngPath = resolve(process.cwd(), 'media/overworld-debug-map.png');
  const tmpSvgPath = resolve(process.cwd(), 'media/.overworld-debug-map.tmp.svg');
  mkdirSync(dirname(outPngPath), { recursive: true });
  writeFileSync(tmpSvgPath, svg, 'utf8');

  execFileSync('rsvg-convert', ['-o', outPngPath, tmpSvgPath], { stdio: 'inherit' });

  // Clean up temp SVG so only the crisp PNG remains in media/
  execFileSync('rm', ['-f', tmpSvgPath]);
  console.log(`Generated ${outPngPath} (${CANVAS_W}x${CANVAS_H})`);
}

main();
