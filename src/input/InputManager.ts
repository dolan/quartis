import { INPUT_CONFIG, type InputConfig } from '../config/input.ts';
import type { InputState, TouchDebugState } from '../types/input.ts';
import { GamepadAdapter, selectActiveBrowserGamepad } from './GamepadAdapter.ts';
import { TouchController } from './TouchController.ts';
import { isWebUsbSupported, WebUsbXbox360Driver } from './WebUsbXbox360.ts';

export class InputManager {
  readonly config: InputConfig;
  private readonly touch: TouchController;
  private readonly gamepad = new GamepadAdapter();
  private readonly webUsbXbox: WebUsbXbox360Driver;
  private readonly targetEl: HTMLElement;

  private readonly keysDown = new Set<string>();
  private queuedAttack = false;
  private queuedItem = false;
  private queuedInteract = false;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onPointerDownBound: (e: PointerEvent) => void;
  private readonly onPointerMoveBound: (e: PointerEvent) => void;
  private readonly onPointerUpBound: (e: PointerEvent) => void;
  private readonly onPointerCancelBound: (e: PointerEvent) => void;
  private readonly onPreventBrowserGestureBound: (e: Event) => void;
  private readonly onPreventEdgeSwipeBound: (e: TouchEvent) => void;
  private readonly onPreventHorizontalWheelBound: (e: WheelEvent) => void;
  private readonly onGamepadConnectedBound: (e: GamepadEvent) => void;
  private readonly onGamepadDisconnectedBound: () => void;
  private readonly onVisibilityChangeBound: () => void;
  private onGamepadStatusCallback: ((connectedName: string | null) => void) | null = null;
  private lastKnownGamepadName: string | null = null;

