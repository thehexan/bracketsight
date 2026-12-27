# BracketSight Controller Lab: build specification

This file is the source of truth for Claude Code. Read all of it before writing code.
Build one phase at a time, in order. Stop at the end of each phase and report against its "Done when" list.

**Revision 2.1, 27 December 2026.** Phase 1 is approved. Phase 2 is built and waits for recordings from real controllers. Revision 2.1 adds the findings of the phase 2 hands-on test to sections 6, 13, 19, 20, 23 and 24. Changes in revision 2:
- Section 6: quick check and suggested deadzone added.
- Section 8: new page list. The circularity page is now part of the home and drift tests, repair-or-replace is now `/fix-stick-drift/`, and `/controller-vibration-test/` is new.
- Sections 9 and 13: wider responsive range, tighter budgets, updated phases.
- Sections 19 to 24 are new: speed by country, responsive rules, images and fonts, content, reliability, usefulness.
- Public text uses American spelling ("center", "licenses"), because the United States is the largest audience. Rename `/licences/` to `/licenses/` before launch.

## Site identity

- Public name: **BracketSight**. Write it as one word with a capital B and S.
- Descriptor: **Controller Lab**. Use "BracketSight Controller Lab" in the logo lockup, the home page title and the first mention on the About page. Use "BracketSight" alone after that.
- Tagline: "See what your controller is really doing."
- Meaning, for the About page: to bracket a measurement is to pin it between two known values. The site makes that visible.
- Logo: the wordmark in Red Hat Display beside a mark, a solid dot held between two brackets. Draw it as original SVG. It must stay readable at 16 px.
- Page title pattern: "Stick Drift Test | BracketSight".
- Domain: `bracketsight.com`. Public email: `info@bracketsight.com`. Country and governing law: Pakistan.
- Operator and legal owner: **Lehexan (SMC-Private) Limited**, a company registered in Pakistan. Site: `https://lehexan.com`.
- Creator: **Ali Hassan**, founder of Lehexan. Portfolio: `https://alihexan.com`.
- Use the company on legal pages and in the footer. Use Ali Hassan as the person behind the tool on the About page.
- Publish no phone number, street address, employer, client or other email address, even if it appears on the portfolio.

## 1. Product

A free website that guides someone with a faulty game controller through four steps:

1. **Test**: measure sticks, buttons and triggers.
2. **Diagnose**: explain in plain words what the measurements suggest.
3. **Fix**: show the right action (clean, replace the stick, calibrate, claim warranty, or leave it alone).
4. **Prove**: run the same test again and show before and after.

It is a tool, not a blog. Every indexable page must contain a tool that works on that page.

### Facts that must shape the product

- Calibration does **not** repair worn sticks. The upstream project says most drift comes from dirt or worn parts, and that calibrating a drifting stick can make it worse. Its main use is after a stick has been replaced.
- Never write "fix stick drift with calibration", "guaranteed fix" or similar.
- Calibration support is for genuine Sony controllers only. Clones cannot be calibrated.

### Support in version 1

| Controller | Test | Calibrate | Restore an earlier calibration |
|---|---|---|---|
| DualSense (PS5) | Yes | Yes | Yes, from a saved backup |
| DualShock 4 (PS4) | Yes | Yes | No |
| DualSense Edge | Yes | No: permanent saving needs a hardware mod | No |
| Xbox, Switch, others | Yes, if the browser reports them | No | No |

Not in version 1: accounts, database, AI API, native app, PS VR2, Bluetooth calibration.

## 2. Free stack

- Astro (current stable version), static output, TypeScript in strict mode.
- Plain TypeScript for the tools. No UI framework unless a phase proves it is needed.
- Vitest for unit tests, Playwright for browser tests, axe for accessibility checks.
- Cloudflare Pages Free for hosting. Free limits: 500 builds a month, 20,000 files, 25 MiB a file.
- GitHub and GitHub Actions for source and checks.
- Browser storage (IndexedDB) for history. No server-side data in version 1.
- No paid service. No secret keys in the repository.

## 3. Browser features

**Gamepad API: testing.** Works in current Chrome, Edge, Firefox and Safari, including phones.
- A controller may not appear until the user presses a button. Tell them so.
- Poll with `requestAnimationFrame`. Read `navigator.getGamepads()` again on every frame.
- Handle `mapping !== "standard"`: show raw axes and buttons, and do not guess button names.
- Do not claim to measure true input latency or USB polling rate. The browser cannot do so reliably.

**WebHID: calibration.** Needs HTTPS and a click from the user.
- Detect with `"hid" in navigator`. Never detect by browser name.
- Version 1 supports calibration on desktop Chrome and Edge with a USB data cable. Android support is new, so keep calibration off there until it is tested on real hardware.
- Firefox and Safari do not support it. Show a clear message and keep the test working.

## 4. Upstream calibration code

Source: https://github.com/dualshock-tools/dualshock-tools.github.io
Licence: MIT, copyright (c) 2024 the_al.
Reviewed commit: `f957fccbd37ae508e2c5f7fbf272f26811a131ed`

1. Pin that commit. Copy only what is needed from `js/controllers/` (`base-controller.js`, `ds4-controller.js`, `ds5-controller.js`, `controller-factory.js`) and the helpers they use. Put it in `src/vendor/dualshock-tools/`.
2. Keep the full MIT licence text beside it. Credit the project on the About page.
3. **Remove its telemetry.** `la()` and `lf()` in `js/utils.js` post events to `https://the.al/ds4_a/l`, and the DualShock 4 code includes the controller's Bluetooth address. Replace both with local functions that send nothing. Do not copy its Google Analytics tag from `index.html`.
4. Replace `l()` from `translations.js` with a small local function. Remove jQuery and DOM use from vendored code.
5. Wrap it in our own typed adapter. UI code must never send a raw report.
6. Do not invent, guess or change HID report bytes. If something is unclear, read the pinned source. If it is still unclear, stop and ask.

Methods confirmed in the reviewed commit:

| Purpose | Method |
|---|---|
| Centre calibration | `calibrateSticksBegin`, `calibrateSticksSample`, `calibrateSticksEnd` |
| Range calibration | `calibrateRangeBegin`, `calibrateRangeEnd` |
| Permanent save | `flash` |
| Reboot | `reset` |
| DualSense only: read 12 calibration values | `getInMemoryModuleData` |
| DualSense only: write 12 calibration values | `writeFinetuneData` |
| DualSense only: clone signs | `detectClone` |

