/** The six cases a tester has to get right, each played by a simulated controller through the whole test. */
import { describe, expect, it } from 'vitest';
import { explain } from '../../src/lib/engine/advice.ts';
import { guideFor } from '../../src/lib/engine/names.ts';
import { RestCapture } from '../../src/lib/engine/rest.ts';
import { Session } from '../../src/lib/engine/session.ts';
import { TEST_MS, TapCapture, prompts, summarize } from '../../src/lib/engine/taps.ts';
import type { Stage } from '../../src/lib/engine/types.ts';
import { stickVerdict, worstStick } from '../../src/lib/engine/verdict.ts';
import { profiles, simulate, type Profile } from '../../src/lib/sim/simulate.ts';
import { guide } from '../../src/lib/view/guide.ts';

const all: Stage[] = [
  { kind: 'rest', stick: 0 },
  { kind: 'rest', stick: 1 },
  { kind: 'range', stick: 0 },
  { kind: 'range', stick: 1 },
  { kind: 'buttons' },
];
const play = (p: Profile, stages = all) => {
  const s = new Session(stages);
  simulate(p, stages).forEach((f) => s.feed(f));
  return s;
};

describe('a centered stick', () => {
  it('is left alone', () => {
    const { result, done } = play(profiles.healthy);
    expect(done).toBe(true);
    expect(result.sticks.map(stickVerdict)).toEqual(['healthy', 'healthy']);
    expect(explain(result.sticks[0]!).every((f) => f.tone === 'ok')).toBe(true);
  });
});
describe('slight drift', () => {
  it('is measured, called steady, and not sent to calibration', () => {
    const { result } = play(profiles.offset);
    expect(worstStick(result)?.verdict).toBe('offset');
    expect(result.sticks[0]!.rest!.measured!.offset).toBeCloseTo(0.09, 2);
    expect(explain(result.sticks[0]!)[0]!.advice).toContain('clean around the stick');
  });
});
describe('strong drift', () => {
  it('does not stop the test, and shows its real size', () => {
    const { result, done } = play(profiles.strong, all.slice(0, 2));
    expect(done).toBe(true);
    expect(result.sticks.map((s) => s.rest!.verdict)).toEqual(['offset', 'offset']);
    expect(result.sticks[0]!.rest!.measured!.offset).toBeCloseTo(0.45, 2);
  });
  it('is explained when the stick rests so far out that no release can be seen', () => {
    const s = new Session([{ kind: 'rest', stick: 0 }]);
    for (let t = 0; t < 8000; t += 16) s.feed({ t, axes: [0, -0.8, 0, 0], buttons: [] });
    expect(s.result.sticks).toEqual([]);
    expect(guide(s, [], false).title).toBe('Let go of the stick');
    expect(guide(s, [], false).detail).toContain('quick check');
    // The quick check does measure it.
    const quick = new Session([{ kind: 'quick' }]);
    for (let t = 0; t < 5000; t += 16) quick.feed({ t, axes: [0, -0.8, 0, 0], buttons: [] });
    expect(quick.result.quick![0]).toMatchObject({ seen: true, steady: true });
  });
  it('gives no such message to somebody who is only slow', () => {
    const c = new RestCapture();
    let t = 0;
    for (; t < 4000; t += 16) c.feed({ t, x: 0, y: -1 });
    expect(c.awayMs).toBeLessThan(6000);
    for (; t < 4100; t += 16) c.feed({ t, x: 0, y: 0 });
    expect(c.awayMs).toBe(0);
    expect(c.phase).toBe('settle');
  });
});
describe('a stuck button', () => {
  it('is named as pressed and never let go, and the others still count', () => {
    const s = play(profiles.sticky);
    expect(s.done).toBe(false);
    s.next();
    const { buttons, waiting } = s.result.buttons!;
    expect(waiting).toEqual([5]);
    expect(buttons[5]).toMatchObject({ pressed: true, released: false });
  });
  it('is told apart from a silent one when buttons are asked for in turn', () => {
    const s = new Session([{ kind: 'buttons', order: [3, 5] }]);
    const frame = (t: number, ...down: number[]) => ({
      t,
      axes: [0, 0],
      buttons: Array.from({ length: 6 }, (_, i) => ({ pressed: down.includes(i), value: 0 })),
    });
    s.feed(frame(0, 5));
    s.feed(frame(100, 3, 5));
    s.feed(frame(200, 5));
    if (s.active?.kind !== 'buttons') throw new Error('the test ended early');
    expect(s.active.run.target).toBe(5);
    s.active.run.giveUp();
    s.feed(frame(300, 5));
    expect(s.result.buttons!.buttons[5]).toMatchObject({ pressed: true, released: false });
  });
  it('is reported by the ten taps as one long press', () => {
    const c = new TapCapture();
    for (let t = 0; !c.done; t += 16) c.feed(true, t);
    expect(c.t).toBeGreaterThanOrEqual(TEST_MS);
    expect(summarize(c.result!, new Set())).toMatchObject({ tone: 'warn', title: 'The button stayed down' });
    const usual = new TapCapture();
    for (let t = 0; !usual.done; t += 16) usual.feed(prompts.some((p) => t > p && t < p + 900) || t > 15_900, t);
    expect(summarize(usual.result!, new Set()).title).not.toContain('stayed down');
  });
});
describe('a trigger that stops short', () => {
  it('is reported with its highest value, beside a full one', () => {
    const { result, done } = play(profiles.weakTrigger);
    expect(done).toBe(true);
    const [left, right] = result.buttons!.triggers;
    expect(left).toMatchObject({ index: 6, returns: true, highest: 1 });
    expect(right!.returns).toBe(true);
    expect(right!.highest).toBeCloseTo(0.8, 2);
  });
});
describe('a controller unplugged in the middle', () => {
  it('has no verdict for the part that was running, and keeps the finished one for later', () => {
    const frames = simulate(profiles.offset, all);
    const s = new Session(all);
    for (const f of frames) {
      s.feed(f);
      if (s.index === 1 && s.active?.kind === 'rest' && s.active.run.target === 3) break;
    }
    expect(s.done).toBe(false);
    expect(s.result.sticks.map((r) => r.stick)).toEqual([0]);
    const later = new Session(all, { index: s.index, result: structuredClone(s.result) });
    expect(later.active).toMatchObject({ kind: 'rest', stick: 1 });
    expect(later.result.sticks[0]!.rest!.verdict).toBe('offset');
    while (!later.done) later.next();
    expect(later.result.sticks[1]!.rest).toMatchObject({ verdict: 'incomplete', measured: null });
  });
});
describe('the guide offered after a test', () => {
  it('fits the controller, and is left out when the name does not say which one it is', () => {
    const path = (id: string) => guideFor(id)?.path ?? null;
    expect(path('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe(
      '/fix-stick-drift/ps5/',
    );
    expect(path('054c-0df2-DualSense Edge Wireless Controller')).toBe('/fix-stick-drift/ps5/');
    expect(path('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBeNull();
    expect(path('Xbox Wireless Controller Extended Gamepad')).toBe('/fix-stick-drift/xbox/');
    expect(path('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBeNull();
  });
});
