export interface InputState {
  moveX: number;
  moveY: number;
  attackPressed: boolean;
  attackHeld: boolean;
  itemPressed: boolean;
  interactPressed: boolean;
}

export interface DpadDebugInfo {
  active: boolean;
  pointerId: number | null;
  anchorX: number;
  anchorY: number;
  currentX: number;
  currentY: number;
  moveX: number;
  moveY: number;
}

export interface RockerDebugInfo {
  active: boolean;
  pointerId: number | null;
  originX: number;
  originY: number;
  currentX: number;
  currentY: number;
  rocked: boolean;
}

export interface TouchDebugState {
  dpad: DpadDebugInfo;
  rocker: RockerDebugInfo;
}
