import { TILE_SIZE } from '../config/game.ts';
import type {
  ChestEntity,
  DropEntity,
  EnemyEntity,
  EnemyOrdnanceEffect,
  FloatingText,
  NpcEntity,
  PlayerEntity,
  ProjectileEntity,
  ReadableEntity,
} from '../types/entities.ts';
import type { DungeonLocalState, PlayerState } from '../types/state.ts';
import type { Elevation, HazardDef, RegionTheme, TileCell, ZoneLabel } from '../types/world.ts';
import { evaluateHazardPhase } from '../systems/Hazards.ts';
import type { TileMap } from '../world/TileMap.ts';
import type { Camera } from './Camera.ts';
import {
  drawChestSprite,
  drawDropSprite,
  drawEnemySprite,
  drawNpcSprite,
  drawPlayerSprite,
  drawProjectileSprite,
  drawReadableSprite,
} from './Sprites.ts';
import {
  getPropSprite,
  getTerrainTile,
} from './SpriteAssets.ts';
import {
  drawLavaTile,
  drawOrganicAccentTile,
  drawOrganicGround,
  drawWaterTile,
} from './TerrainAutotile.ts';

export interface RenderWorldState {
  map: TileMap;
  camera: Camera;
  player: PlayerEntity;
  playerState: PlayerState;
  dungeonState: DungeonLocalState;
  enemies: EnemyEntity[];
  npcs: NpcEntity[];
  readables: ReadableEntity[];
  projectiles: ProjectileEntity[];
  enemyOrdnance?: EnemyOrdnanceEffect[];
  drops: DropEntity[];
  chests: ChestEntity[];
  floatingTexts: FloatingText[];
  spallationBlindAlpha: number;
  timeSec: number;
}

