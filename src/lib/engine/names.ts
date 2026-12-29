const shared = (l: string[]) => [...l.slice(0, 12), 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const playstation = shared([
  'Cross',
  'Circle',
  'Square',
  'Triangle',
  'L1',
  'R1',
  'L2',
  'R2',
  'Create or Share',
  'Options',
  'L3',
  'R3',
]);
const xbox = shared([
  'A',
  'B',
  'X',
  'Y',
  'Left bumper',
  'Right bumper',
  'Left trigger',
  'Right trigger',
  'View',
  'Menu',
  'Left stick click',
  'Right stick click',
]);
const generic = shared([
  'Bottom button',
  'Right button',
  'Left button',
  'Top button',
  'Left shoulder',
  'Right shoulder',
  'Left trigger',
  'Right trigger',
  'Left middle button',
  'Right middle button',
  'Left stick click',
  'Right stick click',
]);

/** The repair guide for a controller, when its name says which one it is. A DualShock 4 has no guide of its own. */
export function guideFor(id: string): { name: string; path: string } | null {
  if (/dualsense|054c.*(0ce6|0df2)/i.test(id)) return { name: 'PS5 stick drift steps', path: '/fix-stick-drift/ps5/' };
  if (/045e|xbox/i.test(id)) return { name: 'Xbox stick drift steps', path: '/fix-stick-drift/xbox/' };
  return null;
}
/** Names for the standard layout. The id is only used to choose wording. */
export function buttonNames(id: string): string[] {
  if (/054c|dualsense|dualshock|playstation/i.test(id)) return playstation;
  if (/045e|xbox|xinput/i.test(id)) return xbox;
  return generic;
}
