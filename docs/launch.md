# Launch steps

For Ali Hassan. Nothing here has been done yet. Each step needs your own accounts, and step 4 changes the live site.

## 1. Before launch

- Connect at least one real controller and follow "How to record a controller" in `STATUS.md`. Run the vibration test too.
- Open the site on a real iPhone and a real Android phone.
- Ask five people to try it, using the table in section 24 of `SPEC.md`. Write the results in `docs/usefulness.md`.
- Read each page aloud once (section 22).

## 2. Put a private preview online

1. On github.com/new, create an empty **private** repository named `bracketsight-controller-lab`, then push this one. Do not use the existing `bracketsight` repositories: they are public, and a push may change the live site. The checks in `.github/workflows/ci.yml` run by themselves.
2. In Cloudflare Pages, connect the repository. Build command: `npm run build`. Output folder: `dist`. Set `NODE_VERSION` to `24`.
3. Do not set `SITE_ENV`. Without it, every page tells search engines to stay away.
4. Run `npm run check:live -- https://<the preview address>`.

## 3. Know what moves

The live site and the email for bracketsight.com are both at Hostinger (checked December 27, 2026). Cloudflare Pages needs the domain's nameservers to point to Cloudflare, so **copy these DNS records first or email will stop**:

| Type | Name             | Value                                                                  |
| ---- | ---------------- | ---------------------------------------------------------------------- |
| MX   | bracketsight.com | `mx1.hostinger.com`, priority 5, and `mx2.hostinger.com`, priority 10  |
| TXT  | bracketsight.com | The `google-site-verification` record, which keeps Search Console open |
| TXT  | \_dmarc          | `v=DMARC1; p=none`                                                     |
| Any  | Everything else  | Compare with the full list in the Hostinger panel                      |

The domain has no SPF record, so its email is more likely to be marked as spam. Hostinger's email settings show the record to add.

Keep the Hostinger plan: it holds the mailbox, and the old site stays there in case you need to go back.

The old About, Contact and Terms addresses redirect to the new pages (`public/_redirects`). The money tools have no equivalent here, so their addresses will answer 404 and will drop out of search. If they bring visitors you want to keep, move them to another domain before the switch.

## 4. Switch

1. In Cloudflare Pages, set `SITE_ENV=production` for production only, and build again.
2. Add `bracketsight.com` as the custom domain, and redirect `www` to it.
3. Run `npm run check:live -- https://bracketsight.com`.
4. Send an email to info@bracketsight.com and check that it arrives.
5. In Cloudflare's security settings, allow Search and Agent bots, and check that the live `robots.txt` matches ours (section 17).
6. In GitHub, set the repository variable `SITE_LIVE` to `true`. A daily check then opens an issue if a page breaks.

To go back, choose the previous deployment in Cloudflare Pages. If offline copies cause trouble, set `OFF` to `true` in `public/sw.js` and deploy.

## 5. Search engines

1. Submit `https://bracketsight.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
2. Run `node scripts/index-now.mjs` once. It tells Bing about the pages and refuses to run before the site is live.

## 6. AdSense

1. Add the site to the company's existing account. Do not open a second one.
2. Set `ADSENSE_PUBLISHER=pub-...` in Cloudflare Pages and build. This adds the ownership tag and `/ads.txt`. It loads no Google script and shows no ads.
3. Request the review. Google decides, and nothing here can guarantee approval.
4. After approval, these are still to be built, in phase 6:
   - **Ad code.** The site has reserved spaces but no real ad units.
   - **Security policy.** It blocks every outside script. Google supports its ad code only under a policy that uses a fresh code for each visit, which static pages cannot supply. The pages with ads will need a looser policy, and the others can keep the strict one.
   - **Consent.** Google's own message for the EEA, the UK and Switzerland, set up under Privacy & messaging.
5. Only then set `ADS=on`. It also switches on the advertising text in the privacy and cookie policies.
