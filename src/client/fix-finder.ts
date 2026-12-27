import { sources } from '../data/sources.ts';
import {
  compareCosts,
  relevant,
  route,
  type Case,
  type Costs,
  type Family,
  type Problem,
} from '../lib/engine/repair.ts';
import { worstStick } from '../lib/engine/verdict.ts';
import { button, el, link, stickName, table, when } from '../lib/view/dom.ts';
import { list } from '../lib/storage/history.ts';
import { price } from '../lib/engine/price.ts';
import { advise } from '../lib/view/repair-text.ts';
import { verdictWords } from '../lib/view/report.ts';

const costNames: Record<keyof Costs, string> = {
  clean: 'Clean it yourself',
  part: 'Replace the stick yourself',
  shop: 'Pay for a repair',
  replacement: 'Buy a new controller',
};

function mount(form: HTMLFormElement) {
  const out = document.querySelector<HTMLElement>('[data-route]')!;
  const from = document.querySelector<HTMLElement>('[data-from]')!;
  const costs = document.querySelector<HTMLFormElement>('[data-costs]')!;
  const costOut = document.querySelector<HTMLElement>('[data-cost-result]')!;
  const value = (name: string) => String(new FormData(form).get(name) ?? '');

  function draw() {
    const c = {
      problem: value('problem'),
      family: value('family'),
      warranty: value('warranty'),
      done: value('done'),
      skill: value('skill'),
      games: value('games'),
    } as Case;
    for (const [name, on] of Object.entries(relevant(c)))
      form.querySelector<HTMLElement>(`[data-ask="${name}"]`)!.hidden = !on;
    const r = route(c);
    const a = advise(r.action, c);
    out.replaceChildren(el('p', 'Do this next', 'route-label'), el('h2', a.title), el('p', a.why));
    const ol = el('ol');
    ol.append(...a.steps.map((s) => el('li', s)));
    out.append(ol);
    if (r.action === 'test') out.append(link('Start the stick drift test', '/stick-drift-test/', 'button primary'));
    if (r.then)
      out.append(
        el(
          'p',
          `If that does not solve it: ${advise(r.then, { ...c, warranty: r.then === 'warranty' ? 'unsure' : c.warranty }).title.toLowerCase()}.`,
          'route-then',
        ),
      );
    if (a.sources.length) {
      const p = el('p', 'Based on: ', 'route-sources');
      a.sources.forEach((k, i) => {
        if (i) p.append(', ');
        p.append(link(sources[k].name, sources[k].url));
      });
      p.append('.');
      out.append(p);
    }
  }
  function drawCosts() {
    const data = new FormData(costs);
    const c = Object.fromEntries(
      (Object.keys(costNames) as (keyof Costs)[]).map((k) => [k, price(String(data.get(k) ?? ''))]),
    ) as Costs;
    let wrong = false;
    for (const input of costs.querySelectorAll('input')) {
      const bad = input.value.trim() !== '' && price(input.value) === null;
      input.setAttribute('aria-invalid', String(bad));
      wrong ||= bad;
    }
    const rows = compareCosts(c);
    costOut.replaceChildren();
    if (wrong)
      costOut.append(
        el('p', 'The marked box is not a price, so it is left out. Use a number such as 45 or 45.50.', 'cost-wrong'),
      );
    if (rows.length < 2) {
      costOut.append(el('p', 'Enter at least two prices to compare them.'));
      return;
    }
    const best = rows[0]!;
    costOut.append(
      el('p', `${costNames[best.key]} is the cheapest of these.`, 'compare-headline'),
      table(
        'From lowest to highest',
        rows.map((r) => [
          costNames[r.key],
          r.cost.toFixed(2),
          r.ofNew === null ? '' : `${Math.round(r.ofNew * 100)}% of a new one`,
        ]),
        ['Option', 'Price', 'Compared with new'],
      ),
      el(
        'p',
        'The lowest price is not always the best choice. Cleaning may only help for a while, and a shop repair should come with a guarantee.',
        'result-note',
      ),
    );
  }
  form.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).getAttribute('name') === 'problem') from.hidden = true;
    draw();
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  costs.addEventListener('input', drawCosts);
  costs.addEventListener('submit', (e) => e.preventDefault());
  // A guide links here with its controller in the fragment, such as #xbox.
  const family = form.querySelector<HTMLSelectElement>('[name=family]')!;
  const asked = [...family.options].find((o) => o.value === location.hash.slice(1));
  if (asked) asked.selected = true;
  draw();
  drawCosts();

  void list().then(([last]) => {
    const worst = last && worstStick({ engine: last.engine, sticks: last.sticks });
    if (!last || !worst || worst.verdict === 'incomplete') return;
    form.querySelector<HTMLSelectElement>('[name=problem]')!.value = worst.verdict satisfies Problem;
    const guess: Partial<Record<typeof last.maker, Family>> = {
      PlayStation: 'dualsense',
      Xbox: 'xbox',
      Nintendo: 'joycon',
    };
    if (!asked) family.value = guess[last.maker] ?? 'other';
    from.replaceChildren(
      `From your test on ${when(last.at)}: ${last.maker === 'Other' ? 'controller' : `${last.maker} controller`}, ${stickName(worst.stick).toLowerCase()} ${verdictWords[worst.verdict]}. `,
      link('See the readings', '/report/'),
      ' ',
      button('Change', () => form.querySelector<HTMLSelectElement>('[name=problem]')!.focus(), 'plain'),
    );
    from.hidden = false;
    draw();
  });
}
document.querySelectorAll<HTMLFormElement>('[data-finder]').forEach(mount);