Upstream describes a change as temporary until `flash` runs: unplugging before saving returns to the last saved calibration. Verify this on real hardware in phase 4.

## 5. Safety rules for calibration

These rules are requirements. Each one needs an automated test using a fake device.

1. Nothing is written without a click that names the action.
2. Before calibration, run the test. If the result is "unstable", block calibration by default and explain why. Allow it only after the user confirms the stick was already replaced.
3. DualSense: read the 12 values, validate them (12 whole numbers), save them in IndexedDB, and offer a JSON download **before** the first write. If this fails, do not continue.
4. DualShock 4: state that a permanent save cannot be restored to the earlier values. Require a separate tick box.
5. Stop if the controller looks like a clone, is not a supported model, or reports a problem reading its details.
6. Allow one operation at a time. Disable other controls while it runs.
7. Range calibration: keep "Done" disabled until both sticks have covered the full circle in both directions.
8. After calibration, retest **before** offering a permanent save. Offer "Save permanently" and "Discard: unplug the controller" with equal weight.
9. If the cable is pulled or a command fails, show what was and was not saved. Never show success without a confirmed response.
10. Restoring a DualSense backup must match it to the same controller. Write the values, retest, then ask before saving.
11. No ads on any screen while a test or calibration is running.

State order:
`idle -> connected -> identified -> tested -> backedUp -> calibrating -> retested -> saved | discarded | failed`

## 6. Test engine

Keep it as pure functions in `src/lib/engine/`, with no DOM access: samples in, result out.

**Rest test, per stick.** Ask the user to push and release the stick in eight directions. After each release, wait 400 ms, then record 600 ms.
- `offset`: distance of the average rest point from zero.
- `scatter`: largest distance between any two of the eight rest points.
- `jitter`: standard deviation while at rest, averaged over the releases.
- `spikes`: samples more than 0.05 from that release's median.

- `restMax`: largest distance from zero among the eight rest points.
- `suggestedDeadzone`: `restMax` plus three times `jitter`, rounded up to the next 0.01. Show it as "the smallest deadzone likely to hide this", never as a repair. Do not show it for an unstable stick.

**Quick check, both sticks.** The first thing a visitor gets. Hands off the sticks for 3 seconds, then show each stick's offset and jitter.
- It can say "offset seen" or "no offset seen in this position". It can never say "healthy", because only the full test checks eight directions.
- Offer the full test as the next step.

**Range test, per stick.** Two slow circles in each direction. Divide the circle into 72 sectors and keep the largest radius in each.
- `coverage`: share of sectors reached. Require at least 95% before scoring.
- `minReach` and `maxReach`: smallest and largest sector radius.
- `circularity`: average absolute difference between each sector's radius and 1.

**Buttons.** Seen pressed, seen released, and double presses under 40 ms (a possible fault, not proof).
**Triggers.** Rest value, highest value, and whether the value returns to rest.

**Starting thresholds.** These are engineering guesses, not published standards. Keep them in one file, `thresholds.ts`, and tune them with real recordings in phase 2.

| Result | Rule | Advice |
|---|---|---|
| Healthy | offset < 0.05, scatter < 0.03, jitter < 0.012, no spikes | Do nothing |
| Steady offset | offset >= 0.05, scatter < 0.03, jitter < 0.012, no spikes | Clean first. Calibration may help, mainly after a stick replacement |
| Unstable | scatter >= 0.03, or jitter >= 0.012, or 3+ spikes | Likely dirt or wear. Clean, then replace the stick. Do not calibrate |
| Short range | minReach < 0.92 with coverage >= 95% | Check for obstruction. Range calibration may help after a stick replacement |
| Unclear | 1 or 2 spikes, everything else healthy or a steady offset | Ask for a repeat. If the second run is the same, show the readings and say the cause is unclear |
| Not enough data | anything missing | Ask for a repeat. Never guess |

Notes:
- Many controllers report sticks in 256 steps, so one step is about 0.008. Do not show more precision than that.
- Use "suggests" and "likely" in results. A browser reading is not proof of a hardware fault.
- Always show the measurements behind the advice.
- Open question: spikes are counted per sample, so a 144 Hz screen counts more than a 60 Hz one. Record the sample rate with every recording, and decide on a time-based rule once real recordings exist.

## 7. Before and after report

- Store sessions locally: date, controller type, engine version, measurements, result, and actions taken.
- Compare only sessions made with the same engine version.
- Show both stick plots side by side, with the change in each measurement.
- Say "improved", "no clear change" or "worse". Treat changes smaller than 0.01 as no clear change.
- Share link: put a compact, versioned result in the URL **fragment** (`/report/#...`), which browsers do not send to the server. Validate everything read from it and render it as text only.
- Never include serial number, Bluetooth address or calibration values in a shared report.
- Label shared reports "Self-reported by the seller or repairer. Not independently verified." The link can be edited, so never call it a certificate.
- Provide a print stylesheet and a "Delete my data" button.

## 8. Pages

| URL | Tool on the page | Main search (US searches a month) | Phase |
|---|---|---|---|
| `/` | Quick check, then the full guided test: sticks, range and circularity, buttons, triggers | gamepad tester (33,100 to 40,500), controller tester (22,200 to 27,100) | 2 |
| `/stick-drift-test/` | Quick check, rest test, diagnosis, suggested deadzone | stick drift test (4,400 to 5,400) | 2, 3 |
| `/fix-stick-drift/` | Repair finder: result or symptom, controller, warranty and skill in; one recommended route and a cost comparison out | how to fix stick drift (12,100), stick drift (8,100) | 3 |
| `/controller-vibration-test/` | Run each motor, strength steps, compare left and right | controller vibration test (1,000) | 3 |
| `/ps5-controller-calibration/` | DualSense backup, calibrate, retest, restore | ps5 controller calibration (2,400), ds5 calibration (2,900) | 4 |
| `/ps4-controller-calibration/` | DualShock 4 calibrate and retest | dualshock calibration (1,900), ps4 controller tester (590) | 4 |
| `/xbox-controller-test/` | Guided test with Xbox layout, names and advice | xbox controller tester (1,900) | 5 |
| `/ps5-controller-test/` | Full test, DualSense button map, connection help | ps5 controller tester (1,900) | 5 |
| `/controller-button-test/` | Ten paced taps and a hold for one button | controller button test (320) | 5 |
| `/used-controller-test/` | Full test and a buyer's checklist with dated notes | how to test a used controller (no estimate) | 5 |
| `/fix-stick-drift/ps5/` | Guide: one game or every game, Sony's reset, compare | how to fix stick drift ps5 (14,800) | 5 |
| `/fix-stick-drift/xbox/` | Guide: when Microsoft's recalibration tool can help | how to fix stick drift on xbox controller (5,400) | 5 |
| `/report/` | Report viewer, `noindex` | none | 3 |
| Trust and legal pages | See section 16 | none: they build trust, not search traffic | 1, 5 |

