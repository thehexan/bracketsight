import type { Point } from '../engine/types.ts';

/** Eight stops as marks. Stops too close to tell apart share one mark, which says how many it stands for. */
export type Mark = { x: number; y: number; label: string; shared: boolean };
export function marks(points: Point[], tooClose: number): Mark[] {
  const groups: { at: Point; from: number[] }[] = [];
  points.forEach((p, i) => {
    const near = groups.find((g) => Math.hypot(g.at.x - p.x, g.at.y - p.y) < tooClose);
    if (near) near.from.push(i + 1);
    else groups.push({ at: p, from: [i + 1] });
  });
  return groups.map(({ at, from }) => ({
    ...at,
    label: from.length > 1 ? `×${from.length}` : String(from[0]),
    shared: from.length > 1,
  }));
}
