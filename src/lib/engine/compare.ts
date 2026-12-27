import type { StickResult } from './session.ts';
import { thresholds as limit } from './thresholds.ts';

/** Anything smaller than this is no clear change. It is about one step of a 256-step stick. */
const CLEAR_CHANGE = 0.01;
export type Change = 'improved' | 'same' | 'worse';
export type Row = {
  key: 'offset' | 'scatter' | 'jitter' | 'spikes' | 'minReach';
  before: number;
  after: number;
  change: Change;
};
export type StickComparison = { stick: 0 | 1; rows: Row[]; overall: Change };

/** `better` is 1 when a higher number is better, and -1 when a lower one is. */
function change(before: number, after: number, better: 1 | -1): Change {
  const d = (Math.round(after * 1e4) - Math.round(before * 1e4)) / 1e4;
  if (Math.abs(d) < CLEAR_CHANGE) return 'same';
  return Math.sign(d) === better ? 'improved' : 'worse';
}
/** Spikes are counted, not measured, so one more or one fewer means nothing. */
const spikeLevel = (n: number) => (n === 0 ? 0 : n < limit.spikeCount ? 1 : 2);

export function compareStick(a: StickResult, b: StickResult): StickComparison | null {
  const rows: Row[] = [];
  const x = a.rest?.measured;
  const y = b.rest?.measured;
  if (x && y) {
    for (const key of ['offset', 'scatter', 'jitter'] as const)
      rows.push({ key, before: x[key], after: y[key], change: change(x[key], y[key], -1) });
    const s = spikeLevel(y.spikes) - spikeLevel(x.spikes);
    rows.push({
      key: 'spikes',
      before: x.spikes,
      after: y.spikes,
      change: Math.abs(s) < 2 ? 'same' : s < 0 ? 'improved' : 'worse',
    });
  }
  const r = a.range?.measured;
  const q = b.range?.measured;
  if (r && q)
    rows.push({ key: 'minReach', before: r.minReach, after: q.minReach, change: change(r.minReach, q.minReach, 1) });
  if (!rows.length) return null;
  const has = (c: Change) => rows.some((row) => row.change === c);
  // Better in one way and worse in another is not a proven repair.
  const overall: Change = has('worse') ? (has('improved') ? 'same' : 'worse') : has('improved') ? 'improved' : 'same';
  return { stick: a.stick, rows, overall };
}

/** Compares the sticks that both tests measured. */
export function compareSessions(before: StickResult[], after: StickResult[]): StickComparison[] {
  return before.flatMap((a) => {
    const b = after.find((s) => s.stick === a.stick);
    const c = b && compareStick(a, b);
    return c ? [c] : [];
  });
}