Sources: Semrush, November 2026, and seodata.dev, which reports Google Ads averages, read on 27 December 2026. Where they differ, both ends are shown. Do not add variants together, because tools often count the same searches twice.

Changes from the first version, with reasons:
- `/controller-circularity-test/` is dropped as a page. "Controller circularity test" has about 40 US searches a month, so a page would be thin. The measurement stays in the full test, with its own heading and link target.
- `/repair-or-replace/` becomes `/fix-stick-drift/`. The cost calculator is one step of it.
- Deadzone tests have 210 US searches a month, so they are a section. The button test (320) became a page on December 28, because it has a tool of its own for faults that come and go.

Page details are in section 22.

- Put the tool first, above the explanation. The page must make sense without a controller: include a clearly labelled demo using recorded sample data.
- Below the tool, explain how to run it, what the numbers mean, what to do next, and the limits. Write for that page only. No filler and no word-count target.
- Do not create near-identical pages for each controller colour, game or model.
- Do not invent an author, repair experience, reviews, user counts or test results.
- State clearly: "Not affiliated with or endorsed by Sony, Microsoft or Nintendo." Do not use their logos.

Search, Bing and AI search requirements are in section 17.

**Languages.** English first. Set up routing for later languages, but publish none until a fluent speaker or a careful review has checked the safety text. Planned order: Spanish, Portuguese, German, French.

## 9. Design: "the controller is the page"

The owner replaced the first look, "the measuring instrument", on December 27, 2026, and approved this one for every page. It should feel like a confident hardware brand: one strong color, one large drawing, very large type and plain words.

### Signature element

A large **controller drawing** in SVG is the hero of every testing page. It copies no maker's design.
- Its sticks and buttons follow the visitor's controller live. Pressed buttons light up.
- During a stick test the drawing moves in on that stick, where 72 marks fill in as the stick passes them. The box never changes size, so nothing on the page moves.
- Without a controller, the sticks can be moved by hand or with the arrow keys. The left one is simulated as worn, so letting go shows what drift is.
- A result starts with one very large number, then the close-up of the eight rest points.

### Color tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--hot` | #FF7538 | same | Header, hero, answer card, footer, marks on dark areas. Lightened on December 28 at the owner's request |
| `--hot-deep` | #E5561C | same | The controller's flat shadow, empty progress bars |
| `--mark` | #E84E10 | as `--hot` | Thin lines, dots and bars on the page, where they need 3:1 |
| `--night` | #1F130D | same | Text on orange, the strip of live numbers, main buttons |
| `--bg` | #FFFFFF | #17100C | Page |
| `--panel` | #F6F1ED | #241A14 | Quiet areas |
| `--ink` | #1F130D | #FBF3EE | Text |
| `--ink-soft` | #6A5A51 | #BFAEA4 | Secondary text |
| `--line` | #E6DDD7 | #40322A | Dividers |
| `--control-line` | #927C6F | #8A7568 | Borders of inputs and controls |
| `--ok` | #11683F | #6FD3A0 | Healthy |
| `--fault` | #A3260F | #FF9F86 | Form errors |

Text on orange is always `--night`, never white: white on this orange fails WCAG. Text needs at least 4.5:1 and control borders at least 3:1.

### Type

- **Red Hat Display** 800 and 900 for headings and measurements, **Red Hat Text** 400 to 700 for everything else. Both are self-hosted, subset and under the SIL Open Font License. Together they must stay under the 30 KB font budget.
- Headings are large, tight and in sentence case. Body is 17 px, line height 1.55, with lines up to 68 characters.
- Measurements use tabular figures, so that live values do not jump.

### Layout and shape

- Content width 1240 px, reading width 700 px. Headings on the left, their content in a wider column on the right.
- Buttons, choices and cards are fully rounded. Page bands are square and run edge to edge.
- Separate areas with space, a change of color or one thin line. No floating shadows. The flat shadow of the controller is part of the drawing.
- Desktop: words left, drawing right, live numbers in a dark strip below. During a test the instruction takes the place of the headline. Phone: words, drawing, numbers, then the action within thumb reach.
- Left-align text. Do not stack identical card grids.

### Motion

- The live drawing is the main movement. It moves in on a stick and back out, and nothing else animates.
- No scroll-triggered fades, parallax or looping decoration. Respect `prefers-reduced-motion`.

### What to avoid

These make a site look machine-made. Do not use:
- purple or blue-to-pink gradients, glowing blobs, glass panels, or neon on black;
- rows of three rounded cards with an icon on top;
- small capital labels above every heading, pill badges, or numbered labels on things that are not steps;
- emoji as icons, stock 3D shapes, or AI-made pictures of controllers;
- "Unlock", "Seamless", "Revolutionary" and similar copy;
- fake testimonials, counters, logos or star ratings;
- an unmodified component library look.

Use line drawings of controllers made as original SVG. Do not copy manufacturer artwork.

### Ease of use

- A visitor understands what to do within five seconds: "Connect your controller and press any button."
- Show one step at a time, with progress such as "Step 2 of 4". Always offer a way back.
- Explain results in one plain sentence first, then the numbers.
- Every empty, waiting, unsupported and error state has its own message that says what to do next.
- Remember theme and last controller. Never ask for an account.
- Buttons say what they do: "Start test", "Save permanently", "Download backup".

### Quality floor

- Works from 320 px to 2560 px wide, in light and dark. Section 20 has the full matrix. Touch targets are at least 44 px.
- WCAG 2.2 AA: full keyboard use, visible focus, results announced to screen readers, never colour alone.
- On a mid-range phone: meet the budgets in section 19. Load WebHID code only on calibration pages.
- Installable, with an offline test page, a proper icon set and a theme colour.

### Design review

