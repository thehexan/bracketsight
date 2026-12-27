import { Session } from '../lib/engine/session.ts';
import type { Stage } from '../lib/engine/types.ts';
import { profiles, simulate } from '../lib/sim/simulate.ts';
import type { Point } from '../lib/view/dial.ts';
/**
 * Simulated data for demonstrations. It is not a recording of a real
 * controller and must always be labelled as simulated on screen.
 */
export const worn: Point = { x: 0.075, y: -0.05 };
export const good: Point = { x: 0.01, y: 0.005 };

const stages: Stage[] = [
  { kind: 'rest', stick: 0 },
  { kind: 'range', stick: 0 },
];
export type Sample = 'healthy' | 'offset' | 'unstable';
/** Runs the real test engine on a simulated controller, while the site is built. */
export function sample(name: Sample) {
  const session = new Session(stages);
  simulate(profiles[name], stages).forEach((f) => session.feed(f));
  const stick = session.result.sticks[0]!;
  return { ...stick.rest!.measured!, points: stick.rest!.points!, reach: stick.range!.measured!.minReach };
}
