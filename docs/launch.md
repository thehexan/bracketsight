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

Choose **Save and redeploy**. Set the framework as well as the folder: the "Apply fix" button changes only one of them. "Use previous files" rebuilds the last version that worked, so it cannot bring new code. Take the code from GitHub, or push to `main`. After a deployment, choose Performance → CDN → Flush cache to show the new version everywhere at once. Otherwise it can take ten minutes.

If a deployment fails, the previous site stays online. To go back later, use the rollback under Deployments. Hostinger keeps up to two earlier versions.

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

Google's code for `pub-2801570923331123` is on every public page, and `/ads.txt` names the same account. The ID lives in `src/data/adsense.ts` and nowhere else.

1. **Consent first.** In AdSense, open Privacy & messaging and publish Google's message for the EEA, the UK and Switzerland. In our test, Google's script set an advertising cookie on the first visit, so visitors there need to be asked.
2. Leave **Auto ads off** until the site is approved. When you turn them on, exclude the area around the test, and switch off overlay formats. Google does not allow ads that invite accidental clicks, and a test page is full of buttons.
3. Add bracketsight.com under Sites and request the review, once the new site is online. Google decides, and nothing here can guarantee approval.
4. For ads in the reserved spaces, create ad units, add their code to `src/components/AdSlot.astro` and build with `ADS=on`.

What it costs: with the script, simulated slow 4G scores 96 to 100 instead of 100, and best practices 77 instead of 100, because of Google's cookies. The security policy on public pages now allows outside scripts, because Google does not support a strict one on static pages. `/report/` keeps the strict policy and loads no ad script, because a shared result is part of its address.

## 6. Still worth doing

- Connect at least one physical controller and follow "How to record a controller" in `STATUS.md`. Run the vibration test too.
- Open the site on a real iPhone and a real Android phone.
- Ask five people to try it, using the table in section 24 of `SPEC.md`. Write the results in `docs/usefulness.md`.
