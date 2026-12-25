import {
  FERRY_DOCKS,
  getAvailableFerryDestinations,
  getFerryDockById,
  isFerryDockWorking,
  selectNextFerryDock,
  type FerryDockDef,
  type FerryDockId,
} from '../config/ferry.ts';
import type { GameEngine } from '../engine/GameEngine.ts';
import { getMiniTileColor } from '../render/MiniMapRenderer.ts';
import type { Direction, MapDefinition } from '../types/world.ts';
import { OVERWORLD_SECTORS } from '../world/overworld/OverworldAtlas.ts';
import { getRiverCenterX, SECTOR_H, SECTOR_W } from '../world/overworld/sectorBuilder.ts';
import { createMapById } from '../world/WorldRegistry.ts';

const MAP_MIN_COL = 2; // C2..F6 puts the curving river (col 4) dead center
const MAP_MAX_COL = 6;
const MAP_MIN_ROW = 2;
const MAP_MAX_ROW = 5;
const MAP_SCALE = 3; // 200x112 tiles -> 600x336 crisp canvas

interface PinScreenPos {
  dock: FerryDockDef;
  x: number;
  y: number;
  working: boolean;
  isCurrent: boolean;
}

/**
 * Interactive River Ferry Route Map modal.
 * Shows the Terresla River corridor map with all docks pinned, lets the player
 * arrow / D-pad / click between any other working docks, and travel directly there.
 */
export class FerryModal {
  private readonly engine: GameEngine;
  private readonly rootEl: HTMLElement;
  private readonly sectorCache = new Map<string, MapDefinition>();

  private fromDockId: FerryDockId | null = null;
  private available: FerryDockDef[] = [];
  private selectedDockId: FerryDockId | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private pinPositions: PinScreenPos[] = [];
  private animRafId: number | null = null;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.rootEl = document.getElementById('ferry-screen')!;

