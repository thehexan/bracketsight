/**
 * Every test of a physical controller that a person really did. TESTING-CHECKLIST.md is the form for it.
 * Never add an example or an estimate: a controller without a record here is shown as "Untested".
 */
export const controllers = {
  dualsense: 'DualSense',
  edge: 'DualSense Edge',
  dualshock4: 'DualShock 4',
  xbox: 'Xbox Wireless Controller',
  elite2: 'Xbox Elite Series 2',
  other: 'Switch and other gamepads',
} as const;
export type ControllerId = keyof typeof controllers;

export type TestRecord = {
  controller: ControllerId;
  /** The exact name and model number, such as "DualSense CFI-ZCT1W". Never a serial number. */
  model: string;
  connection: 'USB' | 'Bluetooth' | 'Wireless adapter';
  /** Name and version, such as "Chrome 143". */
  browser: string;
  /** Such as "Windows 11" or "macOS 26". */
  system: string;
  /** The day of the test, as YYYY-MM-DD. */
  date: string;
  /** The offset of each stick in the result, such as 0.02. */
  leftRest: number;
  rightRest: number;
  /** How many of the 16 standard buttons the page saw. */
  buttons: number;
  vibration: 'Both motors felt' | 'One motor felt' | 'Not felt' | 'Not supported here' | 'Not tested';
  notes: string;
  /** A file in public/, such as "/tested/dualsense-front.jpg". Null when there is none. */
  photo: string | null;
};

export const records: TestRecord[] = [];

const long = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
export const longDate = (date: string) => long.format(new Date(date));

/** The newest test of a controller, or null when nobody has tested it. */
export const latestTest = (id: ControllerId, all: readonly TestRecord[] = records): TestRecord | null =>
  all.filter((r) => r.controller === id).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;

/** Everything that is wrong with a record, in words. The tests and the build stop on any of it. */
export function problems(r: TestRecord, today = new Date().toISOString().slice(0, 10)): string[] {
  const out: string[] = [];
  const need = (ok: boolean, what: string) => {
    if (!ok) out.push(`${r.model || r.controller}: ${what}`);
  };
  need(r.controller in controllers, 'the controller is not in the list');
  need(!!r.model.trim(), 'the model is empty');
  need(/^\S.* \d+/.test(r.browser), 'the browser needs a version, such as "Chrome 143"');
  need(!!r.system.trim(), 'the system is empty');
  need(
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !Number.isNaN(Date.parse(r.date)) && r.date <= today,
    'the date is not a day in the past, written as YYYY-MM-DD',
  );
  for (const v of [r.leftRest, r.rightRest]) need(v >= 0 && v <= 1.5, `${v} is not a resting value`);
  need(Number.isInteger(r.buttons) && r.buttons >= 0 && r.buttons <= 16, 'the button count is not from 0 to 16');
  need(r.photo === null || /^\/tested\/[\w-]+\.(jpg|webp|png)$/.test(r.photo), 'the photo is not a file in /tested/');
  return out;
}
