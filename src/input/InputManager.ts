import { INPUT_CONFIG, type InputConfig } from '../config/input.ts';
import type { InputState, TouchDebugState } from '../types/input.ts';
import { TouchController } from './TouchController.ts';

const GAMEPAD_STICK_DEADZONE = 0.25;

export class InputManager {
  readonly config: InputConfig;
  private readonly touch: TouchController;
  private readonly targetEl: HTMLElement;

  private readonly keysDown = new Set<string>();
  private queuedAttack = false;
  private queuedItem = false;
  private queuedInteract = false;

  // Previous gamepad button states for rising-edge detection
  private prevGamepadA = false;
  private prevGamepadB = false;
  private prevGamepadX = false;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onPointerCancelBound: (e: PointerEvent) => void;
  private readonly onPreventBrowserGestureBound: (e: Event) => void;

  constructor(targetEl: HTMLElement, config: InputConfig = INPUT_CONFIG) {
    this.targetEl = targetEl;
    this.config = config;
    this.touch = new TouchController(config);

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onPointerCancelBound = this.handlePointerCancel.bind(this);
    this.onPreventBrowserGestureBound = (e: Event) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);

    targetEl.addEventListener('pointerdown', this.onPointerDownBound);
    // Non-passive touch/gesture/contextmenu guards on the game canvas prevent
    // iOS Safari & Android Chrome edge-swipe back/forward navigation, pull-to-refresh,
    // pinch-zoom, rubber-band bounce, and long-press callout menus during thumb play.
    targetEl.addEventListener('touchstart', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('touchmove', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('gesturestart', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('gesturechange', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('contextmenu', this.onPreventBrowserGestureBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerCancelBound);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);

    this.targetEl.removeEventListener('pointerdown', this.onPointerDownBound);
    this.targetEl.removeEventListener('touchstart', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('touchmove', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('gesturestart', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('gesturechange', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('contextmenu', this.onPreventBrowserGestureBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerCancelBound);
  }

  /**
   * Produces the normalized InputState for the current fixed simulation tick.
   */
  poll(dtMs: number): InputState {
    this.touch.tick(dtMs);
    const touchOut = this.touch.consume();

    // 1. Keyboard movement
    let kbX = 0;
    let kbY = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) kbX -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) kbX += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) kbY -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) kbY += 1;

    if (kbX !== 0 && kbY !== 0) {
      kbX *= Math.SQRT1_2;
      kbY *= Math.SQRT1_2;
    }

    // 2. Gamepad movement & buttons
    let gpX = 0;
    let gpY = 0;
    let gpAttack = false;
    let gpAttackHeld = false;
    let gpItem = false;
    let gpInteract = false;

    const gp = this.getActiveGamepad();
    if (gp) {
      // D-pad (standard mapping: 12 up, 13 down, 14 left, 15 right)
      if (gp.buttons[14]?.pressed) gpX -= 1;
      if (gp.buttons[15]?.pressed) gpX += 1;
      if (gp.buttons[12]?.pressed) gpY -= 1;
      if (gp.buttons[13]?.pressed) gpY += 1;

      // Left stick fallback
      if (gpX === 0 && gpY === 0) {
        const ax = gp.axes[0] ?? 0;
        const ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > GAMEPAD_STICK_DEADZONE) {
          gpX = ax;
          gpY = ay;
        }
      }

      const len = Math.hypot(gpX, gpY);
      if (len > 1) {
        gpX /= len;
        gpY /= len;
      }

      const btnA = Boolean(gp.buttons[0]?.pressed);
      const btnB = Boolean(gp.buttons[1]?.pressed);
      const btnX = Boolean(gp.buttons[2]?.pressed);

      gpAttack = btnA && !this.prevGamepadA;
      gpAttackHeld = btnA;
      gpItem = btnB && !this.prevGamepadB;
      gpInteract = btnX && !this.prevGamepadX;

      this.prevGamepadA = btnA;
      this.prevGamepadB = btnB;
      this.prevGamepadX = btnX;
    } else {
      this.prevGamepadA = false;
      this.prevGamepadB = false;
      this.prevGamepadX = false;
    }

    // 3. Combine movement sources (touch takes priority if active, else keyboard, else gamepad)
    let moveX = 0;
    let moveY = 0;
    if (touchOut.moveX !== 0 || touchOut.moveY !== 0) {
      moveX = touchOut.moveX;
      moveY = touchOut.moveY;
    } else if (kbX !== 0 || kbY !== 0) {
      moveX = kbX;
      moveY = kbY;
    } else if (gpX !== 0 || gpY !== 0) {
      moveX = gpX;
      moveY = gpY;
    }

    // 4. Combine edge-triggered & sustained actions
    const kbAttackHeld = this.keysDown.has('KeyJ') || this.keysDown.has('Space');
    const attackPressed = this.queuedAttack || touchOut.attackPressed || gpAttack;
    const attackHeld = kbAttackHeld || touchOut.attackHeld || gpAttackHeld;
    const itemPressed = this.queuedItem || touchOut.itemPressed || gpItem;
    const interactPressed = this.queuedInteract || gpInteract;

    this.queuedAttack = false;
    this.queuedItem = false;
    this.queuedInteract = false;

    return {
      moveX,
      moveY,
      attackPressed,
      attackHeld,
      itemPressed,
      interactPressed,
    };
  }

  getTouchDebugState(): TouchDebugState {
    return this.touch.getDebugState();
  }

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (pad && pad.connected) return pad;
    }
    return null;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    const isFreshPress = !this.keysDown.has(code);
    this.keysDown.add(code);

    if (!isFreshPress) return;

    if (code === 'KeyJ' || code === 'Space') {
      this.queuedAttack = true;
    } else if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.queuedItem = true;
    } else if (code === 'KeyE') {
      this.queuedInteract = true;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.code);
  }

  private handleBlur(): void {
    this.keysDown.clear();
    this.touch.reset();
  }

  private handlePointerDown(e: PointerEvent): void {
    // Allow mouse drag testing when debugOverlay is enabled, and always handle touch/pen
    if (e.pointerType === 'mouse' && !this.config.debugOverlay) {
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }

    try {
      this.targetEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic/non-capturable pointers
    }

    this.touch.onPointerDown({
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      viewportWidth: window.innerWidth,
    });
  }

  private handlePointerMove(e: PointerEvent): void {
    this.touch.onPointerMove({
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      viewportWidth: window.innerWidth,
    });
  }

  private handlePointerUp(e: PointerEvent): void {
    this.touch.onPointerUpOrCancel(e.pointerId, false);
  }

  private handlePointerCancel(e: PointerEvent): void {
    this.touch.onPointerUpOrCancel(e.pointerId, true);
  }
}
