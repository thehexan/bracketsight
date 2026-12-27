/** Counts the ticks and copies them as dated notes. Nothing is stored. */
import { notes } from '../lib/view/notes.ts';
import { el } from '../lib/view/dom.ts';

function mount(form: HTMLFormElement) {
  const boxes = [...form.querySelectorAll<HTMLInputElement>('[name=check]')];
  const note = form.querySelector<HTMLElement>('[data-note]')!;
  const count = () => {
    note.textContent = `${boxes.filter((b) => b.checked).length} of ${boxes.length} checked`;
  };
  form.addEventListener('change', count);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = notes(
      boxes.map((b) => ({ name: b.value, done: b.checked })),
      new Date(),
    );
    form.querySelector('textarea')?.remove();
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = 'Notes copied. Paste them into a message.';
    } catch {
      const field = el('textarea');
      field.readOnly = true;
      field.value = text;
      field.rows = boxes.length + 3;
      field.setAttribute('aria-label', 'Your notes');
      form.append(field);
      field.select();
      note.textContent = 'Your browser did not allow copying. Copy the notes from the box.';
    }
  });
  count();
}
document.querySelectorAll<HTMLFormElement>('[data-checklist]').forEach(mount);
