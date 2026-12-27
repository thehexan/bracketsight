# BracketSight Controller Lab

A free website that tests a game controller, explains the fault, suggests one fix and proves whether it worked. It will replace bracketsight.com when the owner approves the switch.

Read `SPEC.md` (the rules) and `STATUS.md` (what is done and next) before changing anything. Build one phase at a time.

## Commands

| Command                            | Does                                                                         |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`                      | Site at http://localhost:4321                                                |
| `npm run build && npm run preview` | The built site at http://localhost:4322, with the real headers               |
| `npm run check`                    | Format, types, unit tests, build, site rules, browser tests in three engines |
| `npm run check:speed`              | Lighthouse on the tool pages                                                 |

## Where things are

- `src/lib/engine/`: pure functions, no page access. Numbers in, results out.
- `src/lib/*-view.ts`, `live-view.ts`, `report-page.ts`, `fix-finder.ts`: connect the engine to a page.
- `src/lib/share.ts`: the share link. Everything read from a link is checked and worked out again.
- `src/data/`: pages, owner facts and source links.
- `docs/sources.md`: every outside claim. No source, no claim.

## Do not break

- No deploy, live-domain change, paid service or calibration code without the owner's approval.
- Calibration is never the advice for a worn stick.
- No controller name, serial number, address or reading leaves the browser.
- Never report a hardware test that a person did not run.
- No inline styles or outside scripts: the security policy blocks them.
- No employer, client, phone number or address on the site.