  constructor(targetEl: HTMLElement, config: InputConfig = INPUT_CONFIG) {
    this.targetEl = targetEl;
    this.config = config;
    this.touch = new TouchController(config);
    this.webUsbXbox = new WebUsbXbox360Driver((connectedName) => {
      this.lastKnownGamepadName = connectedName ?? selectActiveBrowserGamepad()?.id ?? null;
      this.onGamepadStatusCallback?.(this.lastKnownGamepadName);
    });
    void this.webUsbXbox.tryAutoConnect();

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
    this.onPreventEdgeSwipeBound = (e: TouchEvent) => {
      // On iOS Safari & mobile browsers, cancelling touchstart near the left/right bezel
      // stops the OS edge-swipe back/forward gesture before it starts.
      if (!e.cancelable || e.touches.length === 0) return;
      const t = e.touches[0];
      const edgePx = 32;
      const nearEdge = t.clientX <= edgePx || t.clientX >= window.innerWidth - edgePx;
      if (nearEdge && (e.target === this.targetEl || e.target === document.body || e.target === document.documentElement)) {
        e.preventDefault();
      }
    };
    this.onPreventHorizontalWheelBound = (e: WheelEvent) => {
      // Prevent macOS trackpad two-finger horizontal swipe from triggering browser Back/Forward
      if (e.cancelable && Math.abs(e.deltaX) > 0) {
        e.preventDefault();
      }
    };
    this.onGamepadConnectedBound = (e: GamepadEvent) => {
      const name = e.gamepad?.id || 'Xbox 360 Controller';
      this.lastKnownGamepadName = name;
      this.onGamepadStatusCallback?.(name);
    };
    this.onGamepadDisconnectedBound = () => {
      const active = selectActiveBrowserGamepad();
      this.lastKnownGamepadName = active ? active.id : null;
      this.onGamepadStatusCallback?.(this.lastKnownGamepadName);
    };
    this.onVisibilityChangeBound = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !this.webUsbXbox.isConnected()) {
        void this.webUsbXbox.tryAutoConnect();
      }
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    }

    targetEl.addEventListener('pointerdown', this.onPointerDownBound);
    // Non-passive touch/gesture/contextmenu guards on the game canvas prevent
    // iOS Safari & Android Chrome edge-swipe back/forward navigation, pull-to-refresh,
    // pinch-zoom, rubber-band bounce, and long-press callout menus during thumb play.
    targetEl.addEventListener('touchstart', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('touchmove', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('gesturestart', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('gesturechange', this.onPreventBrowserGestureBound, { passive: false });
    targetEl.addEventListener('contextmenu', this.onPreventBrowserGestureBound);
    targetEl.addEventListener('wheel', this.onPreventHorizontalWheelBound, { passive: false });
    if (typeof document !== 'undefined') {
      document.addEventListener('touchstart', this.onPreventEdgeSwipeBound, { passive: false });
    }
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerCancelBound);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('gamepadconnected', this.onGamepadConnectedBound);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnectedBound);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    }

    this.targetEl.removeEventListener('pointerdown', this.onPointerDownBound);
    this.targetEl.removeEventListener('touchstart', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('touchmove', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('gesturestart', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('gesturechange', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('contextmenu', this.onPreventBrowserGestureBound);
    this.targetEl.removeEventListener('wheel', this.onPreventHorizontalWheelBound);
    if (typeof document !== 'undefined') {
      document.removeEventListener('touchstart', this.onPreventEdgeSwipeBound);
    }
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerCancelBound);
    this.webUsbXbox.destroy();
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

    // 2. Gamepad movement & buttons (WebUSB Xbox 360/GIP direct driver OR browser Gamepad API)
    const browserGp = selectActiveBrowserGamepad();
    const gp = this.webUsbXbox.getGamepad(Boolean(browserGp)) ?? browserGp;
    const gpOut = this.gamepad.pollGamepad(gp, dtMs);
    if (gpOut.controllerName !== this.lastKnownGamepadName) {
      this.lastKnownGamepadName = gpOut.controllerName;
      this.onGamepadStatusCallback?.(gpOut.controllerName);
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
    } else if (gpOut.moveX !== 0 || gpOut.moveY !== 0) {
      moveX = gpOut.moveX;
      moveY = gpOut.moveY;
    }

    // 4. Combine edge-triggered & sustained actions
    const kbAttackHeld = this.keysDown.has('KeyJ') || this.keysDown.has('Space');
    const attackPressed = this.queuedAttack || touchOut.attackPressed || gpOut.attackPressed;
    const attackHeld = kbAttackHeld || touchOut.attackHeld || gpOut.attackHeld;
    const itemPressed = this.queuedItem || touchOut.itemPressed || gpOut.itemPressed;
    const interactPressed = this.queuedInteract || gpOut.interactPressed;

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
      eatPressed: gpOut.eatPressed,
      startPressed: gpOut.startPressed,
      backPressed: gpOut.backPressed,
      lbPressed: gpOut.lbPressed,
      rbPressed: gpOut.rbPressed,
      navUp: gpOut.navUp,
      navDown: gpOut.navDown,
      navLeft: gpOut.navLeft,
      navRight: gpOut.navRight,
      gamepadName: gpOut.controllerName,
    };
  }

  onGamepadStatus(cb: (connectedName: string | null) => void): void {
    this.onGamepadStatusCallback = cb;
  }

  /** Queues an immediate Interact action (used by the tappable mobile/desktop prompt pill). */
  triggerInteract(): void {
    this.queuedInteract = true;
  }

  getConnectedGamepadName(): string | null {
    return (
      this.webUsbXbox.getGamepad()?.id ??
      this.lastKnownGamepadName ??
      selectActiveBrowserGamepad()?.id ??
      null
    );
  }

  isWebUsbAvailable(): boolean {
    return isWebUsbSupported();
  }

  async connectXbox360Usb(): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
    return this.webUsbXbox.requestAndConnect();
  }

  getTouchDebugState(): TouchDebugState {
    return this.touch.getDebugState();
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
