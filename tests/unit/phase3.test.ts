import { describe, expect, it } from 'vitest';
import { compareSessions, compareStick } from '../../src/lib/engine/compare.ts';
import { compareCosts, route, type Case } from '../../src/lib/engine/repair.ts';
import { Session } from '../../src/lib/engine/session.ts';
import type { Stage } from '../../src/lib/engine/types.ts';
import { stickVerdict, worstStick } from '../../src/lib/engine/verdict.ts';
import { advise } from '../../src/lib/view/repair-text.ts';
import { decode, encode, makerOf, type Saved } from '../../src/lib/storage/share.ts';
import { profiles, simulate, type Profile } from '../../src/lib/sim/simulate.ts';

const both: Stage[] = [
  { kind: 'rest', stick: 0 },
  { kind: 'rest', stick: 1 },
  { kind: 'range', stick: 0 },
  { kind: 'range', stick: 1 },
];
const run = (p: Profile, stages = both) => {
  const s = new Session(stages);
  simulate(p, stages).forEach((f) => s.feed(f));
  return s.result;
};
const NOW = Date.UTC(2026, 11, 28, 10, 5);
const saved = (p: Profile, action = ''): Saved => ({
  at: NOW,
  engine: '0.3',
  maker: 'PlayStation',
  action,
  sticks: run(p).sticks,
});

describe('one word for a stick', () => {
  it.each([
    ['healthy', 'healthy'],
    ['offset', 'offset'],
    ['unstable', 'unstable'],
    ['spiky', 'unstable'],
    ['short', 'short'],
    ['jumpy', 'unclear'],
  ] as const)('%s is %s', (name, verdict) => {
    expect(stickVerdict(run(profiles[name]).sticks[0]!)).toBe(verdict);
  });
  it('lets the worse stick decide, and never calls half a test healthy', () => {
    const good = run(profiles.healthy).sticks[0]!;
    const bad = { ...run(profiles.unstable).sticks[1]! };
    expect(worstStick({ engine: '', sticks: [good, bad] })).toEqual({ stick: 1, verdict: 'unstable' });
    expect(stickVerdict({ stick: 0, rest: good.rest!, range: { verdict: 'incomplete', measured: null } })).toBe(
      'incomplete',
    );
    expect(worstStick({ engine: '', sticks: [] })).toBeNull();
  });
});

describe('before and after', () => {
  const a = run(profiles.offset).sticks;
  const b = run(profiles.healthy).sticks;
  it('sees a repair, and its reverse', () => {
    expect(compareSessions(a, b).map((c) => c.overall)).toEqual(['improved', 'improved']);
    expect(compareSessions(b, a).map((c) => c.overall)).toEqual(['worse', 'worse']);
  });
  it('does not call the same stick changed', () => {
    expect(compareSessions(a, a).map((c) => c.overall)).toEqual(['same', 'same']);
  });
  it('treats less than 0.01 as no clear change, and exactly 0.01 as a change', () => {
    const with_ = (offset: number) => ({
      ...a[0]!,
      rest: { ...a[0]!.rest!, measured: { ...a[0]!.rest!.measured!, offset } },
    });
    const by = (x: number, y: number) => compareStick(with_(x), with_(y))!.rows.find((r) => r.key === 'offset')!.change;
    expect(by(0.06, 0.0501)).toBe('same');
    expect(by(0.06, 0.05)).toBe('improved');
    expect(by(0.05, 0.06)).toBe('worse');
  });
  it('does not claim a repair when one reading improved and another got worse', () => {
    const m = a[0]!.rest!.measured!;
    const mixed = { ...a[0]!, rest: { ...a[0]!.rest!, measured: { ...m, offset: 0, scatter: m.scatter + 0.05 } } };
    expect(compareStick(a[0]!, mixed)!.overall).toBe('same');
  });
  it('compares nothing when nothing was measured twice', () => {
    expect(compareSessions(a, [])).toEqual([]);
    expect(compareStick({ stick: 0 }, a[0]!)).toBeNull();
  });
});

describe('repair route', () => {
  const base: Case = {
    problem: 'unstable',
    family: 'dualsense',
    warranty: 'no',
    done: 'nothing',
    skill: 'none',
    games: 'several',
  };
  const go = (c: Partial<Case>) => route({ ...base, ...c });
  it('tests before anything else, and leaves a healthy stick alone', () => {
    expect(go({ problem: 'unknown' }).action).toBe('test');
    expect(go({ problem: 'healthy' })).toEqual({ action: 'leave', then: null });
    expect(go({ problem: 'unclear' }).action).toBe('recheck');
  });
  it('uses a warranty before opening the controller', () =>
    expect(go({ warranty: 'yes', done: 'cleaned', skill: 'solder' }).action).toBe('warranty'));
  it('cleans first, then replaces in the way that fits the controller and the person', () => {
    expect(go({})).toEqual({ action: 'clean', then: 'shop' });
    expect(go({ done: 'cleaned' }).action).toBe('shop');
    expect(go({ done: 'cleaned', skill: 'solder' })).toEqual({ action: 'solder', then: 'calibrate' });
    expect(go({ done: 'cleaned', family: 'edge' }).action).toBe('module');
  });
  it('never sends an unstable stick, or one that was not replaced, to calibration', () => {
    for (const problem of ['healthy', 'offset', 'unstable', 'short', 'unclear', 'unknown'] as const)
      for (const family of ['dualsense', 'edge', 'dualshock4', 'xbox', 'joycon', 'other'] as const)
        for (const warranty of ['yes', 'no', 'unsure'] as const)
          for (const done of ['nothing', 'cleaned', 'replaced'] as const)
            for (const skill of ['none', 'solder'] as const) {
              const r = route({ problem, family, warranty, done, skill, games: 'several' });
              if (r.action === 'calibrate') expect([done, problem === 'unstable']).toEqual(['replaced', false]);
            }
  });
  it('orders only the costs that were typed', () => {
    expect(compareCosts({ clean: 5, part: null, shop: 40, replacement: 80 })).toEqual([
      { key: 'clean', cost: 5, ofNew: 0.0625 },
      { key: 'shop', cost: 40, ofNew: 0.5 },
      { key: 'replacement', cost: 80, ofNew: null },
    ]);
    expect(compareCosts({ clean: null, part: Number.NaN, shop: -3, replacement: 0 })).toEqual([
      { key: 'replacement', cost: 0, ofNew: null },
    ]);
  });
});

