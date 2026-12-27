export type Point = { x: number; y: number };
export type Sample = Point & { t: number };
export type Button = { pressed: boolean; value: number };
export type Frame = { t: number; axes: number[]; buttons: Button[] };
export type Stage =
  { kind: 'rest' | 'range'; stick: 0 | 1 } | { kind: 'buttons'; order?: number[] } | { kind: 'quick' };
