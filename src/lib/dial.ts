/** Geometry for the stick dial. Pure functions: numbers in, SVG strings out. */
import type { Point } from './engine/types.ts';
export type { Point };
const SIZE = 600;
export const C = SIZE / 2;
/** Pixels from the center to a stick reading of 1. */
export const R = 200;
export const SECTORS = 72;
const LIMIT = 1.1;
const n = (v: number) => (Math.round(v * 10) / 10).toString();

export const distance = (p: Point) => Math.hypot(p.x, p.y);

/** Gamepad axes and SVG both count downwards as positive, so no flip is needed. */
export function toDial(p: Point): Point {
  const d = distance(p);
  const k = d > LIMIT ? LIMIT / d : 1;
  return { x: C + p.x * k * R, y: C + p.y * k * R };
}

const isMajor = (i: number) => i % (SECTORS / 8) === 0;
export function tickPath(i: number): string {
  const a = (i / SECTORS) * Math.PI * 2;
  const at = (r: number) => `${n(C + Math.cos(a) * r)} ${n(C + Math.sin(a) * r)}`;
  return `M${at(isMajor(i) ? 254 : 264)}L${at(276)}`;
}
export const ticks = () => Array.from({ length: SECTORS }, (_, i) => ({ major: isMajor(i), d: tickPath(i) }));

export const tracePath = (points: Point[]) =>
  points
    .map((p, i) => {
      const q = toDial(p);
      return `${i ? 'L' : 'M'}${n(q.x)} ${n(q.y)}`;
    })
    .join('');

export const HEAD = 11;

/** A tapered watch hand. Its open ring marks the exact stick position. */
export function handPath(p: Point): string {
  const t = toDial(p);
  const dx = t.x - C,
    dy = t.y - C;
  const d = Math.hypot(dx, dy);
  if (d <= HEAD * 2.2) return '';
  const ux = dx / d,
    uy = dy / d;
  const at = (along: number, side: number) => `${n(C + ux * along - uy * side)} ${n(C + uy * along + ux * side)}`;
  const tail = -Math.min(d * 0.25, 42);
  const neck = d - HEAD;
  return `M${at(tail, 4.5)}L${at(0, 3.6)}L${at(neck, 1.4)}L${at(neck, -1.4)}L${at(0, -3.6)}L${at(tail, -4.5)}Z`;
}

export const format = (v: number) => {
  const r = Math.abs(v) < 0.005 ? 0 : v;
  return (r < 0 ? '\u2212' : '') + Math.abs(r).toFixed(2);
};
