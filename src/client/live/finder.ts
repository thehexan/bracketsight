/** Helps to find a controller that the browser does not show, and to choose one when it shows several. */
import { el, button, setText } from '../../lib/view/dom.ts';

/** The browser's name for a controller, without the numbers that follow it. */
export const shortName = (id: string) =>
  id
    .replace(/\s*\((?:.*?(?:vendor|standard gamepad).*)\)\s*$/i, '')
    .replace(/^[\da-f]{1,4}-[\da-f]{1,4}-/i, '')
    .trim() || 'Controller';

const present = (pads: readonly (Gamepad | null)[]) => pads.filter((g): g is Gamepad => !!g?.connected);

export function createFinder(root: HTMLElement, choose: (g: Gamepad) => void) {
  const $ = <T extends HTMLElement>(n: string) => root.querySelector<T>(`[data-${n}]`)!;
  const help = $('help');
  const now = $('help-now');
  const which = $('which');
  const heading = help.querySelector('h2')!;
  let shown = '';
  let visible: Gamepad[] = [];
  const able = typeof navigator.getGamepads === 'function';

  const describe = () =>
    !able
      ? 'This browser cannot read controllers at all. Use a current version of Chrome, Edge, Firefox or Safari.'
      : !visible.length
        ? 'This browser can read controllers, and it does not see one yet.'
        : visible.length === 1
          ? `The browser sees one controller: ${shortName(visible[0]!.id)}.`
          : `The browser sees ${visible.length} controllers. Press a button on the one you want, or choose it at the top.`;

  $('help-check').addEventListener('click', () => {
    visible = able ? present(navigator.getGamepads()) : [];
    // The time makes the answer new, so that a screen reader says it again.
    now.textContent = `${describe()} Checked at ${new Date().toLocaleTimeString('en-US')}.`;
  });

  return {
    open() {
      help.hidden = false;
      setText(now, describe());
      help.scrollIntoView({ block: 'nearest' });
      heading.focus({ preventScroll: true });
    },
    close() {
      help.hidden = true;
    },
    /** Call once a frame. Draws only when the list or the choice is different. */
    update(pads: readonly (Gamepad | null)[], chosen: number | null) {
      visible = present(pads);
      const key = `${chosen}|${visible.map((g) => `${g.index}${g.id}`).join('|')}`;
      if (key === shown) return;
      shown = key;
      which.hidden = visible.length < 2;
      if (!help.hidden) setText(now, describe());
      which.replaceChildren(
        el(
          'p',
          `The browser sees ${visible.length} controllers. Press a button on the one you want, or choose it here.`,
        ),
        ...visible.map((g) => {
          const b = button(`${g.index + 1}: ${shortName(g.id)}`, () => choose(g));
          b.setAttribute('aria-pressed', String(g.index === chosen));
          return b;
        }),
      );
    },
  };
}
