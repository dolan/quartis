/// <reference types="vite/client" />
import type { Direction, RegionTheme } from '../types/world.ts';

export type CardinalAssetMap = Record<Direction, HTMLImageElement | null>;

export interface CharacterSpriteSet {
  idle: CardinalAssetMap;
  walk: Record<Direction, HTMLImageElement[]>;
}

const DIRECTION_FILE: Record<Direction, string> = {
  down: 'south',
  up: 'north',
  left: 'west',
  right: 'east',
};

const imageCache = new Map<string, HTMLImageElement | null>();
const whiteMaskCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
let initialized = false;

function assetUrl(relativePath: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

function loadImage(src: string): void {
  if (typeof Image === 'undefined') return;
  if (imageCache.has(src)) return;
  imageCache.set(src, null);

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    imageCache.set(src, img);
  };
  img.onerror = () => {
    // Keep null so renderer gracefully falls back to vector art if missing
    imageCache.set(src, null);
  };
  img.src = src;
}

export function getLoadedImage(src: string): HTMLImageElement | null {
  return imageCache.get(src) ?? null;
}

/**
 * Returns a cached pure-white silhouette of `img` for crisp pixel-art hit-flashes
 * without mutating the main canvas composite state.
 */
export function getWhiteFlashSprite(img: HTMLImageElement): HTMLCanvasElement | HTMLImageElement {
  if (typeof document === 'undefined') return img;
  const cached = whiteMaskCache.get(img);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const cctx = c.getContext('2d');
  if (!cctx) return img;

  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(img, 0, 0);
  cctx.globalCompositeOperation = 'source-in';
  cctx.fillStyle = '#ffffff';
  cctx.fillRect(0, 0, c.width, c.height);
  whiteMaskCache.set(img, c);
  return c;
}

export function getCharacterRotationSprite(
  charKey: string,
  facing: Direction,
): HTMLImageElement | null {
  const dir = DIRECTION_FILE[facing];
  return getLoadedImage(assetUrl(`assets/sprites/chars/${charKey}/${dir}.png`));
}

export function getCharacterWalkFrame(
  charKey: string,
  facing: Direction,
  animTimeSec: number,
  frameCount = 4,
  fps = 9,
): HTMLImageElement | null {
  const dir = DIRECTION_FILE[facing];
  const idx = Math.floor(animTimeSec * fps) % frameCount;
  const frameImg = getLoadedImage(assetUrl(`assets/sprites/chars/${charKey}/walk_${dir}_${idx}.png`));
  return frameImg ?? getCharacterRotationSprite(charKey, facing);
}

export function getPropSprite(propKey: string): HTMLImageElement | null {
  return getLoadedImage(assetUrl(`assets/sprites/props/${propKey}.png`));
}

const THEME_GROUND_KEY: Record<RegionTheme, string> = {
  test_courtyard: 'basalt_floor',
  terresla_overworld: 'badlands_dirt',
  terresla_grassland: 'amber_grass',
  terresla_forest: 'forest_moss',
  terresla_wetland: 'wetland_marsh',
  terresla_badlands: 'badlands_dirt',
  terresla_mountain: 'mountain_basalt',
  terresla_volcanic: 'volcanic_ash',
  terresla_karst: 'karst_slate',
  terresla_village: 'village_cobble',
  interior: 'interior_deck',
  stratoa: 'basalt_floor',
  aquatis: 'aquatis_metal',
  magmasa: 'volcanic_ash',
  quartis: 'karst_slate',
  dead_drop: 'relay_deck',
};

export function getThemeGroundTile(theme: RegionTheme): HTMLImageElement | null {
  const key = THEME_GROUND_KEY[theme] ?? 'amber_grass';
  return getLoadedImage(assetUrl(`assets/tiles/${key}.png`));
}

export function getTerrainTile(tileKey: string): HTMLImageElement | null {
  return getLoadedImage(assetUrl(`assets/tiles/${tileKey}.png`));
}

