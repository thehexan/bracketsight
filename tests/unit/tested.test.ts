import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { latestTest, longDate, problems, records, type TestRecord } from '../../src/data/tested-controllers.ts';

/** Only for these tests. It must never be copied into the data file. */
const sample: TestRecord = {
  controller: 'edge',
  model: 'Sample',
  connection: 'USB',
  browser: 'Chrome 143',
  system: 'Windows 11',
  date: '2026-12-20',
  leftRest: 0.02,
  rightRest: 0.01,
  buttons: 16,
  vibration: 'Both motors felt',
  notes: '',
  photo: null,
};

describe('records of real tests', () => {
  it('are all complete, and their photos exist', () => {
    expect(records.flatMap((r) => problems(r))).toEqual([]);
    for (const { photo } of records) if (photo) expect(existsSync(`public${photo}`), photo).toBe(true);
  });
  it('mark only the controller that was tested, with the newest date', () => {
    const all = [sample, { ...sample, date: '2026-12-22' }];
    expect(latestTest('edge', all)?.date).toBe('2026-12-22');
    expect(latestTest('dualsense', all)).toBeNull();
    expect(longDate('2026-12-22')).toBe('December 22, 2026');
  });
  it('refuse what cannot be a real test', () => {
    expect(problems(sample, '2026-12-29')).toEqual([]);
    for (const wrong of [
      { date: '2027-01-01' },
      { date: '12/20/2026' },
      { browser: 'Chrome' },
      { model: ' ' },
      { leftRest: 7 },
      { rightRest: Number.NaN },
      { buttons: 17 },
      { photo: 'C:/me.jpg' },
    ])
      expect(problems({ ...sample, ...wrong }, '2026-12-29'), JSON.stringify(wrong)).toHaveLength(1);
  });
});
