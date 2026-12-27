/** Offers the useful next step beside the example: save a first test, or repeat the last one. */
import { list } from '../lib/storage/history.ts';
import { link, when } from '../lib/view/dom.ts';

const box = document.querySelector<HTMLElement>('[data-baseline]');
if (box)
  void list().then(([last]) => {
    if (!last) return;
    const again = last.buttons ? '#tool-heading' : '/stick-drift-test/';
    box.replaceChildren(
      link('Repeat your test', again, 'button primary'),
      link('Saved tests', '/report/', 'button'),
      `Your last test: ${when(last.at)}.`,
    );
  });
