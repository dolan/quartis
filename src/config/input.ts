export interface InputConfig {
  dpadDeadzonePx: number;
  dpadMaxRadiusPx: number;
  rockerThresholdPx: number;
  rockerGraceMs: number;
  debugOverlay: boolean;
}

export const INPUT_CONFIG: InputConfig = {
  dpadDeadzonePx: 12,
  dpadMaxRadiusPx: 48,
  rockerThresholdPx: 20,
  rockerGraceMs: 0, // 0 = zero-latency attack on touch-down; test ~40ms if item-only rock is desired
  debugOverlay: false,
};
