# BracketSight Controller Lab

A free website that tests a game controller, explains the fault, suggests one fix and proves whether it worked. It will replace bracketsight.com when the owner approves the switch.

Read `SPEC.md` (the rules) and `STATUS.md` (what is done and next) before changing anything. Build one phase at a time.

## Commands

| Command                            | Does                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev`                      | Site at http://localhost:4321                                                      |
| `npm run build && npm run preview` | The built site at http://localhost:4322, with the real headers                     |
| `npm run check`                    | Format, lint, types, unit tests, build, site rules, browser tests in three engines |
| `npm run check:speed`              | Lighthouse on the tool pages                                                       |
| `npm run check:live -- <address>`  | Opens every page of a running site and checks its answers                          |

## Where things are

- `src/lib/engine/`: pure functions, no page access. Numbers in, results out.
- `src/lib/sim/`: simulated controllers, for the example and the tests.
- `src/lib/view/`: words, plots and small page helpers. `src/lib/storage/`: history, recordings and the share link. Everything read from a link is checked and worked out again.
- `src/client/`: the scripts that connect the engine to a page. `live/` runs the guided test, `tap-test.ts` the button test.
- `src/lib/view/guide.ts`: every instruction during a test. Change the words there and nowhere else.
- `src/styles/`: one file for each part, joined in `index.css`. The order matters.
- `src/data/`: pages, owner facts, source links and the AdSense settings. `tested-controllers.ts` holds real tests only; without a record a controller stays “Untested”. `TESTING-CHECKLIST.md` is the form.
- `src/lib/engine/pads.ts`: which controller a page listens to. All three testers share it.
- `public/`: `_headers` and `_redirects` (every build turns them into `.htaccess` for Hostinger), the offline worker `sw.js` and the sharing pictures.
- Page titles, descriptions and kinds are in `src/data/pages.ts`. The sitemap, footer, tests and checks all read it.
- `docs/launch.md`: the owner's steps for going live and for AdSense.
- `docs/sources.md`: every outside claim. No source, no claim.

## Do not break

- No ad script on `/report/`: a shared result is part of its address. `check:site` enforces it.
- **A push to `main` deploys to bracketsight.com.** Run `npm run check` first.
- A number on screen always says whose it is. Simulated numbers are never saved or shared.
- Describe what the browser received. Do not name a cause from one reading.
- No deploy, live-domain change, paid service or calibration code without the owner's approval.
- Calibration is never the advice for a worn stick.
- No controller name, serial number, address or reading leaves the browser.
- Never report a hardware test that a person did not run.
- No page may start with /loans, /paycheck, /aca, /property, /trades, /guides, /glossary or /authors until July 2027: Google was asked to hide those addresses.
- No inline styles or outside scripts: the security policy blocks them.
- No employer, client, phone number or address on the site.
