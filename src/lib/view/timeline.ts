import { HOLD_AT, TEST_MS, pace, prompts, type TapResult } from '../engine/taps.ts';
import { el } from './dom.ts';
import { make, round } from './svg.ts';

const W = 1000;
const x = (t: number) => round((t / TEST_MS) * W);

/** What was asked, above what the browser saw, on one time axis. */
export function timeline(r: TapResult, slips: ReadonlySet<number>) {
  const missing = r.seen.flatMap((n, i) => (n || slips.has(i) ? [] : [i + 1]));
  const svg = make('svg', {
    class: 'timeline',
    viewBox: `0 0 ${W} 150`,
    role: 'img',
    'aria-label': `Prompts and presses over time. ${missing.length ? `No press for ${missing.length > 1 ? 'taps' : 'tap'} ${missing.join(', ')}.` : 'Every prompt has a press.'}`,
  });
  svg.append(make('path', { class: 'ring edge', d: `M0 60H${W}M0 130H${W}` }));
  prompts.forEach((at, i) => {
    const kind = slips.has(i) ? 'slip' : r.seen[i] ? 'asked' : 'missed';
    svg.append(
      make('rect', { class: kind, x: x(at), y: 32, width: x(pace.lampMs), height: 28, rx: 5 }),
      make('text', { class: 'plot-label', x: x(at + pace.lampMs / 2), y: 24 }, String(i + 1)),
    );
  });
  svg.append(
    make('rect', { class: 'asked', x: x(HOLD_AT), y: 32, width: x(pace.holdMs), height: 28, rx: 5 }),
    make('text', { class: 'plot-label', x: x(HOLD_AT + pace.holdMs / 2), y: 24 }, 'Hold'),
    ...r.presses.map((p) =>
      make('rect', { class: 'seen', x: x(p.down), y: 102, width: Math.max(4, x(p.up - p.down)), height: 28, rx: 5 }),
    ),
  );
  const figure = el('figure', '', 'timeline-figure');
  const caption = el('figcaption');
  caption.append(el('span', 'Upper row: what was asked. Lower row: what the browser saw. A hollow mark had no press.'));
  figure.append(svg, caption);
  return figure;
}
