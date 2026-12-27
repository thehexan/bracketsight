import type { Frame, Stage } from '../engine/types.ts';
/** Buttons are stored as [pressed, value]. `skips` lists frames after which the person ended a step early. */
export type Recording = {
  format: 'bracketsight-recording';
  version: 1;
  engine: string;
  controller: string;
  condition: string;
  /** Frames a second, from the middle gap between frames. */
  sampleRate: number;
  stages: Stage[];
  skips: number[];
  frames: [t: number, axes: number[], buttons: [0 | 1, number][]][];
};
const short = (v: number) => Math.round(v * 1e5) / 1e5;
export const pack = (f: Frame): Recording['frames'][number] => [
  Math.round(f.t * 10) / 10,
  f.axes.map(short),
  f.buttons.map((b) => [b.pressed ? 1 : 0, short(b.value)]),
];
export const unpack = ([t, axes, buttons]: Recording['frames'][number]): Frame => ({
  t,
  axes,
  buttons: buttons.map(([p, value]) => ({ pressed: p === 1, value })),
});
export function sampleRate(frames: Recording['frames']): number {
  const gaps = frames
    .slice(1)
    .map((f, i) => f[0] - frames[i]![0])
    .sort((a, b) => a - b);
  const middle = gaps[gaps.length >> 1];
  return middle ? Math.round(1000 / middle) : 0;
}