interface DrawableEntity {
  y: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

interface ThemePalette {
  bg: string;
  ground: Record<Elevation, [string, string, string, string]>;
  road: string;
  roadTile: string;
  pad: string;
  vault: string;
  wallCap: string;
  wallFace: string;
  cliffMain: string;
  cliffHi: string;
  cliffDark: string;
  bridgePlankA: string;
  bridgePlankB: string;
  bridgeRail: string;
}

const THEME_PALETTES: Record<RegionTheme, ThemePalette> = {
  test_courtyard: {
    bg: '#0b101b',
    ground: {
      0: ['#22303c', '#263543', '#1f2c37', '#293947'],
      1: ['#354f52', '#3c5a5d', '#31494c', '#406063'],
      2: ['#4a6b6e', '#527679', '#456467', '#587f82'],
    },
    road: '#2d3e4e',
    roadTile: '#384d60',
    pad: '#527679',
    vault: '#2b2438',
    wallCap: '#334155',
    wallFace: '#1e293b',
    cliffMain: '#3f342d',
    cliffHi: '#57483e',
    cliffDark: '#2b231e',
    bridgePlankA: '#8c552e',
    bridgePlankB: '#7a4926',
    bridgeRail: '#d97706',
  },
  // INV-ENV-01: Calm K-type orange dwarf warm amber daylight; olive/russet/bronze biosphere
  terresla_overworld: {
    bg: '#1c1510',
    ground: {
      0: ['#594635', '#614c39', '#524030', '#66503c'],
      1: ['#755a42', '#7f6248', '#6c533c', '#86684d'],
      2: ['#907254', '#9a7b5b', '#876a4d', '#a28261'],
    },
    road: '#463b33',
    roadTile: '#574a40',
    pad: '#4b5563',
    vault: '#3b3736',
    wallCap: '#4a3d35',
    wallFace: '#2e2520',
    cliffMain: '#4e392a',
    cliffHi: '#694e3a',
    cliffDark: '#35261b',
    bridgePlankA: '#785a3d',
    bridgePlankB: '#694e34',
    bridgeRail: '#d97706',
  },
  // Amber-olive K-dwarf open grasslands
  terresla_grassland: {
    bg: '#1d1c12',
    ground: {
      0: ['#5b6132', '#646b37', '#53592d', '#6b723b'],
      1: ['#757740', '#7f8146', '#6c6e3b', '#87894b'],
      2: ['#8f8d54', '#9a985c', '#85834e', '#a3a163'],
    },
    road: '#5c4b37',
    roadTile: '#6d5942',
    pad: '#565c4b',
    vault: '#474238',
    wallCap: '#4c4632',
    wallFace: '#2f2b1f',
    cliffMain: '#574631',
    cliffHi: '#725d42',
    cliffDark: '#3c2f21',
    bridgePlankA: '#85623d',
    bridgePlankB: '#735434',
    bridgeRail: '#d97706',
  },
  // Russet-olive-bronze canopy forest floor
  terresla_forest: {
    bg: '#161710',
    ground: {
      0: ['#474d2b', '#4e5530', '#404626', '#555c34'],
      1: ['#5e5f36', '#66683b', '#555731', '#6e7040'],
      2: ['#767247', '#807c4e', '#6d6941', '#898555'],
    },
    road: '#544332',
    roadTile: '#65513d',
    pad: '#4a4e3f',
    vault: '#3b372e',
    wallCap: '#3d3f28',
    wallFace: '#252718',
    cliffMain: '#473929',
    cliffHi: '#614e38',
    cliffDark: '#30261b',
    bridgePlankA: '#7a5735',
    bridgePlankB: '#684a2d',
    bridgeRail: '#b45309',
  },
  // Sumpwell coolant wetlands & marshlands
  terresla_wetland: {
    bg: '#111b1d',
    ground: {
      0: ['#3b4f47', '#42584f', '#354740', '#496157'],
      1: ['#4f655c', '#576f65', '#475b53', '#5f796e'],
      2: ['#657c72', '#6e877c', '#5c7268', '#779286'],
    },
    road: '#475569',
    roadTile: '#55657a',
    pad: '#3b5268',
    vault: '#334155',
    wallCap: '#3b4a4a',
    wallFace: '#232e2e',
    cliffMain: '#384440',
    cliffHi: '#4e5e59',
    cliffDark: '#242e2b',
    bridgePlankA: '#64748b',
    bridgePlankB: '#475569',
    bridgeRail: '#facc15',
  },
  // Ochre-russet freight badlands
  terresla_badlands: {
    bg: '#1c120d',
    ground: {
      0: ['#694632', '#734d37', '#5f3f2d', '#7c533c'],
      1: ['#82583f', '#8c5f45', '#775039', '#96664a'],
      2: ['#9b6d50', '#a67557', '#90654a', '#b07d5d'],
    },
    road: '#4d3a30',
    roadTile: '#5e473b',
    pad: '#524542',
    vault: '#3f322f',
    wallCap: '#593b2c',
    wallFace: '#38241b',
    cliffMain: '#5c3825',
    cliffHi: '#7a4c33',
    cliffDark: '#3d2417',
    bridgePlankA: '#785a3d',
    bridgePlankB: '#634931',
    bridgeRail: '#f59e0b',
  },
  // Shield volcano mountain basalt
  terresla_mountain: {
    bg: '#141213',
    ground: {
      0: ['#4a423e', '#524944', '#423b37', '#59504a'],
      1: ['#615650', '#6b5f58', '#584e48', '#73665f'],
      2: ['#7a6d64', '#85776d', '#70645c', '#8f8076'],
    },
    road: '#3b3533',
    roadTile: '#4a4240',
    pad: '#4e4948',
    vault: '#383333',
    wallCap: '#453e3c',
    wallFace: '#292423',
    cliffMain: '#3d3532',
    cliffHi: '#574c47',
    cliffDark: '#26211f',
    bridgePlankA: '#695c55',
    bridgePlankB: '#574c46',
    bridgeRail: '#f59e0b',
  },
  // Scorched volcanic ashlands & Cinderstep
  terresla_volcanic: {
    bg: '#190e0b',
    ground: {
      0: ['#3b2a26', '#43302b', '#332420', '#4a3530'],
      1: ['#523932', '#5c4038', '#49332d', '#64463d'],
      2: ['#6b4b41', '#755247', '#61443b', '#7f594d'],
    },
    road: '#3d2f2b',
    roadTile: '#4e3c37',
    pad: '#4c3834',
    vault: '#362324',
    wallCap: '#4d332d',
    wallFace: '#2b1b18',
    cliffMain: '#472821',
    cliffHi: '#63392f',
    cliffDark: '#2d1813',
    bridgePlankA: '#57534e',
    bridgePlankB: '#44403c',
    bridgeRail: '#fb923c',
  },
  // Deep Karst Badlands & Sinkholes
  terresla_karst: {
    bg: '#12131d',
    ground: {
      0: ['#36384a', '#3d4054', '#2f3141', '#44475e'],
      1: ['#494c63', '#525670', '#414459', '#5a5f7a'],
      2: ['#5e627d', '#686d8a', '#555972', '#717796'],
    },
    road: '#333b52',
    roadTile: '#404b69',
    pad: '#3f4b6e',
    vault: '#2c2947',
    wallCap: '#3d4157',
    wallFace: '#232636',
    cliffMain: '#2e3145',
    cliffHi: '#454a66',
    cliffDark: '#1c1e2b',
    bridgePlankA: '#4a6085',
    bridgePlankB: '#3b4e6e',
    bridgeRail: '#38bdf8',
  },
  // Safe Dragon-Warrior-style colonial villages
  terresla_village: {
    bg: '#1c1710',
    ground: {
      0: ['#66543d', '#6f5c43', '#5e4d38', '#756147'],
      1: ['#7c674c', '#856f52', '#735f46', '#8d7657'],
      2: ['#947c5d', '#9e8564', '#8a7356', '#a88d6b'],
    },
    road: '#524942',
    roadTile: '#635951',
    pad: '#4f5d6b',
    vault: '#3d3732',
    wallCap: '#4f463e',
    wallFace: '#302a25',
    cliffMain: '#524132',
    cliffHi: '#6e5844',
    cliffDark: '#382c21',
    bridgePlankA: '#8c643c',
    bridgePlankB: '#7a5633',
    bridgeRail: '#fbbf24',
  },
  // Warm colonial-industrial building interiors ("someone's house", workshops, clinics)
  interior: {
    bg: '#0c0d12',
    ground: {
      0: ['#3b332c', '#423931', '#362f28', '#473e35'],
      1: ['#4a4037', '#52473d', '#433a32', '#594d42'],
      2: ['#594d42', '#615448', '#52473d', '#695b4e'],
    },
    road: '#4a4037',
    roadTile: '#574c41',
    pad: '#523b32', // Warm woven interior floor mat
    vault: '#2f2925',
    wallCap: '#475569',
    wallFace: '#1e293b',
    cliffMain: '#334155',
    cliffHi: '#475569',
    cliffDark: '#1e293b',
    bridgePlankA: '#785a3d',
    bridgePlankB: '#664c33',
    bridgeRail: '#f59e0b',
  },
  // Ancient intact basalt lava tubes
  stratoa: {
    bg: '#110f14',
    ground: {
      0: ['#27242c', '#2c2832', '#232028', '#312c37'],
      1: ['#3a3542', '#413b4a', '#35303d', '#474151'],
      2: ['#524b5d', '#5b5367', '#4b4555', '#625a6f'],
    },
    road: '#34303a',
    roadTile: '#433e4a',
    pad: '#44403c',
    vault: '#1e3a4c', // Cool annealed safe pallet tint
    wallCap: '#3b3642',
    wallFace: '#1d1a21',
    cliffMain: '#332d35',
    cliffHi: '#4a424d',
    cliffDark: '#201c22',
    bridgePlankA: '#57534e',
    bridgePlankB: '#44403c',
    bridgeRail: '#f59e0b',
  },
  // Flooded cold-sink basin
  aquatis: {
    bg: '#061926',
    ground: {
      0: ['#2c3e4f', '#324659', '#273847', '#384e63'],
      1: ['#475569', '#506076', '#404d60', '#5a6b83'],
      2: ['#64748b', '#6f819a', '#5b6a80', '#798ca6'],
    },
    road: '#334155',
    roadTile: '#475569',
    pad: '#3b5268',
    vault: '#1e3a5f',
    wallCap: '#334155',
    wallFace: '#1e293b',
    cliffMain: '#2a3a4a',
    cliffHi: '#3f5368',
    cliffDark: '#192530',
    bridgePlankA: '#64748b',
    bridgePlankB: '#475569',
    bridgeRail: '#facc15',
  },
  // Active mantle hotspot plume & annealing kilns
  magmasa: {
    bg: '#190c0a',
    ground: {
      0: ['#2e201f', '#352524', '#281c1b', '#3b2928'],
      1: ['#47302c', '#503632', '#402b27', '#583c37'],
      2: ['#63433b', '#6d4a41', '#5a3d35', '#765147'],
    },
    road: '#3f2d2a',
    roadTile: '#523b37',
    pad: '#573d36',
    vault: '#3b2429',
    wallCap: '#4c322e',
    wallFace: '#291a18',
    cliffMain: '#422620',
    cliffHi: '#5e362e',
    cliffDark: '#291612',
    bridgePlankA: '#57534e',
    bridgePlankB: '#44403c',
    bridgeRail: '#fb923c',
  },
  // Deep sealed crystal karst
  quartis: {
    bg: '#0c1020',
    ground: {
      0: ['#1e263b', '#232c45', '#1a2134', '#28334f'],
      1: ['#2e3b5c', '#354469', '#293553', '#3c4c75'],
      2: ['#42537d', '#4b5e8c', '#3c4b72', '#54699c'],
    },
    road: '#283654',
    roadTile: '#33466b',
    pad: '#3b4e78',
    vault: '#312e59',
    wallCap: '#313d5c',
    wallFace: '#1a2236',
    cliffMain: '#25304a',
    cliffHi: '#39496e',
    cliffDark: '#171f30',
    bridgePlankA: '#38598a',
    bridgePlankB: '#2d4973',
    bridgeRail: '#38bdf8',
  },
  // High-altitude russet-basalt endgame Lattice Relay array
  dead_drop: {
    bg: '#160f0d',
    ground: {
      0: ['#4a362d', '#523c32', '#433028', '#594137'],
      1: ['#5e4539', '#674c3f', '#563f34', '#705345'],
      2: ['#735748', '#7d5f4f', '#6b5042', '#876756'],
    },
    road: '#374151',
    roadTile: '#4b5563',
    pad: '#1e3a5f',
    vault: '#1e293b',
    wallCap: '#475569',
    wallFace: '#1e293b',
    cliffMain: '#4a3228',
    cliffHi: '#634336',
    cliffDark: '#2e1f18',
    bridgePlankA: '#475569',
    bridgePlankB: '#334155',
    bridgeRail: '#38bdf8',
  },
};

export class Renderer {
  renderWorld(
    ctx: CanvasRenderingContext2D,
    viewportCssWidth: number,
    viewportCssHeight: number,
    state: RenderWorldState,
  ): void {
    const { camera, map } = state;
    const theme: RegionTheme = map.data.theme ?? 'test_courtyard';
    const palette = THEME_PALETTES[theme];

    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, viewportCssWidth, viewportCssHeight);

    ctx.save();
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);

    const minTx = Math.max(0, Math.floor(camera.x / TILE_SIZE) - 1);
    const maxTx = Math.min(
      map.data.width - 1,
      Math.ceil((camera.x + camera.viewWidth) / TILE_SIZE) + 1,
    );
    const minTy = Math.max(0, Math.floor(camera.y / TILE_SIZE) - 1);
    const maxTy = Math.min(
      map.data.height - 1,
      Math.ceil((camera.y + camera.viewHeight) / TILE_SIZE) + 1,
    );

    const hasResetFrame = state.playerState.keyTools.includes('hysteresis_reset_frame');

