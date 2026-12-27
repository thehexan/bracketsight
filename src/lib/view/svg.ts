/** Small SVG helpers. The security policy forbids inline styles, so drawings are built from attributes. */
const NS = 'http://www.w3.org/2000/svg';
export const make = (tag: string, attrs: Record<string, string | number>, text = '') => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text) e.textContent = text;
  return e;
};
export const round = (v: number) => Math.round(v * 10) / 10;
