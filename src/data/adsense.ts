/**
 * AdSense settings, read from the build environment.
 *
 * ADSENSE_PUBLISHER=pub-1234567890123456 adds the ownership tag and /ads.txt,
 * which is all Google needs to review the site. No script is loaded.
 * ADS=on also shows the reserved spaces and the advertising sections of the
 * privacy and cookie policies. Turn it on only after the site is approved.
 */
export const publisher = process.env.ADSENSE_PUBLISHER ?? '';
export const adsOn = process.env.ADS === 'on';

if (publisher && !/^pub-\d{16}$/.test(publisher))
  throw new Error('ADSENSE_PUBLISHER must look like pub-1234567890123456');
if (adsOn && process.env.SITE_ENV === 'production' && !publisher) throw new Error('ADS=on needs ADSENSE_PUBLISHER');
