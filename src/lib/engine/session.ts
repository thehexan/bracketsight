import { ButtonCapture, type ButtonResult, type TriggerResult } from './buttons.ts';
import { QuickCapture, type QuickResult } from './quick.ts';
import { RangeCapture, judgeRange, measureRange, type RangeMeasurement, type RangeVerdict } from './range.ts';
import { RestCapture, judgeRest, measureRest, restPoints, type RestMeasurement, type RestVerdict } from './rest.ts';
import { ENGINE_VERSION, capture } from './thresholds.ts';
import type { Frame, Point, Sample, Stage } from './types.ts';

export type StickResult = {
  stick: 0 | 1;
  /** True when the previous test of this stick was also unclear. */
  repeated?: boolean;
  /** Undefined means this test was not part of the session. */
  rest?: { verdict: RestVerdict; measured: RestMeasurement | null; points?: Point[]; traces?: Sample[][] };
  range?: { verdict: RangeVerdict; measured: RangeMeasurement | null; sectors?: number[] };
};
export type SessionResult = {
  engine: string;
  sticks: StickResult[];
  quick?: QuickResult[];
  buttons?: { buttons: ButtonResult[]; triggers: TriggerResult[]; waiting: number[] };
};

type Active =
  | { kind: 'rest'; stick: 0 | 1; run: RestCapture }
  | { kind: 'range'; stick: 0 | 1; run: RangeCapture }
  | { kind: 'quick'; run: QuickCapture }
  | { kind: 'buttons'; run: ButtonCapture };
function begin(s: Stage): Active {
  if (s.kind === 'buttons') return { kind: 'buttons', run: new ButtonCapture(s.order) };
  if (s.kind === 'quick') return { kind: 'quick', run: new QuickCapture() };
  return s.kind === 'rest'
    ? { kind: 'rest', stick: s.stick, run: new RestCapture() }
    : { kind: 'range', stick: s.stick, run: new RangeCapture() };
}

/** Runs the stages in order. It knows nothing about the page or the clock: frames go in, results come out. */
export class Session {
  index = 0;
  active: Active | null;
  readonly stages: Stage[];
  readonly result: SessionResult = { engine: ENGINE_VERSION, sticks: [] };

  /** `from` continues a test that was interrupted: finished steps keep their results. */
  constructor(stages: Stage[], from?: { index: number; result: SessionResult }) {
    this.stages = stages;
    if (from) {
      this.index = from.index;
      Object.assign(this.result, { ...from.result, engine: ENGINE_VERSION });
    }
    const s = stages[this.index];
    this.active = s ? begin(s) : null;
  }
  get done() {
    return this.active === null;
  }

  feed(f: Frame) {
    const a = this.active;
    if (!a) return;
    if (a.kind === 'buttons') a.run.feed(f.buttons, f.t);
    else if (a.kind === 'quick') a.run.feed(f);
    else {
      const x = f.axes[a.stick * 2];
      const y = f.axes[a.stick * 2 + 1];
      if (x === undefined || y === undefined) return;
      a.run.feed({ t: f.t, x, y });
    }
    if (a.run.done) this.next();
  }

  /** Starts the current stage again and keeps the finished ones. */
  restart() {
    const s = this.stages[this.index];
    if (this.active && s) this.active = begin(s);
  }

  /** Ends the current stage. Whatever is missing is reported as missing. */
  next() {
    const a = this.active;
    if (!a) return;
    if (a.kind === 'buttons')
      this.result.buttons = { buttons: a.run.buttons, triggers: a.run.triggers, waiting: a.run.waiting };
    else if (a.kind === 'quick') this.result.quick = a.run.results;
    else {
      let r = this.result.sticks.find((s) => s.stick === a.stick);
      if (!r) this.result.sticks.push((r = { stick: a.stick }));
      if (a.kind === 'rest') {
        const measured = measureRest(a.run.releases);
        r.rest = {
          measured,
          verdict: judgeRest(measured),
          ...(measured ? { points: restPoints(a.run.releases), traces: a.run.traces } : {}),
        };
      } else {
        const measured = a.run.circlesDone ? measureRange(a.run.sectors) : null;
        r.range = { measured, verdict: judgeRange(measured), ...(measured ? { sectors: [...a.run.sectors] } : {}) };
      }
    }
    const s = this.stages[++this.index];
    this.active = s ? begin(s) : null;
  }

  /** Progress through the current stage, from 0 to 1. */
  get progress(): number {
    const a = this.active;
    if (!a) return 1;
    if (a.kind === 'quick') return Math.min(1, a.run.elapsed / capture.quickMs);
    if (a.kind === 'rest') return a.run.releases.length / capture.directions;
    if (a.kind === 'range')
      return (
        ((a.run.way === 'counterclockwise' ? capture.turns : 0) + Math.min(a.run.turns, capture.turns)) /
        (capture.turns * 2)
      );
    const n = a.run.buttons.filter((b) => b.index < 16).length;
    return n ? 1 - a.run.waiting.length / n : 0;
  }
}
