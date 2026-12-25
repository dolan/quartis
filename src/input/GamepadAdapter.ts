export interface GamepadLike {
  readonly id: string;
  readonly connected: boolean;
  readonly mapping: string;
  readonly buttons: ReadonlyArray<{ readonly pressed: boolean; readonly value?: number }>;
  readonly axes: ReadonlyArray<number>;
}

export interface GamepadPollOutput {
  connected: boolean;
  controllerName: string | null;
  moveX: number;
  moveY: number;
  attackPressed: boolean;
  attackHeld: boolean;
  itemPressed: boolean;
  interactPressed: boolean;
  eatPressed: boolean;
  startPressed: boolean;
  backPressed: boolean;
  lbPressed: boolean;
  rbPressed: boolean;
  navUp: boolean;
  navDown: boolean;
  navLeft: boolean;
  navRight: boolean;
}

const STICK_DEADZONE = 0.24;
const NAV_AXIS_THRESHOLD = 0.55;
const NAV_REPEAT_INITIAL_MS = 320;
const NAV_REPEAT_INTERVAL_MS = 140;

function isBtnDown(gp: GamepadLike, idx: number): boolean {
  const b = gp.buttons[idx];
  if (!b) return false;
  return Boolean(b.pressed || (typeof b.value === 'number' && b.value > 0.5));
}

/**
 * Decodes an 8-way single-axis POV hat switch (common on non-standard HID drivers at axes[9]):
 * -1.0 = N, -0.71 = NE, -0.43 = E, -0.14 = SE, 0.14 = S, 0.43 = SW, 0.71 = W, 1.0 = NW, >1.1 = neutral.
 */
function decodePovHatAxis(val: number | undefined): { x: number; y: number } {
  if (val === undefined || !Number.isFinite(val) || Math.abs(val) > 1.05) {
    return { x: 0, y: 0 };
  }
  const step = Math.round(((val + 1) / 2) * 7);
  switch (step) {
    case 0:
      return { x: 0, y: -1 };
    case 1:
      return { x: 1, y: -1 };
    case 2:
      return { x: 1, y: 0 };
    case 3:
      return { x: 1, y: 1 };
    case 4:
      return { x: 0, y: 1 };
    case 5:
      return { x: -1, y: 1 };
    case 6:
      return { x: -1, y: 0 };
    case 7:
      return { x: -1, y: -1 };
    default:
      return { x: 0, y: 0 };
  }
}

/**
 * Normalizes both W3C 'standard' gamepads and raw/macOS USB Xbox 360 controller HID layouts
 * (045e:028e, XInput, 360Controller, xpad) into unified gameplay + menu navigation events.
 */
export class GamepadAdapter {
  private prevA = false;
  private prevB = false;
  private prevX = false;
  private prevY = false;
  private prevStart = false;
  private prevBack = false;
  private prevLB = false;
  private prevRB = false;

  private prevNavDir: 'none' | 'up' | 'down' | 'left' | 'right' = 'none';
  private navRepeatTimerMs = 0;

  reset(): void {
    this.prevA = false;
    this.prevB = false;
    this.prevX = false;
    this.prevY = false;
    this.prevStart = false;
    this.prevBack = false;
    this.prevLB = false;
    this.prevRB = false;
    this.prevNavDir = 'none';
    this.navRepeatTimerMs = 0;
  }

