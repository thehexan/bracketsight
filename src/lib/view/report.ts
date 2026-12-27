/** Draws one saved result, or two side by side. Used under a test and on /report/. */
import { compareSessions, type Change, type Row as ChangeRow } from '../engine/compare.ts';
import { explain, type Finding } from '../engine/advice.ts';
import { TRIGGERS } from '../engine/buttons.ts';
import { buttonNames } from '../engine/names.ts';
import { suggestedDeadzone } from '../engine/rest.ts';
import { stickVerdict, type Verdict } from '../engine/verdict.ts';
import type { SessionResult, StickResult } from '../engine/session.ts';
import { thresholds as t } from '../engine/thresholds.ts';
import { format } from './dial.ts';
import { el, stickName, table, when, whenExactly, type Row } from './dom.ts';
import type { Entry } from '../storage/history.ts';
import { closeUp, closeUpReach, outline } from './plot.ts';
import type { Saved } from '../storage/share.ts';

export const verdictWords: Record<Verdict, string> = {
  healthy: 'looks healthy',
  offset: 'rests off center, steadily',
  unstable: 'does not settle',
  short: 'falls short of the edge',
  unclear: 'had one or two sudden jumps',
  incomplete: 'was not fully tested',
};
const changeWords: Record<Change, string> = { improved: 'Improved', same: 'No clear change', worse: 'Worse' };
const rowNames: Record<ChangeRow['key'], string> = {
  offset: 'Offset',
  scatter: 'Scatter',
  jitter: 'Jitter',
  spikes: 'Spikes',
  minReach: 'Shortest reach',
};
const value = (r: ChangeRow, v: number) =>
  r.key === 'spikes' ? String(v) : r.key === 'jitter' ? v.toFixed(3) : format(v);

const summary = (s: Saved) => s.sticks.map((k) => `${stickName(k.stick)} ${verdictWords[stickVerdict(k)]}`).join('. ');

function figure(title: string, svg: SVGElement | Element, note: string) {
  const f = el('figure', '', 'plot-figure');
  const c = el('figcaption');
  c.append(el('strong', title), el('span', note));
  f.append(svg, c);
  return f;
}
/** The drawings for one stick from one or two tests, at the same scale. */
function plots(items: { title: string; stick: StickResult }[]) {
  const row = el('div', '', 'plots');
  const rests = items.filter((i) => i.stick.rest?.points && i.stick.rest.measured);
  if (rests.length === items.length) {
    const reach = Math.max(...rests.map((i) => closeUpReach(i.stick.rest!.points!)));
    for (const i of rests)
      row.append(
        figure(
          i.title,
          closeUp(
            i.stick.rest!.points!,
            i.stick.rest!.measured!.rest,
            reach,
            `${i.title}, ${stickName(i.stick.stick).toLowerCase()}`,
          ),
          `${format(i.stick.rest!.measured!.offset)} from center. Center enlarged`,
        ),
      );
  }
  const ranges = items.filter((i) => i.stick.range?.sectors && i.stick.range.measured);
  if (ranges.length === items.length)
    for (const i of ranges)
      row.append(
        figure(
          i.title,
          outline(i.stick.range!.sectors!, `${i.title}, ${stickName(i.stick.stick).toLowerCase()}`),
          `Shortest reach ${format(i.stick.range!.measured!.minReach)}. Full range`,
        ),
      );
  return row.childElementCount ? row : null;
}
export const stickPlots = (s: StickResult) => plots([{ title: stickName(s.stick), stick: s }]);