    for (const z of [0, 1, 2] as Elevation[]) {
      this.renderTileLayer(ctx, state, palette, z, minTx, maxTx, minTy, maxTy);

      if (z === 0) {
        this.renderTreeTrunkLayer(ctx, state, minTx, maxTx, minTy, maxTy);
        this.renderBridgeCastShadows(ctx, state, minTx, maxTx, minTy, maxTy);
      }

      // Render unified 96x64 overhanging tree canopies on z = 1 (split from 96x96 trees)
      // so branches connect pixel-for-pixel to their z = 0 trunks while players walk underneath!
      if (z === 1) {
        this.renderTreeCanopyLayer(ctx, state, minTx, maxTx, minTy, maxTy);
      }

      // Render Five Failure Mode hazards on this elevation layer (below entities so players stand on them)
      this.renderHazardsAtLayer(
        ctx,
        map.data.hazards ?? [],
        z,
        state.timeSec,
        hasResetFrame,
        map,
        state.dungeonState,
      );

      this.renderEntitiesAtLayer(ctx, state, z);
    }

    // Diegetic zone landmarks (world-space)
    // Ultra-descriptive floating zone labels are shown only in dev mode so production play stays clean
    if (import.meta.env.DEV && map.data.zoneLabels && map.data.zoneLabels.length > 0) {
      this.renderZoneLabels(ctx, map.data.zoneLabels);
    }

    this.renderFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();

