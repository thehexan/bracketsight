/**
 * A result small enough to live in a link, after the #. Browsers do not send
 * that part to a server.
 *
 * Everything read back is treated as hostile: the text must match one exact
 * shape, every number must be in range, and verdicts are worked out again from
 * the measurements, so a link cannot claim a result its own numbers contradict.
 * It never holds the controller's name, serial number or address.
 */
import { judgeRange, type RangeMeasurement } from '../engine/range.ts';
import { judgeRest, type RestMeasurement } from '../engine/rest.ts';
import { TRIGGERS } from '../engine/buttons.ts';
import type { SessionResult, StickResult } from '../engine/session.ts';
import type { Point } from '../engine/types.ts';
import { capture } from '../engine/thresholds.ts';

const makers = ['PlayStation', 'Xbox', 'Nintendo', 'Other'] as const;
export type Maker = (typeof makers)[number];
export type Saved = {
  /** Milliseconds since 1970, to the minute. */
  at: number;
  engine: string;
  maker: Maker;
  action: string;
  sticks: StickResult[];
  buttons?: NonNullable<SessionResult['buttons']>;
};
/** What may have been done between two tests. A code goes in the link, never free text. */
export const actions = ['', 'Cleaned', 'Stick replaced', 'Calibrated', 'Something else'] as const;

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const put = (n: number, width: number) => {
  let v = Math.max(0, Math.min(64 ** width - 1, Math.round(n)));
  let out = '';
  for (let i = 0; i < width; i++) {
    out = DIGITS[v % 64] + out;
    v = Math.floor(v / 64);
  }
  return out;
};
const take = (s: string) => [...s].reduce((n, c) => n * 64 + DIGITS.indexOf(c), 0);
/** Positions from -1.2 to 1.2 in two characters: steps of about 0.0006. */
const pos = (v: number) => put(((v + 1.2) / 2.4) * 4095, 2);
const unpos = (s: string) => (take(s) / 4095) * 2.4 - 1.2;
/** Sizes from 0 to 1.5 in two characters. */
const size = (v: number) => put((v / 1.5) * 4095, 2);
const unsize = (s: string) => (take(s) / 4095) * 1.5;

const REST = 2 + 2 + 2 + 2 + 2 + 1 + capture.directions * 4 + 4;
const RANGE = 6 + capture.sectors;

function packStick(s: StickResult): string {
  const a = s.rest?.measured;
  const p = s.rest?.points;
  const b = s.range?.measured;
  const r = s.range?.sectors;
  let out = String(s.stick);
  // A capital letter marks a check that was part of the test and has no result.
  if (s.rest && !a) out += 'R';
  if (a && p?.length === capture.directions)
    out += `r${size(a.offset)}${size(a.scatter)}${size(a.restMax)}${put(a.jitter * 1e4, 2)}00${put(Math.min(a.spikes, 63), 1)}${pos(a.rest.x)}${pos(a.rest.y)}${p.map((q) => pos(q.x) + pos(q.y)).join('')}`;
  if (s.range && !b) out += 'G';
  if (b && r?.length === capture.sectors)
    out += `g${size(b.minReach)}${size(b.maxReach)}${size(b.circularity)}${r.map((v) => put((v / 1.5) * 63, 1)).join('')}`;
  return out;
}
const bits = (list: number[]) =>
  put(
    list.filter((i) => i < 16).reduce((n, i) => n + 2 ** i, 0),
    3,
  );
const has = (mask: number, i: number) => Math.floor(mask / 2 ** i) % 2 === 1;
/** Which buttons were not seen, which counted twice, how many there are, and how far the triggers moved. */
function packButtons({ buttons, triggers, waiting }: NonNullable<Saved['buttons']>): string {
  const twice = buttons.filter((b) => b.doublePresses > 0).map((b) => b.index);
  const travel = TRIGGERS.map((i) => triggers.find((t) => t.index === i)).flatMap((t) =>
    t ? [size(t.rest) + size(t.highest) + (t.returns === null ? 'n' : t.returns ? 'y' : 'x')] : [],
  );
  return `b${bits(waiting)}${bits(twice)}${put(buttons.length, 1)}${travel.join('')}`;
}
export function encode(sessions: Saved[]): string {
  return [
    '2',
    ...sessions
      .slice(0, 2)
      .map((s) =>
        [
          put(s.at / 60000, 5),
          s.engine.replace(/[^0-9.]/g, ''),
          makers.indexOf(s.maker),
          Math.max(0, actions.indexOf(s.action as '')),
          ...s.sticks.slice(0, 2).map(packStick),
          ...(s.buttons ? [packButtons(s.buttons)] : []),
        ].join('~'),
      ),
  ].join('!');
}

