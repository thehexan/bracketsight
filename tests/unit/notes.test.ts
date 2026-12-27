import { expect, it } from 'vitest';
import { notes } from '../../src/lib/view/notes.ts';

const at = new Date(2026, 11, 28, 12);
it('lists what was checked and what was not, with the date', () => {
  const text = notes(
    [
      { name: 'USB port', done: true },
      { name: 'Receipt', done: false },
    ],
    at,
  );
  expect(text).toBe('Controller check, December 28, 2026\nChecked: USB port\nNot checked: Receipt');
});
it('says so when nothing was checked', () => {
  expect(notes([{ name: 'Receipt', done: false }], at)).toContain('Checked: nothing');
});