At the end of phases 1, 3 and 5, take screenshots at 360, 768 and 1440 px in both themes, plus one phone in landscape. Compare them with this section, list what looks generic, and fix it before reporting the phase as done.

## 10. Money

**Affiliate.**
- Keep offers in `src/data/offers.json`: controller, part, reason, country, URL, last checked. No prices unless they come from a permitted source.
- Show an offer only when the diagnosis supports it. "Healthy" shows no offer.
- Use `rel="sponsored nofollow noopener"` and a disclosure beside the links.
- Leave the file empty until the owner supplies real affiliate links. Show nothing when it is empty.

**AdSense.** Off by default behind a build setting: `ADS=on` shows the reserved spaces (`src/components/AdSlot.astro`).
- The company already has an AdSense account. Do not open a second one. The owner adds `bracketsight.com` under Sites in that account and requests a review.
- Turn ads on only after the site is approved there, using the company's publisher ID.
- The owner had Google's code added to every public page on December 28, 2026, before approval, because Google verifies the site with it. The account ID is in `src/data/adsense.ts`.
- Public pages have a security policy that allows Google's code. `/report/` and `/offline/` keep the strict one and load no ad script.
- Reserve the space for each ad so that nothing moves.
- Place ads only below the explanation, at least 150 px from the test area, and never beside connect, calibrate, save or next buttons.
- Slots on a tool page: (A) after the explanation, (B) between two later sections on long pages, (C) desktop side column beside the reading text only, starting below the tool. Launch with A alone. Add one at a time.
- No ads on the home, report, contact, legal, 404 or offline pages.
- No pop-ups, sticky ads over controls, ads that look like results or download buttons, or Auto ads formats that break these rules.
- Label each slot "Advertisements", one of the two labels Google allows. Keep the slot background the same as the page, so an empty slot does not look broken.
- Content and tool must always take up more of the page than ads.
- Use Google's Privacy & messaging consent message for the EEA, UK and Switzerland.
- Update the privacy page before any ad or analytics script goes live.

## 11. Privacy and security

- No serial number, Bluetooth address, raw samples or calibration values leave the browser.
- Use Cloudflare Web Analytics for page counts. Do not add event tracking in version 1.
- Styles are part of each page since December 28, 2026, for speed, so the policy allows inline styles. Scripts are not inlined.
- Set a Content Security Policy, `X-Content-Type-Options`, `Referrer-Policy`, and a `Permissions-Policy` that allows `hid` and `gamepad` only for this site. Test the policy again when ads are turned on.

## 12. Automation

GitHub Actions:
- On every push: type check, unit tests, browser tests, accessibility tests, build, internal link check.
- Weekly: external link check, dependency audit, and a comparison of the upstream project with the pinned commit. Open one issue when something needs attention.
- Never update vendored calibration code or deploy a dependency update automatically. A person must test it on real hardware first.

## 13. Phases

### Phase 1: Foundation
Project setup, the design system in section 9 with a working demo of a live stick, page templates, drafts of the section 16 pages, CI, and a private preview with `noindex`.
**Done when:** the build and all checks pass, the preview works on a phone, and the owner has approved the look from screenshots in both themes.

### Phase 2: Test engine
Pure functions, simulated controllers, the quick check, the live guided test on the home and drift pages, demo mode, and a developer-only recording export. Also: cache headers and hashed font file (section 19), weight budgets in the build check, and browser tests in Chromium, Firefox and WebKit at the section 20 sizes.
**Done when:** a visitor reaches a first reading within 10 seconds of connecting, the home page tests sticks, buttons and triggers, simulated healthy, offset, unstable, short-range and incomplete inputs give the expected result, and the owner has recorded real controllers so the thresholds can be tuned.

### Phase 3: Diagnosis, history and report
Both sticks live at once, resuming an unfinished test after a refresh, advice, suggested deadzone, local history, before and after view, share link, `/fix-stick-drift/` and `/controller-vibration-test/`.
**Done when:** a full test, second test, comparison and share works without a server, and a damaged share link fails safely.

### Phase 4: PlayStation calibration
Vendored code, adapter, fake device, safety rules, DualSense backup and restore, DualShock 4 flow. Keep it behind a preview-only setting.
**Done when:** every rule in section 5 has a passing test, no request leaves for `the.al`, and the owner completes the checklist in section 14.

### Phase 5: Search pages and launch
The Xbox page, final text for every page in sections 8 and 16, everything in section 17, the offline service worker, and performance and accessibility fixes.
**Done when:** the budgets in section 19 are met on the preview, the section 22 publishing gate is signed for each page, the section 23 release checks pass, the section 24 visitor test is done, every indexable tool page has a working tool, no legal placeholder remains, the section 17 checks pass, and the owner approves replacing the current site. **Do not touch the live domain before that approval.**

### Phase 6: Money and upkeep
Affiliate data, AdSense setting, consent, weekly automation, a speed comparison with ads off and on, updated privacy and cookie pages, and the section 17 Cloudflare check repeated with ads on.
**Done when:** ads stay off without a publisher ID, consent loads first where required, and `MAINTENANCE.md` explains the monthly routine.

### Phase 7: App store (optional)
Section 18. Start only when that section's conditions are met.

## 14. Real hardware checklist

The owner must do this. Automated tests cannot replace it. Use a spare controller first.

1. DualSense: test, download the backup, calibrate the centre, retest, unplug without saving. The old behaviour returns.
2. DualSense: calibrate, save permanently, unplug, reconnect. The new behaviour stays.
3. DualSense: restore the backup, retest, save, reconnect. The old values return.
4. DualSense: range calibration with two slow circles in each direction.
5. DualShock 4: repeat steps 1 and 2, without the backup.
6. Pull the cable during calibration. The site reports the failure honestly.
7. Test in Chrome and Edge on Windows. Test on a Mac too, if one is available.
8. Run the normal test with an Xbox controller, and on an Android phone.

Calibration must not go public until steps 1 to 7 pass. If no DualShock 4 is available, launch without PS4 calibration.

## 15. Rules for Claude Code

- Keep `STATUS.md` current: phase, finished work, open problems, next step.
- Say what was tested and what was not. Never report a hardware test that a person did not run.
- Do not deploy to the live domain, buy anything, or add a paid service without the owner's approval.
- Ask when a decision affects safety, money or the live site. Otherwise choose the simplest option and record it in `STATUS.md`.

