/** Geometry for a stick on the controller drawing. Pure functions: numbers in, SVG strings out. */
import type { Point } from '../engine/types.ts';
export type { Point };
/** How far the cap moves for a stick reading of 1, in units of the drawing. The stick's center is 0, 0. */
export const R = 40;
export const SECTORS = 72;
/** Level sticks, or a left stick above the cross as on Xbox controllers. */
export type Layout = 'level' | 'staggered';
/** Where each stick sits on the 1000 by 690 drawing. */
export const STICKS: Readonly<Record<Layout, readonly [Point, Point]>> = {
  level: [
    { x: 368, y: 368 },
    { x: 632, y: 368 },
  ],
  staggered: [
    { x: 235, y: 245 },
    { x: 632, y: 368 },
  ],
};
const LIMIT = 1.1;
const n = (v: number) => (Math.round(v * 10) / 10).toString();

export const distance = (p: Point) => Math.hypot(p.x, p.y);

/** Gamepad axes and SVG both count downwards as positive, so no flip is needed. */
export function toDial(p: Point): Point {
  const d = distance(p);
  const k = d > LIMIT ? LIMIT / d : 1;
  return { x: p.x * k * R, y: p.y * k * R };
}

const isMajor = (i: number) => i % (SECTORS / 8) === 0;
export function tickPath(i: number): string {
  const a = (i / SECTORS) * Math.PI * 2;
  const at = (r: number) => `${n(Math.cos(a) * r)} ${n(Math.sin(a) * r)}`;
  return `M${at(isMajor(i) ? 91 : 96)}L${at(103)}`;
}
export const ticks = () => Array.from({ length: SECTORS }, (_, i) => ({ major: isMajor(i), d: tickPath(i) }));

export const tracePath = (points: Point[]) =>
  points
    .map((p, i) => {
      const q = toDial(p);
      return `${i ? 'L' : 'M'}${n(q.x)} ${n(q.y)}`;
    })
    .join('');

export type Box = [x: number, y: number, width: number, height: number];
/** The part of the drawing to show: all of it, or a close look at one stick. Every box has the same shape. */
export const view = (stick: 0 | 1 | null, layout: Layout = 'level'): Box => {
  if (stick === null) return [42, 34, 930, 930 * 0.69];
  const w = 340;
  const h = w * 0.69;
  return [STICKS[layout][stick].x - w / 2, STICKS[layout][stick].y - h / 2, w, h];
};

export const format = (v: number) => {
  const r = Math.abs(v) < 0.005 ? 0 : v;
  return (r < 0 ? '\u2212' : '') + Math.abs(r).toFixed(2);
};
