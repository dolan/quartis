export interface TransitPayload {
  kind: 'boat' | 'train';
  title: string;
  routeLabel: string;
  direction: 'east' | 'west';
}

const TRANSIT_DURATION_MS = 1450;

/**
 * Animated retro transit vignette shown when crossing the Terresla River by Ferry Skiff
 * or riding the Locksmouth <-> Cinderstep Colonial Railroad Express.
 */
export class TransitOverlay {
  private readonly rootEl: HTMLElement;
  private rafId: number | null = null;
  private activePayload: TransitPayload | null = null;
  private onCompleteCb: (() => void) | null = null;
  private startTimeMs = 0;
  private canvasEl: HTMLCanvasElement | null = null;

  constructor() {
    this.rootEl = document.getElementById('transit-screen')!;
    this.rootEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      // Allow impatient players to tap to complete after 450ms
      if (this.activePayload && performance.now() - this.startTimeMs >= 450) {
        this.finish();
      }
    });
  }

  isOpen(): boolean {
    return this.activePayload !== null;
  }

  play(payload: TransitPayload, onComplete: () => void): void {
    this.finish(false);
    this.activePayload = payload;
    this.onCompleteCb = onComplete;
    this.startTimeMs = performance.now();

    const accent = payload.kind === 'boat' ? '#38bdf8' : '#fb923c';
    const kicker = payload.kind === 'boat' ? 'TERRESLA RIVER FERRY' : 'COLONIAL RAIL EXPRESS';

    this.rootEl.hidden = false;
    this.rootEl.innerHTML = `
      <div class="transit-card" style="border-color: ${accent}">
        <div class="transit-kicker" style="color: ${accent}">${kicker}</div>
        <div class="transit-title">${payload.title}</div>
        <div class="transit-canvas-wrap">
          <canvas id="transit-canvas" width="520" height="190"></canvas>
        </div>
        <div class="transit-route">${payload.routeLabel}</div>
      </div>
    `;
    this.canvasEl = this.rootEl.querySelector<HTMLCanvasElement>('#transit-canvas');

    const tick = (nowMs: number) => {
      if (!this.activePayload) return;
      const elapsed = nowMs - this.startTimeMs;
      const t = Math.min(1, elapsed / TRANSIT_DURATION_MS);
      this.drawFrame(this.activePayload, t, elapsed / 1000);
      if (t >= 1) {
        this.finish(true);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private finish(invokeComplete = true): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const cb = this.onCompleteCb;
    this.activePayload = null;
    this.onCompleteCb = null;
    this.canvasEl = null;
    this.rootEl.hidden = true;
    this.rootEl.innerHTML = '';
    if (invokeComplete && cb) {
      cb();
    }
  }

  private drawFrame(payload: TransitPayload, t: number, sec: number): void {
    const canvas = this.canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const goingEast = payload.direction === 'east';

    // K-type orange dwarf amber sky gradient (INV-ENV-01)
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#1e1b2e');
    sky.addColorStop(0.55, '#5c3426');
    sky.addColorStop(1, '#c27136');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm orange dwarf sun disc
    ctx.fillStyle = 'rgba(253, 186, 116, 0.32)';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.28, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdba74';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.28, 16, 0, Math.PI * 2);
    ctx.fill();

    // Parallax distant Terresla basalt mesas
    const scrollSign = goingEast ? -1 : 1;
    const ridgeOffset = (sec * 38 * scrollSign) % 140;
    ctx.fillStyle = '#2d1e28';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.58);
    for (let x = -140; x <= w + 140; x += 70) {
      const rx = x + ridgeOffset;
      ctx.lineTo(rx + 18, h * 0.38);
      ctx.lineTo(rx + 46, h * 0.42);
      ctx.lineTo(rx + 70, h * 0.58);
    }
    ctx.lineTo(w, h * 0.58);
    ctx.closePath();
    ctx.fill();

    if (payload.kind === 'boat') {
      // Shimmering teal river water
      const waterGrad = ctx.createLinearGradient(0, h * 0.54, 0, h);
      waterGrad.addColorStop(0, '#0e4d69');
      waterGrad.addColorStop(1, '#082738');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, h * 0.54, w, h * 0.46);

      // Scrolling water crests
      ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
      for (let row = 0; row < 5; row++) {
        const wy = h * 0.6 + row * 15;
        const shift = ((sec * (55 + row * 12) * scrollSign) % 90 + 90) % 90;
        for (let wx = -90; wx < w + 90; wx += 90) {
          ctx.fillRect(Math.round(wx + shift), Math.round(wy), 34, 2);
        }
      }

      // Ferry skiff gliding across
      const eased = 0.08 + 0.84 * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      const bx = goingEast ? eased * w : (1 - eased) * w;
      const by = h * 0.66 + Math.sin(sec * 8) * 3;
      const dir = goingEast ? 1 : -1;

      // White foam wake behind skiff
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx - dir * 24, by + 10);
      ctx.lineTo(bx - dir * 92, by + 15);
      ctx.moveTo(bx - dir * 22, by + 14);
      ctx.lineTo(bx - dir * 74, by + 22);
      ctx.stroke();

      ctx.translate(Math.round(bx), Math.round(by));
      ctx.scale(dir, 1);

      // Hull
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-26, 2);
      ctx.lineTo(28, 2);
      ctx.lineTo(18, 14);
      ctx.lineTo(-22, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Amber trim + cyan nanite thruster glow
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-20, 4, 40, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-30, 5, 6, 5);
      // Cabin & pilot silhouette
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-8, -11, 16, 13);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(-2, -8, 8, 5);
      ctx.restore();
    } else {
      // Colonial Railroad Express track bed & rushing ties
      ctx.fillStyle = '#3b2b22';
      ctx.fillRect(0, h * 0.56, w, h * 0.44);

      // Inductive rail bed ties rushing past
      const tieShift = ((sec * 320 * scrollSign) % 28 + 28) % 28;
      ctx.fillStyle = '#1e293b';
      for (let tx = -28; tx < w + 28; tx += 28) {
        ctx.fillRect(Math.round(tx + tieShift), Math.round(h * 0.72), 10, 12);
      }
      // Glowing steel inductive rails
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, Math.round(h * 0.71), w, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, Math.round(h * 0.74), w, 2);

      // Streaking Colonial Rail Express locomotive + cargo car
      const eased = 0.06 + 0.88 * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      const tx = goingEast ? eased * w : (1 - eased) * w;
      const ty = h * 0.69 + Math.sin(sec * 36) * 0.8;
      const dir = goingEast ? 1 : -1;

      ctx.save();
      ctx.translate(Math.round(tx), Math.round(ty));
      ctx.scale(dir, 1);

      // Trailing inductive rail sparks
      for (let s = 0; s < 5; s++) {
        const sx = -48 - s * 14 - ((sec * 160) % 14);
        ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#38bdf8';
        ctx.fillRect(sx, 2 + (s % 2), 6, 2);
      }

      // Rear freight car
      ctx.fillStyle = '#475569';
      ctx.fillRect(-64, -18, 36, 18);
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(-64, -18, 36, 18);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-60, -10, 28, 4);

      // Coupler
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-28, -6, 6, 3);

      // Sleek industrial locomotive
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-22, -22);
      ctx.lineTo(18, -22);
      ctx.lineTo(32, -8);
      ctx.lineTo(32, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Headlight beam & cockpit visor
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6, -18, 12, 6);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
      ctx.beginPath();
      ctx.moveTo(32, -6);
      ctx.lineTo(95, -18);
      ctx.lineTo(95, 6);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }
}