## 16. Trust and legal pages

Link all of these from the footer of every page.

| URL | Must cover |
|---|---|
| `/about/` | Who runs the site (Ali Hassan and Lehexan, see below), why it exists, how it earns money, credit to dualshock-tools |
| `/contact/` | A working email address, what to write about, and an honest reply time. No form in version 1 |
| `/privacy-policy/` | See below |
| `/cookie-policy/` | Each cookie or stored item, its purpose, who sets it, how long it lasts, and how to change consent |
| `/terms/` | Acceptable use, no warranty, limits of liability, calibration at the user's own risk, ownership, changes, governing law |
| `/disclaimer/` | Results are indications and not a professional diagnosis; calibration can make a worn stick worse; PS4 permanent saves cannot be restored; effect on a manufacturer's warranty is not known to us; no affiliation with Sony, Microsoft or Nintendo; reports are self-reported |
| `/affiliate-disclosure/` | Which links earn commission, that the price to the buyer does not depend on it unless known otherwise, and the exact statement each programme requires |
| `/how-we-test/` | What each measurement means, the thresholds and that they are our own, browser limits, engine version and change history |
| `/accessibility/` | What is supported, known problems, and how to report one |
| `/licenses/` | MIT licence text for dualshock-tools, the Red Hat font licence and other notices |

Also build a useful 404 page and an offline page.

**Privacy policy.** Describe only what the site really does. Update it whenever that changes. It must include:
- what stays in the browser and is never sent;
- hosting and analytics providers, and what they process;
- when ads are on: that third-party vendors, including Google, use cookies to serve ads based on earlier visits to this and other sites; how to opt out through Google Ads Settings and aboutads.info; and links for any other ad networks;
- consent choices for the EEA, UK and Switzerland, and how to reopen them;
- privacy rights and how to make a request;
- children, retention, international transfers, contact details and the date of the last change.

**Rules.**
- Write original text for this site. Do not paste a generator's template.
- Keep owner facts in `src/data/owner.json`. Known: site name BracketSight, email `info@bracketsight.com`, operator Lehexan (SMC-Private) Limited, creator Ali Hassan, country Pakistan, governing law Pakistan. The production build must fail while any value is missing.
- Before launch, send a test message to `info@bracketsight.com` and confirm the owner received it. If the mailbox does not exist, Cloudflare Email Routing can forward it for free. Check the domain's existing mail records first, so that working email is not broken.
- Choosing Pakistani law does not remove duties to visitors elsewhere, such as privacy and consumer rights in the EEA and UK. Keep the consent and privacy sections complete.
- These drafts are not legal advice. Say so to the owner, and suggest a review by a qualified person before the site earns money.
- Google requires the privacy disclosures. The other pages build trust, but no page guarantees AdSense approval.

**Introducing the person and the company.** Use these facts and add nothing to them.

About page:

The owner asked on December 27, 2026 for fuller details, matching alihexan.com. The page now gives, and may give only: applied AI engineer; more than seven years in software engineering, with a focus on production AI since 2023; BS Computer Science, Quaid-i-Azam University, Islamabad; the main technologies; founder of Lehexan (SMC-Private) Limited, a company registered in Pakistan that builds web and mobile software and games. Sources: alihexan.com/about and lehexan.com/about, read that day. Employers, clients, phone numbers and addresses stay off the site.

Footer:

> © [current year] Lehexan (SMC-Private) Limited. Created by Ali Hassan.

Legal pages: name Lehexan (SMC-Private) Limited as "we", "us" and the party responsible for the site and its data. Give `info@bracketsight.com` as the contact.

- Link Ali's name to `https://alihexan.com` and the company name to `https://lehexan.com`. The About page also links to `https://github.com/AliHa7an` and `https://www.linkedin.com/in/ali-ha7an`.
- Say plainly that Ali is a software engineer and not a controller repair technician, that the measurements come from the browser, and that the calibration code comes from the open-source dualshock-tools project.
- Do not claim repair experience, certifications or a larger team. Add real test experience only after the hardware checks in section 14.
- Structured data: `Organization` for Lehexan as `publisher` of the `WebSite`; `Person` for Ali Hassan as `creator`, with the portfolio, GitHub and LinkedIn as `sameAs`.

## 17. Search, Bing and AI search

No setting can guarantee ranking or being quoted by an AI. This section removes technical barriers. Useful tools, original evidence and links from other sites do the rest.

### Technical base, for every engine

- All text, headings and links are in the static HTML. The page still explains itself with JavaScript off.
- One canonical URL per page, trailing slash used consistently, HTTPS, one permanent redirect at most.
- Unique title (about 50 to 60 characters) and description for each page. One `h1` that says what the tool does.
- Internal links connect test, diagnosis, calibration and repair pages in the order a person needs them.
- Descriptive alt text, image sizes set, modern formats, Open Graph and social images for each page.
- `hreflang` only when real translations exist.
- `noindex` for previews and `/report/`. Do not block `/report/` in `robots.txt`, or crawlers cannot see the `noindex`.

### `sitemap.xml`

- Generate it at build time. Include only canonical, indexable pages that return 200.
- Set `lastmod` only when the page's content really changed.
- Submit it in Google Search Console and Bing Webmaster Tools, and list it in `robots.txt`.

### `robots.txt`

```text
User-agent: *
Allow: /

Sitemap: https://bracketsight.com/sitemap.xml
```

This allows every search and AI crawler. Do not add separate groups unless a rule differs, because a crawler with its own group ignores the `*` group.

The crawlers that matter for AI search are `OAI-SearchBot` (ChatGPT search), `PerplexityBot`, `Claude-SearchBot`, `Bingbot` (Bing and Copilot) and `Googlebot`. `GPTBot` and `ClaudeBot` collect training data and are separate. The default here allows them too. The owner can change that.

### Cloudflare check: do not skip

Cloudflare can block AI bots before they read `robots.txt`. Since 15 September 2026, newly added domains block training and agent bots **on pages that show ads** by default.
1. In the security settings, open the AI bot traffic policies. Set Search and Agent to allow. Set Training to the owner's choice.
2. Check that Cloudflare has not added rules to the live `robots.txt`. Load the file and compare it with the repository.
3. Repeat both checks after ads are turned on.

### Google

