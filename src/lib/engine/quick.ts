import { center, gap, mean, median } from './rest.ts';
import { capture, thresholds as limit } from './thresholds.ts';
import type { Frame, Point } from './types.ts';

/** `seen` is about this one position only. It never means the stick is healthy. */
export type QuickResult = { stick: 0 | 1; rest: Point; offset: number; jitter: number; seen: boolean; steady: boolean };

/** Hands off both sticks for three seconds. Starts again if a stick is moved or the page pauses. */
export class QuickCapture {
  elapsed = 0;
  private start: number | null = null;
  private lastT = 0;
  private samples: Point[][] = [];
  private movedSince: number | null = null;

  get done() {
    return (
      this.elapsed >= capture.quickMs &&
      this.samples.length > 0 &&
      this.samples.every((s) => s.length >= capture.minSamples * 2)
    );
  }

  feed(f: Frame) {
    if (this.done) return;
    if (this.start === null || f.t - this.lastT > capture.maxGapMs) this.restart(f.t);
    this.lastT = f.t;
    const since = f.t - this.start! - capture.settleMs;
    if (since < 0) return;
    const now: Point[] = [];
    for (let i = 0; i < Math.min(2, Math.floor(f.axes.length / 2)); i++)
      now.push({ x: f.axes[i * 2]!, y: f.axes[i * 2 + 1]! });
    const moved = now.some((p, i) => {
      const s = this.samples[i];
      return s?.length ? gap(center(s.slice(0, 5), median), p) > capture.releaseDrop : false;
    });
    if (moved) {
      this.movedSince ??= f.t;
      if (f.t - this.movedSince >= capture.touchMs) {
        this.restart(f.t);
        return;
      }
    } else this.movedSince = null;
    now.forEach((p, i) => (this.samples[i] ??= []).push(p));
    this.elapsed = since;
  }
  private restart(t: number) {
    this.start = t;
    this.elapsed = 0;
    this.samples = [];
    this.movedSince = null;
  }

  get results(): QuickResult[] {
    if (!this.done) return [];
    return this.samples.map((s, i) => {
      const rest = center(s, mean);
      const offset = Math.hypot(rest.x, rest.y);
      const jitter = Math.sqrt(mean(s.map((p) => gap(p, rest) ** 2)));
      return { stick: i as 0 | 1, rest, offset, jitter, seen: offset >= limit.offset, steady: jitter < limit.jitter };
    });
  }
}
