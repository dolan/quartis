import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GamepadAdapter,
  selectActiveBrowserGamepad,
  type GamepadLike,
} from '../GamepadAdapter.ts';
import {
  parseXbox360Report,
  parseXboxGipReport,
  WebUsbXbox360Driver,
} from '../WebUsbXbox360.ts';

function makeGamepad(overrides: Partial<GamepadLike> = {}): GamepadLike {
  return {
    id: 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)',
    connected: true,
    mapping: 'standard',
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0],
    ...overrides,
  };
}

describe('GamepadAdapter (Microsoft Xbox 360 USB Support)', () => {
  it('maps standard Xbox 360 buttons (A tap/hold, B, X, Y eat, LB/RB, Start/Back) and stick deadzone', () => {
    const adapter = new GamepadAdapter();

    // Small stick drift inside deadzone -> 0 movement
    const drift = adapter.pollGamepad(makeGamepad({ axes: [0.15, -0.1, 0, 0] }), 16);
    expect(drift.moveX).toBe(0);
    expect(drift.moveY).toBe(0);

    // Press A, Y, Start, RB and push left stick full right
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    buttons[0] = { pressed: true, value: 1 }; // A
    buttons[3] = { pressed: true, value: 1 }; // Y (Quick-Eat)
    buttons[5] = { pressed: true, value: 1 }; // RB
    buttons[9] = { pressed: true, value: 1 }; // Start

    const frame1 = adapter.pollGamepad(makeGamepad({ buttons, axes: [1, 0, 0, 0] }), 16);
    expect(frame1.attackPressed).toBe(true);
    expect(frame1.attackHeld).toBe(true);
    expect(frame1.eatPressed).toBe(true);
    expect(frame1.rbPressed).toBe(true);
    expect(frame1.startPressed).toBe(true);
    expect(frame1.moveX).toBeCloseTo(1, 5);
    expect(frame1.navRight).toBe(true);

    // Holding A on next frame keeps attackHeld=true (for Spin Cleave charge) while edge-triggered pressed=false
    const frame2 = adapter.pollGamepad(makeGamepad({ buttons, axes: [1, 0, 0, 0] }), 16);
    expect(frame2.attackPressed).toBe(false);
    expect(frame2.attackHeld).toBe(true);
    expect(frame2.eatPressed).toBe(false);
    expect(frame2.startPressed).toBe(false);
    expect(frame2.navRight).toBe(false);
  });

  it('supports raw non-standard USB Xbox 360 HID layouts (macOS 15-button D-pad, Back=6/Start=7, and axes[6]/axes[7] hat)', () => {
    const adapter = new GamepadAdapter();

    // 15-button macOS raw HID layout (D-pad on 11..14, Back=6, Start=7)
    const buttons15 = Array.from({ length: 15 }, () => ({ pressed: false, value: 0 }));
    buttons15[11] = { pressed: true, value: 1 }; // D-pad Up
    buttons15[6] = { pressed: true, value: 1 }; // Back
    buttons15[7] = { pressed: true, value: 1 }; // Start

    const macOut = adapter.pollGamepad(
      makeGamepad({
        id: 'Controller (Vendor: 045e Product: 028e)',
        mapping: '',
        buttons: buttons15,
        axes: [0, 0, 0, 0, 0, 0],
      }),
      16,
    );
    expect(macOut.moveY).toBe(-1);
    expect(macOut.backPressed).toBe(true);
    expect(macOut.startPressed).toBe(true);

    // Raw HID dual-axis hat at axes[6]/axes[7]
    const hatOut = adapter.pollGamepad(
      makeGamepad({
        mapping: '',
        buttons: Array.from({ length: 11 }, () => ({ pressed: false, value: 0 })),
        axes: [0, 0, 0, 0, 0, 0, -1, 0],
      }),
      16,
    );
    expect(hatOut.moveX).toBe(-1);
    expect(hatOut.moveY).toBe(0);
  });

  it('supports raw single-axis POV hat switch at axes[9]', () => {
    const adapter = new GamepadAdapter();
    const axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.14]; // South on 8-way POV hat
    const out = adapter.pollGamepad(
      makeGamepad({
        mapping: '',
        buttons: Array.from({ length: 11 }, () => ({ pressed: false, value: 0 })),
        axes,
      }),
      16,
    );
    expect(out.moveX).toBe(0);
    expect(out.moveY).toBe(1);
    expect(out.navDown).toBe(true);
  });

  it('parses raw 20-byte WebUSB Microsoft Xbox 360 XInput packets accurately', () => {
    const buf = new ArrayBuffer(20);
    const dv = new DataView(buf);
    dv.setUint8(0, 0x00); // report type
    dv.setUint8(1, 0x14); // report length 20
    dv.setUint8(2, 0x01 | 0x10); // D-Pad Up (0x01) + Start (0x10)
    dv.setUint8(3, 0x10 | 0x80 | 0x02); // A (0x10) + Y (0x80) + RB (0x02)
    dv.setUint8(4, 0); // LT
    dv.setUint8(5, 255); // RT
    dv.setInt16(6, 32767, true); // LX full right (+1)
    dv.setInt16(8, 32767, true); // LY full up in XInput (+32767) -> -1 in W3C

    const gp = parseXbox360Report(dv);
    expect(gp).not.toBeNull();
    expect(gp!.mapping).toBe('standard');
    expect(gp!.buttons[0].pressed).toBe(true); // A
    expect(gp!.buttons[3].pressed).toBe(true); // Y
    expect(gp!.buttons[5].pressed).toBe(true); // RB
    expect(gp!.buttons[9].pressed).toBe(true); // Start
    expect(gp!.buttons[12].pressed).toBe(true); // D-Pad Up
    expect(gp!.axes[0]).toBeCloseTo(1, 4);
    expect(gp!.axes[1]).toBeCloseTo(-1, 4);

    // Feeds cleanly into GamepadAdapter
    const adapter = new GamepadAdapter();
    const out = adapter.pollGamepad(gp, 16);
    expect(out.attackPressed).toBe(true);
    expect(out.eatPressed).toBe(true);
    expect(out.rbPressed).toBe(true);
    expect(out.startPressed).toBe(true);
    expect(out.moveY).toBe(-1);
  });

  it('parses 18-byte PowerA / Xbox One GIP (0x20) WebUSB packets accurately', () => {
    const buf = new ArrayBuffer(18);
    const dv = new DataView(buf);
    dv.setUint8(0, 0x20); // GIP Gamepad Input Report
    dv.setUint8(1, 0x00);
    dv.setUint8(2, 0x01);
    dv.setUint8(3, 0x0e); // 14-byte payload
    dv.setUint8(4, 0x10 | 0x80 | 0x04); // A (0x10) + Y (0x80) + Menu/Start (0x04)
    dv.setUint8(5, 0x08 | 0x20); // D-Pad Right (0x08) + RB (0x20)
    dv.setUint16(6, 0, true); // LT
    dv.setUint16(8, 1023, true); // RT full
    dv.setInt16(10, -32768, true); // LX full left (-1)
    dv.setInt16(12, 32767, true); // LY full up (+32767) -> -1 in W3C

    const gp = parseXboxGipReport(dv);
    expect(gp).not.toBeNull();
    expect(gp!.buttons[0].pressed).toBe(true); // A
    expect(gp!.buttons[3].pressed).toBe(true); // Y
    expect(gp!.buttons[5].pressed).toBe(true); // RB
    expect(gp!.buttons[9].pressed).toBe(true); // Start/Menu
    expect(gp!.buttons[15].pressed).toBe(true); // D-Pad Right
    expect(gp!.axes[0]).toBeCloseTo(-1, 4);
    expect(gp!.axes[1]).toBeCloseTo(-1, 4);

    const adapter = new GamepadAdapter();
    const out = adapter.pollGamepad(gp, 16);
    expect(out.attackPressed).toBe(true);
    expect(out.eatPressed).toBe(true);
    expect(out.startPressed).toBe(true);
    expect(out.rbPressed).toBe(true);
    expect(out.moveX).toBe(1); // D-Pad Right takes priority
  });
});

