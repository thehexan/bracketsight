import { describe, expect, it } from 'vitest';
import { ButtonCapture } from '../../src/lib/engine/buttons.ts';
import { explain } from '../../src/lib/engine/advice.ts';
import { RangeCapture } from '../../src/lib/engine/range.ts';
import { RestCapture, judgeRest, measureRest, suggestedDeadzone } from '../../src/lib/engine/rest.ts';
import { Session } from '../../src/lib/engine/session.ts';
import type { Sample, Stage } from '../../src/lib/engine/types.ts';
import { profiles, simulate, type Profile } from '../../src/lib/sim/simulate.ts';

const stages: Stage[] = [
  { kind: 'rest', stick: 0 },
  { kind: 'range', stick: 0 },
];
function run(p: Profile, list = stages, hz = 60, cut = 1) {
  const s = new Session(list);
  const frames = simulate(p, list, hz);
  frames.slice(0, Math.floor(frames.length * cut)).forEach((f) => s.feed(f));
  return s;
}

describe('simulated controllers', () => {
  for (const hz of [30, 60, 144]) {
    it.each([
      ['healthy', 'healthy', 'full'],
      ['offset', 'offset', 'full'],
      ['unstable', 'unstable', 'full'],
      ['spiky', 'unstable', 'full'],
      ['short', 'healthy', 'short'],
    ] as const)(`%s at ${hz} frames a second gives rest %s and range %s`, (name, rest, range) => {
      const s = run(profiles[name], stages, hz);
      expect(s.done).toBe(true);
      expect(s.result.sticks[0]).toMatchObject({ rest: { verdict: rest }, range: { verdict: range } });
    });
  }
  it('measures the offset it was given', () => {
    expect(run(profiles.offset).result.sticks[0]!.rest!.measured!.offset).toBeCloseTo(Math.hypot(0.075, 0.05), 2);
  });
  it('tests both sticks and all buttons in order', () => {
    const list: Stage[] = [
      { kind: 'rest', stick: 0 },
      { kind: 'rest', stick: 1 },
      { kind: 'range', stick: 0 },
      { kind: 'range', stick: 1 },
      { kind: 'buttons' },
    ];
    const s = run(profiles.healthy, list);
    expect(s.done).toBe(true);
    expect(s.result.sticks.map((r) => r.stick)).toEqual([0, 1]);
    expect(s.result.buttons!.waiting).toEqual([]);
    expect(s.result.buttons!.triggers.map((t) => t.returns)).toEqual([true, true]);
  });
});

describe('quick check', () => {
  const quick = (p: Profile) => run(p, [{ kind: 'quick' }]).result.quick!;
  it('reports both sticks', () => {
    expect(quick(profiles.offset).map((q) => q.seen)).toEqual([true, true]);
    expect(quick(profiles.healthy).map((q) => q.seen)).toEqual([false, false]);
  });
  it('starts again when a stick is moved', () => {
    const s = new Session([{ kind: 'quick' }]);
    for (let t = 0; t < 6000; t += 16) s.feed({ t, axes: [0, 0, t > 2000 && t < 2300 ? 0.9 : 0, 0], buttons: [] });
    expect(s.done).toBe(true);
    const cut = new Session([{ kind: 'quick' }]);
    for (let t = 0; t < 4500; t += 16) cut.feed({ t, axes: [0, 0, t > 2000 && t < 2300 ? 0.9 : 0, 0], buttons: [] });
    expect(cut.done).toBe(false);
  });
});
describe('suggested deadzone', () => {
  const m = { rest: { x: 0, y: 0 }, offset: 0.06, scatter: 0.01, restMax: 0.07, jitter: 0.01, spikes: 0 };
  it('covers the worst rest point and jitter, rounded up', () => {
    expect(suggestedDeadzone(m)).toBe(0.1);
    expect(suggestedDeadzone({ ...m, restMax: 0.0701 })).toBe(0.11);
  });
  it('is not offered for an unstable stick', () => expect(suggestedDeadzone({ ...m, scatter: 0.05 })).toBeNull());
});

describe('missing data', () => {
  it('never turns an unfinished test into a verdict', () => {
    const s = run(profiles.healthy, stages, 60, 0.4);
    while (!s.done) s.next();
    expect(s.result.sticks[0]).toMatchObject({
      rest: { verdict: 'incomplete', measured: null },
      range: { verdict: 'incomplete', measured: null },
    });
  });
  it('gives no result for a controller that sends nothing', () => {
    const s = new Session(stages);
    s.feed({ t: 0, axes: [], buttons: [] });
    s.next();
    s.next();
    expect(explain(s.result.sticks[0]!).every((f) => f.tone === 'none')).toBe(true);
  });
});

