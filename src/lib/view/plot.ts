/** Small drawings of a finished test, built in the browser from stored numbers. */
import { capture, thresholds as limit } from '../engine/thresholds.ts';
import type { Point } from '../engine/types.ts';
import { marks } from './marks.ts';
import { make, round as n } from './svg.ts';

const SIZE = 320;
const MID = SIZE / 2;
const canvas = (label: string) =>
  make('svg', { class: 'plot', viewBox: `0 0 ${SIZE} ${SIZE}`, role: 'img', 'aria-label': label });
const MARK = 11;

/** The view is this far from center to its edge. Wide enough for a badly drifting stick. */
export const closeUpReach = (points: Point[]) => {
  const far = Math.max(...points.map((p) => Math.hypot(p.x, p.y)), 0);
  return [0.1, 0.2, 0.4, 0.8, 1.2].find((r) => far <= r * 0.92) ?? 1.2;
};

/**
 * The center, enlarged: one mark for each place the stick settled, and a cross for their average. On a full
 * dial the difference between a steady stick and a worn one is a few pixels.
 * Here it is the whole picture.
 */
export function closeUp(points: Point[], rest: Point, reach: number, name: string) {
  const at = (v: number) => n(MID + (v / reach) * (MID - 8));
  const far = Math.hypot(rest.x, rest.y);
  const svg = canvas(
    `${name}. Center enlarged, showing where the stick stopped ${points.length} times. The outer circle is ${reach} from center.`,
  );
  svg.append(
    make('circle', { class: 'face', cx: MID, cy: MID, r: MID - 8 }),
    make('circle', { class: 'limit', cx: MID, cy: MID, r: n((limit.offset / reach) * (MID - 8)) }),
    make('path', { class: 'ring', d: `M8 ${MID}H${SIZE - 8}M${MID} 8V${SIZE - 8}` }),
    make(
      'text',
      { class: 'plot-label', x: MID, y: n(MID + (limit.offset / reach) * (MID - 8) + 18) },
      `limit ${limit.offset.toFixed(2)}`,
    ),
    ...marks(points, (MARK * 1.6 * reach) / (MID - 8)).flatMap((m) => [
      make('circle', { class: `settled ${far < limit.offset ? 'good' : ''}`, cx: at(m.x), cy: at(m.y), r: MARK }),
      make('text', { class: 'mark-label', x: at(m.x), y: n(at(m.y) + (m.shared ? -MARK - 6 : 5)) }, m.label),
    ]),
    make('circle', { class: 'true-center', cx: MID, cy: MID, r: 3 }),
    make('path', {
      class: 'average',
      d: `M${n(at(rest.x) - 9)} ${at(rest.y)}h18M${at(rest.x)} ${n(at(rest.y) - 9)}v18`,
    }),
  );
  return svg;
}

/** How far the stick reached all the way round, against a perfect circle. */
export function outline(sectors: number[], name: string) {
  const R = (MID - 8) / 1.1;
  const svg = canvas(`${name}. Outline of how far the stick reached, against a full circle.`);
  const path = sectors.flatMap((r, i) => {
    if (!r) return [];
    const a = (i / capture.sectors) * Math.PI * 2;
    const k = Math.min(r, 1.1);
    return [`${n(MID + Math.cos(a) * k * R)} ${n(MID + Math.sin(a) * k * R)}`];
  });
  svg.append(
    make('circle', { class: 'face', cx: MID, cy: MID, r: MID - 8 }),
    make('path', { class: 'ring', d: `M8 ${MID}H${SIZE - 8}M${MID} 8V${SIZE - 8}` }),
    make('circle', { class: 'ring edge', cx: MID, cy: MID, r: n(R) }),
    make('path', { class: 'reach', d: `M${path.join('L')}Z` }),
  );
  return svg;
}
