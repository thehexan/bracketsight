# Speed log

Lab measurements only. Nothing has been measured by country, because no preview is online yet.

## December 27, 2026, phase 2 preview build, on a local server

| Page                    | Profile                             | Performance   | LCP             | CLS   | Blocking time |
| ----------------------- | ----------------------------------- | ------------- | --------------- | ----- | ------------- |
| Home, 3 runs            | Lighthouse phone, simulated slow 4G | 100, 100, 100 | 1.0, 1.0, 0.9 s | 0     | 0 ms          |
| Stick drift test, 1 run | Lighthouse phone, simulated slow 4G | 100           | 0.9 s           | 0     | 0 ms          |
| Home, 1 run             | Lighthouse desktop                  | 100           | 0.3 s           | 0.001 | 0 ms          |

Script time for each frame with the processor slowed four times: median 1.1 ms live and 1.3 ms in the range test. The slowest 5% took 1.8 ms and 2.1 ms or more. It ran at 60 frames a second. This excludes painting.
Layout shift when a controller connects: 0.003.

## December 27, 2026, phase 3 preview build, on a local server

`npm run check:speed`, middle of 3 runs, phone profile with the processor slowed four times. These are simulated connections, not countries.

| Connection                       | Performance, four tool pages | LCP            | CLS | Blocking time |
| -------------------------------- | ---------------------------- | -------------- | --- | ------------- |
| Broadband, 40 ms                 | 100                          | 0.25 to 0.27 s | 0   | 0 ms          |
| Slow 4G, 150 ms                  | 100                          | 0.91 to 0.93 s | 0   | 0 ms          |
| Very slow, 300 ms and 0.7 Mbit/s | 98                           | 1.81 to 1.83 s | 0   | 0 ms          |

Accessibility and best practices were 100 on every run. The heaviest page is 45.1 KB compressed, against a limit of 150 KB.
Both dials live, processor slowed four times: 60 frames a second, slowest 5% of frames 17.4 ms.

## December 27, 2026, new look, on a local server

`npm run check:speed`, 1 run for each connection, same phone profile.

| Connection                       | Performance, four tool pages | LCP            | CLS | Blocking time |
| -------------------------------- | ---------------------------- | -------------- | --- | ------------- |
| Broadband, 40 ms                 | 100                          | 0.29 to 0.30 s | 0   | 0 ms          |
| Slow 4G, 150 ms                  | 100                          | 0.95 to 0.96 s | 0   | 0 ms          |
| Very slow, 300 ms and 0.7 Mbit/s | 98                           | 1.85 to 1.86 s | 0   | 0 ms          |

Accessibility and best practices were 100 on every run. The heaviest page is 52.7 KB compressed.
Example running, processor slowed four times: 60 frames a second, slowest 5% of frames 16.8 ms.

## December 27, 2026, with the Xbox page and offline support, on a local server

`npm run check:speed`, middle of 3 runs, same phone profile.

| Connection                       | Performance, five tool pages | LCP            | CLS | Blocking time |
| -------------------------------- | ---------------------------- | -------------- | --- | ------------- |
| Broadband, 40 ms                 | 100                          | 0.26 to 0.30 s | 0   | 0 ms          |
| Slow 4G, 150 ms                  | 100                          | 0.92 to 0.94 s | 0   | 0 ms          |
| Very slow, 300 ms and 0.7 Mbit/s | 98                           | 1.82 to 1.84 s | 0   | 0 ms          |

Accessibility and best practices were 100 on every run. The heaviest page is 53.5 KB compressed.

## December 28, 2026, with the four new pages, on a local server

`npm run check:speed -- 1`, slow 4G only. All nine tool and guide pages score 100, with LCP from 0.92 to 1.02 s and no layout shift. The heaviest page is 54.1 KB compressed.

## December 28, 2026, after the UX review, on a local server

`npm run check:speed -- 1`, slow 4G only. All ten tool and guide pages score 100, with LCP from 0.91 to 0.95 s and no layout shift. The heaviest page is 61.1 KB compressed.

## December 28, 2026, public build with Google's AdSense script

`npm run check:speed -- 1` against the public build, slow 4G only: performance 96 to 100, LCP 0.91 to 1.01 s, no layout shift, blocking time 75 to 212 ms. Best practices fell from 100 to 77, because Google sets third-party cookies. No ad was shown yet, and ads will add more.

## December 28, 2026, styles inside the page, script parts fetched together

1 run for each of ten pages, on a local server. Before and after, largest content:

| Connection                       | Before         | After          |
| -------------------------------- | -------------- | -------------- |
| Broadband, 40 ms                 | 0.26 to 0.29 s | 0.21 to 0.27 s |
| Slow 4G, 150 ms                  | 0.91 to 0.95 s | 0.76 to 0.89 s |
| Very slow, 300 ms and 0.7 Mbit/s | 1.82 to 1.85 s | 1.51 to 1.55 s |

With Google's script on slow 4G: performance 99 to 100, 0.76 to 0.80 s, blocking time 78 to 124 ms.

Not visible in these numbers: Hostinger's servers near the visitor may now keep a page for ten minutes, and the next page is fetched when somebody points at its link. The old site took 0.62 s to its first byte from the owner's connection, because every page came from the main server.