    // Spallation & Dusting plasma snow veil if player lacks Spallation-Rated Visor inside active burst
    if (state.spallationBlindAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(254, 243, 199, ${state.spallationBlindAlpha})`;
      ctx.fillRect(0, 0, viewportCssWidth, viewportCssHeight);
      ctx.restore();
    }
  }

  private renderTileLayer(
    ctx: CanvasRenderingContext2D,
    state: RenderWorldState,
    palette: ThemePalette,
    z: Elevation,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ): void {
    const { map, dungeonState, timeSec } = state;
    const layer = map.data.layers[z];

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const cell = layer[ty][tx];
        if (cell.kind === 'empty') continue;

        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        this.drawTileCell(
          ctx,
          cell,
          palette,
          map.data.theme ?? 'test_courtyard',
          px,
          py,
          z,
          tx,
          ty,
          map,
          dungeonState,
          state.playerState.keyTools,
          state.playerState.worldFlags,
          timeSec,
        );
      }
    }
  }

  private renderTreeTrunkLayer(
    ctx: CanvasRenderingContext2D,
    state: RenderWorldState,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ): void {
    const z0 = state.map.data.layers[0];
    const w = state.map.data.width;
    const h = state.map.data.height;
    const treeKeys = ['tree_olive', 'tree_russet', 'tree_bronze'] as const;

    const scanMinX = Math.max(0, minTx - 2);
    const scanMaxX = Math.min(w - 1, maxTx + 2);
    const scanMinY = Math.max(0, minTy);
    const scanMaxY = Math.min(h - 1, maxTy + 1);

    for (let ty = scanMinY; ty <= scanMaxY; ty++) {
      for (let tx = scanMinX; tx <= scanMaxX; tx++) {
        const cell = z0[ty][tx];
        if (cell.kind !== 'tree_trunk') continue;

        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        const treeImg = getPropSprite(treeKeys[(cell.variant ?? 0) % treeKeys.length]);
        if (treeImg) {
          ctx.fillStyle = 'rgba(10, 8, 5, 0.30)';
          ctx.beginPath();
          ctx.ellipse(px + 16, py + 27, 22, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          // Lower 96x32 trunk & flared roots slice (drawn after ground pass so adjacent tiles never clip roots)
          ctx.drawImage(treeImg, 0, 64, 96, 32, px - TILE_SIZE, py, 96, 32);
        } else {
          ctx.fillStyle = 'rgba(10, 8, 5, 0.36)';
          ctx.beginPath();
          ctx.ellipse(px + 16, py + 25, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4a3220';
          ctx.fillRect(px + 10, py + 4, 12, 22);
          ctx.fillStyle = '#63432b';
          ctx.fillRect(px + 11, py + 4, 5, 20);
        }
      }
    }
  }

  private renderTreeCanopyLayer(
    ctx: CanvasRenderingContext2D,
    state: RenderWorldState,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ): void {
    const z0 = state.map.data.layers[0];
    const w = state.map.data.width;
    const h = state.map.data.height;
    const treeKeys = ['tree_olive', 'tree_russet', 'tree_bronze'] as const;

    // Expand scan bounds so trees whose trunks sit just below or beside the viewport still draw their canopies
    const scanMinX = Math.max(0, minTx - 2);
    const scanMaxX = Math.min(w - 1, maxTx + 2);
    const scanMinY = Math.max(0, minTy);
    const scanMaxY = Math.min(h - 1, maxTy + 3);

    const player = state.player;
    const playerOnGround = player.z === 0;

    for (let ty = scanMinY; ty <= scanMaxY; ty++) {
      for (let tx = scanMinX; tx <= scanMaxX; tx++) {
        const cell = z0[ty][tx];
        if (cell.kind !== 'tree_trunk') continue;

        const treeImg = getPropSprite(treeKeys[(cell.variant ?? 0) % treeKeys.length]);
        if (!treeImg) continue;

        const canopyLeft = tx * TILE_SIZE - TILE_SIZE;
        const canopyTop = ty * TILE_SIZE - TILE_SIZE * 2;
        const underCanopy =
          playerOnGround &&
          player.x >= canopyLeft + 4 &&
          player.x <= canopyLeft + TILE_SIZE * 3 - 4 &&
          player.y >= canopyTop + 6 &&
          player.y <= ty * TILE_SIZE + 2;

        ctx.save();
        ctx.globalAlpha = underCanopy ? 0.56 : 1.0;
        // Upper 96x64 slice of the unified 96x96 tree sprite (joins trunk at y = ty * 32)
        ctx.drawImage(treeImg, 0, 0, 96, 64, canopyLeft, canopyTop, 96, 64);
        ctx.restore();
      }
    }
  }

  private renderBridgeCastShadows(
    ctx: CanvasRenderingContext2D,
    state: RenderWorldState,
    minTx: number,
    maxTx: number,
    minTy: number,
    maxTy: number,
  ): void {
    const z1 = state.map.data.layers[1];
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 15, 0.38)';
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (z1[ty][tx].kind === 'bridge') {
          ctx.fillRect(tx * TILE_SIZE + 3, ty * TILE_SIZE + 5, TILE_SIZE, TILE_SIZE);
        }
      }
    }
    ctx.restore();
  }

  private drawTileCell(
    ctx: CanvasRenderingContext2D,
    cell: TileCell,
    palette: ThemePalette,
    theme: RegionTheme,
    px: number,
    py: number,
    z: Elevation,
    tx: number,
    ty: number,
    map: TileMap,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[],
    playerWorldFlags: readonly string[],
    timeSec: number,
  ): void {
    const drawBaseGround = () => {
      drawOrganicGround(ctx, theme, palette.ground[z], px, py, z, tx, ty);
    };

    switch (cell.kind) {
      case 'ground': {
        if (cell.variant === 9) {
          const craterImg = getTerrainTile('crater_basalt');
          if (craterImg) {
            ctx.drawImage(craterImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = '#27272a';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#ea580c';
            ctx.fillRect(px + 10, py + 12, 4, 4);
          }
        } else {
          drawBaseGround();
        }

        if (z > 0) {
          this.drawPlateauEdgeRim(ctx, map, tx, ty, z, px, py);
        }
        break;
      }

      case 'bush_hedge': {
        const hedgeImg = getTerrainTile('bush_hedge');
        if (hedgeImg) {
          ctx.drawImage(hedgeImg, px, py, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#3f4f22';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#5c6e2c';
          ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        }
        break;
      }

      case 'farm_fence': {
        drawBaseGround();
        const fenceImg = getTerrainTile('farm_fence');
        if (fenceImg) {
          ctx.drawImage(fenceImg, px, py, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px, py + 12, TILE_SIZE, 6);
          ctx.fillRect(px + 4, py + 4, 5, 22);
          ctx.fillRect(px + 23, py + 4, 5, 22);
        }
        break;
      }

      case 'dock': {
        const dockImg = getTerrainTile('dock_plank');
        if (dockImg) {
          ctx.drawImage(dockImg, px, py, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
        break;
      }

      case 'rail_track': {
        const segNum = cell.variant ?? 0;
        const isBroken =
          segNum >= 1 && segNum <= 3 && !playerWorldFlags.includes(`rail_seg_${segNum}`);
        const railImg = getTerrainTile(isBroken ? 'rail_track_broken' : 'rail_track_h');
        if (railImg) {
          ctx.drawImage(railImg, px, py, TILE_SIZE, TILE_SIZE);
        } else {
          drawBaseGround();
          ctx.fillStyle = isBroken ? '#b45309' : '#94a3b8';
          ctx.fillRect(px, py + 8, TILE_SIZE, 3);
          ctx.fillRect(px, py + 21, TILE_SIZE, 3);
        }
        // Overgrown scrub/fallen brush on broken rail segments — vanishes the moment the segment is repaired!
        if (isBroken && (tx + ty) % 2 === 0) {
          const brushImg = getPropSprite((tx % 3 === 0) ? 'flora_russet' : 'flora_olive');
          if (brushImg) {
            ctx.drawImage(brushImg, px + 2, py + 1, 28, 28);
          }
        }
        break;
      }

      case 'accent': {
        const variant = cell.variant ?? 0;
        if (variant === 0 || variant === 1) {
          drawOrganicAccentTile(
            ctx,
            map,
            tx,
            ty,
            z,
            px,
            py,
            theme,
            variant,
            palette.road,
            palette.roadTile,
            palette.pad,
            drawBaseGround,
          );
        } else {
          const vaultImg = getTerrainTile('aquatis_metal');
          if (vaultImg) {
            ctx.drawImage(vaultImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = palette.vault;
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          }
          ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
          ctx.fillRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
          ctx.fillRect(px + 12, py + 12, 8, 8);
        }
        if (z > 0) {
          this.drawPlateauEdgeRim(ctx, map, tx, ty, z, px, py);
        }
        break;
      }

      case 'water': {
        drawWaterTile(ctx, map, tx, ty, z, px, py, timeSec, drawBaseGround);
        break;
      }

      case 'lava': {
        drawLavaTile(ctx, map, tx, ty, z, px, py, timeSec, drawBaseGround);
        break;
      }

      case 'pit': {
        // Deep unrailed vertical shaft / drop chasm with clear 3/4 depth wall + caution lip
        ctx.fillStyle = '#050811';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        const northNotPit = ty > 0 && map.getTile(tx, ty - 1, z).kind !== 'pit';
        const southNotPit = ty < map.data.height - 1 && map.getTile(tx, ty + 1, z).kind !== 'pit';
        const westNotPit = tx > 0 && map.getTile(tx - 1, ty, z).kind !== 'pit';
        const eastNotPit = tx < map.data.width - 1 && map.getTile(tx + 1, ty, z).kind !== 'pit';

        if (northNotPit) {
          // Vertical basalt/industrial shaft wall face showing real drop depth
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py, TILE_SIZE, 9);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px, py + 9, TILE_SIZE, 5);
          // Caution hazard lip along unrailed drop edge
          for (let s = 0; s < TILE_SIZE; s += 8) {
            ctx.fillStyle = (s / 8) % 2 === 0 ? '#f59e0b' : '#1e293b';
            ctx.fillRect(px + s, py, 4, 2);
          }
        }
        if (southNotPit) {
          for (let s = 0; s < TILE_SIZE; s += 8) {
            ctx.fillStyle = (s / 8) % 2 === 0 ? '#f59e0b' : '#1e293b';
            ctx.fillRect(px + s, py + TILE_SIZE - 2, 4, 2);
          }
        }
        if (westNotPit) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
          ctx.fillRect(px, py, 2, TILE_SIZE);
        }
        if (eastNotPit) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
          ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
        }
        break;
      }

      case 'flora': {
        // INV-ENV-01: Olive, russet, and bronze Terresla flora on warm amber ground
        drawBaseGround();
        const floraKeys = ['flora_olive', 'flora_russet', 'flora_bronze'] as const;
        const floraImg = getPropSprite(floraKeys[(cell.variant ?? 0) % floraKeys.length]);
        if (floraImg) {
          ctx.fillStyle = 'rgba(15, 10, 5, 0.30)';
          ctx.beginPath();
          ctx.ellipse(px + 16, py + 25, 10, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(floraImg, px + 1, py, 30, 30);
          break;
        }
        const floraShades: Array<[string, string]> = [
          ['#4d5d2b', '#6d7f3c'], // Olive
          ['#7c3620', '#a84e2e'], // Russet
          ['#855a24', '#b37d35'], // Bronze
        ];
        const [dark, light] = floraShades[(cell.variant ?? 0) % floraShades.length];
        ctx.fillStyle = 'rgba(15, 10, 5, 0.32)';
        ctx.beginPath();
        ctx.ellipse(px + 16, py + 24, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(px + 16, py + 15, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(px + 13, py + 12, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'crystal': {
        // Faceted Quartis crystal karst outcrop
        drawBaseGround();
        const crystalKeys = ['crystal_cyan', 'crystal_amber', 'crystal_violet'] as const;
        const crystalImg = getPropSprite(crystalKeys[(cell.variant ?? 0) % crystalKeys.length]);
        if (crystalImg) {
          ctx.drawImage(crystalImg, px, py - 2, 32, 32);
          break;
        }
        const colors: Array<[string, string]> = [
          ['#0284c7', '#7dd3fc'],
          ['#d97706', '#fde047'],
          ['#7c3aed', '#c4b5fd'],
        ];
        const [base, hi] = colors[(cell.variant ?? 0) % colors.length];
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.moveTo(px + 16, py + 2);
        ctx.lineTo(px + 27, py + 14);
        ctx.lineTo(px + 23, py + 29);
        ctx.lineTo(px + 9, py + 29);
        ctx.lineTo(px + 5, py + 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.moveTo(px + 16, py + 4);
        ctx.lineTo(px + 21, py + 14);
        ctx.lineTo(px + 15, py + 24);
        ctx.lineTo(px + 10, py + 14);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'portal': {
        const v = cell.variant ?? 0;
        if (v >= 10 && v <= 13) {
          // Seamless Overworld Border Crossing: match paved road ONLY when an actual road meets this border;
          // otherwise render the native biome ground tile (grass, forest moss, marsh, volcanic ash, basalt, karst)!
          const inwardTx = v === 12 ? tx + 1 : v === 13 ? tx - 1 : tx;
          const inwardTy = v === 10 ? ty + 1 : v === 11 ? ty - 1 : ty;
          const inwardCell = map.getTile(inwardTx, inwardTy, z);
          const isPavedRoad = inwardCell.kind === 'accent' && (inwardCell.variant ?? 0) === 0;

          if (isPavedRoad) {
            const roadImg = getTerrainTile('road_stone');
            if (roadImg) {
              ctx.drawImage(roadImg, px, py, TILE_SIZE, TILE_SIZE);
            } else {
              ctx.fillStyle = palette.road;
              ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
              ctx.fillStyle = palette.roadTile;
              ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            }
          } else {
            drawBaseGround();
            // Subtle natural-trail sheen so wild border exits blend with the biome while staying clear
            ctx.fillStyle =
              theme === 'terresla_wetland'
                ? 'rgba(56, 189, 248, 0.14)'
                : theme === 'terresla_volcanic' || theme === 'terresla_mountain'
                  ? 'rgba(251, 146, 60, 0.14)'
                  : theme === 'terresla_karst'
                    ? 'rgba(192, 132, 252, 0.14)'
                    : 'rgba(250, 204, 21, 0.10)';
            ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          }

          const pulse = 0.6 + Math.sin(timeSec * 4) * 0.3;
          ctx.fillStyle =
            theme === 'terresla_wetland'
              ? `rgba(125, 211, 252, ${pulse})`
              : theme === 'terresla_karst'
                ? `rgba(216, 180, 254, ${pulse})`
                : `rgba(250, 204, 21, ${pulse})`;
          ctx.beginPath();
          if (v === 10) {
            ctx.moveTo(px + 16, py + 6);
            ctx.lineTo(px + 9, py + 16);
            ctx.lineTo(px + 23, py + 16);
          } else if (v === 11) {
            ctx.moveTo(px + 16, py + 26);
            ctx.lineTo(px + 9, py + 16);
            ctx.lineTo(px + 23, py + 16);
          } else if (v === 12) {
            ctx.moveTo(px + 6, py + 16);
            ctx.lineTo(px + 16, py + 9);
            ctx.lineTo(px + 16, py + 23);
          } else {
            ctx.moveTo(px + 26, py + 16);
            ctx.lineTo(px + 16, py + 9);
            ctx.lineTo(px + 16, py + 23);
          }
          ctx.closePath();
          ctx.fill();
          break;
        }

        if (v === 20) {
          // Warm lit Building Doorway Threshold / Interior Exit Mat
          drawBaseGround();
          const doorImg = getPropSprite('portal_door');
          if (doorImg) {
            ctx.drawImage(doorImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = '#475569';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#92400e';
            ctx.fillRect(px + 5, py + 3, TILE_SIZE - 10, TILE_SIZE - 6);
            const warm = 0.72 + Math.sin(timeSec * 3) * 0.18;
            ctx.fillStyle = `rgba(253, 224, 71, ${warm})`;
            ctx.fillRect(px + 8, py + 6, TILE_SIZE - 16, TILE_SIZE - 12);
          }
          break;
        }

        if (v === 30) {
          // Dragon-Warrior-style Overworld Settlement Gate Archway
          const roadImg = getTerrainTile('road_stone');
          if (roadImg) {
            ctx.drawImage(roadImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            drawBaseGround();
          }
          const gateImg = getPropSprite('portal_gate');
          if (gateImg) {
            ctx.drawImage(gateImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = '#475569';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 4);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, 4);
          }
          break;
        }

        // Check if this portal tile is armed with a lethal Scuttle Charge (e.g., Dead Drop Focal Core)
        const armedPortal = (map.data.portals ?? []).find(
          (p) =>
            p.lethalUnlessSwitchId &&
            p.z === z &&
            tx >= p.tileX &&
            tx < p.tileX + (p.width ?? 1) &&
            ty >= p.tileY &&
            ty < p.tileY + (p.height ?? 1) &&
            !map.isSwitchTriggered(
              p.lethalUnlessSwitchId,
              p.lethalDungeonId ?? map.data.dungeonId,
              dungeonState,
            ),
        );
        if (armedPortal) {
          drawBaseGround();
          const warnPulse = 0.45 + Math.sin(timeSec * 10) * 0.4;
          ctx.fillStyle = `rgba(239, 68, 68, ${warnPulse})`;
          ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          const bombImg = getPropSprite('prop_scuttle_charge');
          if (bombImg) {
            ctx.drawImage(bombImg, px, py - 2, TILE_SIZE, TILE_SIZE);
          }
          break;
        }

        // Glowing Underworld / Relay Entrance Shaft
        const shaftImg = getTerrainTile('portal_shaft');
        const pulse = 0.55 + Math.sin(timeSec * 4.5) * 0.3;
        if (shaftImg) {
          ctx.drawImage(shaftImg, px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = `rgba(125, 211, 252, ${pulse * 0.25})`;
          ctx.fillRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
          ctx.fillRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(px + 11, py + 11, TILE_SIZE - 22, TILE_SIZE - 22);
        }
        break;
      }

      case 'tree_trunk': {
        // Base ground tile only here; the 96x32 trunk & flared roots render in renderTreeTrunkLayer()
        drawBaseGround();
        break;
      }

      case 'canopy': {
        // Unified 96x64 canopies are rendered once per tree in renderTreeCanopyLayer() when pixel art is loaded.
        // Keep vector fallback only when tree sprites are not yet loaded (e.g., headless mode).
        if (getPropSprite('tree_olive')) {
          break;
        }
        const canopyColors: Array<[string, string, string]> = [
          ['#3f4d21', '#5a6e30', '#778f42'], // Olive
          ['#6e2e1a', '#964226', '#ba5836'], // Russet
          ['#734c1c', '#9c6a28', '#c28836'], // Bronze
        ];
        const [dark, mid, hi] = canopyColors[(cell.variant ?? 0) % canopyColors.length];
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(px + 16, py + 17, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mid;
        ctx.beginPath();
        ctx.arc(px + 14, py + 13, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.arc(px + 11, py + 10, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'building': {
        const v = cell.variant ?? 0;
        const isWallRow = v >= 10;
        const roofIdx = v % 10;
        if (!isWallRow) {
          const roofKeys = ['roof_russet', 'roof_olive', 'roof_slate', 'roof_teal'] as const;
          const roofImg = getTerrainTile(roofKeys[roofIdx % roofKeys.length]);
          if (roofImg) {
            ctx.drawImage(roofImg, px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
            ctx.fillRect(px, py + TILE_SIZE - 3, TILE_SIZE, 3);
          } else {
            const roofColors = ['#8c462b', '#4d5e36', '#475569', '#0e5a73'];
            ctx.fillStyle = roofColors[roofIdx % roofColors.length];
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.fillRect(px, py + 2, TILE_SIZE, 3);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 4);
          }
        } else {
          const bWallImg = getTerrainTile('building_wall');
          if (bWallImg) {
            ctx.drawImage(bWallImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = '#334155';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#475569';
            ctx.fillRect(px + 1, py + 2, TILE_SIZE - 2, TILE_SIZE - 6);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(px + 7, py + 7, 18, 12);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(px + 9, py + 9, 14, 8);
          }
        }
        break;
      }

      case 'switch': {
        // Interactive industrial Busbar Breaker Switch
        const triggered =
          cell.switchMeta &&
          map.isSwitchTriggered(cell.switchMeta.switchId, cell.switchMeta.dungeonId, dungeonState);
        drawBaseGround();
        const swImg = getPropSprite(triggered ? 'switch_on' : 'switch_off');
        if (swImg) {
          ctx.drawImage(swImg, px, py, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 5, py + 5, TILE_SIZE - 10, TILE_SIZE - 10);
          ctx.strokeStyle = triggered ? '#22c55e' : '#f97316';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 5.5, py + 5.5, TILE_SIZE - 11, TILE_SIZE - 11);
          ctx.fillStyle = triggered ? '#4ade80' : '#fb923c';
          ctx.fillRect(px + 10, py + (triggered ? 16 : 9), 12, 7);
        }
        break;
      }

      case 'furniture': {
        drawBaseGround();
        const fv = cell.variant ?? 0;
        const furnKey =
          fv === 0 ? 'furniture_cot' : fv === 1 ? 'furniture_workbench' : 'furniture_locker';
        const furnImg = getPropSprite(furnKey);
        if (furnImg) {
          ctx.drawImage(furnImg, px, py, TILE_SIZE, TILE_SIZE);
        } else if (fv === 0) {
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 3, py + 4, TILE_SIZE - 6, TILE_SIZE - 8);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(px + 5, py + 11, TILE_SIZE - 10, 14);
        } else if (fv === 1) {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 2, py + 5, TILE_SIZE - 4, TILE_SIZE - 10);
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + 5, py + 3, TILE_SIZE - 10, TILE_SIZE - 6);
        }
        break;
      }

      case 'wall': {
        const useMetalWall =
          theme === 'interior' ||
          theme === 'aquatis' ||
          theme === 'dead_drop' ||
          theme === 'test_courtyard';
        const wallImg = getTerrainTile(useMetalWall ? 'wall_metal' : 'wall_stone');
        if (wallImg) {
          ctx.drawImage(wallImg, px, py, TILE_SIZE, TILE_SIZE);
          // Subtle 3/4 wall top-cap bevel & bottom shadow seam so walls pop cleanly from floors
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(px, py, TILE_SIZE, 2);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
          ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 4);
        } else {
          ctx.fillStyle = '#14171f';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = palette.wallCap;
          ctx.fillRect(px, py, TILE_SIZE, 20);
          ctx.fillStyle = palette.wallFace;
          ctx.fillRect(px, py + 20, TILE_SIZE, 12);
        }
        break;
      }

      case 'cliff': {
        const cliffImg = getTerrainTile('cliff_rock');
        if (cliffImg) {
          ctx.drawImage(cliffImg, px, py, TILE_SIZE, TILE_SIZE);
          const topLip = z === 0 ? palette.ground[1][0] : palette.ground[2][0];
          ctx.fillStyle = topLip;
          ctx.fillRect(px, py, TILE_SIZE, 3);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.fillRect(px, py + 3, TILE_SIZE, 2);
          ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 4);
        } else {
          const topLip = z === 0 ? palette.ground[1][0] : palette.ground[2][0];
          ctx.fillStyle = topLip;
          ctx.fillRect(px, py, TILE_SIZE, 4);
          ctx.fillStyle = palette.cliffMain;
          ctx.fillRect(px, py + 6, TILE_SIZE, TILE_SIZE - 6);
        }
        break;
      }

      case 'pillar': {
        drawBaseGround();
        const pillarImg = getPropSprite('pillar_column');
        if (pillarImg) {
          ctx.fillStyle = 'rgba(5, 8, 15, 0.38)';
          ctx.beginPath();
          ctx.ellipse(px + 16, py + 26, 12, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(pillarImg, px, py - 2, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 5, py + 2, 22, 24);
        }
        break;
      }

      case 'bridge': {
        const bridgeImg = getTerrainTile('bridge_plank');
        if (bridgeImg) {
          ctx.drawImage(bridgeImg, px, py, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = palette.bridgePlankB;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          for (let i = 0; i < 4; i++) {
            const sx = px + i * 8;
            ctx.fillStyle = i % 2 === 0 ? palette.bridgePlankA : palette.bridgePlankB;
            ctx.fillRect(sx, py, 7, TILE_SIZE);
          }
        }

        if (cell.railings?.north) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py, TILE_SIZE, 5);
          ctx.fillStyle = palette.bridgeRail;
          ctx.fillRect(px, py, TILE_SIZE, 2.5);
        }
        if (cell.railings?.south) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py + TILE_SIZE - 5, TILE_SIZE, 5);
          ctx.fillStyle = palette.bridgeRail;
          ctx.fillRect(px, py + TILE_SIZE - 4, TILE_SIZE, 2.5);
        }
        if (cell.railings?.west) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py, 5, TILE_SIZE);
          ctx.fillStyle = palette.bridgeRail;
          ctx.fillRect(px, py, 2.5, TILE_SIZE);
        }
        if (cell.railings?.east) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + TILE_SIZE - 5, py, 5, TILE_SIZE);
          ctx.fillStyle = palette.bridgeRail;
          ctx.fillRect(px + TILE_SIZE - 4, py, 2.5, TILE_SIZE);
        }
        break;
      }

      case 'stairs': {
        const upDir = cell.stairs?.upDir ?? 'up';
        const angle =
          upDir === 'right'
            ? Math.PI / 2
            : upDir === 'down'
              ? Math.PI
              : upDir === 'left'
                ? -Math.PI / 2
                : 0;
        const stairsImg = getTerrainTile('stairs_stone');

        ctx.save();
        ctx.translate(px + TILE_SIZE / 2, py + TILE_SIZE / 2);
        if (angle !== 0) {
          ctx.rotate(angle);
        }

        if (stairsImg) {
          ctx.drawImage(stairsImg, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
        } else {
          const stepCount = 5;
          const stepH = TILE_SIZE / stepCount;
          for (let i = 0; i < stepCount; i++) {
            const sy = -TILE_SIZE / 2 + i * stepH;
            const shade = 138 - i * 13;
            ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 12})`;
            ctx.fillRect(-TILE_SIZE / 2, sy, TILE_SIZE, stepH);
          }
        }

        // Subtle ascent lighting gradient (brighter at high top edge, deeper shadow at low base)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(-TILE_SIZE / 2 + 4, -TILE_SIZE / 2 + 1, TILE_SIZE - 8, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(-TILE_SIZE / 2 + 4, TILE_SIZE / 2 - 4, TILE_SIZE - 8, 4);

        ctx.restore();
        break;
      }

      case 'ledge': {
        drawBaseGround();
        const dropDir = cell.ledge?.dropDir ?? 'down';
        // Base orientation is dropDir === 'down' (lip & chevron on south edge)
        const angle =
          dropDir === 'left'
            ? Math.PI / 2
            : dropDir === 'up'
              ? Math.PI
              : dropDir === 'right'
                ? -Math.PI / 2
                : 0;
        const ledgeImg = getPropSprite('prop_ledge_jump');

        ctx.save();
        ctx.translate(px + TILE_SIZE / 2, py + TILE_SIZE / 2);
        if (angle !== 0) {
          ctx.rotate(angle);
        }

        // Crisp notched cliff-lip along the exact drop edge
        ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
        ctx.fillRect(-TILE_SIZE / 2 + 1, TILE_SIZE / 2 - 4, TILE_SIZE - 2, 4);
        ctx.fillStyle = '#facc15';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(-TILE_SIZE / 2 + 2, TILE_SIZE / 2 - 3.5, TILE_SIZE - 4, 2);
        ctx.globalAlpha = 1;

        if (ledgeImg) {
          ctx.drawImage(ledgeImg, -10, -10, 20, 20);
        } else {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(0, TILE_SIZE / 2 - 6);
          ctx.lineTo(-4.5, TILE_SIZE / 2 - 11.5);
          ctx.lineTo(4.5, TILE_SIZE / 2 - 11.5);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
        break;
      }

      case 'door': {
        const isOpen =
          cell.door &&
          map.isDoorOpen(
            cell.door.doorId,
            cell.door.dungeonId,
            dungeonState,
            cell.door.requiredSwitchId,
            cell.door.requiredKeyTool,
            playerKeyTools,
            cell.door.requiresMiniBossDefeated,
            cell.door.requiredSwitchCombo,
          );

        if (isOpen) {
          drawBaseGround();
          ctx.fillStyle = '#334155';
          ctx.fillRect(px, py, TILE_SIZE, 3);
          ctx.fillRect(px, py + TILE_SIZE - 3, TILE_SIZE, 3);
        } else if (cell.door?.requiredKeyTool) {
          // High-security Phase-Key Containment Bulkhead (crimson-amber EM laser barrier)
          const doorImg = getTerrainTile('door_locked');
          if (doorImg) ctx.drawImage(doorImg, px, py, TILE_SIZE, TILE_SIZE);
          const pulse = 0.55 + Math.sin(timeSec * 6) * 0.3;
          ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
          ctx.fillRect(px + 4, py + 8, TILE_SIZE - 8, 4);
          ctx.fillRect(px + 4, py + 15, TILE_SIZE - 8, 4);
          ctx.fillRect(px + 4, py + 22, TILE_SIZE - 8, 4);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 3.5, py + 3.5, TILE_SIZE - 7, TILE_SIZE - 7);
        } else if (cell.door?.requiresMiniBossDefeated) {
          // Mini-Boss Forward Progress Gate (amber-violet force containment gate)
          const doorImg = getTerrainTile('door_locked');
          if (doorImg) ctx.drawImage(doorImg, px, py, TILE_SIZE, TILE_SIZE);
          const pulse = 0.5 + Math.sin(timeSec * 7) * 0.3;
          ctx.fillStyle = `rgba(245, 158, 11, ${pulse})`;
          ctx.fillRect(px + 4, py + 6, TILE_SIZE - 8, 5);
          ctx.fillRect(px + 4, py + 14, TILE_SIZE - 8, 5);
          ctx.fillRect(px + 4, py + 22, TILE_SIZE - 8, 5);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        } else {
          const doorImg = getTerrainTile('door_locked');
          if (doorImg) {
            ctx.drawImage(doorImg, px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = '#475569';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(px + 3, py + 2, TILE_SIZE - 6, TILE_SIZE - 4);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(px + 11, py + 11, 10, 10);
          }
        }
        break;
      }

      default:
        break;
    }
  }

  private renderHazardsAtLayer(
    ctx: CanvasRenderingContext2D,
    hazards: HazardDef[],
    z: Elevation,
    timeSec: number,
    hasResetFrame: boolean,
    map: TileMap,
    dungeonState: DungeonLocalState,
  ): void {
    for (const h of hazards) {
      if (h.z !== z) continue;
      if (
        h.deactivatedBySwitchId &&
        map.isSwitchTriggered(h.deactivatedBySwitchId, map.data.dungeonId, dungeonState)
      ) {
        // Subtle grounded / safe outline showing the breaker successfully disarmed this zone!
        ctx.save();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          h.tileX * TILE_SIZE + 2.5,
          h.tileY * TILE_SIZE + 2.5,
          h.width * TILE_SIZE - 5,
          h.height * TILE_SIZE - 5,
        );
        ctx.restore();
        continue;
      }
      const sample = evaluateHazardPhase(h, timeSec, hasResetFrame);
      const x = h.tileX * TILE_SIZE;
      const y = h.tileY * TILE_SIZE;
      const w = h.width * TILE_SIZE;
      const hPx = h.height * TILE_SIZE;

      ctx.save();
      switch (h.kind) {
        case 'eddy_hotspot': {
          // INV-FAIL-01: Grain-boundary thermal plate
          ctx.fillStyle =
            sample.phase === 'active'
              ? 'rgba(249, 115, 22, 0.72)'
              : sample.phase === 'warning'
                ? `rgba(251, 146, 60, ${0.22 + sample.intensity * 0.35})`
                : 'rgba(124, 45, 18, 0.25)';
          ctx.fillRect(x + 2, y + 2, w - 4, hPx - 4);
          ctx.strokeStyle = sample.phase === 'active' ? '#fef08a' : '#ea580c';
          ctx.lineWidth = sample.phase === 'active' ? 2 : 1;
          ctx.strokeRect(x + 2.5, y + 2.5, w - 5, hPx - 5);
          break;
        }

        case 'flux_slip': {
          // INV-FAIL-02: Paramagnetic asymmetry pull zone with directional field chevrons
          ctx.fillStyle = 'rgba(168, 85, 247, 0.18)';
          ctx.fillRect(x, y, w, hPx);
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
          ctx.lineWidth = 1.25;
          const dx = Math.sign(h.pullX ?? 0);
          const dy = Math.sign(h.pullY ?? 0);
          const drift = ((timeSec * 28) % 16) - 8;
          for (let gy = y + 16; gy < y + hPx; gy += 24) {
            for (let gx = x + 16; gx < x + w; gx += 24) {
              const cx = gx + dx * drift;
              const cy = gy + dy * drift;
              ctx.beginPath();
              ctx.moveTo(cx - dx * 5 - dy * 4, cy - dy * 5 - dx * 4);
              ctx.lineTo(cx + dx * 4, cy + dy * 4);
              ctx.lineTo(cx - dx * 5 + dy * 4, cy - dy * 5 + dx * 4);
              ctx.stroke();
            }
          }
          break;
        }

        case 'spallation_vent': {
          // INV-FAIL-03: Ionized plasma "snow" dusting vent
          ctx.fillStyle =
            sample.phase === 'active'
              ? 'rgba(254, 243, 199, 0.45)'
              : sample.phase === 'warning'
                ? 'rgba(253, 224, 71, 0.24)'
                : 'rgba(148, 163, 184, 0.15)';
          ctx.fillRect(x + 2, y + 2, w - 4, hPx - 4);
          if (sample.phase !== 'cool') {
            ctx.fillStyle = '#fef9c3';
            const count = sample.phase === 'active' ? 18 : 6;
            for (let i = 0; i < count; i++) {
              const sx = x + ((i * 29 + Math.floor(timeSec * 60)) % Math.max(8, w - 4));
              const sy = y + ((i * 19 + Math.floor(timeSec * 45)) % Math.max(8, hPx - 4));
              ctx.fillRect(sx, sy, 2, 2);
            }
          }
          break;
        }

        case 'hysteresis_pylon': {
          // INV-FAIL-04: Cycling magnetic pylon with tightening safe window
          ctx.fillStyle =
            sample.phase === 'active'
              ? 'rgba(244, 114, 182, 0.58)'
              : sample.phase === 'warning'
                ? `rgba(244, 114, 182, ${0.2 + sample.intensity * 0.3})`
                : 'rgba(56, 189, 248, 0.12)';
          ctx.fillRect(x + 3, y + 3, w - 6, hPx - 6);
          ctx.strokeStyle = sample.phase === 'active' ? '#fdf2f8' : '#f472b6';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x + w / 2, y + hPx / 2, 10 + sample.intensity * 10, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }

        case 'dielectric_arc': {
          // INV-FAIL-05: Wet high-gradient busbar arcing
          ctx.fillStyle =
            sample.phase === 'active'
              ? 'rgba(56, 189, 248, 0.42)'
              : sample.phase === 'warning'
                ? 'rgba(56, 189, 248, 0.22)'
                : 'rgba(14, 165, 233, 0.1)';
          ctx.fillRect(x, y, w, hPx);
          if (sample.phase === 'active') {
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 1.75;
            ctx.beginPath();
            ctx.moveTo(x + 4, y + hPx * 0.5);
            for (let sx = x + 16; sx < x + w; sx += 16) {
              const jitter = Math.sin(timeSec * 48 + sx) * (hPx * 0.3);
              ctx.lineTo(sx, y + hPx * 0.5 + jitter);
            }
            ctx.stroke();
          }
          break;
        }
      }
      ctx.restore();
    }
  }

  private drawPlateauEdgeRim(
    ctx: CanvasRenderingContext2D,
    map: TileMap,
    tx: number,
    ty: number,
    z: Elevation,
    px: number,
    py: number,
  ): void {
    const isEmptyOrAir = (nx: number, ny: number): boolean => map.getTile(nx, ny, z).kind === 'empty';

    ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
    if (isEmptyOrAir(tx, ty - 1)) ctx.fillRect(px, py, TILE_SIZE, 2);
    if (isEmptyOrAir(tx - 1, ty)) ctx.fillRect(px, py, 2, TILE_SIZE);
    if (isEmptyOrAir(tx + 1, ty)) ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    if (isEmptyOrAir(tx, ty + 1)) ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
  }

  private renderEntitiesAtLayer(
    ctx: CanvasRenderingContext2D,
    state: RenderWorldState,
    z: Elevation,
  ): void {
    // 1. Ground-level telegraphed enemy industrial ordnance (thermal lances, repulsor mines, thumpers)
    for (const eff of state.enemyOrdnance ?? []) {
      if (eff.z !== z) continue;
      this.drawEnemyOrdnance(ctx, eff, state.timeSec);
    }

    const drawables: DrawableEntity[] = [];

    for (const chest of state.chests) {
      if (chest.z !== z) continue;
      drawables.push({
        y: chest.y,
        draw: (c) => {
          // Diegetic colony transponder pulse on unopened caches (Pass 4 secret sightline)
          if (!chest.opened) {
            const ping = ((state.timeSec * 0.65 + chest.x * 0.01) % 1 + 1) % 1;
            const ringR = 7 + ping * 18;
            c.save();
            c.strokeStyle = `rgba(250, 204, 21, ${(1 - ping) * 0.55})`;
            c.lineWidth = 1.25;
            c.beginPath();
            c.arc(Math.round(chest.x), Math.round(chest.y), ringR, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
          drawChestSprite(c, chest);
        },
      });
    }

    for (const npc of state.npcs) {
      if (npc.z !== z) continue;
      drawables.push({
        y: npc.y,
        draw: (c) =>
          drawNpcSprite(
            c,
            npc,
            state.timeSec,
            state.playerState.worldFlags,
            state.playerState.surveyTowersPinged,
          ),
      });
    }

    for (const readable of state.readables) {
      if (readable.z !== z) continue;
      const unreadCollectible =
        readable.storesInInventory && !state.playerState.readLoreIds.includes(readable.loreId);
      drawables.push({
        y: readable.y,
        draw: (c) => {
          if (unreadCollectible) {
            const ping = ((state.timeSec * 0.55 + readable.x * 0.013) % 1 + 1) % 1;
            c.save();
            c.strokeStyle = `rgba(56, 189, 248, ${(1 - ping) * 0.45})`;
            c.lineWidth = 1;
            c.beginPath();
            c.arc(Math.round(readable.x), Math.round(readable.y), 6 + ping * 14, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
          drawReadableSprite(c, readable, state.timeSec);
        },
      });
    }

    for (const drop of state.drops) {
      if (drop.collected || drop.z !== z) continue;
      const rareOrSalvage =
        drop.kind === 'salvage' || drop.kind === 'astralOrb' || drop.kind === 'meteor';
      drawables.push({
        y: drop.y,
        draw: (c) => {
          if (rareOrSalvage) {
            const ping = ((state.timeSec * 0.7 + drop.x * 0.017) % 1 + 1) % 1;
            c.save();
            c.strokeStyle =
              drop.kind === 'astralOrb'
                ? `rgba(192, 132, 252, ${(1 - ping) * 0.55})`
                : `rgba(56, 189, 248, ${(1 - ping) * 0.48})`;
            c.lineWidth = 1.1;
            c.beginPath();
            c.arc(Math.round(drop.x), Math.round(drop.y), 5 + ping * 15, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
          drawDropSprite(c, drop, state.timeSec);
        },
      });
    }

    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const renderZ = enemy.hop.active ? enemy.hop.fromZ : enemy.z;
      if (renderZ !== z) continue;
      drawables.push({
        y: enemy.y,
        draw: (c) => drawEnemySprite(c, enemy),
      });
    }

    const playerRenderZ = state.player.hop.active ? state.player.hop.fromZ : state.player.z;
    if (playerRenderZ === z) {
      drawables.push({
        y: state.player.y,
        draw: (c) => {
          // Draw active Magnetic Grapple-Reel cable when reeling across a gap
          const reel = state.player.grappleReel;
          if (reel?.active) {
            c.save();
            c.strokeStyle = 'rgba(15, 23, 42, 0.9)';
            c.lineWidth = 3.5;
            c.beginPath();
            c.moveTo(Math.round(state.player.x), Math.round(state.player.y - 3));
            c.lineTo(Math.round(reel.anchorX), Math.round(reel.anchorY - 2));
            c.stroke();

            c.strokeStyle = '#38bdf8';
            c.lineWidth = 1.6;
            c.beginPath();
            c.moveTo(Math.round(state.player.x), Math.round(state.player.y - 3));
            c.lineTo(Math.round(reel.anchorX), Math.round(reel.anchorY - 2));
            c.stroke();

            c.fillStyle = '#fde047';
            c.beginPath();
            c.arc(Math.round(reel.anchorX), Math.round(reel.anchorY - 2), 3, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }

          const fall = state.player.pitFall;
          if (fall?.active) {
            const t = Math.min(1, fall.elapsed / Math.max(0.01, fall.duration));
            const scale = Math.max(0.25, 1 - t * 0.72);
            c.save();
            c.globalAlpha = Math.max(0.15, 1 - t * 0.85);
            c.translate(Math.round(state.player.x), Math.round(state.player.y + t * 18));
            c.scale(scale, scale);
            c.translate(-Math.round(state.player.x), -Math.round(state.player.y));
            drawPlayerSprite(c, state.player, state.playerState.avatar);
            c.restore();
          } else {
            drawPlayerSprite(c, state.player, state.playerState.avatar);
          }
        },
      });
    }

    for (const proj of state.projectiles) {
      if (!proj.alive || proj.z !== z) continue;
      drawables.push({
        y: proj.y,
        draw: (c) =>
          drawProjectileSprite(
            c,
            proj,
            proj.kind === 'grapple_hook' ? { x: state.player.x, y: state.player.y } : undefined,
          ),
      });
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) {
      item.draw(ctx);
    }
  }

  private drawEnemyOrdnance(
    ctx: CanvasRenderingContext2D,
    eff: EnemyOrdnanceEffect,
    timeSec: number,
  ): void {
    const progress = 1 - Math.max(0, Math.min(1, eff.timerMs / Math.max(1, eff.durationMs)));
    ctx.save();

    if (eff.kind === 'thermal_lance') {
      const baseAngle = Math.atan2(eff.dirY, eff.dirX);
      const halfSpread = 0.52;
      ctx.beginPath();
      ctx.moveTo(eff.x, eff.y);
      ctx.arc(eff.x, eff.y, eff.radius, baseAngle - halfSpread, baseAngle + halfSpread);
      ctx.closePath();

      if (eff.phase === 'telegraph') {
        ctx.fillStyle = `rgba(251, 146, 60, ${0.14 + progress * 0.2})`;
        ctx.fill();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.58)';
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (eff.kind === 'repulsor_mine') {
      // Grounded magnetic puck
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = eff.phase === 'active' ? '#f8fafc' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(eff.x, eff.y, 3, 0, Math.PI * 2);
      ctx.fill();

      if (eff.phase === 'telegraph') {
        const ringR = eff.radius * (1 - progress * 0.65);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + progress * 0.55})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, eff.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, Math.max(6, ringR), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const waveR = Math.max(8, eff.radius * (0.45 + progress * 0.65));
        ctx.fillStyle = `rgba(56, 189, 248, ${(1 - progress) * 0.42})`;
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, waveR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    } else {
      // concussion_thumper expanding ground ring
      if (eff.phase === 'telegraph') {
        const pulse = 0.5 + Math.sin(timeSec * 24) * 0.3;
        ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + progress * 0.16})`;
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, eff.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
      } else {
        const ringR = Math.max(10, eff.radius * (0.4 + progress * 0.65));
        ctx.strokeStyle = `rgba(254, 202, 202, ${1 - progress * 0.7})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(eff.x, eff.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderZoneLabels(ctx: CanvasRenderingContext2D, labels: ZoneLabel[]): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const zl of labels) {
      const px = Math.round(zl.tileX * TILE_SIZE);
      const py = Math.round(zl.tileY * TILE_SIZE);

      ctx.font = 'bold 7.5px ui-monospace, monospace';
      const w1 = ctx.measureText(zl.text).width;
      ctx.font = '6px ui-monospace, monospace';
      const w2 = zl.subtext ? ctx.measureText(zl.subtext).width : 0;
      const boxW = Math.max(w1, w2) + 10;
      const boxH = zl.subtext ? 19 : 11;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(px - boxW / 2, py - boxH / 2, boxW, boxH);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(px - boxW / 2, py - boxH / 2, boxW, boxH);

      ctx.font = 'bold 7.5px ui-monospace, monospace';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(zl.text, px, py - (zl.subtext ? 1 : -2.5));

      if (zl.subtext) {
        ctx.font = '6px ui-monospace, monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(zl.subtext, px, py + 7);
      }
    }
    ctx.restore();
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    ctx.save();
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const progress = ft.ageMs / ft.lifetimeMs;
      const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
      const riseY = progress * 18;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#020617';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y - 16 - riseY) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y - 16 - riseY));
    }
    ctx.restore();
  }
}