describe('share link', () => {
  const text = encode([saved(profiles.offset), saved(profiles.healthy, 'Cleaned')]);
  it('brings back what was measured, and is short enough to send', () => {
    const [a, b] = decode(text, NOW)!;
    expect(text.length).toBeLessThan(700);
    expect(text).toMatch(/^[\w~!.-]+$/);
    expect(a!.sticks.map(stickVerdict)).toEqual(['offset', 'offset']);
    expect(b!.sticks.map(stickVerdict)).toEqual(['healthy', 'healthy']);
    expect(b!.action).toBe('Cleaned');
    expect(a!.at).toBe(NOW);
    expect(a!.sticks[0]!.rest!.measured!.offset).toBeCloseTo(
      saved(profiles.offset).sticks[0]!.rest!.measured!.offset,
      2,
    );
    expect(compareSessions(a!.sticks, b!.sticks).map((c) => c.overall)).toEqual(['improved', 'improved']);
  });
  it('keeps every simulated verdict through the link', () => {
    for (const p of Object.values(profiles)) {
      const s = saved(p);
      expect(decode(encode([s]), NOW)![0]!.sticks.map(stickVerdict)).toEqual(s.sticks.map(stickVerdict));
    }
  });
  it('refuses damaged, edited, oversized and impossible links', () => {
    const bad = [
      '',
      '1',
      '2!x',
      'undefined',
      '<script>alert(1)</script>',
      text.slice(0, -1),
      `${text}x`,
      text.replace('!', '!!'),
      `${text}!${text}`,
      'A'.repeat(5000),
      text.replace('~0.3~', '~9999~'),
      encode([{ ...saved(profiles.healthy), at: Date.UTC(2020, 0, 1) }]),
      encode([{ ...saved(profiles.healthy), at: NOW + 5 * 864e5 }]),
    ];
    for (const b of bad) expect(decode(b, NOW), b.slice(0, 40)).toBeNull();
  });
  it('refuses a link whose offset was edited to look healthy', () => {
    const s = encode([saved(profiles.offset)]);
    const i = s.indexOf('0r') + 2;
    expect(decode(s, NOW)).not.toBeNull();
    expect(decode(`${s.slice(0, i)}00${s.slice(i + 2)}`, NOW)).toBeNull();
  });
  it('survives random damage without ever throwing', () => {
    let seed = 5;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    for (let i = 0; i < 3000; i++) {
      const at = rnd(text.length);
      expect(() =>
        decode(text.slice(0, at) + String.fromCharCode(33 + rnd(90)) + text.slice(at + rnd(3)), NOW),
      ).not.toThrow();
    }
  });
  it('carries the maker only, never the controller name', () => {
    expect(makerOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('PlayStation');
    expect(makerOf('Joy-Con (L) (Vendor: 057e)')).toBe('Nintendo');
    expect(makerOf('8BitDo')).toBe('Other');
    expect(text).not.toMatch(/dualsense|054c/i);
  });
});

describe('an interrupted test', () => {
  it('continues from the finished steps and ends the same', () => {
    const first = new Session(both);
    const frames = simulate(profiles.offset, both);
    let at = 0;
    while (first.index < 2) first.feed(frames[at++]!);
    const copy = JSON.parse(JSON.stringify({ index: first.index, result: first.result }));
    const second = new Session(both, copy);
    simulate(profiles.offset, both.slice(2)).forEach((f) => second.feed(f));
    expect(second.done).toBe(true);
    expect(second.result.sticks.map(stickVerdict)).toEqual(['offset', 'offset']);
  });
});

describe('Microsoft’s recalibration tool', () => {
  const steps = (family: Case['family'], problem: Case['problem'], skill: Case['skill']) => {
    const c: Case = { family, problem, skill, warranty: 'no', done: 'cleaned', games: 'several' };
    return advise(route(c).action, c);
  };
  it('comes before any repair for a steady Xbox stick, with its limit and its source', () => {
    for (const skill of ['none', 'solder'] as const) {
      const a = steps('xbox', 'offset', skill);
      expect(a.steps[0]).toMatch(/recalibration tool.*does not fix drift from normal wear/);
      expect(a.sources).toContain('xboxRecalibrate');
    }
  });
  it('is offered for a stick that jumps only after a new one is fitted, and never for another maker', () => {
    const jumps = steps('xbox', 'unstable', 'solder').steps;
    const tool = jumps.findIndex((x) => /Microsoft/.test(x));
    expect(tool).toBeGreaterThan(jumps.findIndex((x) => /Removing the old one/.test(x)));
    expect(steps('xbox', 'unstable', 'none').steps.join(' ')).not.toContain('Microsoft');
    expect(steps('dualsense', 'offset', 'solder').steps.join(' ')).not.toContain('Microsoft');
  });
});