const CHARACTER_KEYS = [
  'player_male',
  'player_female',
  'npc_colonist',
  'npc_amber_grazer',
  'enemy_pirate',
  'enemy_miniboss_voss',
  'enemy_miniboss_vane',
  'enemy_miniboss_korv',
  'enemy_miniboss_sael',
  'enemy_miniboss_halvek',
  'enemy_boss_warlord',
  'enemy_stalker',
  'enemy_basalt_mite',
  'enemy_basin_leviathan',
  'enemy_kiln_drone',
  'enemy_karst_sentinel',
] as const;

const ANIMATED_WALK_CHARS = ['player_male', 'player_female'] as const;

const PROP_KEYS = [
  'npc_matter_printer',
  'npc_orb_factory',
  'npc_fuel_vendor',
  'npc_field_kitchen',
  'npc_relay_console',
  'prop_skiff_broken',
  'prop_skiff_repaired',
  'prop_survey_tower_off',
  'prop_survey_tower_on',
  'prop_rail_car',
  'enemy_amber_wing',
  'enemy_magneto_skimmer',
  'chest_closed',
  'chest_open',
  'flora_olive',
  'flora_russet',
  'flora_bronze',
  'crystal_cyan',
  'crystal_amber',
  'crystal_violet',
  'tree_olive',
  'tree_russet',
  'tree_bronze',
  'drop_gold',
  'drop_meteor',
  'drop_astral_orb',
  'drop_keycard',
  'drop_salvage',
  'drop_particle_lance',
  'readable_sign',
  'readable_diary',
  'readable_book',
  'readable_log',
  'readable_note',
  'pillar_column',
  'portal_door',
  'portal_gate',
  'prop_scuttle_charge',
  'prop_ledge_jump',
  'switch_off',
  'switch_on',
  'furniture_cot',
  'furniture_workbench',
  'furniture_locker',
] as const;

const TILE_KEYS = [
  'amber_grass',
  'forest_moss',
  'wetland_marsh',
  'badlands_dirt',
  'mountain_basalt',
  'volcanic_ash',
  'karst_slate',
  'village_cobble',
  'interior_deck',
  'basalt_floor',
  'aquatis_metal',
  'relay_deck',
  'road_stone',
  'water_deep',
  'lava_molten',
  'wall_stone',
  'wall_metal',
  'cliff_rock',
  'roof_russet',
  'roof_olive',
  'roof_slate',
  'roof_teal',
  'building_wall',
  'bridge_plank',
  'stairs_stone',
  'portal_shaft',
  'door_locked',
  'bush_hedge',
  'crater_basalt',
  'dock_plank',
  'farm_fence',
  'rail_track_h',
  'rail_track_broken',
] as const;

/**
 * Preloads all PixelLab pixel-art sprites and 32x32 tiles asynchronously in browser environments.
 * Safe no-op in headless Node / Vitest tests.
 */
export function preloadSpriteAssets(): void {
  if (initialized || typeof Image === 'undefined') return;
  initialized = true;

  const dirs: Direction[] = ['down', 'up', 'left', 'right'];

  for (const ck of CHARACTER_KEYS) {
    for (const d of dirs) {
      const df = DIRECTION_FILE[d];
      loadImage(assetUrl(`assets/sprites/chars/${ck}/${df}.png`));
    }
  }

  for (const wk of ANIMATED_WALK_CHARS) {
    for (const d of dirs) {
      const df = DIRECTION_FILE[d];
      for (let f = 0; f < 4; f++) {
        loadImage(assetUrl(`assets/sprites/chars/${wk}/walk_${df}_${f}.png`));
      }
    }
  }

  for (const pk of PROP_KEYS) {
    loadImage(assetUrl(`assets/sprites/props/${pk}.png`));
  }

  for (const tk of TILE_KEYS) {
    loadImage(assetUrl(`assets/tiles/${tk}.png`));
  }
}
