/**
 * Ten paced taps and one long hold, for a button that works only sometimes.
 * It reports what the browser saw against what was asked. A very short press
 * can fall between two readings, so a missing press is not proof of a fault.
 */
import { capture } from './thresholds.ts';

export const pace = { count: 10, leadMs: 2000, everyMs: 1200, lampMs: 450, holdLeadMs: 2000, holdMs: 3000 } as const;
/** People press a little early or late, so each prompt owns the time around it. */
const EARLY_MS = 250;
const HOLD_REACTION_MS = 700;
/** Longer than two prompts. Nobody taps like that. */
const STUCK_MS = 2 * pace.everyMs;
const promptAt = (i: number) => pace.leadMs + i * pace.everyMs;
const TAPS_END = promptAt(pace.count);
export const HOLD_AT = TAPS_END + pace.holdLeadMs;
export const TEST_MS = HOLD_AT + pace.holdMs + 500;
export const prompts = Array.from({ length: pace.count }, (_, i) => promptAt(i));

export type Press = { down: number; up: number };
export type Phase = { kind: 'ready' | 'tap' | 'between' | 'hold-ready' | 'hold' | 'done'; tap: number };
export type TapResult = {
  presses: Press[];
  /** Presses seen for each prompt. 0 means none was seen, 2 or more means it counted extra. */
  seen: number[];
  hold: { started: boolean; breaks: number; ms: number };
  every: number;
  /** The longest time that the button stayed down while taps were asked for. */
  longest: number;
};

export class TapCapture {
  /** The page was not running for a moment, so the run cannot be trusted. */
  interrupted = false;
  t = 0;
  private start: number | null = null;
  private last = 0;
  private readings = 0;
  private down: number | null = null;
  private presses: Press[] = [];

  get done() {
    return this.interrupted || this.t >= TEST_MS;
  }
  feed(pressed: boolean, now: number) {
    if (this.done) return;
    this.start ??= now;
    if (this.readings && now - this.last > capture.maxGapMs) {
      this.interrupted = true;
      return;
    }
    this.last = now;
    this.readings++;
    this.t = now - this.start;
    if (pressed) this.down ??= this.t;
    if (this.down !== null && (!pressed || this.done)) {
      this.presses.push({ down: this.down, up: this.t });
      this.down = null;
    }
  }
  get phase(): Phase {
    const { t } = this;
    if (this.done) return { kind: 'done', tap: pace.count };
    if (t < pace.leadMs) return { kind: 'ready', tap: 0 };
    if (t < TAPS_END) {
      const tap = Math.floor((t - pace.leadMs) / pace.everyMs);
      return { kind: t - promptAt(tap) < pace.lampMs ? 'tap' : 'between', tap };
    }
    return { kind: t < HOLD_AT ? 'hold-ready' : 'hold', tap: pace.count };
  }
  get result(): TapResult | null {
    if (this.interrupted || !this.done) return null;
    const during = this.presses.filter((p) => p.up > HOLD_AT - EARLY_MS && p.down < HOLD_AT + pace.holdMs);
    // Letting go a little early at the end is the person, not the button.
    const breaks = during.filter((p) => p.up < HOLD_AT + pace.holdMs - HOLD_REACTION_MS).length;
    const again = during.length > breaks;
    return {
      presses: this.presses,
      seen: prompts.map(
        (at) => this.presses.filter((p) => p.down >= at - EARLY_MS && p.down < at - EARLY_MS + pace.everyMs).length,
      ),
      hold: {
        started: during.length > 0,
        breaks: again ? breaks : Math.max(0, breaks - 1),
        ms: during.reduce((n, p) => n + Math.min(p.up, HOLD_AT + pace.holdMs) - Math.max(p.down, HOLD_AT), 0),
      },
      every: this.t / Math.max(1, this.readings - 1),
      longest: Math.max(0, ...this.presses.map((p) => Math.min(p.up, TAPS_END) - p.down)),
    };
  }
}

export type TapSummary = { tone: 'ok' | 'warn' | 'none'; title: string; advice: string; seen: number; asked: number };
/** `slips` are prompts that the person says they missed. They are left out and not held against the button. */
export function summarize(r: TapResult, slips: ReadonlySet<number>): TapSummary {
  const kept = r.seen.filter((_, i) => !slips.has(i));
  const seen = kept.filter((n) => n > 0).length;
  const extra = kept.filter((n) => n > 1).length;
  const asked = kept.length;
  const base = { seen, asked };
  const title = `${asked} ${asked === 1 ? 'prompt' : 'prompts'}, ${seen} ${seen === 1 ? 'press' : 'presses'} observed`;
  if (!seen && !r.hold.started)
    return {
      ...base,
      tone: 'none',
      title: 'No press was observed',
      advice: 'Check that you chose the right button, then run the test again.',
    };
  if (r.longest > STUCK_MS)
    return {
      ...base,
      tone: 'warn',
      title: 'The button stayed down',
      advice: `Your browser saw it held for ${Math.round(r.longest / 1000)} seconds while single taps were asked for. If you let go each time, the button may be sticking. Press it firmly a few times, then repeat the test. If it happens again, ask about the warranty before you open the controller.`,
    };
  const notes: string[] = [];
  if (seen < asked) notes.push('Some prompts have no press. If you did press each time, repeat the test.');
  if (extra) notes.push(`${extra === 1 ? 'One tap' : `${extra} taps`} counted more than once.`);
  if (r.hold.breaks) notes.push(`The hold broke ${r.hold.breaks === 1 ? 'once' : `${r.hold.breaks} times`}.`);
  else if (!r.hold.started) notes.push('No hold was seen.');
  if (notes.length)
    return {
      ...base,
      tone: 'warn',
      title,
      advice: `${notes.join(' ')} The same gaps twice in a row point to the button. This does not say what is wrong with it.`,
    };
  return {
    ...base,
    tone: 'ok',
    title,
    advice:
      'Every tap was seen once, and the hold did not break. An occasional fault can still hide, so repeat it when the button misbehaves.',
  };
}