- Verify the domain in Search Console, submit the sitemap, and check indexing for each main page.
- Check that the site is **included in Search generative AI features** in Search Console. Google lists this as a requirement for appearing in them.
- Google says `llms.txt`, special AI markup and splitting content into small chunks are not needed for its search.
- Structured data in JSON-LD, only for facts visible on the page: `WebApplication` for tools, `BreadcrumbList`, `WebSite`, and the `Organization` and `Person` data described in section 16. Validate it. Do not expect rich results: Google has ended FAQ rich results, and app ratings may not be invented.

- Do not block `Google-Extended`. It controls use of the site by Gemini and does not change Google Search ranking.

### Where each assistant finds pages

| Assistant | Main route | What to do |
|---|---|---|
| Google AI answers, Gemini | Google's index | Search Console, inclusion setting, `Googlebot` and `Google-Extended` allowed |
| ChatGPT search | `OAI-SearchBot` and search partners | Allow the bot, stay indexed in Bing, IndexNow |
| Copilot | Bing's index | Bing Webmaster Tools, IndexNow, AI Performance report |
| Claude | `Claude-SearchBot` and `Claude-User` | Allow both, no JavaScript needed to read the page |
| Perplexity | `PerplexityBot` | Allow the bot |

### Bing and Copilot

- Verify in Bing Webmaster Tools, which can import from Search Console. Submit the sitemap.
- Add IndexNow: host the key file, and send only changed URLs after a production deploy. Never send preview URLs.
- Review the AI Performance report, which shows where Copilot and Bing cite the site.

### Being quoted by AI assistants (GEO)

- Start each page with a direct answer of two or three sentences, then the tool and the detail.
- State facts that can be checked: which controllers work, which browsers work, what each number means, what cannot be undone.
- Publish original evidence. After phase 2, add a small, clearly dated table of the owner's own controller measurements with the method used. Never invent data.
- Use question headings only where people really ask that question.
- Name the site, tool and controller models consistently on every page.
- Link to primary sources and show a real "last updated" date.
- Provide `/llms.txt` as a short list of the main pages, generated from the same data as the sitemap. Treat it as optional: Google does not use it, and no benefit is promised.
- Use semantic HTML, proper labels and stable button names, so that assistants that browse for a user can operate the test pages. Calibration must still need a real person's confirmation.

### Automatic checks

Fail the build if an indexable page lacks a title, description, canonical, single `h1` or internal link; if the sitemap lists a `noindex`, redirected or missing page; if structured data is invalid; or if production output contains a site-wide `noindex`.

After deploy, fetch the home page and `robots.txt` as an ordinary visitor and with the `OAI-SearchBot`, `PerplexityBot` and `Bingbot` user agents. Report any difference. This finds user-agent blocks but cannot prove that the real bots are allowed.

### Monthly review

Search Console: queries at positions 4 to 20, pages with impressions but few clicks, indexing errors. Bing: AI Performance and crawl errors. By hand: ask ChatGPT, Perplexity, Copilot and Google the five main questions, and note who is quoted.

## 18. App store (ASO), later and optional

ASO applies only to apps in a store. It does not help a website rank. Consider an Android app only when the site has steady returning users and phone testing works well.

- Package the installable site as a Trusted Web Activity for Google Play. A newer personal developer account needs 12 testers for 14 days in a row before release. Google Play also charges a registration fee, so this is not free. Ask the owner first.
- An app that only frames the website can be rejected. It needs real value, such as offline testing and saved history.
- The app offers testing and history only. Do not promise calibration on a phone.
- Check current ad rules for this type of app before any ad appears in it.
- Listing: main phrase in the title ("Controller test and stick drift"), a clear short description, real screenshots showing the controller drawing, honest support limits, and translated listings only for supported languages.
- Never use console makers' names in a way that suggests an official app, and never buy or invent reviews.

## 19. Speed, by country

**Method.** Every page is a static file on Cloudflare's network, so there is no server or database to wait for. Cloudflare says its network covers 348 cities and that 95% of the Internet-connected population is within about 50 ms. Speed then depends mostly on page weight, which this section limits.

**Measured on the phase 1 build, 27 December 2026.** Compressed first load of the home page: HTML 6.3 KB, CSS 2.9 KB, JavaScript 2.4 KB, font 21.5 KB. Total about 33 KB. This is file size, not load time.

**Phase 2 build, measured by the build session on a local server.** Home page 37.5 KB compressed. Lighthouse phone performance 100 in three runs, LCP 0.9 to 1.0 s, CLS 0. This is not a result for any country.

### Weight budgets, compressed, without ads

| Item | Test pages | Calibration pages |
|---|---|---|
| HTML | 20 KB | 25 KB |
| CSS | 12 KB | 12 KB |
| JavaScript at first load | 40 KB | 40 KB, plus up to 60 KB loaded on Connect |
| Font | 30 KB, one file | 30 KB, one file |
| Images above the fold | 0 KB (the controller is inline SVG) | 0 KB |
| Whole page | 150 KB | 200 KB |

Fail the build when a page goes over.

### Targets by country

These are goals, not measurements. Nothing can be measured by country until a preview is online.

| Group | Countries | Server response (TTFB) | LCP, 75% of visits |
|---|---|---|---|
| A | United States, Canada, United Kingdom, Germany, France, Netherlands, Spain, Italy, Australia | under 200 ms | under 1.5 s |
| B | Brazil, Mexico, Poland, Japan, New Zealand | under 300 ms | under 2.0 s |
| C | Everywhere else | under 600 ms | under 2.5 s |

Everywhere: INP under 200 ms, CLS under 0.05 without ads and under 0.1 with ads. Google's "good" limits are 2.5 s, 200 ms and 0.1.

### How to reach them

- Hash the name of every CSS, JavaScript and font file. Serve them with `Cache-Control: public, max-age=31536000, immutable`. Cloudflare Pages otherwise sends `max-age=0, must-revalidate`.
- In `_headers`, detach the default first, or the two values are joined:

```text
/_astro/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
```

- Keep HTML on the default, so a fix reaches everyone at once.
- Preload only the one font file. No other preload unless a measurement shows a gain.
- No third-party script, font, map, video or embed at first load. Cloudflare Web Analytics loads deferred.
- Load WebHID code only after the visitor presses Connect on a calibration page.
- Update the controller drawing with one `requestAnimationFrame` loop. Update attributes only. Stop the loop when the tab is hidden or the drawing is off screen. Keep each frame under 8 ms on a mid-range phone.
- One redirect at most, from `www` or HTTP.
- Ads (phase 6) load after the consent choice and after the tool is usable, in reserved space. Compare speed with ads off and on. If LCP or INP leaves the "good" range, remove a slot.

