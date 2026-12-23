import type { InputConfig } from '../config/input.ts';
import type { TouchDebugState } from '../types/input.ts';

export interface TouchPointerEvent {
  pointerId: number;
  clientX: number;
  clientY: number;
  viewportWidth: number;
}

export interface TouchOutput {
  moveX: number;
  moveY: number;
  attackPressed: boolean;
  attackHeld: boolean;
  itemPressed: boolean;
}

/**
 * Pure, DOM-decoupled multi-touch state machine implementing:
 * - Left half: Invisible Dynamic D-Pad with axial deadzone and anchor leashing
 * - Right half: Invisible Thumb Rocker (touch-down -> Primary Attack, slide right -> Secondary Action)
 */
export class TouchController {
  private readonly config: InputConfig;

  // Left half (Dynamic D-Pad)
  private dpadPointerId: number | null = null;
  private dpadAnchorX = 0;
  private dpadAnchorY = 0;
  private dpadCurrentX = 0;
  private dpadCurrentY = 0;
  private moveX = 0;
  private moveY = 0;

  // Right half (Thumb Rocker)
  private rockerPointerId: number | null = null;
  private rockerOriginX = 0;
  private rockerOriginY = 0;
  private rockerCurrentX = 0;
  private rockerCurrentY = 0;
  private rockerElapsedMs = 0;
  private rockerAttackFired = false;
  private rockerItemFired = false;

  // Edge-triggered queues consumed once per simulation step
  private pendingAttack = false;
  private pendingItem = false;

  constructor(config: InputConfig) {
    this.config = config;
  }

  onPointerDown(ev: TouchPointerEvent): void {
    const isLeftHalf = ev.clientX < ev.viewportWidth * 0.5;

    if (isLeftHalf) {
      if (this.dpadPointerId === null) {
        this.dpadPointerId = ev.pointerId;
        this.dpadAnchorX = ev.clientX;
        this.dpadAnchorY = ev.clientY;
        this.dpadCurrentX = ev.clientX;
        this.dpadCurrentY = ev.clientY;
        this.moveX = 0;
        this.moveY = 0;
      }
      return;
    }

    if (this.rockerPointerId === null) {
      this.rockerPointerId = ev.pointerId;
      this.rockerOriginX = ev.clientX;
      this.rockerOriginY = ev.clientY;
      this.rockerCurrentX = ev.clientX;
      this.rockerCurrentY = ev.clientY;
      this.rockerElapsedMs = 0;
      this.rockerItemFired = false;

      if (this.config.rockerGraceMs <= 0) {
        this.pendingAttack = true;
        this.rockerAttackFired = true;
      } else {
        this.rockerAttackFired = false;
      }
    }
  }

  onPointerMove(ev: TouchPointerEvent): void {
    if (ev.pointerId === this.dpadPointerId) {
      this.dpadCurrentX = ev.clientX;
      this.dpadCurrentY = ev.clientY;
      this.updateDpadVector();
      return;
    }

    if (ev.pointerId === this.rockerPointerId) {
      this.rockerCurrentX = ev.clientX;
      this.rockerCurrentY = ev.clientY;
      const dx = this.rockerCurrentX - this.rockerOriginX;
      if (!this.rockerItemFired && dx >= this.config.rockerThresholdPx) {
        this.rockerItemFired = true;
        this.pendingItem = true;
        // If still inside grace window, rocking right suppresses primary attack (item-only rock)
        this.rockerAttackFired = true;
      }
    }
  }

  onPointerUpOrCancel(pointerId: number, cancelled = false): void {
    if (pointerId === this.dpadPointerId) {
      this.dpadPointerId = null;
      this.moveX = 0;
      this.moveY = 0;
      return;
    }

    if (pointerId === this.rockerPointerId) {
      if (!cancelled && !this.rockerAttackFired && !this.rockerItemFired) {
        this.pendingAttack = true;
      }
      this.rockerPointerId = null;
      this.rockerAttackFired = false;
      this.rockerItemFired = false;
      this.rockerElapsedMs = 0;
    }
  }

  tick(dtMs: number): void {
    if (
      this.rockerPointerId !== null &&
      !this.rockerAttackFired &&
      !this.rockerItemFired &&
      this.config.rockerGraceMs > 0
    ) {
      this.rockerElapsedMs += dtMs;
      if (this.rockerElapsedMs >= this.config.rockerGraceMs) {
        this.pendingAttack = true;
        this.rockerAttackFired = true;
      }
    }
  }

  consume(): TouchOutput {
    const output: TouchOutput = {
      moveX: this.moveX,
      moveY: this.moveY,
      attackPressed: this.pendingAttack,
      attackHeld: this.rockerPointerId !== null && !this.rockerItemFired,
      itemPressed: this.pendingItem,
    };
    this.pendingAttack = false;
    this.pendingItem = false;
    return output;
  }

  reset(): void {
    this.dpadPointerId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.rockerPointerId = null;
    this.rockerAttackFired = false;
    this.rockerItemFired = false;
    this.rockerElapsedMs = 0;
    this.pendingAttack = false;
    this.pendingItem = false;
  }

  getDebugState(): TouchDebugState {
    return {
      dpad: {
        active: this.dpadPointerId !== null,
        pointerId: this.dpadPointerId,
        anchorX: this.dpadAnchorX,
        anchorY: this.dpadAnchorY,
        currentX: this.dpadCurrentX,
        currentY: this.dpadCurrentY,
        moveX: this.moveX,
        moveY: this.moveY,
      },
      rocker: {
        active: this.rockerPointerId !== null,
        pointerId: this.rockerPointerId,
        originX: this.rockerOriginX,
        originY: this.rockerOriginY,
        currentX: this.rockerCurrentX,
        currentY: this.rockerCurrentY,
        rocked: this.rockerItemFired,
      },
    };
  }

  private updateDpadVector(): void {
    let dx = this.dpadCurrentX - this.dpadAnchorX;
    let dy = this.dpadCurrentY - this.dpadAnchorY;
    const dist = Math.hypot(dx, dy);

    // Leashing: pull anchor toward pointer if displacement exceeds dpadMaxRadiusPx
    if (dist > this.config.dpadMaxRadiusPx && dist > 0) {
      const excess = dist - this.config.dpadMaxRadiusPx;
      this.dpadAnchorX += (dx / dist) * excess;
      this.dpadAnchorY += (dy / dist) * excess;
      dx = this.dpadCurrentX - this.dpadAnchorX;
      dy = this.dpadCurrentY - this.dpadAnchorY;
    }

    // Crisp NES D-pad feel: axial displacement past deadzone
    let rawX = Math.abs(dx) > this.config.dpadDeadzonePx ? Math.sign(dx) : 0;
    let rawY = Math.abs(dy) > this.config.dpadDeadzonePx ? Math.sign(dy) : 0;

    if (rawX !== 0 && rawY !== 0) {
      rawX *= Math.SQRT1_2;
      rawY *= Math.SQRT1_2;
    }

    this.moveX = rawX;
    this.moveY = rawY;
  }
}
