import { isProduction, type Page } from './pages.ts';

/**
 * The company's AdSense account. This ID is public: every page and /ads.txt show it.
 * What Google places, and where, is decided by the settings of that account.
 */
export const publisher = 'pub-2801570923331123';

/**
 * Google's script runs on the public site only. It stays off the pages that are not for search engines: a shared
 * result is part of the address of /report/, and a script on that page could read it.
 */
export const loadsAds = (page: Page) => isProduction && page.kind !== 'utility';

/** ADS=on also shows the reserved spaces. Turn it on when there are real ad units to put in them. */
export const adsOn = process.env.ADS === 'on';
