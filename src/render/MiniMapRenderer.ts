import type { ChestEntity, DropEntity, NpcEntity } from '../types/entities.ts';
import type { DungeonLocalState } from '../types/state.ts';
import type { Elevation, MapDefinition, RegionTheme } from '../types/world.ts';
import type { ExplorationTracker } from '../systems/Exploration.ts';
import {
  OVERWORLD_COLS,
  OVERWORLD_ROWS,
  OVERWORLD_SECTORS,
} from '../world/overworld/OverworldAtlas.ts';
import { SECTOR_H, SECTOR_W } from '../world/overworld/sectorBuilder.ts';
import { createMapById } from '../world/WorldRegistry.ts';

const GROUND_BASE: Record<RegionTheme, [string, string, string]> = {
  test_courtyard: ['#263543', '#3c5a5d', '#527679'],
  terresla_overworld: ['#614c39', '#7f6248', '#9a7b5b'],
  terresla_grassland: ['#636b36', '#7f8146', '#9a985c'],
  terresla_forest: ['#4c532e', '#65683b', '#807c4e'],
  terresla_wetland: ['#3f544c', '#566e64', '#6e877c'],
  terresla_badlands: ['#704b35', '#8c5f45', '#a67557'],
  terresla_mountain: ['#504742', '#6b5f58', '#85776d'],
  terresla_volcanic: ['#43302b', '#5c4038', '#755247'],
  terresla_karst: ['#3d4054', '#525670', '#686d8a'],
  terresla_village: ['#6f5c43', '#856f52', '#9e8564'],
  interior: ['#4a4037', '#594d42', '#695b4e'],
  stratoa: ['#2d2934', '#413b4a', '#5b5367'],
  aquatis: ['#33475b', '#506076', '#6f819a'],
  magmasa: ['#362624', '#503632', '#6d4a41'],
  quartis: ['#242d47', '#354469', '#4b5e8c'],
  dead_drop: ['#523c32', '#674c3f', '#7d5f4f'],
};

const CANOPY_MINI = ['#566a2e', '#944125', '#9e6b29'];

export class MiniMapRenderer {
  private readonly sectorDefCache = new Map<string, MapDefinition>();

  private getOverworldSectorDef(mapId: string): MapDefinition {
    let def = this.sectorDefCache.get(mapId);
    if (!def) {
      def = createMapById(mapId);
      this.sectorDefCache.set(mapId, def);
    }
    return def;
  }

  /**
   * Renders the 8x6 Terresla Overworld Continent Atlas showing ONLY visited portions
   * as an actual miniature terrain view of the real tilemaps.
   */
  renderOverworldAtlas(
    canvas: HTMLCanvasElement,
    exploration: ExplorationTracker,
    currentMap: MapDefinition,
    playerTileX: number,
    playerTileY: number,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[],
    timeSec: number,
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalTilesW = OVERWORLD_COLS * SECTOR_W; // 320
    const totalTilesH = OVERWORLD_ROWS * SECTOR_H; // 168
    const scale = 2; // Crisp 640 x 336 logical map canvas
    const cw = totalTilesW * scale;
    const ch = totalTilesH * scale;

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, cw, ch);

    // Draw every sector on the 8x6 continent grid
    for (const spec of OVERWORLD_SECTORS) {
      const ox = spec.col * SECTOR_W * scale;
      const oy = spec.row * SECTOR_H * scale;
      const sw = SECTOR_W * scale;
      const sh = SECTOR_H * scale;

      const visited = exploration.hasVisitedMap(spec.id);
      if (!visited) {
        // Unvisited sector: dark fog-of-war radar tile
        ctx.fillStyle = '#0b1120';
        ctx.fillRect(ox + 1, oy + 1, sw - 2, sh - 2);
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox + 0.5, oy + 0.5, sw - 1, sh - 1);
        continue;
      }

      const def = this.getOverworldSectorDef(spec.id);
      const grid = exploration.getGrid(spec.id);

      // Base shrouded backdrop inside a partially explored sector
      ctx.fillStyle = '#0d1526';
      ctx.fillRect(ox, oy, sw, sh);

      for (let ty = 0; ty < def.height; ty++) {
        const rowOffset = ty * def.width;
        for (let tx = 0; tx < def.width; tx++) {
          if (!grid || grid.cells[rowOffset + tx] !== 1) continue;
          const color = getMiniTileColor(def, tx, ty, dungeonState, playerKeyTools);
          ctx.fillStyle = color;
          ctx.fillRect(ox + tx * scale, oy + ty * scale, scale, scale);
        }
      }

