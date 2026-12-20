# Baseline (before the optimisation pass)

Commit `25880e0` (branch `claude/gifted-meitner-mr8w3k`), measured 2026-12-20.

## How it was measured

- **Client:** Playwright drives the production build (`vite preview`), 1440×900, Chromium.
  - The view is Europe at zoom 4.5 (`#c=10,48,4.5`).
  - **Flights:** 1,200 simulated (≥1000 as the prompt asks). A new report arrives every 3rd poll; the other polls repeat the same payload, as a CDN-cached response would.
  - **Network:** tiles and external APIs are mocked, so numbers do not depend on the network.
  - **Script:** the harness is not in the repo. It is described here so it can be re-run with the same steps.
- **GPU:** this container has none. Chromium renders with SwiftShader (software), so **FPS numbers are not representative of a laptop**. They are only useful as a same-machine before/after comparison.
- **API:** `node scripts/bench-api.mjs --json` runs the real `api/airspace.js` and `api/news.js` handlers against simulated upstreams with fixed latency:
  - **ADS-B:** 190–310 ms.
  - **RSS:** 120–700 ms per feed, and one feed always times out.
  - **CDN:** simulated, keyed by URL and honouring `s-maxage`.
  - **Traffic:** 10 users pan, zoom and poll over Europe (100 requests in 30 s); news is requested every 10 s for 10 minutes.
  - The real providers are not reachable from this container.

## Numbers

| Item | Value |
|---|---|
| Entry chunk `index-*.js` | 1,166 kB raw / **327.9 kB gzip** (maplibre + satellite.js + app) |
| Entry CSS | 148.8 kB / 40.1 kB gzip (all fontsource subsets: latin, latin-ext, cyrillic, greek, vietnamese) |
| Lazy chunks | deckViz 119.4 kB gz, h3-js 63.8 kB gz, debug-hooks 69.1 kB gz, `dist` 46.9 kB gz, webgl-device 35.5 kB gz |
| Initial JS (entry) gzip | 327.9 kB |
| First map render (navigation → `map.loaded()`) | **7,326 ms** (DOMContentLoaded 251 ms). Boot waits for the OpenFreeMap probe (up to 3.5 s) before creating the map. |
| Requests in the first 60 s | 128 (tiles and APIs mocked) |
| FPS over 20 s (software GL) | avg 2.8, min 2.1, **p95 frame time 483 ms** |
| Hidden tab, 60 s | 0 requests, 0 map renders. However, a job run through `trigger()` re-armed itself without checking for a hidden tab (a latent bug). |
| JS heap (after GC) | 16.4 MB at 60 s → 17.3 MB at 5 min (**+5.5 %**) |
| Aircraft counters, 5 min | 45 polls, 15 new reports, 30 repeated → 15 rebuilds, 0 GeoJSON `setData` |
| `/api/airspace` | with simulated CDN: p50 **240 ms**, p95 **324 ms**, hit ratio **0.35**; origin only: p50 250 ms, p95 328 ms, hit ratio 0.28 |
| `/api/news` | with CDN: p95 20 ms, hit ratio 0.98; origin (cold miss): p95 **5,026 ms**, because every miss waits for the slowest feed's 5 s timeout |

> The API rows were re-measured with the final `scripts/bench-api.mjs` (real-time clock, CDN with stale-while-revalidate) by running it against the `api/` of this commit. An earlier version of the bench ran at 10× speed and did not apply that speed to the handlers' own timers.