describe('Xbox Controller Connection, Multi-Pad & WebUSB Regression Suite', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('prefers the gamepad receiving live input over an idle/phantom Xbox pad in slot 0', () => {
    const idlePhantom = {
      ...makeGamepad({ id: 'Xbox 360 Virtual Pad (Vendor: 045e)' }),
      index: 0,
      timestamp: 100,
    } as unknown as Gamepad;

    const liveButtons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    liveButtons[0] = { pressed: true, value: 1 }; // Pressing A on slot 1
    const activeBluetooth = {
      ...makeGamepad({
        id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
        buttons: liveButtons,
      }),
      index: 1,
      timestamp: 500,
    } as unknown as Gamepad;

    vi.stubGlobal('navigator', {
      getGamepads: () => [idlePhantom, activeBluetooth, null, null],
    });

    const chosen = selectActiveBrowserGamepad();
    expect(chosen).toBe(activeBluetooth);
  });

  it('never masks a working browser Gamepad before WebUSB receives a live report, then switches once packets arrive', async () => {
    let resolveNextTransfer!: (res: { status: string; data?: DataView }) => void;
    const transferOutCalls: Uint8Array[] = [];
    const releaseInterface = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);

    const mockDevice = {
      vendorId: 0x20d6,
      productId: 0x2004,
      productName: 'PowerA Enhanced Wired Controller',
      opened: false,
      configuration: {
        interfaces: [
          {
            interfaceNumber: 0,
            alternates: [
              {
                interfaceClass: 0xff,
                interfaceSubclass: 0x47,
                interfaceProtocol: 0xd0,
                endpoints: [
                  { endpointNumber: 1, direction: 'in' as const, type: 'interrupt' as const },
                  { endpointNumber: 2, direction: 'out' as const, type: 'interrupt' as const },
                ],
              },
            ],
          },
        ],
      },
      open: vi.fn(async () => {
        mockDevice.opened = true;
      }),
      close,
      selectConfiguration: vi.fn().mockResolvedValue(undefined),
      claimInterface: vi.fn().mockResolvedValue(undefined),
      releaseInterface,
      transferOut: vi.fn(async (_ep: number, data: BufferSource) => {
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
        transferOutCalls.push(new Uint8Array(bytes));
        return { status: 'ok' };
      }),
      transferIn: vi.fn(
        () =>
          new Promise<{ status: string; data?: DataView }>((resolve) => {
            resolveNextTransfer = resolve;
          }),
      ),
    };

    vi.stubGlobal('navigator', {
      usb: {
        getDevices: vi.fn().mockResolvedValue([mockDevice]),
        requestDevice: vi.fn().mockResolvedValue(mockDevice),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const driver = new WebUsbXbox360Driver();
    const attached = await driver.tryAutoConnect();
    expect(attached).toBe(true);
    expect(driver.isConnected()).toBe(true);

    // Before any real input packet arrives, getGamepad(true) yields to browser Gamepad API
    expect(driver.getGamepad(true)).toBeNull();
    // Initial GIP power-on (0x05 0x20) + LED packets were sent
    expect(transferOutCalls.some((p) => p[0] === 0x05 && p[1] === 0x20)).toBe(true);

    const flush = () => new Promise((r) => setTimeout(r, 0));

    // 1. Simulate a GIP announce packet (0x02) with ACK-required flag (0x30 -> bit 0x10 set)
    const announceBuf = new ArrayBuffer(8);
    const announceDv = new DataView(announceBuf);
    announceDv.setUint8(0, 0x02);
    announceDv.setUint8(1, 0x30); // ACK required!
    announceDv.setUint8(2, 0x07); // seq 7
    announceDv.setUint8(3, 0x04); // payloadLen
    resolveNextTransfer({ status: 'ok', data: announceDv });
    await flush();

    // Driver must ACK (0x01 0x20 seq=7) AND re-send power-on (0x05 0x20)
    expect(transferOutCalls.some((p) => p[0] === 0x01 && p[1] === 0x20 && p[2] === 0x07)).toBe(true);
    expect(transferOutCalls.filter((p) => p[0] === 0x05 && p[1] === 0x20).length).toBeGreaterThanOrEqual(2);

    // 2. Now simulate a real 18-byte GIP gamepad input report (0x20) with A button pressed
    const inputBuf = new ArrayBuffer(18);
    const inputDv = new DataView(inputBuf);
    inputDv.setUint8(0, 0x20);
    inputDv.setUint8(4, 0x10); // A pressed
    resolveNextTransfer({ status: 'ok', data: inputDv });
    await flush();

    const live = driver.getGamepad(true);
    expect(live).not.toBeNull();
    expect(live!.buttons[0].pressed).toBe(true);

    // 3. destroy() must release the claimed USB interface and close the device cleanly (HMR/reload guard)
    driver.destroy();
    await flush();
    expect(releaseInterface).toHaveBeenCalledWith(0);
    expect(close).toHaveBeenCalledTimes(1);
    expect(driver.isConnected()).toBe(false);
  });
});
