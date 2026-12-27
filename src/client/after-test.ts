/** Everything offered once a real test is finished: save, compare, share, and the next step. */
import { worstStick } from '../lib/engine/verdict.ts';
import type { SessionResult } from '../lib/engine/session.ts';
import { button, el, link } from '../lib/view/dom.ts';
import { add, kept, list, setAction, type Entry } from '../lib/storage/history.ts';
import { renderComparison, testName } from '../lib/view/report.ts';
import { actions, encode, makerOf, type Saved } from '../lib/storage/share.ts';

/** Copies a link, or shows it to copy by hand where the browser will not. */
export function shareRow(get: () => Saved[]) {
  const row = el('div', '', 'share');
  const note = el('p', '', 'share-note');
  note.setAttribute('aria-live', 'polite');
  const b = button('Copy a link to this result', async () => {
    const url = `${location.origin}/report/#${encode(get())}`;
    row.querySelector('input')?.remove();
    try {
      await navigator.clipboard.writeText(url);
      note.textContent = 'Link copied. Anyone who has it can see these readings.';
    } catch {
      const field = el('input');
      field.readOnly = true;
      field.value = url;
      field.setAttribute('aria-label', 'Link to this result');
      note.before(field);
      field.select();
      note.textContent = 'Your browser did not allow copying. Copy the link from the box.';
    }
  });
  row.append(b, note);
  return row;
}

export async function afterTest(root: HTMLElement, result: SessionResult, controller: string) {
  const worst = worstStick(result);
  if (worst && worst.verdict !== 'healthy' && worst.verdict !== 'incomplete') {
    const next = el('div', '', 'next-step');
    next.append(
      el('h3', 'Your next step'),
      el(
        'p',
        'Answer three questions about the controller to get one recommended action. Your result is already filled in.',
      ),
      link('Find the right fix', '/fix-stick-drift/', 'button primary'),
    );
    root.append(next);
  }
  const measured = result.sticks.filter((s) => s.rest?.measured || s.range?.measured);
  if (!measured.length) return;
  const earlier = await list();
  const maker = makerOf(controller);
  const entry = await add({
    at: Math.floor(Date.now() / 60000) * 60000,
    engine: result.engine,
    maker,
    action: '',
    sticks: structuredClone(measured),
    ...(result.buttons ? { buttons: structuredClone(result.buttons) } : {}),
  });
  const lasting = await kept();

  const box = el('section', '', 'proof');
  box.append(el('h3', 'Before and after'));
  const matches = earlier.filter((e) => e.engine === entry.engine && e.maker === maker);
  let chosen: Entry | undefined = matches[0];
  const view = el('div');
  const draw = () => {
    view.replaceChildren();
    if (chosen) renderComparison(view, chosen, entry);
  };
  if (chosen) {
    const fields = el('div', '', 'fields');
    const field = (text: string, options: [string, string][], onChange: (v: string) => void) => {
      const label = el('label', text);
      const s = el('select');
      for (const [v, t] of options) {
        const o = el('option', t);
        o.value = v;
        s.append(o);
      }
      s.addEventListener('change', () => onChange(s.value));
      label.append(s);
      fields.append(label);
    };
    field(
      'Compare with',
      [...matches.map((m): [string, string] => [String(m.id), testName(m, earlier)]), ['', 'Nothing']],
      (v) => {
        chosen = matches.find((m) => String(m.id) === v);
        draw();
      },
    );
    field(
      'What did you do in between?',
      actions.map((a) => [a, a || 'Nothing, or I would rather not say']),
      async (v) => {
        entry.action = v;
        draw();
        await setAction(entry.id, v);
      },
    );
    box.append(fields, view);
    draw();
  } else {
    box.append(
      el(
        'p',
        lasting
          ? 'This result is saved in this browser. After you clean or repair the controller, run the same test here and the two appear side by side.'
          : 'Your browser is blocking storage, so this result lasts only until you close the page. You can still copy a link to it.',
      ),
    );
  }
  const saved = el('p', '', 'result-note');
  saved.append(link('See or delete your saved tests', '/report/'), '.');
  box.append(
    shareRow(() => (chosen ? [chosen, entry] : [entry])),
    saved,
  );
  root.append(box);
}