### How to measure, free

| When | Tool | Checks |
|---|---|---|
| Every push | Lighthouse in GitHub Actions, phone profile, median of 3 | Budgets, LCP, CLS, blocking time |
| Preview and each launch | openstatus.dev/play/checker | TTFB from 28 regions, including Toronto, London, Frankfurt, Paris, Sao Paulo, Sydney |
| Preview and each launch | globalwebsitespeedtest.com | First and repeat load from 8 regions |
| Monthly after launch | Cloudflare Web Analytics, Search Console, PageSpeed Insights | Real visitors |

Run each location three times and record the middle value in `docs/speed-log.md`. The first request in a quiet location can be slower, because the file may not be cached there yet. These free tools list no Mexican, Spanish or Italian location, so use real visitor data for those countries.

## 20. Responsive rules

**Test sizes, every page, both themes:** 320, 360, 390, 430, 600, 768, 820, 1024, 1280, 1440, 1920 and 2560 px wide. Also phone landscape (844 x 390), handheld PC (1280 x 800), 200% browser zoom, and text enlarged to 200%.

**Pass means:** no sideways page scrolling, no cut or overlapping text, nothing hidden behind a fixed bar, every control at least 44 px, and the next action visible without hunting.

| Part | Phone, under 600 | Tablet, 600 to 1023 | Desktop, 1024 and up |
|---|---|---|---|
| Header | Logo and theme on one line, links on the next | One line | One line |
| Controller drawing | Full width | At most 720 px, centered | At most 763 px, right of the words |
| Main button | Fixed at the bottom, clear of the safe area | Below the instruction | Below the instruction |
| Live numbers | Three in a row under the instruction | Three in a row | In the dark strip under the drawing |
| Both sticks | Always on one drawing | Always on one drawing | Always on one drawing |
| Before and after | Stacked, "after" directly under "before" | Side by side | Side by side |
| Buttons and triggers | Diagram on top, list below | Side by side | Side by side |
| Tables | Each row becomes a labelled block | Table | Table |
| Calculator fields | One column, number keypad | Two columns | Two columns with the result beside them |
| Footer | Two columns of links | Three columns | Four columns |
| Ad slot | Reserved height for its size, never fixed | Same | Same, optional side column |

- On phones, hide the introduction while a test runs and keep the current instruction next to the drawing, so both are visible without scrolling.
- Phone landscape: drawing left, action right, header not fixed.
- Use fluid sizes and container queries before adding a breakpoint. Use `dvh`, not `vh`, for screen height.
- Above 1440 px the content stays at 1240 px and the color bands run edge to edge.
- Calibration on a phone: show the working test and say that calibration needs a computer. Never show a dead button.
- Playwright takes screenshots of each page at 360, 768 and 1440 px and compares them. It checks for sideways overflow at every size above.

## 21. Images, icons, fonts and text

| Asset | Format | Rule |
|---|---|---|
| Controller drawing, other diagrams, icons, logo | SVG | Sharper and smaller than WebP for line art. Inline above the fold, file below it. Optimize it. Up to 15 KB each |
| Photos and screenshots | AVIF with WebP fallback, in `<picture>` | Widths 480, 800 and 1200. Up to 60 KB on phones and 120 KB on desktop |
| Social preview images | PNG or JPEG, 1200 x 630 | Up to 150 KB. Not WebP, because some link previews do not read it. Visitors never download it with the page |
| App icons | PNG and SVG | Sizes 180, 192, 512 and one maskable |

- Every image has `width`, `height` and accurate `alt`. Decorative ones have `alt=""`.
- Load images below the fold with `loading="lazy"` and `decoding="async"`. Never lazy-load what is visible first.
- Use photos only where they help, such as where dirt collects under a stick. The owner takes them or has a written licence. No AI-made controllers, no copied product photos.
- Generate sizes at build time with Astro's image tools. Keep originals out of the published folder.

**Fonts.** Red Hat Display and Red Hat Text, subset to the characters in use, WOFF2, 30 KB or less together. Languages added later get their own subset through `unicode-range`. Use `font-display: swap` with a fallback whose size is adjusted to match, so text does not jump.

**Text.** Body 17 px, never under 14 px. Lines up to 68 characters. No text inside images. Live numbers use tabular figures.

## 22. Keywords and content

No page is guaranteed to rank. Each page below has one main search, one job and its own evidence, so pages do not compete with each other.

### Keyword map

From the owner's keyword guide of December 27, 2026: US Google searches a month, KWS Trends, December 2025 to November 2026. Similar terms can share a volume, so do not add them. Titles live in `src/data/pages.ts`.

| Page | Main search | Also covers |
|---|---|---|
| `/` | gamepad tester (49,500) | controller tester, controller test (33,100), joystick tester |
| `/stick-drift-test/` | stick drift test (6,600) | controller drift test, how much stick drift is normal, deadzone test (210) |
| `/fix-stick-drift/` | how to fix stick drift (12,100) | what causes stick drift (1,900), how to fix controller drift, repair or replace, Hall effect or potentiometer |
| `/fix-stick-drift/ps5/` | how to fix stick drift ps5 (14,800) | ps5 stick drift fix (1,900), dualsense edge stick drift (320) |
| `/fix-stick-drift/xbox/` | how to fix stick drift on xbox controller (5,400) | xbox controller calibration (880), how to calibrate xbox controller (390) |
| `/controller-button-test/` | controller button test (320) | bumper works only sometimes, button skips |
| `/controller-vibration-test/` | controller vibration test (1,600) | controller rumble test, vibration not working |
| `/ps5-controller-test/` | ps5 controller tester (1,900) | dualsense tester (720), ps5 controller not connecting to pc (1,000), ps4 controller tester (590) |
| `/xbox-controller-test/` | xbox controller tester (1,900) | test xbox controller on pc, bumper and trigger test |
| `/used-controller-test/` | how to test a used controller (no estimate) | second-hand controller checklist |
| `/how-we-test/` | our own method | circularity test (70), stick drift percentage |

**On hold for hardware:** `/ps5-controller-calibration/` (2,400) and `/ps4-controller-calibration/` (210). Do not publish either before section 14 is complete.

