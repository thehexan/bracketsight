export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
};
export const link = (text: string, href: string, className = '') => {
  const a = el('a', text, className);
  a.href = href;
  return a;
};
export const button = (text: string, onClick: () => void, className = '') => {
  const b = el('button', text, className);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};
export type Row = [label: string, ...cells: string[]];
export function table(caption: string, rows: Row[], head: string[] = []) {
  const wrap = el('div', '', 'table');
  const tb = el('table');
  const body = el('tbody');
  tb.append(el('caption', caption));
  if (head.length) {
    const tr = el('tr');
    for (const h of head) {
      const th = el('th', h);
      th.scope = 'col';
      tr.append(th);
    }
    const thead = el('thead');
    thead.append(tr);
    tb.append(thead);
  }
  for (const [a, ...cells] of rows) {
    const tr = el('tr');
    const th = el('th', a);
    th.scope = 'row';
    tr.append(th, ...cells.map((c) => el('td', c)));
    body.append(tr);
  }
  tb.append(body);
  wrap.append(tb);
  return wrap;
}
export const stickName = (i: number) => (i ? 'Right stick' : 'Left stick');
const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
export const when = (t: number) => dates.format(new Date(t));
const seconds = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium' });
export const whenExactly = (t: number) => seconds.format(new Date(t));
/** Writes only when the text is different, so screen readers are not told the same thing twice. */
export const setText = (e: Element, text: string) => {
  if (e.textContent !== text) e.textContent = text;
};
/** For a button that changes its meaning. The second half of a double-click must not press the new one. */
export function onPress(b: HTMLButtonElement, run: () => void) {
  let label = '';
  b.addEventListener('click', (e) => {
    if (e.detail > 1 && b.textContent !== label) return;
    label = b.textContent ?? '';
    run();
  });
}