const still = (x: number, y: number): Sample[] => Array.from({ length: 36 }, (_, i) => ({ t: i * 16, x, y }));
describe('rest rules', () => {
  it('asks for a repeat after one or two spikes', () => {
    const releases = Array.from({ length: 8 }, () => still(0, 0));
    releases[0]![10] = { t: 160, x: 0.06, y: 0 };
    const m = measureRest(releases)!;
    expect(m.spikes).toBe(1);
    expect(judgeRest(m)).toBe('unclear');
  });
  it('uses the thresholds as written, with the limit itself failing', () => {
    const m = { rest: { x: 0, y: 0 }, offset: 0, scatter: 0, restMax: 0, jitter: 0, spikes: 0 };
    expect(judgeRest({ ...m, offset: 0.049 })).toBe('healthy');
    expect(judgeRest({ ...m, offset: 0.05 })).toBe('offset');
    expect(judgeRest({ ...m, offset: 0.05, scatter: 0.03 })).toBe('unstable');
    expect(judgeRest({ ...m, jitter: 0.012 })).toBe('unstable');
  });
  it('ignores a push in the wrong direction', () => {
    const c = new RestCapture();
    [0, 0.5, 1, 1, 0.5, 0].forEach((x, i) => c.feed({ t: i * 16, x, y: 0 }));
    expect(c.phase).toBe('push');
  });
  it('repeats a direction when the stick is touched or the page pauses', () => {
    for (const pause of [false, true]) {
      const c = new RestCapture();
      let t = 0;
      const feed = (y: number, ms: number) => {
        for (const end = t + ms; t < end; t += 16) c.feed({ t, x: 0, y });
      };
      feed(-1, 100);
      feed(0, 600);
      expect(c.phase).toBe('record');
      if (pause) {
        t += 1000;
        feed(0, 20);
      } else feed(0.8, 150);
      expect(c.phase).toBe('push');
      expect(c.releases).toHaveLength(0);
    }
  });
});
describe('range rules', () => {
  const circle = (c: RangeCapture, turns: number, step = 0.03) => {
    const n = Math.abs(turns) * 2 * Math.PI;
    for (let a = 0; a < n; a += step) c.feed({ x: Math.cos(a), y: Math.sin(a) * Math.sign(turns) });
  };
  it('needs both directions', () => {
    const c = new RangeCapture();
    circle(c, 5);
    expect(c.done).toBe(false);
    circle(c, -2.1);
    expect(c.done).toBe(true);
  });
  it('asks for more circles when too few sectors were seen', () => {
    const c = new RangeCapture();
    circle(c, 2.1, Math.PI / 6);
    circle(c, -2.2, Math.PI / 6);
    expect(c.circlesDone).toBe(true);
    expect(c.done).toBe(false);
  });
  it('does not count small wobbles as a circle', () => {
    const c = new RangeCapture();
    for (let i = 0; i < 5000; i++) c.feed({ x: 1, y: (i % 2) * 0.1 });
    expect(c.turns).toBeLessThan(0.1);
  });
});
describe('buttons', () => {
  const at = (c: ButtonCapture, t: number, value: number) => c.feed([{ pressed: value > 0.1, value }], t);
  it('counts a second press within 40 ms, but not a slower one', () => {
    const c = new ButtonCapture();
    at(c, 0, 0);
    at(c, 100, 1);
    at(c, 200, 0);
    at(c, 230, 1);
    at(c, 300, 0);
    at(c, 400, 1);
    at(c, 500, 0);
    expect(c.buttons[0]).toMatchObject({ pressed: true, released: true, doublePresses: 1 });
  });
  it('sees a trigger that does not return', () => {
    const c = new ButtonCapture();
    const feed = (value: number, t: number) =>
      c.feed(
        Array.from({ length: 8 }, (_, i) => (i === 6 ? { pressed: value > 0.1, value } : { pressed: false, value: 0 })),
        t,
      );
    feed(0, 0);
    feed(1, 100);
    feed(0.08, 200);
    expect(c.triggers).toMatchObject([{ highest: 1, returns: false }, { returns: null }]);
  });
});
