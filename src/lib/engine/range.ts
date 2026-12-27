import { capture, thresholds as limit } from './thresholds.ts';
import type { Point } from './types.ts';

export type RangeMeasurement = { coverage: number; minReach: number; maxReach: number; circularity: number };

const TURN = Math.PI * 2;
const sectorOf = (p: Point) => {
  const k = Math.round((Math.atan2(p.y, p.x) / TURN) * capture.sectors);
  return (k + capture.sectors) % capture.sectors;
};

/** Largest radius seen in each sector, or 0 where the stick has not been. */
export function measureRange(sectors: number[]): RangeMeasurement | null {
  const reached = sectors.filter((r) => r > 0);
  const coverage = reached.length / capture.sectors;
  if (coverage < limit.coverage) return null;
  return {
    coverage,
    minReach: Math.min(...reached),
    maxReach: Math.max(...reached),
    circularity: reached.reduce((n, r) => n + Math.abs(r - 1), 0) / reached.length,
  };
}

export type RangeVerdict = 'full' | 'short' | 'incomplete';
export const judgeRange = (m: RangeMeasurement | null): RangeVerdict =>
  !m ? 'incomplete' : m.minReach < limit.minReach ? 'short' : 'full';

/** Collects two full circles each way. Clockwise comes first. */
export class RangeCapture {
  sectors: number[] = Array(capture.sectors).fill(0);
  way: 'clockwise' | 'counterclockwise' = 'clockwise';
  turns = 0;
  private net = 0;
  private base = 0;
  private last: number | null = null;

  get reached() {
    return this.sectors.filter((r) => r > 0).length;
  }
  get circlesDone() {
    return this.way === 'counterclockwise' && this.turns >= capture.turns;
  }
  /** Extra circling is needed when the stick moved too fast to visit every sector. */
  get done() {
    return this.circlesDone && this.reached / capture.sectors >= limit.coverage;
  }

  feed(p: Point) {
    if (this.done) return;
    const r = Math.hypot(p.x, p.y);
    if (r < capture.sectorRadius) {
      this.last = null;
      return;
    }
    const s = sectorOf(p);
    this.sectors[s] = Math.max(this.sectors[s]!, r);
    const a = Math.atan2(p.y, p.x);
    if (this.last !== null) {
      const d = Math.atan2(Math.sin(a - this.last), Math.cos(a - this.last));
      // A jump of a quarter turn in one frame is not a circle.
      if (Math.abs(d) < Math.PI / 2) this.net += (this.way === 'clockwise' ? d : -d) / TURN;
    }
    this.last = a;
    this.base = Math.min(this.base, this.net);
    this.turns = Math.max(this.turns, this.net - this.base);
    if (this.way === 'clockwise' && this.turns >= capture.turns) {
      this.way = 'counterclockwise';
      this.turns = this.net = this.base = 0;
    }
  }
}
