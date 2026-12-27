import { explain } from '../engine/advice.ts';
import type { SessionResult } from '../engine/session.ts';
import { format } from './dial.ts';
import { el, link, stickName, table, type Row } from './dom.ts';
import { suggestedDeadzone } from '../engine/rest.ts';
import { releaseReplay } from './replay.ts';
import { bigNumber, buttonSection, checks, finding, measurementRows, stickPlots } from './report.ts';

export function headline(r: SessionResult): string {
  if (r.quick) {
    if (!r.quick.length) return 'The quick check was not finished';
    const seen = r.quick.filter((q) => q.seen);
    if (seen.length)
      return seen.length > 1
        ? 'Offset seen on both sticks'
        : `Offset seen on the ${stickName(seen[0]!.stick).toLowerCase()}`;
    return r.quick.every((q) => q.steady)
      ? 'No offset seen in this position'
      : 'No offset seen, but the reading is not steady';
  }
  const tones = r.sticks.flatMap((s) => explain(s).map((f) => f.tone));
  if (tones.includes('fault')) return 'A stick does not settle in one place';
  if (tones.includes('warn')) return 'A stick needs a closer look';
  if (tones.includes('none') || !tones.length) return 'The test is incomplete';
  return r.sticks.length > 1 ? 'Both sticks settle near the center' : 'This stick settles near the center';
}

export function renderResults(root: HTMLElement, r: SessionResult, names: string[], simulated: boolean) {
  root.replaceChildren();
  root.append(el('h2', simulated ? `Simulated example: ${headline(r).toLowerCase()}` : headline(r)));
  const limit = el(
    'p',
    simulated
      ? 'These readings come from a simulated controller, not from yours. '
      : 'This shows the input that your browser received. It cannot identify a damaged part by itself. ',
    'result-limit',
  );
  limit.append(link('How we test', '/how-we-test/'), '.');
  root.append(limit);
  if (r.sticks.length || r.buttons) root.append(checks(r));
  const grid = el('div', '', 'result-grid');
  if (r.quick?.length) {
    const box = el('section');
    box.append(
      finding(
        r.quick.some((q) => q.seen || !q.steady)
          ? {
              tone: 'warn',
              title: 'Run the full test next',
              advice: 'It checks eight directions, which shows whether the stick always stops in the same place.',
            }
          : {
              tone: 'none',
              title: 'This checks one position only',
              advice: 'Drift often shows only after pushing in certain directions. The full test checks eight of them.',
            },
        'h3',
      ),
    );
    box.append(
      table(
        'Quick check',
        r.quick.flatMap((q): Row[] => [
          [`${stickName(q.stick)}, offset`, format(q.offset), q.seen ? 'High' : 'Within limit'],
          [`${stickName(q.stick)}, jitter`, format(q.jitter), q.steady ? 'Within limit' : 'High'],
        ]),
      ),
    );
    grid.append(box);
  }
  for (const s of r.sticks) {
    const box = el('section');
    const text = el('div');
    const data = el('div', '', 'result-data');
    const number = bigNumber(s);
    const plot = stickPlots(s);
    const rows = measurementRows(s);
    text.append(el('h3', stickName(s.stick)));
    if (number) text.append(number);
    text.append(...explain(s).map((f) => finding(f)));
    if (plot) data.append(plot);
    if (rows.length) data.append(table('Measurements', rows));
    if (s.rest?.traces && s.rest.measured)
      data.append(releaseReplay(s.rest.traces, stickName(s.stick), suggestedDeadzone(s.rest.measured)));
    box.append(text);
    if (data.childElementCount) box.append(data);
    grid.append(box);
  }
  if (r.buttons) grid.append(buttonSection(r.buttons, names));
  root.append(grid);
}
