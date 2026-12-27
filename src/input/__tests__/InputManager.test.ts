import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '../InputManager.ts';

function createMockEventTarget() {
  const listeners = new Map<string, Set<(ev: unknown) => void>>();
  return {
    addEventListener(type: string, fn: (ev: unknown) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: (ev: unknown) => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type: string, ev: unknown = {}) {
      for (const fn of listeners.get(type) ?? []) {
        fn(ev);
      }
    },
  };
}

describe('InputManager (Mobile Activation Pill & Keyboard Edge Triggers)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('queues a single-tick interactPressed when triggerInteract() is called from the mobile activation pill', () => {
    const win = createMockEventTarget();
    const target = createMockEventTarget();
    vi.stubGlobal('window', win);
    vi.stubGlobal('navigator', { getGamepads: () => [] });

    const input = new InputManager(target as unknown as HTMLElement);

    // Idle state: no interact, no attack, no movement
    const idle = input.poll(16);
    expect(idle.interactPressed).toBe(false);
    expect(idle.attackPressed).toBe(false);
    expect(idle.moveX).toBe(0);
    expect(idle.moveY).toBe(0);

    // Tapping the mobile activation pill calls triggerInteract()
    input.triggerInteract();
    const tapped = input.poll(16);
    expect(tapped.interactPressed).toBe(true);
    expect(tapped.attackPressed).toBe(false);
    expect(tapped.itemPressed).toBe(false);
    expect(tapped.moveX).toBe(0);
    expect(tapped.moveY).toBe(0);

    // Edge-triggered: clears automatically on the very next simulation tick
    const nextTick = input.poll(16);
    expect(nextTick.interactPressed).toBe(false);

    input.destroy();
  });

  it('edge-triggers keyboard E/J/K actions and clears held movement keys cleanly on window blur', () => {
    const win = createMockEventTarget();
    const target = createMockEventTarget();
    vi.stubGlobal('window', win);
    vi.stubGlobal('navigator', { getGamepads: () => [] });

    const input = new InputManager(target as unknown as HTMLElement);

    win.dispatch('keydown', { code: 'KeyD', preventDefault: vi.fn() });
    win.dispatch('keydown', { code: 'KeyE', preventDefault: vi.fn() });
    win.dispatch('keydown', { code: 'KeyK', preventDefault: vi.fn() });

    const frame1 = input.poll(16);
    expect(frame1.moveX).toBe(1);
    expect(frame1.interactPressed).toBe(true);
    expect(frame1.itemPressed).toBe(true);

    // Key repeat while still held must not re-fire edge-triggered interact/item
    win.dispatch('keydown', { code: 'KeyE', preventDefault: vi.fn() });
    const frame2 = input.poll(16);
    expect(frame2.moveX).toBe(1);
    expect(frame2.interactPressed).toBe(false);
    expect(frame2.itemPressed).toBe(false);

    // Blur releases all held movement keys cleanly
    win.dispatch('blur');
    const afterBlur = input.poll(16);
    expect(afterBlur.moveX).toBe(0);
    expect(afterBlur.moveY).toBe(0);

    input.destroy();
  });

  it('prevents horizontal trackpad wheel events on the game canvas to block accidental browser back-swipes', () => {
    const win = createMockEventTarget();
    const target = createMockEventTarget();
    vi.stubGlobal('window', win);
    vi.stubGlobal('navigator', { getGamepads: () => [] });

    const input = new InputManager(target as unknown as HTMLElement);
    const preventHorizontal = vi.fn();
    target.dispatch('wheel', { deltaX: -24, deltaY: 0, cancelable: true, preventDefault: preventHorizontal });
    expect(preventHorizontal).toHaveBeenCalledTimes(1);

    const preventVertical = vi.fn();
    target.dispatch('wheel', { deltaX: 0, deltaY: 20, cancelable: true, preventDefault: preventVertical });
    expect(preventVertical).not.toHaveBeenCalled();

    input.destroy();
  });
});
