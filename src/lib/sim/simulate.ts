import { capture } from '../engine/thresholds.ts';
import { directionPoint } from '../engine/rest.ts';
import type { Frame, Point, Stage } from '../engine/types.ts';

/** Invented controllers for tests and the on-screen example. None is a recording. */
export type Profile = {
  rest: Point;
  /** How far apart the rest points land after each release. */
  spread?: number;
  /** Size of the random movement while at rest. */
  noise?: number;
  /** How far the stick swings past the center after each release. */
  snap?: number;
  /** Sudden single-frame jumps in the whole rest test. */
  spikes?: number;
  /** How far the edge falls short, evenly and in one direction. */
  uneven?: number;
  dent?: number;
  /** The highest value of the right trigger. */
  trigger?: number;
  /** A button that never comes back up. */
  stuck?: number;
};
export const profiles = {
  healthy: { rest: { x: 0.01, y: -0.01 }, noise: 0.003, uneven: 0.01 },
  offset: { rest: { x: 0.075, y: -0.05 }, noise: 0.003, uneven: 0.02 },
  unstable: { rest: { x: 0.04, y: 0.05 }, noise: 0.01, spread: 0.05, uneven: 0.02 },
  spiky: { rest: { x: 0.01, y: 0 }, noise: 0.002, spikes: 6, uneven: 0.02 },
  jumpy: { rest: { x: 0.01, y: 0 }, noise: 0.002, spikes: 1, uneven: 0.02 },
  bouncy: { rest: { x: 0.01, y: 0 }, noise: 0.003, snap: 0.25, uneven: 0.02 },
  short: { rest: { x: 0.01, y: 0.01 }, noise: 0.003, uneven: 0.02, dent: 0.2 },
  strong: { rest: { x: 0.36, y: -0.27 }, noise: 0.003, uneven: 0.02 },
  sticky: { rest: { x: 0.01, y: -0.01 }, noise: 0.003, uneven: 0.01, stuck: 5 },
  weakTrigger: { rest: { x: 0.01, y: -0.01 }, noise: 0.003, uneven: 0.01, trigger: 0.8 },
} as const satisfies Record<string, Profile>;

const STEP = 1 / 127.5;
const round = (v: number) => Math.max(-1, Math.min(1, Math.round(v / STEP) * STEP));

export function simulate(p: Profile, stages: Stage[], hz = 60, seed = 7): Frame[] {
  let s = seed;
  const random = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32 - 0.5;
  };
  const frames: Frame[] = [];
  const idle = () => Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  let stick = 0;
  const add = (q: Point, buttons = idle()) => {
    const axes = [p.rest.x, p.rest.y, p.rest.x, p.rest.y].map(round);
    axes[stick * 2] = round(q.x);
    axes[stick * 2 + 1] = round(q.y);
    frames.push({ t: (frames.length * 1000) / hz, axes, buttons });
  };
  const each = (ms: number, f: (k: number) => void) => {
    const n = Math.round((ms * hz) / 1000);
    for (let i = 0; i < n; i++) f((i + 1) / n);
  };
  const mix = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const edge = (a: number): Point => {
    const near = Math.max(0, Math.cos(a - 0.6));
    const r = 1 - (p.uneven ?? 0) * (1 + Math.sin(a * 3)) - (p.dent ?? 0) * near ** 6;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  };
  for (const stage of stages) {
    if (stage.kind === 'buttons') {
      each(200, () => add(p.rest));
      const down = (last: number) => {
        const b = idle();
        if (p.stuck !== undefined && last >= p.stuck) b[p.stuck] = { pressed: true, value: 1 };
        return b;
      };
      for (let i = 0; i < 16; i++) {
        each(120, (k) => {
          const b = down(i);
          const pull = Math.min(1, 1.3 * Math.sin(k * Math.PI)) * (i === 7 ? (p.trigger ?? 1) : 1);
          b[i] = { pressed: true, value: i === 6 || i === 7 ? pull : 1 };
          add(p.rest, b);
        });
        each(90, () => add(p.rest, down(i)));
      }
      continue;
    }
    if (stage.kind === 'quick') {
      each(capture.quickMs + 700, () =>
        add({ x: p.rest.x + random() * 2 * (p.noise ?? 0), y: p.rest.y + random() * 2 * (p.noise ?? 0) }),
      );
      continue;
    }
    stick = stage.stick;
    if (stage.kind === 'rest') {
      for (let d = 0; d < capture.directions; d++) {
        const out = directionPoint(d);
        const home = {
          x: p.rest.x + (p.spread ?? 0) * Math.cos(d * 2.4),
          y: p.rest.y + (p.spread ?? 0) * Math.sin(d * 2.4),
        };
        each(150, () => add(p.rest));
        each(200, (k) => add(mix(p.rest, out, k)));
        each(150, () => add(out));
        each(100, (k) => add(mix(out, home, k)));
        if (p.snap) each(70, (k) => add(mix(home, { x: -out.x, y: -out.y }, p.snap! * Math.sin(k * Math.PI))));
        const jumps = Math.floor(((d + 1) * (p.spikes ?? 0)) / 8) - Math.floor((d * (p.spikes ?? 0)) / 8);
        each(1100, (k) => {
          const jump = jumps && k > 0.6 && k < 0.6 + 1.5 / ((1100 * hz) / 1000) ? 0.2 : 0;
          add({ x: home.x + random() * 2 * (p.noise ?? 0) + jump, y: home.y + random() * 2 * (p.noise ?? 0) });
        });
      }
    } else {
      each(200, (k) => add(mix(p.rest, edge(0), k)));
      each(3900, (k) => add(edge(k * Math.PI * 4.3)));
      each(3900, (k) => add(edge((1 - k) * Math.PI * 4.3)));
      each(300, (k) => add(mix(edge(0), p.rest, k)));
    }
  }
  return frames;
}