      // Subtle sector frame & coordinate stamp for visited sectors
      ctx.strokeStyle =
        currentMap.id === spec.id ? 'rgba(250, 204, 21, 0.85)' : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = currentMap.id === spec.id ? 2 : 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, sw - 1, sh - 1);

      ctx.font = 'bold 9px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillRect(ox + 2, oy + 2, 18, 11);
      ctx.fillStyle = currentMap.id === spec.id ? '#fde047' : '#cbd5e1';
      ctx.fillText(spec.coord, ox + 4, oy + 10.5);
    }

    // Pulsing player locator on the continent map
    const pulse = 0.65 + Math.sin(timeSec * 7) * 0.35;
    let px: number;
    let py: number;

    if (currentMap.gridCoord) {
      const spec = OVERWORLD_SECTORS.find((s) => s.coord === currentMap.gridCoord);
      if (spec) {
        px = (spec.col * SECTOR_W + playerTileX) * scale + 1;
        py = (spec.row * SECTOR_H + playerTileY) * scale + 1;
      } else {
        px = cw / 2;
        py = ch / 2;
      }
    } else {
      // Inside a Village, Building, or Dungeon: pulse at the last visited overworld sector
      const lastCoord = exploration.getLastOverworldCoord();
      const spec = OVERWORLD_SECTORS.find((s) => s.coord === lastCoord) ?? OVERWORLD_SECTORS[26];
      px = (spec.col * SECTOR_W + SECTOR_W / 2) * scale;
      py = (spec.row * SECTOR_H + SECTOR_H / 2) * scale;
    }

    drawPlayerBlip(ctx, px, py, pulse, 6);
  }

  /**
   * Renders a crisp miniature terrain map of the current Dungeon, Village, or Interior,
   * revealing ONLY tiles that have already been explored by the player.
   */
  renderLocalAreaMap(
    canvas: HTMLCanvasElement,
    mapDef: MapDefinition,
    exploration: ExplorationTracker,
    playerTileX: number,
    playerTileY: number,
    dungeonState: DungeonLocalState,
    playerKeyTools: readonly string[],
    drops: DropEntity[],
    chests: ChestEntity[],
    npcs: NpcEntity[],
    timeSec: number,
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = Math.max(5, Math.min(14, Math.floor(540 / Math.max(mapDef.width, mapDef.height))));
    const pad = 12;
    const cw = mapDef.width * scale + pad * 2;
    const ch = mapDef.height * scale + pad * 2;

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle map frame
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad - 0.5, pad - 0.5, mapDef.width * scale + 1, mapDef.height * scale + 1);

    const grid = exploration.getGrid(mapDef.id);

    // Draw ONLY visited/revealed tiles as crisp miniature terrain
    for (let ty = 0; ty < mapDef.height; ty++) {
      const rowOffset = ty * mapDef.width;
      for (let tx = 0; tx < mapDef.width; tx++) {
        if (!grid || grid.cells[rowOffset + tx] !== 1) continue;
        const color = getMiniTileColor(mapDef, tx, ty, dungeonState, playerKeyTools);
        ctx.fillStyle = color;
        ctx.fillRect(pad + tx * scale, pad + ty * scale, scale, scale);
      }
    }

    // Overlay discovered Chests (amber squares)
    for (const chest of chests) {
      if (chest.opened) continue;
      const tx = Math.floor(chest.x / 32);
      const ty = Math.floor(chest.y / 32);
      if (!exploration.isTileRevealed(mapDef.id, tx, ty)) continue;
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pad + tx * scale + 1, pad + ty * scale + 1, Math.max(3, scale - 2), Math.max(3, scale - 2));
    }

    // Overlay discovered Dungeon Keys & Salvage (pulsing gold / teal blips)
    for (const drop of drops) {
      if (drop.collected) continue;
      if (drop.kind !== 'dungeonKey' && drop.kind !== 'salvage') continue;
      const tx = Math.floor(drop.x / 32);
      const ty = Math.floor(drop.y / 32);
      if (!exploration.isTileRevealed(mapDef.id, tx, ty)) continue;
      ctx.fillStyle = drop.kind === 'dungeonKey' ? '#fde047' : '#2dd4bf';
      ctx.beginPath();
      ctx.arc(pad + (tx + 0.5) * scale, pad + (ty + 0.5) * scale, Math.max(2.5, scale * 0.42), 0, Math.PI * 2);
      ctx.fill();
    }

    // Overlay discovered NPCs / Matter Printers / Relay Console
    for (const npc of npcs) {
      const tx = Math.floor(npc.x / 32);
      const ty = Math.floor(npc.y / 32);
      if (!exploration.isTileRevealed(mapDef.id, tx, ty)) continue;
      ctx.fillStyle =
        npc.role === 'matter_printer'
          ? '#38bdf8'
          : npc.role === 'field_kitchen'
            ? '#4ade80'
            : '#f8fafc';
      ctx.fillRect(pad + tx * scale + 1, pad + ty * scale + 1, Math.max(3, scale - 2), Math.max(3, scale - 2));
    }

    // Pulsing Player Locator
    const pulse = 0.65 + Math.sin(timeSec * 7) * 0.35;
    drawPlayerBlip(
      ctx,
      pad + (playerTileX + 0.5) * scale,
      pad + (playerTileY + 0.5) * scale,
      pulse,
      Math.max(5, scale * 0.7),
    );
  }
}

