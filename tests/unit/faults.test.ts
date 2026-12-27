import { describe, expect, it } from 'vitest';
import { ButtonCapture } from '../../src/lib/engine/buttons.ts';
import { bounce } from '../../src/lib/engine/release.ts';
import { relevant, route, type Case } from '../../src/lib/engine/repair.ts';
import { RestCapture, directionPoint } from '../../src/lib/engine/rest.ts';
import { Session, type SessionResult } from '../../src/lib/engine/session.ts';
import { HOLD_AT, TEST_MS, TapCapture, pace, prompts, summarize } from '../../src/lib/engine/taps.ts';
import { decode, encode, type Saved } from '../../src/lib/storage/share.ts';
import { browserName, setupChanges } from '../../src/lib/storage/setup.ts';
import { profiles, simulate, type Profile } from '../../src/lib/sim/simulate.ts';

const run = (p: Profile): SessionResult => {
  const stages = [{ kind: 'rest', stick: 0 } as const];
  const s = new Session(stages);
  simulate(p, stages).forEach((f) => s.feed(f));
  return s.result;
};

describe('what happens after a release', () => {
  it('sees a bounce to the other side, and keeps it apart from where the stick rests', () => {
    const rest = run(profiles.bouncy).sticks[0]!.rest!;
    expect(rest.verdict).toBe('healthy');
    expect(rest.traces).toHaveLength(8);
    for (let i = 0; i < 8; i++) {
      const b = bounce(rest.traces![i]!, directionPoint(i))!;
      expect(b.past).toBeGreaterThan(0.2);
      expect(b.past).toBeLessThan(0.3);
      expect(b.ms).toBeGreaterThan(20);
      expect(b.ms).toBeLessThan(90);
      expect(Math.abs(b.settled)).toBeLessThan(0.03);
    }
  });
  it('sees none on a stick that only rests off center', () => {
    const rest = run(profiles.offset).sticks[0]!.rest!;
    const all = rest.traces!.map((t, i) => bounce(t, directionPoint(i))!);
    expect(all.every((b) => b.ms === 0 && b.past < 0.05 && !b.sparse)).toBe(true);
  });
  it('admits it when there are too few readings to know', () => {
    const slow = run(profiles.healthy).sticks[0]!.rest!.traces![0]!.filter((_, i) => i % 5 === 0);
    expect(bounce(slow, directionPoint(0))!.sparse).toBe(true);
    expect(bounce([], directionPoint(0))).toBeNull();
  });
  it('repeats one direction and keeps the others', () => {
    const c = new RestCapture();
    const frames = simulate(profiles.healthy, [{ kind: 'rest', stick: 0 }]);
    for (const f of frames) {
      if (c.releases.length === 3 && c.phase === 'push') break;
      c.feed({ t: f.t, x: f.axes[0]!, y: f.axes[1]! });
    }
    c.redo();
    expect([c.releases.length, c.traces.length, c.target]).toEqual([2, 2, 2]);
  });
});

/** Plays presses, given as [down, up] in milliseconds, at 60 readings a second. */
const tap = (presses: [number, number][], skipAt = Infinity) => {
  const c = new TapCapture();
  for (let t = 0; t <= TEST_MS + 50; t += 1000 / 60) {
    if (t > skipAt && t < skipAt + 500) continue;
    c.feed(
      presses.some(([a, b]) => t >= a && t < b),
      5000 + t,
    );
  }
  return c;
};
const good = prompts.map((at): [number, number] => [at + 180, at + 300]);
const hold: [number, number] = [HOLD_AT + 200, HOLD_AT + pace.holdMs + 100];
const none = new Set<number>();

describe('ten taps and a hold', () => {
  it('sees every tap and a steady hold', () => {
    const r = tap([...good, hold]).result!;
    expect(r.seen).toEqual(Array(10).fill(1));
    expect(r.hold).toMatchObject({ started: true, breaks: 0 });
    expect(summarize(r, none)).toMatchObject({ tone: 'ok', title: '10 prompts, 10 presses observed' });
  });
  it('reports what was asked and what was seen, without calling it a fault', () => {
    const r = tap([...good.filter((_, i) => i !== 2 && i !== 6), hold]).result!;
    const s = summarize(r, none);
    expect(s).toMatchObject({ tone: 'warn', seen: 8, title: '10 prompts, 8 presses observed' });
    expect(s.advice).toContain('does not say what is wrong');
  });
  it('leaves out a prompt that the person missed', () => {
    const r = tap([...good.filter((_, i) => i !== 2), hold]).result!;
    expect(summarize(r, new Set([2]))).toMatchObject({ tone: 'ok', title: '9 prompts, 9 presses observed' });
  });
  it('counts a tap that registers twice, and a hold that breaks', () => {
    const at = prompts[4]!;
    const r = tap([...good, [at + 340, at + 400], [HOLD_AT, HOLD_AT + 1000], [HOLD_AT + 1060, HOLD_AT + 3100]]).result!;
    expect(r.seen[4]).toBe(2);
    expect(r.hold.breaks).toBe(1);
    expect(summarize(r, none).advice).toMatch(/One tap counted more than once\. The hold broke once\./);
  });
  it('does not call an early release of the hold a break', () =>
    expect(tap([...good, [HOLD_AT + 100, HOLD_AT + 1500]]).result!.hold.breaks).toBe(0));
  it('gives no result when the page was paused', () => {
    const c = tap([...good, hold], 4000);
    expect([c.interrupted, c.done, c.result]).toEqual([true, true, null]);
  });
});