const list = (names: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(names);

export function finding(f: Finding) {
  const d = el('div', '', `finding ${f.tone}`);
  d.append(el('h4', f.title), el('p', f.advice));
  return d;
}

/** The one number that matters most, very large. */
export function bigNumber(s: StickResult) {
  const m = s.rest?.measured;
  if (!m) return null;
  const p = el('p', '', 'num');
  p.append(el('strong', format(m.offset)), el('span', 'from center after you let go'));
  return p;
}

/** Every number measured for one stick, with what it means. */
export function measurementRows(s: StickResult): Row[] {
  const rows: Row[] = [];
  const rest = s.rest?.measured;
  const range = s.range?.measured;
  if (rest) {
    rows.push(
      ['Offset', format(rest.offset), rest.offset < t.offset ? 'Within limit' : 'High'],
      ['Scatter', format(rest.scatter), rest.scatter < t.scatter ? 'Within limit' : 'High'],
      ['Jitter', rest.jitter.toFixed(3), rest.jitter < t.jitter ? 'Within limit' : 'High'],
      [
        'Spikes',
        String(rest.spikes),
        rest.spikes === 0 ? 'None' : rest.spikes < t.spikeCount ? 'Repeat the test' : 'High',
      ],
    );
    const zone = suggestedDeadzone(rest);
    if (zone) rows.push(['Suggested deadzone', format(zone), 'The smallest likely to hide this. It is not a repair']);
  }
  if (range) {
    rows.push(
      ['Shortest reach', format(range.minReach), range.minReach < t.minReach ? 'Low' : 'Within limit'],
      ['Longest reach', format(range.maxReach), 'No limit set'],
      ['Difference from a circle', format(range.circularity), 'No limit set'],
    );
  }
  return rows;
}

export function buttonSection({ buttons, triggers, waiting }: NonNullable<SessionResult['buttons']>, names: string[]) {
  const box = el('section');
  const name = (i: number) => names[i] ?? `Button ${i + 1}`;
  const twice = buttons.filter((b) => b.doublePresses > 0).map((b) => name(b.index));
  box.append(
    el('h3', 'Buttons and triggers'),
    finding(
      waiting.length
        ? {
            tone: 'none',
            title: 'Not every button was seen',
            advice: `No full press from: ${list(waiting.map(name))}. If you did press one, try it again.`,
          }
        : { tone: 'ok', title: 'Every button was pressed and let go', advice: 'The browser saw each one.' },
    ),
  );
  if (twice.length)
    box.append(
      finding({
        tone: 'warn',
        title: 'Some buttons pressed twice, very quickly',
        advice: `${list(twice)}. This can be a worn contact or a fast tap, so test again.`,
      }),
    );
  const rows = triggers.map((x): Row => [
    name(x.index),
    `${format(x.rest)} to ${format(x.highest)}`,
    x.returns === null ? 'Not pressed' : x.returns ? 'Returns to rest' : 'Does not fully return',
  ]);
  if (rows.length && buttons.length > Math.max(...TRIGGERS)) box.append(table('Trigger travel', rows));
  return box;
}

/** One result in full: the drawings, the advice and every measurement. */
export function renderSession(root: HTMLElement, s: Saved & Pick<SessionResult, 'buttons'>) {
  for (const k of s.sticks) {
    const box = el('section', '', 'report-stick');
    const drawing = stickPlots(k);
    box.append(el('h3', `${stickName(k.stick)} ${verdictWords[stickVerdict(k)]}`));
    const number = bigNumber(k);
    if (number) box.append(number);
    if (drawing) box.append(drawing);
    box.append(...explain(k).map(finding), table('Measurements', measurementRows(k)));
    root.append(box);
  }
  if (s.buttons) {
    const box = buttonSection(s.buttons, buttonNames(s.maker));
    box.className = 'report-stick';
    root.append(box);
  }
}

/**
 * A name for each saved test. Two tests in one minute would otherwise look the
 * same in a menu, so those also show the seconds.
 */
export function testName(e: Entry, all: Entry[]): string {
  const shared = all.filter((o) => when(o.at) === when(e.at)).length > 1;
  return `${shared ? whenExactly(e.id) : when(e.at)}, ${e.maker}, ${summary(e).toLowerCase().replace('. ', ', ')}`;
}

function comparisonHeadline(all: { overall: Change }[]): string {
  if (!all.length) return 'These two tests did not measure the same stick';
  if (all.some((c) => c.overall === 'worse')) return 'A stick reads worse than before';
  if (all.some((c) => c.overall === 'improved'))
    return all.every((c) => c.overall === 'improved')
      ? 'It reads better than before'
      : 'One stick reads better than before';
  return 'No clear change';
}

export function renderComparison(root: HTMLElement, before: Saved, after: Saved) {
  if (before.engine !== after.engine) {
    root.append(
      el(
        'p',
        'These tests used different versions of the test, so their numbers cannot be compared fairly. Run the test again to compare.',
      ),
    );
    return;
  }
  const all = compareSessions(before.sticks, after.sticks);
  root.append(el('p', comparisonHeadline(all), 'compare-headline'));
  if (after.action) root.append(el('p', `Done in between: ${after.action.toLowerCase()}.`));
  for (const c of all) {
    const a = before.sticks.find((s) => s.stick === c.stick)!;
    const b = after.sticks.find((s) => s.stick === c.stick)!;
    const box = el('section', '', 'report-stick');
    box.append(el('h3', `${stickName(c.stick)}: ${changeWords[c.overall].toLowerCase()}`));
    const p = plots([
      { title: 'Before', stick: a },
      { title: 'After', stick: b },
    ]);
    if (p) box.append(p);
    box.append(
      table(
        when(before.at) === when(after.at)
          ? `Both tested ${when(after.at)}`
          : `Before: ${when(before.at)}. After: ${when(after.at)}`,
        c.rows.map((r) => [rowNames[r.key], value(r, r.before), value(r, r.after), changeWords[r.change]]),
        ['Measurement', 'Before', 'After', 'Change'],
      ),
    );
    root.append(box);
  }
  root.append(
    el(
      'p',
      'A change smaller than 0.01 counts as no clear change, because that is about one step of the stick.',
      'result-note',
    ),
  );
}