**Later, only with help of their own:** `/ps4-controller-test/` and `/ps5-controller-not-connecting-to-pc/`. Until then, both are sections of the PS5 page.

**Languages:** English first. German is the strongest first test (controller testen, 8,100). A fluent speaker has to check it.

Difficulty, Bing demand and AI prompt volumes were not measured. Use the main phrase naturally in the title, H1, first paragraph and one internal link. Do not repeat it to reach a density.

### What each page must contain

| Page | Direct answer first | Original part no rival can copy | Facts to source |
|---|---|---|---|
| `/` | What you connect, what you learn, how long it takes | Guided result with one next action | Browser support |
| `/stick-drift-test/` | What reading suggests drift, and what does not | Eight-direction scatter explained with our own recordings | One step is about 0.008 on 256-step sticks |
| `/fix-stick-drift/` | Clean first, then replace. Calibration does not repair wear | Route based on the visitor's own reading, warranty, skill and local prices | Warranty terms and repair guides, linked to the maker or iFixit |
| `/ps5-controller-calibration/` | When calibration helps, when it harms, what can be undone | Backup before the first write, and before and after close-ups | Upstream project |
| `/ps4-controller-calibration/` | Same, plus: a permanent save cannot be restored | Tick box, retest before saving | Upstream project |
| `/xbox-controller-test/` | What the browser can read, and that it cannot calibrate Xbox controllers here | Xbox layout, stick and trigger result | Microsoft support pages |
| `/controller-vibration-test/` | Which browsers can run the motors | Side by side motor test with the visitor's own yes or no answers | Browser documentation |

Below the tool, each page explains in this order: how to run it, what the result means, what to do next, what it cannot tell. There is no word target. A section that repeats another page is deleted and linked instead.

### Rules against thin, copied or low-value text

1. Write every sentence for this site. Never paste or lightly reword a rival, a manual or another page here.
2. Keep `docs/sources.md`: each factual claim, its source link and the date checked. No source means no claim.
3. Automatic check: compare every pair of indexable pages, without header and footer. Fail when over 15% of eight-word sequences match. Legal pages are exempt.
4. By hand, before publishing: search Google for three distinctive sentences from the page, in quotation marks. Rewrite any that already exist elsewhere.
5. Publish no page whose tool is missing or marked "coming soon". Hide the home page's unfinished steps from the public version.
6. Text may be drafted with AI, but Ali or another named person checks every page against the tool and its sources. Say on `/how-we-test/` how the text is made and checked, and only what is true.
7. No invented experience, statistics, quotes, reviews or dates.
8. Original evidence: after phase 2, publish a dated table of the owner's own controllers with each reading, and how it was taken.

### Publishing gate, for each page

- [ ] The tool works on this page and answers its main search
- [ ] The first paragraph answers the question without scrolling on a desktop
- [ ] It offers something the top five results do not. Write down what
- [ ] Every claim is in `docs/sources.md`
- [ ] The duplicate check and the quotation search pass
- [ ] A person read it aloud and corrected it
- [ ] Title, description, H1, canonical, structured data and social image are set
- [ ] Links lead in from two pages and out to the next step

## 23. Reliability

### States that must work

No controller, controller not reported until a press, unknown layout, two controllers, unplugged mid-test, low battery or sleep, tab hidden mid-test, browser without WebHID, storage blocked or full, JavaScript off, offline, damaged share link, and slow network. Each has its own message that says what to do next. Each has an automated test.

### Browsers

| Browser | Test | Calibrate |
|---|---|---|
| Chrome and Edge on Windows and Mac, last two versions | Full | Yes |
| Firefox, last two versions | Full | Message |
| Safari on Mac and iPhone, last two versions | Full, sizes and layout | Message |
| Chrome on Android | Full | Message in version 1 |

Playwright's WebKit is close to Safari but is not Safari. Check once by hand on a real iPhone and a real Android phone before launch.

### Smoothness

- The needle follows the stick with no smoothing that hides jitter. Keep 60 frames a second on a mid-range phone.
- No layout movement when a controller connects, a result arrives or an ad fills.
- Nothing is lost on refresh: an unfinished test can be resumed or restarted.

### Release checks

1. Types, unit, browser, accessibility, link, duplicate, budget and SEO checks pass. Zero console errors.
2. Preview is opened on a real phone and a real computer with a real controller.
3. After deploy, a smoke test fetches every sitemap URL, `robots.txt`, `ads.txt` when used, and a wrong address, which must return 404.
4. If it fails, roll back to the previous Cloudflare Pages deployment, then investigate.

A daily GitHub Actions job repeats step 3 and opens one issue on failure. Broken external links are checked weekly.

**Service worker (phase 5).** Cache only the versioned test page files. Fetch HTML from the network first, with the cache as fallback. Never cache calibration code across versions. Include a documented way to switch it off.

## 24. Usefulness

### What rivals already offer, checked 27 December 2026 on their own pages

| Site | Already offers | Not described on the page we read |
|---|---|---|
| gpadlab.com | 25 tests, a 0 to 1000 score, three languages | Before and after, calibration, repair cost |
| gamepadla.com/test | Guided steps, letter grade, shareable result | Calibration, before and after |
| joycheck.io | Drift and deadzone tests with repair guides | Before and after view |
| dualshock-tools.github.io | Real PlayStation calibration | A plain diagnosis first, a repair route |

So a tester, a score, a guided test or a share link alone is not special. hardwaretester.com, the largest rival, could not be read automatically, so compare it by hand with a real controller. BracketSight must win on the joined-up path: reading, plain-word cause, right action, safe calibration with a backup, and proof.

### Where the phase 2 build stands

It gives a result, checks buttons and triggers, and suggests a next step. It still has no repair route, history, before and after view or calibration, so it does not yet offer the full path above. No real controller or phone has been tested. Do not publish it as it is.

### Visitor test, before launch

Ask five people who do not know the site, at least two with a faulty controller and at least two on phones. Give no help.

| Task | Pass |
|---|---|
| Get a first reading after connecting | Within 10 seconds, 5 of 5 |
| Finish the full test | Within 3 minutes, 4 of 5 |
| Say in their own words what is wrong and what to do | 4 of 5 |
| Say what calibration can and cannot fix | 4 of 5 |
| Find the before and after view | 4 of 5 |

Record the results in `docs/usefulness.md`, fix the failures, and repeat the failed tasks. Never publish these as reviews.

