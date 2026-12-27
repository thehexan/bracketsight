import { publisher } from '../data/adsense.ts';

/** /ads.txt exists only when the publisher is known. An empty one would block every seller. */
export const getStaticPaths = () => (publisher ? [{ params: { ads: 'ads' } }] : []);
export const GET = () => new Response(`google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`);
