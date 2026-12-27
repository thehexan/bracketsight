import type { Point } from '../lib/dial';
/**
 * Simulated data for demonstrations. It is not a recording of a real
 * controller and must always be labelled as simulated on screen.
 */
export const worn: Point = { x: 0.075, y: -0.05 };
export const good: Point = { x: 0.01, y: 0.005 };
const START = -0.75;

/** Push out from the rest point, make one lap, and stop at the edge. */
export function lap(rest: Point, unevenness: number, steps = 140): Point[] {
  const out: Point[] = [];
  const edge = (a: number): Point => {
    const r = 0.985 - unevenness * (0.5 + 0.5 * Math.sin(a * 3 + 1)) - unevenness * 0.4 * Math.sin(a * 7);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  };
  const first = edge(START);
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    out.push({ x: rest.x + (first.x - rest.x) * k, y: rest.y + (first.y - rest.y) * k });
  }
  for (let i = 1; i <= steps; i++) out.push(edge(START + (i / steps) * Math.PI * 2));
  return out;
}
