import { capture, thresholds as limit } from './thresholds.ts';
import type { Point, Sample } from './types.ts';

export type RestMeasurement = {
  rest: Point;
  offset: number;
  scatter: number;
  restMax: number;
  jitter: number;
  spikes: number;
};

export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
export const center = (s: Point[], f: (v: number[]) => number): Point => ({
  x: f(s.map((p) => p.x)),
  y: f(s.map((p) => p.y)),
});
export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where the stick settled after each release. */
export const restPoints = (releases: Sample[][]): Point[] => releases.map((r) => center(r, mean));

/** Returns null unless every release was recorded with enough samples. */
export function measureRest(releases: Sample[][]): RestMeasurement | null {
  if (releases.length < capture.directions || releases.some((r) => r.length < capture.minSamples)) return null;
  const points = restPoints(releases);
  const rest = center(points, mean);
  let scatter = 0;
  points.forEach((a, i) =>
    points.slice(i + 1).forEach((b) => {
      scatter = Math.max(scatter, gap(a, b));
    }),
  );
  const jitter = mean(releases.map((r, i) => Math.sqrt(mean(r.map((p) => gap(p, points[i]!) ** 2)))));
  const spikes = releases.reduce((n, r) => {
    const middle = center(r, median);
    return n + r.filter((p) => gap(p, middle) > limit.spikeDistance).length;
  }, 0);
  return {
    rest,
    offset: Math.hypot(rest.x, rest.y),
    scatter,
    restMax: Math.max(...points.map((p) => Math.hypot(p.x, p.y))),
    jitter,
    spikes,
  };
}

/** The smallest deadzone likely to hide this. Not offered for a stick that does not settle. */
export function suggestedDeadzone(m: RestMeasurement): number | null {
  if (judgeRest(m) === 'unstable') return null;
  return Math.ceil(Number(((m.restMax + 3 * m.jitter) * 100).toFixed(6))) / 100;
}

export type RestVerdict = 'healthy' | 'offset' | 'unstable' | 'unclear' | 'incomplete';

export function judgeRest(m: RestMeasurement | null): RestVerdict {
  if (!m) return 'incomplete';
  if (m.scatter >= limit.scatter || m.jitter >= limit.jitter || m.spikes >= limit.spikeCount) return 'unstable';
  // One or two spikes fit neither "healthy" nor "unstable", so ask for a repeat.
  if (m.spikes > 0) return 'unclear';
  return m.offset >= limit.offset ? 'offset' : 'healthy';
}

/** The order the person is asked to push in. Angles follow the screen: y points down. */
export const directions = [
  'up',
  'right',
  'down',
  'left',
  'up and right',
  'down and right',
  'down and left',
  'up and left',
] as const;
const angles = [-0.5, 0, 0.5, 1, -0.25, 0.25, 0.75, -0.75].map((k) => k * Math.PI);
export const directionPoint = (i: number): Point => ({ x: Math.cos(angles[i]!), y: Math.sin(angles[i]!) });
const turn = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Watches the stick and keeps one steady recording after each push and release. */
export class RestCapture {
  releases: Sample[][] = [];
  /** The whole movement of each release, from just before it to the end of the recording. */
  traces: Sample[][] = [];
  phase: 'push' | 'settle' | 'record' = 'push';
  private peak = 0;
  private since = 0;
  private lastT: number | null = null;
  private current: Sample[] = [];
  private trace: Sample[] = [];
  private movedSince: number | null = null;
  private awaySince: number | null = null;

  /** How long the stick has been so far out that a release could not be seen. */
  get awayMs() {
    return this.phase === 'push' && this.awaySince !== null && this.lastT !== null ? this.lastT - this.awaySince : 0;
  }
  get done() {
    return this.releases.length >= capture.directions;
  }
  get target() {
    return this.releases.length;
  }

  private restart() {
    this.phase = 'push';
    this.peak = 0;
    this.current = [];
    this.trace = [];
    this.movedSince = null;
  }
  /** Repeats one direction only: the one in progress, or else the last one that was recorded. */
  redo() {
    if (this.phase === 'push') {
      this.releases.pop();
      this.traces.pop();
    }
    this.restart();
  }

  feed(s: Sample) {
    if (this.done) return;
    const stalled = this.lastT !== null && s.t - this.lastT > capture.maxGapMs;
    this.lastT = s.t;
    if (stalled) this.restart();
    const r = Math.hypot(s.x, s.y);
    if (r <= 1 - capture.releaseDrop || stalled) this.awaySince = null;
    else this.awaySince ??= s.t;
    if (this.peak || this.phase !== 'push') this.trace.push(s);
    if (this.phase === 'push') {
      if (r >= capture.pushRadius && Math.abs(turn(Math.atan2(s.y, s.x), angles[this.target]!)) <= capture.pushAngle)
        this.peak = Math.max(this.peak, r);
      if (this.peak && this.peak - r >= capture.releaseDrop) {
        this.phase = 'settle';
        this.since = s.t;
        this.trace = this.trace.filter((p) => s.t - p.t <= capture.beforeReleaseMs);
      }
      return;
    }
    const elapsed = s.t - this.since;
    if (this.phase === 'settle') {
      if (elapsed < capture.settleMs) return;
      this.phase = 'record';
      this.since = s.t;
      this.current = [s];
      return;
    }
    const first = center(this.current.slice(0, 5), median);
    if (gap(first, s) > capture.releaseDrop) {
      this.movedSince ??= s.t;
      if (s.t - this.movedSince >= capture.touchMs) {
        this.restart();
        return;
      }
    } else this.movedSince = null;
    this.current.push(s);
    if (elapsed >= capture.recordMs) {
      if (this.current.length >= capture.minSamples) {
        this.releases.push(this.current);
        this.traces.push(this.trace);
      }
      this.restart();
    }
  }
}
