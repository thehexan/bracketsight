import { indexable } from '../data/pages.ts';

/** The same list as sitemap.xml, as plain text. Google and Bing read both. */
export const GET = () => new Response(indexable.map((p) => `https://bracketsight.com${p.path}\n`).join(''));
