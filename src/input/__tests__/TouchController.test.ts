import { describe, expect, it } from 'vitest';
import { TouchController } from '../TouchController.ts';
import type { InputConfig } from '../../config/input.ts';

function makeConfig(overrides: Partial<InputConfig> = {}): InputConfig {
  return {
    dpadDeadzonePx: 12,
    dpadMaxRadiusPx: 48,
    rockerThresholdPx: 28,
    rockerGraceMs: 0,
    debugOverlay: false,
    ...overrides,
  };
}

describe('TouchController', () => {
  it('maps left-half dynamic D-pad displacement past deadzone with crisp 8-way normalization', () => {
    const tc = new TouchController(makeConfig());
    const vw = 800;

    tc.onPointerDown({ pointerId: 1, clientX: 120, clientY: 300, viewportWidth: vw });
    expect(tc.consume()).toEqual({ moveX: 0, moveY: 0, attackPressed: false, attackHeld: false, itemPressed: false });

    // Inside deadzone -> still 0
    tc.onPointerMove({ pointerId: 1, clientX: 130, clientY: 305, viewportWidth: vw });
    expect(tc.consume().moveX).toBe(0);

    // Move right past deadzone
    tc.onPointerMove({ pointerId: 1, clientX: 145, clientY: 305, viewportWidth: vw });
    const right = tc.consume();
    expect(right.moveX).toBe(1);
    expect(right.moveY).toBe(0);

    // Move diagonally up-right -> normalized
    tc.onPointerMove({ pointerId: 1, clientX: 145, clientY: 270, viewportWidth: vw });
    const diag = tc.consume();
    expect(diag.moveX).toBeCloseTo(Math.SQRT1_2, 5);
    expect(diag.moveY).toBeCloseTo(-Math.SQRT1_2, 5);

    // Release clears movement
    tc.onPointerUpOrCancel(1);
    expect(tc.consume()).toEqual({ moveX: 0, moveY: 0, attackPressed: false, attackHeld: false, itemPressed: false });
  });

  it('leashes the D-pad anchor when dragging past dpadMaxRadiusPx for fast direction reversal', () => {
    const tc = new TouchController(makeConfig({ dpadDeadzonePx: 12, dpadMaxRadiusPx: 48 }));
    const vw = 800;

    tc.onPointerDown({ pointerId: 1, clientX: 100, clientY: 300, viewportWidth: vw });
    // Drag 150px right -> anchor should leash to 150 - 48 = 102? Wait: current = 250, anchor = 202
    tc.onPointerMove({ pointerId: 1, clientX: 250, clientY: 300, viewportWidth: vw });
    expect(tc.getDebugState().dpad.anchorX).toBeCloseTo(202, 5);
    expect(tc.consume().moveX).toBe(1);

    // Quick reversal left by 70px (to 180) crosses anchor (202) by 22px > deadzone(12) -> immediately moves left!
    tc.onPointerMove({ pointerId: 1, clientX: 180, clientY: 300, viewportWidth: vw });
    expect(tc.consume().moveX).toBe(-1);
  });

  it('fires primary attack on right-half touch-down and secondary action once per rock past threshold', () => {
    const tc = new TouchController(makeConfig({ rockerThresholdPx: 28, rockerGraceMs: 0 }));
    const vw = 800;

    tc.onPointerDown({ pointerId: 2, clientX: 600, clientY: 300, viewportWidth: vw });
    expect(tc.consume()).toEqual({ moveX: 0, moveY: 0, attackPressed: true, attackHeld: true, itemPressed: false });

    // Slide right 20px (< 28) -> no item yet
    tc.onPointerMove({ pointerId: 2, clientX: 620, clientY: 300, viewportWidth: vw });
    expect(tc.consume().itemPressed).toBe(false);

    // Slide right 30px (>= 28) -> fires item once
    tc.onPointerMove({ pointerId: 2, clientX: 630, clientY: 300, viewportWidth: vw });
    expect(tc.consume().itemPressed).toBe(true);

    // Further right movement in the same gesture does NOT re-fire
    tc.onPointerMove({ pointerId: 2, clientX: 660, clientY: 300, viewportWidth: vw });
    expect(tc.consume().itemPressed).toBe(false);
  });

  it('supports item-only rock when rockerGraceMs > 0', () => {
    const tc = new TouchController(makeConfig({ rockerThresholdPx: 28, rockerGraceMs: 40 }));
    const vw = 800;

    tc.onPointerDown({ pointerId: 2, clientX: 600, clientY: 300, viewportWidth: vw });
    expect(tc.consume().attackPressed).toBe(false);

    // Rock right within 20ms -> fires ONLY itemPressed, never attackPressed
    tc.tick(20);
    tc.onPointerMove({ pointerId: 2, clientX: 635, clientY: 300, viewportWidth: vw });
    expect(tc.consume()).toEqual({ moveX: 0, moveY: 0, attackPressed: false, attackHeld: false, itemPressed: true });

    tc.tick(40);
    tc.onPointerUpOrCancel(2);
    expect(tc.consume()).toEqual({ moveX: 0, moveY: 0, attackPressed: false, attackHeld: false, itemPressed: false });
  });

  it('tracks left and right multi-touch pointers independently', () => {
    const tc = new TouchController(makeConfig());
    const vw = 800;

    tc.onPointerDown({ pointerId: 10, clientX: 100, clientY: 300, viewportWidth: vw });
    tc.onPointerMove({ pointerId: 10, clientX: 100, clientY: 260, viewportWidth: vw });
    tc.onPointerDown({ pointerId: 20, clientX: 650, clientY: 320, viewportWidth: vw });

    const out = tc.consume();
    expect(out.moveY).toBe(-1);
    expect(out.attackPressed).toBe(true);

    // Releasing right pointer does not disturb left D-pad
    tc.onPointerUpOrCancel(20);
    expect(tc.consume().moveY).toBe(-1);
  });
});
