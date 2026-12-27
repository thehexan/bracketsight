# Going live, and after

For Ali Hassan. bracketsight.com is at Hostinger. Every push to `main` starts a deployment there.

## 1. Settings in Hostinger

Open the website, then **Deployments → Deployment settings**:

| Setting          | Value                                         |
| ---------------- | --------------------------------------------- |
| Framework preset | Astro                                         |
| Node version     | 22 or 24                                      |
| Build command    | `build`                                       |
| Output directory | `dist`                                        |
| Entry file       | Empty. The site is static and needs no server |

Save, then choose **Redeploy**. If a deployment fails, the previous site stays online. To go back later, use the rollback under Deployments. Hostinger keeps up to two earlier versions.

Do not use "Auto-fix" on the Vulnerabilities page for warnings about `next`. They belong to the earlier site, and the list is scanned again on every deployment.

## 2. Right after a deployment

1. Run `npm run check:live -- https://bracketsight.com`. It opens every page, the redirects and the security headers, and makes sure that search engines are allowed in.
2. In GitHub, set the repository variable `SITE_LIVE` to `true`. A daily check then opens an issue if a page breaks.

If offline copies ever cause trouble, set `OFF` to `true` in `public/sw.js` and push.

## 3. What changes for visitors

The old About, Contact and Terms addresses lead to the new pages. The money tools have no equivalent, so their addresses answer 404 and drop out of search.

The domain has no SPF record, so its email is more likely to be marked as spam. Hostinger's email settings show the record to add.

## 4. Search engines

1. Submit `https://bracketsight.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
2. Run `node scripts/index-now.mjs` once. It tells Bing about the pages, and refuses to run while the old site is online.

## 5. AdSense

1. Use the company's existing account. Do not open a second one.
2. In Hostinger, under Environment variables, set `ADSENSE_PUBLISHER=pub-...`. Saving redeploys the site with the ownership tag and `/ads.txt`. It loads no Google script and shows no ads. The earlier site had an `/ads.txt`, and it is gone until this is set.
3. Request the review. Google decides, and nothing here can guarantee approval.
4. After approval, these are still to be built, in phase 6:
   - **Ad code.** The site has reserved spaces but no real ad units.
   - **Security policy.** It blocks every outside script. Google supports its ad code only under a policy that uses a fresh code for each visit, which static pages cannot supply. The pages with ads will need a looser policy, and the others can keep the strict one.
   - **Consent.** Google's own message for the EEA, the UK and Switzerland, set up under Privacy & messaging.
5. Only then set `ADS=on`. It also switches on the advertising text in the privacy and cookie policies.

## 6. Still worth doing

- Connect at least one physical controller and follow "How to record a controller" in `STATUS.md`. Run the vibration test too.
- Open the site on a real iPhone and a real Android phone.
- Ask five people to try it, using the table in section 24 of `SPEC.md`. Write the results in `docs/usefulness.md`.