describe('buttons asked for one at a time', () => {
  const idle = () => Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  const press = (c: ButtonCapture, i: number, t: number) => {
    const b = idle();
    b[i] = { pressed: true, value: 1 };
    c.feed(b, t);
    c.feed(idle(), t + 100);
  };
  it('counts only the one that was asked for, and lists the ones that never came', () => {
    const c = new ButtonCapture([5, 2, 0]);
    c.feed(idle(), 0);
    expect(c.target).toBe(5);
    press(c, 0, 100);
    expect(c.target).toBe(5);
    press(c, 5, 400);
    expect(c.target).toBe(2);
    c.giveUp();
    expect(c.target).toBe(0);
    press(c, 0, 800);
    expect(c.done).toBe(true);
    expect(c.waiting).toContain(2);
    expect(c.waiting).not.toContain(5);
  });
});

describe('questions in the repair finder', () => {
  const c: Case = {
    problem: 'offset',
    family: 'dualsense',
    warranty: 'unsure',
    done: 'nothing',
    skill: 'none',
    games: 'unsure',
  };
  it('looks at the game first when only one game shows it', () => {
    expect(route({ ...c, games: 'one', warranty: 'yes' })).toEqual({ action: 'settings', then: 'clean' });
    expect(route({ ...c, games: 'one', problem: 'unknown' }).action).toBe('test');
  });
  it('asks only what can change the answer', () => {
    // Every combination: a hidden question must not matter.
    const options = {
      games: ['several', 'one', 'unsure'],
      warranty: ['yes', 'no', 'unsure'],
      done: ['nothing', 'cleaned', 'replaced'],
      skill: ['none', 'solder'],
    } as const;
    for (const problem of ['healthy', 'offset', 'unstable', 'short', 'unclear', 'unknown'] as const)
      for (const family of ['dualsense', 'edge', 'joycon', 'xbox'] as const)
        for (const games of options.games)
          for (const warranty of options.warranty)
            for (const done of options.done)
              for (const skill of options.skill) {
                const one: Case = { problem, family, games, warranty, done, skill };
                const asked = relevant(one);
                for (const key of Object.keys(options) as (keyof typeof options)[])
                  if (!asked[key])
                    for (const other of options[key])
                      expect(route({ ...one, [key]: other }).action).toBe(route(one).action);
              }
  });
});

describe('a shared result', () => {
  const now = Date.UTC(2026, 11, 28, 10, 5);
  const full = new Session([{ kind: 'rest', stick: 0 }, { kind: 'range', stick: 0 }, { kind: 'buttons' }]);
  simulate(profiles.healthy, [{ kind: 'rest', stick: 0 }]).forEach((f) => full.feed(f));
  full.next();
  simulate(profiles.healthy, [{ kind: 'buttons' }])
    .filter((f) => !f.buttons[5]!.pressed)
    .forEach((f) => full.feed(f));
  full.next();
  const saved: Saved = {
    at: now,
    engine: '0.2',
    maker: 'Xbox',
    action: '',
    sticks: full.result.sticks,
    buttons: full.result.buttons!,
  };
  it('names what was skipped, so that it cannot pass as complete', () => {
    const [back] = decode(encode([saved]), now)!;
    expect(back!.sticks[0]!.range).toEqual({ measured: null, verdict: 'incomplete' });
    expect(back!.buttons!.waiting).toEqual([5]);
    expect(back!.buttons!.triggers.map((t) => t.index)).toEqual([6, 7]);
    expect(back!.buttons!.triggers[0]!.highest).toBeCloseTo(full.result.buttons!.triggers[0]!.highest, 2);
  });
  it('is refused when the button part was changed', () => {
    const text = encode([saved]);
    expect(decode(`${text}A`, now)).toBeNull();
    expect(decode(text.replace(/~b.{3}/, '~b___'), now)).toBeNull();
  });
});

describe('the setup of a test', () => {
  const a = { browser: 'Chrome 143', connection: 'USB', nickname: 'Blue one' };
  it('says what changed, and does not guess', () => {
    expect(setupChanges(a, a)).toEqual([]);
    expect(setupChanges(a, { ...a, connection: 'Bluetooth', browser: 'Edge 143' })).toHaveLength(2);
    expect(setupChanges(a, { ...a, connection: '' })).toEqual([]);
    expect(setupChanges(a, undefined)).toBeNull();
  });
  it('tells the main browsers apart', () => {
    const chrome = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
    expect(browserName(chrome)).toBe('Chrome 143');
    expect(browserName(`${chrome} Edg/143.0.0.0`)).toBe('Edge 143');
    expect(browserName('Mozilla/5.0 (X11; Linux) Gecko/20100101 Firefox/146.0')).toBe('Firefox 146');
    expect(browserName('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15')).toBe('Safari 26');
  });
});
