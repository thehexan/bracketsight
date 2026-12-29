# Status

**Online at bracketsight.com since December 28, 2026.** All 20 public pages, the redirects, the security headers, `/ads.txt` and the ad code were checked on the live address.

**Phase 5, ahead of phase 4: search pages and launch.** The parts that need no hardware or accounts are built and tested with simulated controllers. Phase 2 is still open: the thresholds have not been tuned with real recordings. Phase 4, calibration, is on hold.

## Finished

- Phase 1. The owner approved the look on December 27, 2026, then replaced it the same day.
- New look on every page: orange field, live controller drawing, Red Hat fonts. Approved by the owner on December 27, 2026. Section 9 of the specification describes it.
- Reserved, labeled ad space on the testing and repair pages. It is off until `ADS=on` is set for the build.
- Phase 2 engine, guided test, example and recording tool.
- Phase 3: close-up of the eight rest points, one-word verdicts, local history, before and after, share link, `/report/`, `/fix-stick-drift/` with a cost comparison, `/controller-vibration-test/`, both sticks live on one drawing, and continuing an unfinished test after a refresh.
- Fixed after the owner's review: saved results show every measurement, buttons and triggers included; two tests in one minute get different names; a price such as "-5" is refused and explained.
- Phase 5 so far: `/xbox-controller-test/`, a trigger vibration test, common questions on the tool pages, offline use, a sharing picture for each tool page, redirects for three old addresses, a check for the live site, a daily check that waits for launch, and an IndexNow script that refuses to run before launch.
- The owner's keyword guide is applied: new titles and headings, `/ps5-controller-test/`, `/used-controller-test/` with a checklist, and drift guides for PS5 and Xbox. The footer is grouped, and guides open the repair finder with their controller selected.
- `check:site` now also finds words glued together beside a link.
- The owner's UX review of December 28 is applied:
  - No number appears before its source is clear. The strip says "Waiting for input", "Simulated example" or "Live" with the controller's name.
  - The connection step sits directly under the title. "Controller not detected?" opens live help, and two controllers can be told apart.
  - Step, instruction and count come from one place (`src/lib/view/guide.ts`). A single direction can be repeated. Buttons keep their places.
  - `/controller-button-test/`: ten paced taps and a hold, shown as prompts against presses.
  - A replay of each release separates a short bounce from a lasting offset.
  - Buyers are asked for each button in a random order, and a silent one is named.
  - Results start with their limit and with what was tested or skipped. Comparisons warn when the browser, connection or controller changed.
  - A shared link names skipped checks, and its contents can be read before it is copied.
  - The repair finder asks whether other games are affected, and hides questions that cannot change the answer.
- Google's AdSense code (`pub-2801570923331123`) is on every public page since December 28, with matching policies and `/ads.txt`. It stays off `/report/`. See `docs/launch.md`.
- On phones the live numbers sit under the drawing, so the button bar cannot cover them.
- For an Xbox stick that rests steadily off center, the repair finder suggests Microsoft's free recalibration tool before a repair.
- December 29, 2026:
  - `/privacy` leads to the privacy policy in one step. The addresses of the old money tools still answer 404.
  - All three testers follow the controller somebody presses, say so when one is unplugged, and are not disturbed by a stuck button. Unknown layouts get numbers and a next step. The screen stays on during a test.
  - A stuck button, a trigger that stops short and very strong drift are reported in plain words. No limit was changed.
  - `src/data/tested-controllers.ts` holds real tests only and is empty. `TESTING-CHECKLIST.md` is the form.
  - The repair guides have original drawings, safety notes, help for a new stick that sits off center, warranty countries and a byline. Microsoft's warranty length was found.
  - Titles are at most 60 characters and descriptions 140 to 155, which `check:site` enforces.
- Standard folders, one stylesheet for each part, and ESLint.
- The About page gives fuller details about Ali Hassan and Lehexan, at the owner's request. Section 16 of the specification is updated to match.
- `docs/sources.md` records every outside claim. `docs/usefulness.md` has the visitor test, still empty.
- `check:site` also checks title and description length and uniqueness, inline styles and "coming soon". `check:speed` runs Lighthouse on the tool pages.

## Test results

