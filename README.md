# BracketSight Controller Lab

Test a game controller in the browser, find the likely cause of a fault, get one recommended fix, and prove whether it worked. No account, no download, and nothing is sent to a server.

## Start

Needs Node 22.23.4 or newer.

```bash
npm install
npx playwright install   # once, for the browser tests
npm run dev              # http://localhost:4321
```

`npm run build:preview && npm run preview` serves the built site at http://localhost:4322. `npm run check` runs every check.

## Documents

- `SPEC.md`: the full specification
- `STATUS.md`: what is done, tested and next
- `docs/launch.md`: going live, and AdSense
- `docs/`: also sources, speed measurements and the visitor test

## Good to know

- `npm run build` makes the public site, and Hostinger runs it for every push to `main`. `npm run build:preview` makes a private one: `noindex`, with a preview notice.
- After changing the controller drawing or logo, run `npm run preview`, then `node scripts/make-images.mjs` to redraw the icons and sharing pictures.
- `node scripts/analyze-recording.ts file.json` replays a controller recording with the current limits.

The code belongs to Lehexan (SMC-Private) Limited. Notices for open-source work are in `licenses/`.
