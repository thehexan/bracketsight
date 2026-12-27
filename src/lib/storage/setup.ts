/** How a test was run. Two tests are only fairly compared when this did not change. */
export const connections = ['', 'USB', 'Bluetooth', 'Wireless adapter'] as const;
export type Setup = { browser: string; connection: string; nickname: string };
export const NICKNAME_LENGTH = 30;

/** The browser and its main version, such as "Chrome 143". Kept on this device only. */
export function browserName(ua: string): string {
  for (const [name, at] of [
    ['Edge', /Edg\w*\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ] as const) {
    const m = at.exec(ua);
    if (m) return `${name} ${m[1]}`;
  }
  return 'Unknown browser';
}

/** Plain sentences about what is different. Null when one of the tests has no notes about its setup. */
export function setupChanges(a: Setup | undefined, b: Setup | undefined): string[] | null {
  if (!a || !b) return null;
  const out: string[] = [];
  if (a.nickname && b.nickname && a.nickname !== b.nickname)
    out.push(`The controller was “${a.nickname}” and is now “${b.nickname}”.`);
  if (a.browser !== b.browser) out.push(`The browser was ${a.browser} and is now ${b.browser}.`);
  if (a.connection && b.connection && a.connection !== b.connection)
    out.push(`The connection was ${a.connection} and is now ${b.connection}.`);
  return out;
}
