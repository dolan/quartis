import { describe, expect, it } from 'vitest';
import { GamepadAdapter, type GamepadLike } from '../GamepadAdapter.ts';
import { parseXbox360Report, parseXboxGipReport } from '../WebUsbXbox360.ts';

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
