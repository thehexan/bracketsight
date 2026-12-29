/** Everything offered once a real test is finished: save, compare, share, and the next step. */
import { guideFor } from '../lib/engine/names.ts';
import { worstStick } from '../lib/engine/verdict.ts';
import type { SessionResult } from '../lib/engine/session.ts';
import { button, el, link, table } from '../lib/view/dom.ts';
import { add, kept, list, update, type Entry } from '../lib/storage/history.ts';
import { renderComparison, sharedFields, testName } from '../lib/view/report.ts';
import { NICKNAME_LENGTH, browserName, connections, setupChanges, type Setup } from '../lib/storage/setup.ts';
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
  const box = el('div');
  const what = el('details', '', 'shared-fields');
  const inside = el('div');
  what.append(el('summary', 'What does the link show?'), inside);
  what.addEventListener('toggle', () => {
    if (!what.open) return;
    inside.replaceChildren(
      table('In the link', sharedFields(get())),
      el(
        'p',
        'It leaves out the controller’s full name, any name you gave it, your browser and your connection. The readings are inside the link itself, after the # sign. Browsers do not send that part to a server, so we never receive it.',
      ),
    );
  });
  box.append(what, row);
  return box;
}

export async function afterTest(root: HTMLElement, result: SessionResult, controller: string) {
  const worst = worstStick(result);
  if (worst && worst.verdict !== 'healthy' && worst.verdict !== 'incomplete') {
    const next = el('div', '', 'next-step');
    next.append(
      el('h3', 'Your next step'),
      el(
        'p',
        'Does it happen in more than one game? Answer that and a few questions about the controller to get one recommended action. Your result is already filled in.',
      ),
    );
    const ways = el('p', '', 'guide-tools');
    ways.append(link('Find the right fix', '/fix-stick-drift/', 'button primary'));
    const guide = guideFor(controller);
    if (guide) ways.append(link(guide.name, guide.path, 'button'));
    next.append(ways, el('p', 'Then test again after cleaning, on this page and in this browser.', 'result-note'));
    root.append(next);
  }
  if (!result.sticks.some((s) => s.rest?.measured || s.range?.measured)) return;
  const earlier = await list();
  const maker = makerOf(controller);
  const entry = await add({
    at: Math.floor(Date.now() / 60000) * 60000,
    engine: result.engine,
    maker,
    action: '',
    // The replay of each release is shown once and not kept.
    sticks: result.sticks.map((s) => {
      const copy = structuredClone(s);
      delete copy.rest?.traces;
      return copy;
    }),
    ...(result.buttons ? { buttons: structuredClone(result.buttons) } : {}),
    setup: { browser: browserName(navigator.userAgent), connection: '', nickname: '' },
  });
  const lasting = await kept();

  const box = el('section', '', 'proof');
  box.append(el('h3', 'Before and after'));
  const matches = earlier.filter((e) => e.engine === entry.engine && e.maker === maker);
  let chosen: Entry | undefined = matches[0];
  const view = el('div');
  const draw = () => {
    view.replaceChildren();
    if (chosen) renderComparison(view, chosen, entry, setupChanges(chosen.setup, entry.setup));
  };
  const fields = el('div', '', 'fields');
  const field = (text: string, options: [string, string][], value: string, onChange: (v: string) => void) => {
    const label = el('label', text);
    const s = el('select');
    for (const [v, t] of options) {
      const o = el('option', t);
      o.value = v;
      s.append(o);
    }
    s.value = value;
    s.addEventListener('change', () => onChange(s.value));
    label.append(s);
    fields.append(label);
  };
  const setup = (change: Partial<Setup>) => {
    entry.setup = { ...entry.setup!, ...change };
    draw();
    void update(entry.id, { setup: entry.setup });
  };
  field(
    'How is it connected?',
    connections.map((c) => [c, c || 'Not sure']),
    '',
    (connection) => setup({ connection }),
  );
  const nameLabel = el('label', 'Your name for it (optional)');
  const name = el('input');
  name.maxLength = NICKNAME_LENGTH;
  name.autocomplete = 'off';
  name.addEventListener('change', () => setup({ nickname: name.value.trim() }));
  nameLabel.append(name);
  fields.append(nameLabel);
  if (chosen) {
    field(
      'Compare with',
      [...matches.map((m): [string, string] => [String(m.id), testName(m, earlier)]), ['', 'Nothing']],
      String(chosen.id),
      (v) => {
        chosen = matches.find((m) => String(m.id) === v);
        draw();
      },
    );
    field(
      'What did you do in between?',
      actions.map((a) => [a, a || 'Nothing, or I would rather not say']),
      '',
      (v) => {
        entry.action = v;
        draw();
        void update(entry.id, { action: v });
      },
    );
    box.append(fields, view);
    draw();
  } else {
    box.append(
      el(
        'p',
        lasting
          ? 'This result is saved in this browser as your baseline. After you change a setting, clean the stick or have it repaired, run the same test here. The two appear side by side.'
          : 'Your browser is blocking storage, so this result lasts only until you close the page. You can still copy a link to it.',
      ),
    );
    box.append(fields);
  }
  const saved = el('p', '', 'proof-links');
  saved.append(link('Saved tests', '/report/', 'button'));
  box.append(
    shareRow(() => (chosen ? [chosen, entry] : [entry])),
    saved,
  );
  root.append(box);
}
