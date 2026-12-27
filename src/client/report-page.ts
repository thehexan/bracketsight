import { shareRow } from './after-test.ts';
import { button, el, link, when } from '../lib/view/dom.ts';
import { clear, kept, list, type Entry } from '../lib/storage/history.ts';
import { renderComparison, renderSession, testName } from '../lib/view/report.ts';
import { setupChanges } from '../lib/storage/setup.ts';
import { decode } from '../lib/storage/share.ts';

const title = document.querySelector<HTMLElement>('[data-report-title]')!;
const lead = document.querySelector<HTMLElement>('[data-report-lead]')!;
const body = document.querySelector<HTMLElement>('[data-report-body]')!;
const print = () => button('Print', () => window.print());
/** Set before the text, so a slower answer from an earlier view cannot replace a newer one. */
let view = 0;

function shared(text: string) {
  const s = decode(text);
  body.replaceChildren();
  if (!s) {
    title.textContent = 'This link is damaged';
    lead.textContent = 'Part of it may have been cut off or changed. Ask for the link again, or run your own test.';
    body.append(link('Test a controller', '/', 'button primary'));
    return;
  }
  const last = s.at(-1)!;
  title.textContent = s.length > 1 ? 'Before and after report' : 'Test result';
  lead.textContent = `${last.maker === 'Other' ? 'Controller' : `${last.maker} controller`}, tested ${when(last.at)}.`;
  body.append(
    el(
      'p',
      'Sent by the person who ran the test, and not independently verified. A result cannot prove which controller was tested, who owns it or how long it will last.',
      'self-reported',
    ),
  );
  body.append(el('h2', s.length > 1 ? 'What changed' : 'What the test measured'));
  if (s.length > 1) renderComparison(body, s[0]!, last, null);
  else renderSession(body, last);
  const row = el('div', '', 'report-actions');
  // The same checks, so that the person who receives the link can repeat them on the controller in hand.
  const same = last.buttons ? '/used-controller-test/' : '/stick-drift-test/';
  row.append(link('Run the same test yourself', same, 'button primary'), print());
  body.append(row);
}

async function saved() {
  const mine = ++view;
  const all = await list();
  const lasting = await kept();
  if (mine !== view) return;
  title.textContent = 'Saved tests';
  lead.textContent = lasting
    ? 'Results from this browser. They are stored on this device and are not sent to us.'
    : 'Your browser is blocking storage, so results are kept only until you close the page.';
  body.replaceChildren();
  if (!all.length) {
    body.append(
      el('p', 'There are no saved tests yet. Finish a full test and it will appear here.'),
      link('Start the stick drift test', '/stick-drift-test/', 'button primary'),
    );
    return;
  }
  const fields = el('div', '', 'fields');
  const out = el('div');
  const pick = (text: string, extra?: string) => {
    const label = el('label', text);
    const s = el('select');
    if (extra) {
      const o = el('option', extra);
      o.value = '';
      s.append(o);
    }
    for (const e of all) {
      const o = el('option', testName(e, all));
      o.value = String(e.id);
      s.append(o);
    }
    label.append(s);
    fields.append(label);
    return s;
  };
  const show = pick('Show');
  const against = pick('Compare with an earlier test', 'Nothing');
  const get = (s: HTMLSelectElement): Entry | undefined => all.find((e) => String(e.id) === s.value);
  const pair = () => {
    const a = get(show)!;
    const b = get(against);
    return b && b.id !== a.id
      ? ([a, b].sort((x, y) => x.at - y.at || x.id - y.id) as [Entry, Entry])
      : ([a] as [Entry]);
  };
  const draw = () => {
    const p = pair();
    out.replaceChildren(el('h2', p.length > 1 ? 'Before and after' : `Tested ${when(p[0].at)}`));
    if (p.length > 1) renderComparison(out, p[0], p[1]!, setupChanges(p[0].setup, p[1]!.setup));
    else renderSession(out, p[0]);
  };
  show.addEventListener('change', draw);
  against.addEventListener('change', draw);
  const tools = el('div', '', 'report-actions');
  let sure = false;
  const wipe = button('Delete my data', async () => {
    if (!sure) {
      sure = true;
      wipe.textContent = `Delete all ${all.length === 1 ? 'of it' : `${all.length} tests`}. This cannot be undone`;
      return;
    }
    await clear();
    await saved();
    lead.textContent = 'Your saved tests were deleted from this browser.';
  });
  tools.append(print(), wipe);
  body.append(
    fields,
    out,
    shareRow(() => pair()),
    tools,
  );
  draw();
}

const load = () => {
  const text = location.hash.slice(1);
  view++;
  if (text) shared(text);
  else void saved();
};
addEventListener('hashchange', load);
load();
