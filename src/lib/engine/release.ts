/** What happens in the moment after a stick is let go: a bounce past its resting place, or none. */
import { mean, median } from './rest.ts';
import type { Point, Sample } from './types.ts';

/** `v` is the position along the direction that was pushed. Below 0 is the opposite side. */
export type Step = { t: number; v: number; far: number };
export type Bounce = {
  /** How far the stick went past the place where it came to rest. */
  past: number;
  /** How long it stayed past that place, in milliseconds. */
  ms: number;
  /** Where it came to rest, along the pushed direction. */
  settled: number;
  /** The smallest deadzone that hides the bounce and the resting place together. */
  hides: number;
  /** Time between two readings. A bounce shorter than this can be missed. */
  every: number;
  /** Too few readings to say that there was no bounce. */
  sparse: boolean;
};
/** Smaller than this is jitter, not a bounce. */
export const BOUNCE = 0.05;
const NEAR = 0.3;
const WINDOW_MS = 400;
const MIN_READINGS = 6;

export const steps = (trace: Sample[], push: Point): Step[] =>
  trace.map((s) => ({ t: s.t - trace[0]!.t, v: s.x * push.x + s.y * push.y, far: Math.hypot(s.x, s.y) }));

export function bounce(trace: Sample[], push: Point): Bounce | null {
  const all = steps(trace, push);
  const start = all.findIndex((s) => s.v < NEAR);
  if (start < 0 || all.length < MIN_READINGS) return null;
  const end = all.at(-1)!.t;
  const settled = mean(all.filter((s) => s.t > end - WINDOW_MS).map((s) => s.v));
  const early = all.slice(start).filter((s) => s.t - all[start]!.t <= WINDOW_MS);
  const every = median(all.slice(1).map((s, i) => s.t - all[i]!.t));
  const beyond = early.filter((s) => settled - s.v > BOUNCE);
  return {
    past: Math.max(0, settled - Math.min(...early.map((s) => s.v))),
    ms: beyond.length ? beyond.at(-1)!.t - beyond[0]!.t + every : 0,
    settled,
    hides: Math.ceil(Math.max(...all.slice(start + 1).map((s) => s.far), 0) * 100 - 1e-6) / 100,
    every,
    sparse: early.filter((s) => s.t - all[start]!.t <= 100).length < MIN_READINGS - 1,
  };
}