function drawPlayerBlip(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pulse: number,
  ringRadius: number,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, ringRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function getMiniTileColor(
  def: MapDefinition,
  tx: number,
  ty: number,
  dungeonState: DungeonLocalState,
  playerKeyTools: readonly string[],
): string {
  const theme: RegionTheme = def.theme ?? 'test_courtyard';
  const grounds = GROUND_BASE[theme] ?? GROUND_BASE.terresla_overworld;

  // Inspect topmost non-empty elevation layer (z = 2 -> 1 -> 0)
  for (const z of [2, 1, 0] as Elevation[]) {
    const cell = def.layers[z]?.[ty]?.[tx];
    if (!cell || cell.kind === 'empty') continue;

    switch (cell.kind) {
      case 'ground':
        return grounds[z];
      case 'accent':
        return cell.variant === 0 ? '#6e5c48' : cell.variant === 1 ? '#576b82' : '#4a4354';
      case 'canopy':
        return CANOPY_MINI[(cell.variant ?? 0) % CANOPY_MINI.length];
      case 'tree_trunk':
      case 'flora':
      case 'bush_hedge':
        return '#52612b';
      case 'farm_fence':
        return '#92400e';
      case 'dock':
        return '#b45309';
      case 'rail_track':
        return cell.variant === 1 ? '#ef4444' : '#cbd5e1';
      case 'water':
        return '#0e4d69';
      case 'lava':
        return '#f97316';
      case 'pit':
        return '#05070d';
      case 'crystal':
        return '#38bdf8';
      case 'bridge':
        return '#d97706';
      case 'stairs':
        return '#cbd5e1';
      case 'ledge':
        return '#facc15';
      case 'wall':
      case 'cliff':
      case 'pillar':
        return '#181e2c';
      case 'building':
        return (cell.variant ?? 0) >= 10 ? '#94a3b8' : '#b45309';
      case 'furniture':
        return '#785a3d';
      case 'switch': {
        const triggered =
          cell.switchMeta &&
          Boolean(dungeonState[cell.switchMeta.dungeonId]?.triggeredSwitches.includes(cell.switchMeta.switchId));
        return triggered ? '#4ade80' : '#fb923c';
      }
      case 'door': {
        const d = cell.door;
        if (!d) return '#92400e';
        if (d.requiredKeyTool) {
          return playerKeyTools.includes(d.requiredKeyTool) ? grounds[z] : '#ef4444';
        }
        const prog = dungeonState[d.dungeonId];
        if (d.requiresMiniBossDefeated) {
          return prog?.miniBossDefeated ? grounds[z] : '#f59e0b';
        }
        if (d.requiredSwitchCombo) {
          const comboOpen = Boolean(
            prog &&
              d.requiredSwitchCombo.switchIds.every(
                (swId, idx) =>
                  prog.triggeredSwitches.includes(swId) ===
                  Boolean(d.requiredSwitchCombo!.targetPattern[idx]),
              ),
          );
          return comboOpen ? grounds[z] : '#38bdf8';
        }
        const open = Boolean(
          prog &&
            (prog.openedDoors.includes(d.doorId) ||
              (d.requiredSwitchId && prog.triggeredSwitches.includes(d.requiredSwitchId))),
        );
        if (open) return grounds[z];
        return d.requiredSwitchId ? '#38bdf8' : '#fbbf24';
      }
      case 'portal': {
        const v = cell.variant ?? 0;
        if (v >= 10 && v <= 13) return '#856e55'; // Overworld road border
        if (v === 20) return '#fde047'; // Building doorway
        if (v === 30) return '#facc15'; // Village gate
        return '#38bdf8'; // Underworld / Relay portal
      }
    }
  }

  return '#0b1120';
}
