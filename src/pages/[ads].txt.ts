import { publisher } from '../data/adsense.ts';

/** Tells ad buyers that this account may sell space here. Google asks for it. */
export const getStaticPaths = () => [{ params: { ads: 'ads' } }];
export const GET = () => new Response(`google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`);