  pollGamepad(gp: GamepadLike | null, dtMs: number): GamepadPollOutput {
    if (!gp || !gp.connected) {
      this.reset();
      return {
        connected: false,
        controllerName: null,
        moveX: 0,
        moveY: 0,
        attackPressed: false,
        attackHeld: false,
        itemPressed: false,
        interactPressed: false,
        eatPressed: false,
        startPressed: false,
        backPressed: false,
        lbPressed: false,
        rbPressed: false,
        navUp: false,
        navDown: false,
        navLeft: false,
        navRight: false,
      };
    }

    const isStandard = gp.mapping === 'standard';
    const btnCount = gp.buttons.length;

    // 1. D-Pad extraction (standard buttons[12..15], macOS 360 raw buttons[11..14],
    //    dual-axis hat axes[6]/axes[7], or single-axis POV hat axes[9])
    let dpadX = 0;
    let dpadY = 0;

    if (isStandard || btnCount >= 16) {
      if (isBtnDown(gp, 14)) dpadX -= 1;
      if (isBtnDown(gp, 15)) dpadX += 1;
      if (isBtnDown(gp, 12)) dpadY -= 1;
      if (isBtnDown(gp, 13)) dpadY += 1;
    } else if (btnCount === 15) {
      // macOS 360Controller raw HID layout: 11=Up, 12=Down, 13=Left, 14=Right
      if (isBtnDown(gp, 13)) dpadX -= 1;
      if (isBtnDown(gp, 14)) dpadX += 1;
      if (isBtnDown(gp, 11)) dpadY -= 1;
      if (isBtnDown(gp, 12)) dpadY += 1;
    }

    // Raw HID dual-axis D-pad fallback (axes[6] = X, axes[7] = Y)
    if (dpadX === 0 && dpadY === 0 && !isStandard && gp.axes.length >= 8) {
      const hx = gp.axes[6] ?? 0;
      const hy = gp.axes[7] ?? 0;
      if (Math.abs(hx) > 0.5) dpadX = Math.sign(hx);
      if (Math.abs(hy) > 0.5) dpadY = Math.sign(hy);
    }

    // Raw HID single-axis POV hat fallback (axes[9])
    if (dpadX === 0 && dpadY === 0 && !isStandard && gp.axes.length >= 10) {
      const pov = decodePovHatAxis(gp.axes[9]);
      dpadX = pov.x;
      dpadY = pov.y;
    }

    // 2. Left analog stick with radial deadzone + smooth rescaling
    let moveX = dpadX;
    let moveY = dpadY;
    if (moveX === 0 && moveY === 0) {
      const ax = gp.axes[0] ?? 0;
      const ay = gp.axes[1] ?? 0;
      const mag = Math.hypot(ax, ay);
      if (mag > STICK_DEADZONE) {
        const scaled = Math.min(1, (mag - STICK_DEADZONE) / (1 - STICK_DEADZONE));
        moveX = (ax / mag) * scaled;
        moveY = (ay / mag) * scaled;
      }
    } else if (moveX !== 0 && moveY !== 0) {
      moveX *= Math.SQRT1_2;
      moveY *= Math.SQRT1_2;
    }

    // 3. Face, Shoulder & System buttons (Xbox 360 standard + raw HID fallback)
    const btnA = isBtnDown(gp, 0);
    const btnB = isBtnDown(gp, 1);
    const btnX = isBtnDown(gp, 2);
    const btnY = isBtnDown(gp, 3);
    const btnLB = isBtnDown(gp, 4);
    const btnRB = isBtnDown(gp, 5);

    // Standard: Back=8, Start=9. Raw Xbox 360 HID (11-15 buttons): Back=6 or 8, Start=7 or 9.
    const btnBack = isStandard
      ? isBtnDown(gp, 8)
      : isBtnDown(gp, 8) || (btnCount <= 15 && isBtnDown(gp, 6));
    const btnStart = isStandard
      ? isBtnDown(gp, 9)
      : isBtnDown(gp, 9) || (btnCount <= 15 && isBtnDown(gp, 7));

    const attackPressed = btnA && !this.prevA;
    const itemPressed = btnB && !this.prevB;
    const interactPressed = btnX && !this.prevX;
    const eatPressed = btnY && !this.prevY;
    const lbPressed = btnLB && !this.prevLB;
    const rbPressed = btnRB && !this.prevRB;
    const startPressed = btnStart && !this.prevStart;
    const backPressed = btnBack && !this.prevBack;

    this.prevA = btnA;
    this.prevB = btnB;
    this.prevX = btnX;
    this.prevY = btnY;
    this.prevLB = btnLB;
    this.prevRB = btnRB;
    this.prevStart = btnStart;
    this.prevBack = btnBack;

    // 4. Discrete menu navigation pulses with hold-to-repeat
    let curNav: 'none' | 'up' | 'down' | 'left' | 'right' = 'none';
    if (Math.abs(moveY) >= Math.abs(moveX)) {
      if (moveY <= -NAV_AXIS_THRESHOLD) curNav = 'up';
      else if (moveY >= NAV_AXIS_THRESHOLD) curNav = 'down';
    } else {
      if (moveX <= -NAV_AXIS_THRESHOLD) curNav = 'left';
      else if (moveX >= NAV_AXIS_THRESHOLD) curNav = 'right';
    }

    let fireNav: 'none' | 'up' | 'down' | 'left' | 'right' = 'none';
    if (curNav === 'none') {
      this.prevNavDir = 'none';
      this.navRepeatTimerMs = 0;
    } else if (curNav !== this.prevNavDir) {
      this.prevNavDir = curNav;
      this.navRepeatTimerMs = NAV_REPEAT_INITIAL_MS;
      fireNav = curNav;
    } else {
      this.navRepeatTimerMs -= dtMs;
      if (this.navRepeatTimerMs <= 0) {
        this.navRepeatTimerMs = NAV_REPEAT_INTERVAL_MS;
        fireNav = curNav;
      }
    }

    return {
      connected: true,
      controllerName: gp.id || 'Xbox 360 Controller',
      moveX,
      moveY,
      attackPressed,
      attackHeld: btnA,
      itemPressed,
      interactPressed,
      eatPressed,
      startPressed,
      backPressed,
      lbPressed,
      rbPressed,
      navUp: fireNav === 'up',
      navDown: fireNav === 'down',
      navLeft: fireNav === 'left',
      navRight: fireNav === 'right',
    };
  }
}

function hasActiveGamepadInput(pad: Gamepad): boolean {
  for (const b of pad.buttons) {
    if (b && (b.pressed || b.value > 0.5)) return true;
  }
  for (let i = 0; i < Math.min(4, pad.axes.length); i++) {
    if (Math.abs(pad.axes[i] ?? 0) > STICK_DEADZONE) return true;
  }
  return false;
}

/**
 * Finds the best active connected gamepad from `navigator.getGamepads()`:
 * 1. Any connected gamepad currently receiving live button/stick input (prevents a
 *    stale/phantom slot 0 from masking the real controller).
 * 2. Otherwise prefers Xbox / PowerA / Microsoft controllers (and newest timestamp).
 */
export function selectActiveBrowserGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return null;
  }
  const pads = navigator.getGamepads();
  let activePad: Gamepad | null = null;
  let preferredXbox: Gamepad | null = null;
  let fallback: Gamepad | null = null;

  for (const pad of pads) {
    if (!pad || !pad.connected) continue;
    if (hasActiveGamepadInput(pad)) {
      if (!activePad || pad.timestamp >= activePad.timestamp) {
        activePad = pad;
      }
    }
    const id = pad.id.toLowerCase();
    if (
      id.includes('xbox') ||
      id.includes('360') ||
      id.includes('045e') ||
      id.includes('20d6') ||
      id.includes('xinput')
    ) {
      if (!preferredXbox || pad.timestamp >= preferredXbox.timestamp) {
        preferredXbox = pad;
      }
    }
    if (!fallback || pad.timestamp >= fallback.timestamp) {
      fallback = pad;
    }
  }
  return activePad ?? preferredXbox ?? fallback;
}