    this.rootEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.rootEl.addEventListener('click', (e) => {
      if (e.target === this.rootEl) {
        this.close();
      }
    });
  }

  isOpen(): boolean {
    return this.fromDockId !== null;
  }

  open(fromDockId: FerryDockId): void {
    const snap = this.engine.getPauseSnapshot();
    const worldFlags = snap.playerState.worldFlags;
    const destinations = getAvailableFerryDestinations(fromDockId, worldFlags);
    if (destinations.length === 0) return;

    this.fromDockId = fromDockId;
    this.available = destinations;

    // Default highlight to the opposite bank in the same sector if available, else first working dock
    const fromDock = getFerryDockById(fromDockId);
    const oppositeBank = destinations.find((d) => d.row === fromDock.row && d.bank !== fromDock.bank);
    this.selectedDockId = (oppositeBank ?? destinations[0]).id;

    this.engine.setFerryScreenOpen(true);
    this.rootEl.hidden = false;
    this.renderShell();
    this.startMapAnimation();
  }

  close(): void {
    if (!this.fromDockId) return;
    if (this.animRafId !== null) {
      cancelAnimationFrame(this.animRafId);
      this.animRafId = null;
    }
    this.fromDockId = null;
    this.available = [];
    this.selectedDockId = null;
    this.canvasEl = null;
    this.pinPositions = [];
    this.engine.setFerryScreenOpen(false);
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
  }

  moveSelection(dir: Direction): void {
    if (!this.selectedDockId || this.available.length === 0) return;
    const nextId = selectNextFerryDock(this.selectedDockId, this.available, dir);
    if (nextId !== this.selectedDockId) {
      this.selectedDockId = nextId;
      this.syncSelectionUi();
      this.drawMap(performance.now() / 1000);
    }
  }

  confirmSelection(): void {
    if (!this.selectedDockId) return;
    const destId = this.selectedDockId;
    this.close();
    this.engine.travelToFerryDock(destId);
  }

  private getSectorDef(mapId: string): MapDefinition {
    let def = this.sectorCache.get(mapId);
    if (!def) {
      def = createMapById(mapId);
      this.sectorCache.set(mapId, def);
    }
    return def;
  }

  private renderShell(): void {
    if (!this.fromDockId) return;
    const fromDock = getFerryDockById(this.fromDockId);

    const destButtonsHtml = this.available
      .map((dock) => {
        const active = dock.id === this.selectedDockId;
        const bankLabel = dock.bank === 'west' ? 'West Bank' : 'East Bank';
        return `
          <button
            type="button"
            class="ferry-dest-btn"
            data-dock-id="${dock.id}"
            data-selected="${active ? 'true' : 'false'}"
          >
            <span class="ferry-dest-name">${dock.name}</span>
            <span class="ferry-dest-meta">[${dock.coord}] • ${bankLabel}</span>
          </button>
        `;
      })
      .join('');

    this.rootEl.innerHTML = `
      <div class="ferry-modal">
        <header class="shop-header">
          <div>
            <div class="shop-kicker" style="color: #38bdf8">TERRESLA RIVER FERRY — ROUTE CHART</div>
            <h3 class="shop-title">Departing: ${fromDock.name} [${fromDock.coord}]</h3>
          </div>
          <button type="button" class="shop-close-btn" id="ferry-close-btn">✕ CANCEL</button>
        </header>

        <div class="ferry-map-frame">
          <canvas id="ferry-map-canvas"></canvas>
        </div>

        <div class="ferry-legend">
          <span><i style="background:#fde047"></i>Current Dock</span>
          <span><i style="background:#38bdf8"></i>Selected / Working Dock</span>
          <span><i style="background:#475569;border:1px solid #94a3b8"></i>Unrepaired Dock</span>
        </div>

        <div class="ferry-dest-grid" id="ferry-dest-grid">
          ${destButtonsHtml}
        </div>

        <div class="ferry-footer">
          <span class="ferry-hint">Arrows / D-Pad: Pick Dock • Enter / E / A: Board Ferry • Esc / B: Cancel</span>
          <button type="button" class="ferry-board-btn" id="ferry-board-btn">
            BOARD FERRY →
          </button>
        </div>
      </div>
    `;

    this.canvasEl = this.rootEl.querySelector<HTMLCanvasElement>('#ferry-map-canvas');
    this.rootEl.querySelector('#ferry-close-btn')?.addEventListener('click', () => this.close());
    this.rootEl.querySelector('#ferry-board-btn')?.addEventListener('click', () => this.confirmSelection());

    this.rootEl.querySelectorAll<HTMLButtonElement>('.ferry-dest-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.dockId as FerryDockId | undefined;
        if (!id) return;
        if (this.selectedDockId === id) {
          this.confirmSelection();
        } else {
          this.selectedDockId = id;
          this.syncSelectionUi();
          this.drawMap(performance.now() / 1000);
        }
      });
    });

    this.canvasEl?.addEventListener('click', (e) => {
      if (!this.canvasEl) return;
      const rect = this.canvasEl.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.canvasEl.width;
      const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.canvasEl.height;

      let best: PinScreenPos | null = null;
      let bestDist = 34;
      for (const pin of this.pinPositions) {
        if (!pin.working || pin.isCurrent) continue;
        const d = Math.hypot(pin.x - cx, pin.y - cy);
        if (d < bestDist) {
          bestDist = d;
          best = pin;
        }
      }
      if (best) {
        if (this.selectedDockId === best.dock.id) {
          this.confirmSelection();
        } else {
          this.selectedDockId = best.dock.id;
          this.syncSelectionUi();
          this.drawMap(performance.now() / 1000);
        }
      }
    });

    this.syncSelectionUi();
    this.drawMap(performance.now() / 1000);
    this.rootEl.querySelector<HTMLButtonElement>('#ferry-board-btn')?.focus();
  }

  private syncSelectionUi(): void {
    const selected = this.available.find((d) => d.id === this.selectedDockId) ?? this.available[0];
    this.rootEl.querySelectorAll<HTMLButtonElement>('.ferry-dest-btn').forEach((btn) => {
      const isSel = btn.dataset.dockId === selected?.id;
      btn.dataset.selected = isSel ? 'true' : 'false';
    });
    const boardBtn = this.rootEl.querySelector<HTMLButtonElement>('#ferry-board-btn');
    if (boardBtn && selected) {
      boardBtn.textContent = `BOARD FERRY → ${selected.name.toUpperCase()}`;
    }
  }

  private startMapAnimation(): void {
    const tick = (nowMs: number) => {
      if (!this.fromDockId) return;
      this.drawMap(nowMs / 1000);
      this.animRafId = requestAnimationFrame(tick);
    };
    this.animRafId = requestAnimationFrame(tick);
  }

  private drawMap(timeSec: number): void {
    const canvas = this.canvasEl;
    if (!canvas || !this.fromDockId) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cols = MAP_MAX_COL - MAP_MIN_COL + 1;
    const rows = MAP_MAX_ROW - MAP_MIN_ROW + 1;
    const cw = cols * SECTOR_W * MAP_SCALE;
    const ch = rows * SECTOR_H * MAP_SCALE;

    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const snap = this.engine.getPauseSnapshot();
    const { exploration, dungeonState, playerState } = snap;
    const worldFlags = playerState.worldFlags;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, cw, ch);

    // 1. Render zoomed Terresla River corridor sectors (C2..F6)
    for (const spec of OVERWORLD_SECTORS) {
      if (
        spec.col < MAP_MIN_COL ||
        spec.col > MAP_MAX_COL ||
        spec.row < MAP_MIN_ROW ||
        spec.row > MAP_MAX_ROW
      ) {
        continue;
      }

      const ox = (spec.col - MAP_MIN_COL) * SECTOR_W * MAP_SCALE;
      const oy = (spec.row - MAP_MIN_ROW) * SECTOR_H * MAP_SCALE;
      const sw = SECTOR_W * MAP_SCALE;
      const sh = SECTOR_H * MAP_SCALE;

      const visited = exploration.hasVisitedMap(spec.id);
      const isRiverCol = spec.col === 4;

      if (!visited && !isRiverCol) {
        ctx.fillStyle = '#0b1120';
        ctx.fillRect(ox + 1, oy + 1, sw - 2, sh - 2);
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.38)';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox + 0.5, oy + 0.5, sw - 1, sh - 1);
        drawSectorTag(ctx, ox, oy, spec.coord, false);
        continue;
      }

      const def = this.getSectorDef(spec.id);
      const grid = exploration.getGrid(spec.id);

      ctx.fillStyle = '#0c1424';
      ctx.fillRect(ox, oy, sw, sh);

      for (let ty = 0; ty < def.height; ty++) {
        const rowOffset = ty * def.width;
        for (let tx = 0; tx < def.width; tx++) {
          const explored = Boolean(grid && grid.cells[rowOffset + tx] === 1);
          const cellKind = def.layers[0]?.[ty]?.[tx]?.kind;
          if (!explored) {
            // Keep the curving river & docks legible on the ferry chart even before full exploration
            if (isRiverCol && cellKind === 'water') {
              ctx.fillStyle = '#0b3a53';
              ctx.fillRect(ox + tx * MAP_SCALE, oy + ty * MAP_SCALE, MAP_SCALE, MAP_SCALE);
            } else if (isRiverCol && cellKind === 'dock') {
              ctx.fillStyle = '#78350f';
              ctx.fillRect(ox + tx * MAP_SCALE, oy + ty * MAP_SCALE, MAP_SCALE, MAP_SCALE);
            }
            continue;
          }
          ctx.fillStyle = getMiniTileColor(def, tx, ty, dungeonState, playerState.keyTools);
          ctx.fillRect(ox + tx * MAP_SCALE, oy + ty * MAP_SCALE, MAP_SCALE, MAP_SCALE);
        }
      }

      ctx.strokeStyle = isRiverCol ? 'rgba(56, 189, 248, 0.32)' : 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, sw - 1, sh - 1);
      drawSectorTag(ctx, ox, oy, spec.coord, isRiverCol);
    }

    // 2. Compute screen coordinates for all 4 docks
    const toCanvasPos = (col: number, row: number, tx: number, ty: number) => ({
      x: ((col - MAP_MIN_COL) * SECTOR_W + tx + 0.5) * MAP_SCALE,
      y: ((row - MAP_MIN_ROW) * SECTOR_H + ty + 0.5) * MAP_SCALE,
    });

    this.pinPositions = FERRY_DOCKS.map((dock) => {
      const pt = toCanvasPos(dock.col, dock.row, dock.dockTileX, dock.dockTileY);
      return {
        dock,
        x: pt.x,
        y: pt.y,
        working: isFerryDockWorking(dock, worldFlags),
        isCurrent: dock.id === this.fromDockId,
      };
    });

    // 3. Draw glowing dashed ferry route along the river from current dock -> selected destination
    const fromPin = this.pinPositions.find((p) => p.isCurrent);
    const destPin = this.pinPositions.find((p) => p.dock.id === this.selectedDockId);
    if (fromPin && destPin) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -(timeSec * 28);
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(fromPin.x, fromPin.y);

      if (fromPin.dock.row === destPin.dock.row) {
        // Direct cross-river arc
        const midX = (fromPin.x + destPin.x) / 2;
        const midY = (fromPin.y + destPin.y) / 2 - 12;
        ctx.quadraticCurveTo(midX, midY, destPin.x, destPin.y);
      } else {
        // Follow curving river centerline between row 3 (D4) and row 4 (E4)
        const startGlobalY = fromPin.dock.row * SECTOR_H + fromPin.dock.dockTileY;
        const endGlobalY = destPin.dock.row * SECTOR_H + destPin.dock.dockTileY;
        const steps = 16;
        for (let i = 1; i < steps; i++) {
          const gy = startGlobalY + ((endGlobalY - startGlobalY) * i) / steps;
          const rRow = Math.floor(gy / SECTOR_H);
          const rY = gy - rRow * SECTOR_H;
          const rx = getRiverCenterX(rRow, Math.round(rY));
          const pt = toCanvasPos(4, rRow, rx, rY);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.lineTo(destPin.x, destPin.y);
      }

      ctx.stroke();
      ctx.restore();
    }

    // 4. Draw all 4 dock pins & clear labels
    const pulse = 0.65 + Math.sin(timeSec * 6.5) * 0.35;
    for (const pin of this.pinPositions) {
      const isSelected = pin.dock.id === this.selectedDockId;
      const isWest = pin.dock.bank === 'west';

      ctx.save();
      if (pin.isCurrent) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (isSelected) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 11 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pin.working) {
        ctx.fillStyle = '#0ea5e9';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pin.x, pin.y - 6);
        ctx.lineTo(pin.x + 6, pin.y);
        ctx.lineTo(pin.x, pin.y + 6);
        ctx.lineTo(pin.x - 6, pin.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Dock label pill placed cleanly to the left of West Bank docks and right of East Bank docks
      const tagText = pin.isCurrent
        ? `${pin.dock.name} (HERE)`
        : pin.working
          ? pin.dock.name
          : `${pin.dock.name} (LOCKED)`;
      ctx.font = isSelected
        ? '700 11px system-ui, -apple-system, sans-serif'
        : '600 10px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(tagText).width;
      const pillW = tw + 12;
      const pillH = 19;
      const px = isWest ? pin.x - 14 - pillW : pin.x + 14;
      const py = pin.y - pillH / 2;

      ctx.fillStyle = isSelected
        ? 'rgba(14, 116, 144, 0.94)'
        : pin.isCurrent
          ? 'rgba(113, 63, 18, 0.92)'
          : pin.working
            ? 'rgba(15, 23, 42, 0.9)'
            : 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = isSelected
        ? '#7dd3fc'
        : pin.isCurrent
          ? '#fde047'
          : pin.working
            ? 'rgba(56, 189, 248, 0.55)'
            : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = isSelected ? 1.5 : 1;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSelected
        ? '#ffffff'
        : pin.isCurrent
          ? '#fef08a'
          : pin.working
            ? '#e0f2fe'
            : '#94a3b8';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, px + 6, pin.y + 0.5);
      ctx.restore();
    }
  }
}

function drawSectorTag(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  coord: string,
  highlight: boolean,
): void {
  ctx.font = 'bold 9.5px ui-monospace, monospace';
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(ox + 2, oy + 2, 20, 12);
  ctx.fillStyle = highlight ? '#7dd3fc' : '#94a3b8';
  ctx.fillText(coord, ox + 5, oy + 11);
}