- December 29: 124 unit tests and 463 browser tests in Chromium, Firefox and WebKit. All pass. 84 page views at 360 and 1280 pixels in both themes, with 3,456 keyboard stops, found no problem. Of the 12 new tests for controllers, 11 fail in Chromium on the earlier version.
- Stress test on the live site, December 28: 1,900 requests with up to 60 at once and no failure, 33,672 random actions with a misbehaving simulated controller, two minutes at 60 frames a second with steady memory, and complete tests in three engines by a robot that follows the instructions on screen. No errors on the site.
- Layout shift on wide screens was missed at first, because only a phone profile was measured. It is now tested on every page at four widths, with late fonts. GitHub runs it on Linux, where fonts differ.
- December 28, after the lighter orange: a crawl in three engines visited every page on desktop and phone, pressed 984 buttons and options, and opened every link, 21 external ones included. No errors.
- December 28: 106 unit tests, and 405 browser tests in Chromium, Firefox and WebKit. All pass.
- New look: 83 unit tests, and 276 browser tests in Chromium, Firefox and WebKit. All pass. Looking at it by eye found two flaws, both fixed: the left vibration ring was cut off, and one instruction left a single word on its own line.
- Before the new look: 83 unit tests, and 270 browser tests in Chromium, Firefox and WebKit. All pass. This was the first run in Firefox and WebKit. It found a select too short to tap in WebKit, and a false error when a vibration test was stopped. Both are fixed.
- Lighthouse: see `docs/speed-log.md`.

## Not tested

- **No real controller, real phone or real Safari.** Every result so far comes from simulated input, and the vibration test has never moved a real motor.
- Speed was measured on the live site from the owner's connection only: first byte in 0.34 to 0.39 s from Hostinger's cache, first content in 0.7 to 0.9 s. No other country has been measured.
- The five-person visitor test has not been done, and nobody has read the text aloud or searched for its sentences on Google (section 22).

## How to record a controller

1. Run `npm run dev` and open http://localhost:4321.
2. Open http://localhost:4321/#record, connect the controller, press any button and choose "Start full test".
3. When it ends, open "Recording tool", choose the condition you already know, and save.
4. Record each controller at least twice. Healthy ones matter as much as faulty ones.

## Decisions

- One or two spikes fit neither "healthy" nor "unstable" in section 6, so the site asks for a repeat. If the repeat is the same, it shows the readings and says the cause is unclear.
- Spikes are counted per sample, so a faster screen counts more. Each recording includes its sample rate.
- A controller with an unknown layout gets the live drawing but no guided test.
- During a stick test the drawing moves in on that stick. Its box keeps its size, so nothing moves.
- A stick that improved in one reading and got worse in another is reported as "no clear change".
- A shared link stores measurements, not verdicts. The verdict is worked out again when the link is opened, and a link whose numbers disagree with its own plot is refused.
- History keeps the maker only. The full controller name is stored just for an unfinished test, for up to 30 minutes.
- The repair finder offers calibration only for a stick that was replaced and settles. A unit test tries every combination.
- The vibration test asks where each motor is felt, because the standard does not say which handle holds which motor.
- Menu labels are short so that they fit one line on a tablet. The footer and text use the full names.

## Gaps

- No screenshot comparison tests. Reference pictures have to be made on the machine that compares them, so add them when GitHub Actions runs.
- This repository is public on GitHub (`thehexan/bracketsight`). The earlier money tools are in its history, at the tag `money-tools-final`.
- Not taken from the review: counting visits and finished tests, because the specification allows no event tracking in version 1.
- `npm audit` reports nothing. Three packages that Astro uses while building are held at patched versions under `overrides` in `package.json`. Remove them when Astro has caught up.
- Hosting is at Hostinger, not Cloudflare as the specification planned. Every build writes an `.htaccess` with the same headers and redirects, tested on Apache. The first deployments failed, because the panel was still set to Next.js.

## Next

1. Owner: connect a real controller, check that the drawing follows, run the vibration test, and save recordings.
2. Tune `thresholds.ts` with them.
3. Phase 4, PlayStation calibration, is on hold. The owner has no spare PS5 controller, and section 14 does not allow calibration to go public before it is checked on real hardware.
4. Owner: follow `docs/launch.md`, starting with a private preview.
