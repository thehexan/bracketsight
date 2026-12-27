# Status

**Phase 3: Diagnosis, history and report.** Built and tested with simulated controllers. Phase 2 is still open: the thresholds have not been tuned with real recordings.

## Finished

- Phase 1. The owner approved the look on December 27, 2026.
- Phase 2 engine, guided test, example and recording tool.
- Phase 3: close-up of the eight rest points, one-word verdicts, local history, before and after, share link, `/report/`, `/fix-stick-drift/` with a cost comparison, `/controller-vibration-test/`, both dials side by side from 600 px, and continuing an unfinished test after a refresh.
- Fixed after the owner's review: saved results show every measurement, buttons and triggers included; two tests in one minute get different names; a price such as "-5" is refused and explained.
- The About page gives fuller details about Ali Hassan and Lehexan, at the owner's request. Section 16 of the specification is updated to match.
- `docs/sources.md` records every outside claim. `docs/usefulness.md` has the visitor test, still empty.
- `check:site` also checks title and description length and uniqueness, inline styles and "coming soon". `check:speed` runs Lighthouse on the tool pages.

## Test results, December 27, 2026

- 83 unit tests, and 270 browser tests in Chromium, Firefox and WebKit. All pass. This was the first run in Firefox and WebKit. It found a select too short to tap in WebKit, and a false error when a vibration test was stopped. Both are fixed.
- Lighthouse: see `docs/speed-log.md`.

## Not tested

- **No real controller, real phone or real Safari.** Every result so far comes from simulated input, and the vibration test has never moved a real motor.
- Nothing is online, so nothing has been measured by country.
- The five-person visitor test has not been done, and nobody has read the text aloud or searched for its sentences on Google (section 22).

## How to record a controller

1. Run `npm run dev` and open http://localhost:4321.
2. Connect the controller, press any button and choose "Start the full test".
3. When it ends, open "Recording tool", choose the condition you already know, and save.
4. Record each controller at least twice. Healthy ones matter as much as faulty ones.

## Decisions

- One or two spikes fit neither "healthy" nor "unstable" in section 6, so the site asks for a repeat. If the repeat is the same, it shows the readings and says the cause is unclear.
- Spikes are counted per sample, so a faster screen counts more. Each recording includes its sample rate.
- A controller with an unknown layout gets the live dials but no guided test.
- During a stick test there is one large dial. Both appear side by side when both sticks matter. The box keeps its height, so nothing moves.
- A stick that improved in one reading and got worse in another is reported as "no clear change".
- A shared link stores measurements, not verdicts. The verdict is worked out again when the link is opened, and a link whose numbers disagree with its own plot is refused.
- History keeps the maker only. The full controller name is stored just for an unfinished test, for up to 30 minutes.
- The repair finder offers calibration only for a stick that was replaced and settles. A unit test tries every combination.
- The vibration test asks where each motor is felt, because the standard does not say which handle holds which motor.
- Menu labels are short so that they fit one line on a tablet. The footer and text use the full names.

## Gaps

- No screenshot comparison tests. Reference pictures have to be made on the machine that compares them, so add them when GitHub Actions runs.
- GitHub Actions has never run. This is now its own repository, so it will run after the first push to GitHub.
- `npm audit` reports some issues in tools used while building. Nothing affected is sent to visitors.
- Xbox warranty terms could not be read automatically. See `docs/sources.md`.

## Next

1. Owner: connect a real controller, check that the needles follow, run the vibration test, and save recordings.
2. Tune `thresholds.ts` with them.
3. Phase 4, PlayStation calibration, is on hold. The owner has no spare PS5 controller, and section 14 does not allow calibration to go public before it is checked on real hardware.
4. Work that needs no hardware: the Xbox page, the offline service worker and the rest of phase 5.