const cut = (s: string, widths: number[]) => {
  let i = 0;
  return widths.map((w) => s.slice(i, (i += w)));
};
function readStick(text: string): StickResult | null {
  const m = new RegExp(`^([01])(?:r([\\w-]{${REST}})|(R))?(?:g([\\w-]{${RANGE}})|(G))?$`).exec(text);
  if (!m || text.length < 2) return null;
  const out: StickResult = { stick: Number(m[1]) as 0 | 1 };
  if (m[3]) out.rest = { measured: null, verdict: 'incomplete' };
  if (m[5]) out.range = { measured: null, verdict: 'incomplete' };
  if (m[2]) {
    const [offset, scatter, restMax, jitter, , spikes, x, y, ...rest] = cut(m[2], [
      2,
      2,
      2,
      2,
      2,
      1,
      2,
      2,
      ...Array(capture.directions * 2).fill(2),
    ]) as [string, string, string, string, string, string, string, string, ...string[]];
    const points: Point[] = Array.from({ length: capture.directions }, (_, i) => ({
      x: unpos(rest[i * 2]!),
      y: unpos(rest[i * 2 + 1]!),
    }));
    const measured: RestMeasurement = {
      offset: unsize(offset),
      scatter: unsize(scatter),
      restMax: unsize(restMax),
      jitter: take(jitter) / 1e4,
      spikes: take(spikes),
      rest: { x: unpos(x), y: unpos(y) },
    };
    // The headline numbers have to agree with the plotted points, or the link was edited.
    if (Math.abs(Math.hypot(measured.rest.x, measured.rest.y) - measured.offset) > 0.01) return null;
    if (Math.abs(Math.max(...points.map((p) => Math.hypot(p.x, p.y))) - measured.restMax) > 0.01) return null;
    out.rest = { measured, points, verdict: judgeRest(measured) };
  }
  if (m[4]) {
    const [min, max, circ, sectors] = cut(m[4], [2, 2, 2, capture.sectors]) as [string, string, string, string];
    const radii = [...sectors].map((c) => (take(c) / 63) * 1.5);
    const reached = radii.filter((r) => r > 0);
    const measured: RangeMeasurement = {
      coverage: reached.length / capture.sectors,
      minReach: unsize(min),
      maxReach: unsize(max),
      circularity: unsize(circ),
    };
    if (
      !reached.length ||
      Math.abs(Math.min(...reached) - measured.minReach) > 0.03 ||
      Math.abs(Math.max(...reached) - measured.maxReach) > 0.03
    )
      return null;
    out.range = { measured, sectors: radii, verdict: judgeRange(measured) };
  }
  return out;
}

function readButtons(text: string): Saved['buttons'] | null {
  const m = /^b([\w-]{3})([\w-]{3})([\w-])((?:[\w-]{4}[nyx]){0,2})$/.exec(text);
  if (!m) return null;
  const [missing, twice, count] = [take(m[1]!), take(m[2]!), take(m[3]!)];
  if (missing >= 2 ** 16 || twice >= 2 ** 16 || count < 1 || count > 32) return null;
  const buttons = Array.from({ length: count }, (_, index) => {
    const seen = index < 16 && !has(missing, index);
    return { index, pressed: seen, released: seen, doublePresses: index < 16 && has(twice, index) ? 1 : 0 };
  });
  const triggers = (m[4]!.match(/.{5}/g) ?? []).map((t, i) => ({
    index: TRIGGERS[i]!,
    rest: unsize(t.slice(0, 2)),
    highest: unsize(t.slice(2, 4)),
    returns: t[4] === 'n' ? null : t[4] === 'y',
  }));
  const waiting = buttons.filter((b) => b.index < 16 && !b.pressed).map((b) => b.index);
  return { buttons, triggers, waiting };
}

/** Null for anything that is not exactly one or two results written by `encode`. */
export function decode(text: string, now = Date.now()): Saved[] | null {
  if (text.length > 1200) return null;
  const [version, ...parts] = text.split('!');
  if (version !== '2' || parts.length < 1 || parts.length > 2) return null;
  const out: Saved[] = [];
  for (const part of parts) {
    const [when, engine, maker, action, ...rest] = part.split('~');
    const last = rest.at(-1)?.startsWith('b') ? rest.pop()! : null;
    if (
      !/^[\w-]{5}$/.test(when ?? '') ||
      !/^\d{1,2}\.\d{1,2}$/.test(engine ?? '') ||
      !/^[0-3]$/.test(maker ?? '') ||
      !/^[0-4]$/.test(action ?? '')
    )
      return null;
    const at = take(when!) * 60000;
    // Before the site existed, or in the future, is not a real test.
    if (at < Date.UTC(2026, 11, 1) || at > now + 864e5) return null;
    const read = rest.map(readStick);
    const buttons = last === null ? undefined : readButtons(last);
    if (
      buttons === null ||
      !read.length ||
      read.length > 2 ||
      read.some((s) => !s) ||
      (read[1] && read[0]!.stick === read[1].stick)
    )
      return null;
    out.push({
      at,
      engine: engine!,
      maker: makers[Number(maker)]!,
      action: actions[Number(action)]!,
      sticks: read as StickResult[],
      ...(buttons ? { buttons } : {}),
    });
  }
  return out;
}

/** Only the maker is kept. The full name can identify a device and is not needed. */
export function makerOf(id: string): Maker {
  if (/054c|dualsense|dualshock|playstation/i.test(id)) return 'PlayStation';
  if (/045e|xbox|xinput/i.test(id)) return 'Xbox';
  if (/057e|joy-con|nintendo|switch/i.test(id)) return 'Nintendo';
  return 'Other';
}
