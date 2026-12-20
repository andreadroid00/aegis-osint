# After the optimisation pass

Measured 2026-12-20 on branch `claude/gifted-meitner-mr8w3k`. The setup is the same as in [BASELINE.md](BASELINE.md):
- Playwright with the production build at 1440×900;
- 1,200 simulated flights over Europe;
- mocked tiles and APIs;
- software GL (SwiftShader);
- `scripts/bench-api.mjs` for the API.

**About FPS:** this container has no GPU, so FPS is only a same-machine comparison. It says nothing about a real laptop.

## Criteria table

| Item | Target | Before | After | Outcome |
|---|---|---|---|---|
| Initial JS (gzip) | < 400 kB | 327.9 kB (one entry chunk) | **52.6 kB** entry + 272.9 kB maplibre (lazy chunk, loaded during boot) = 325.5 kB | ✅ The first-load total is about the same. maplibre now downloads in parallel with the icons and the basemap probe. satellite.js (10.9 kB gz) and h3-js load only when needed. |
| Entry CSS (gzip) | — | 40.1 kB | **19.5 kB** | ✅ Latin and latin-ext only; JetBrains Mono 400/600/700 and Space Grotesk 400/700; `font-display: swap`. |
| First map render | < 2.5 s | 7,326 ms | 5,726 ms | ⚠️ Not met here. SwiftShader shader compilation dominates; DOMContentLoaded is 54 ms. Boot no longer waits up to 3.5 s for the basemap probe (400 ms cap). Needs a real-device check. |
| FPS with 1000+ flights (auto-perf off) | avg ≥45, min ≥30 | avg 2.8, min 2.1, p95 483 ms | avg 2.7, min 2.3, p95 433 ms | ❌ Not measurable without a GPU. Same order of magnitude as the baseline. |
| FPS, auto-perf on (default) | — | — | **avg 33.1, min 17, p95 33 ms** | ⚠️ Auto-perf switched to performance mode after about 3 s over 40 ms. On software GL that gives a 12× improvement, still under 45/30. |
| GeoJSON `setData` with no new data | 0 | 0 (15 rebuilds / 15 new reports) | 0 (16 rebuilds / 16 new reports, 30–32 repeated polls skipped) | ✅ |
| Hidden tab, 60 s | 0 requests, 0 renders | 0 / 0, but a latent bug: `trigger()` re-armed while hidden | 0 / 0, bug fixed: one scheduler, timers cleared when hidden | ✅ |
| Heap over 5 min | Δ < 20 % | 16.4 → 17.3 MB (+5.5 %) | 17.3 → 17.9 MB (+3.5 %); auto-perf on: 15.8 → 16.2 MB (+2.5 %) | ✅ Track history is capped at 600 points per aircraft and 120k in total; a flight gone for 10 min is pruned. |
| Flight labels: overlaps at z8 over Europe | 0 with 500+ flights | (no labels) | **0** at z6, z8 and z10, in both themes, with 900 flights (84 / 82 / 11 labels) | ✅ Screenshots in [`labels/`](labels/). |
| Label contrast | ≥ 4.5:1 | — | Dark: 17.0 (civil) / 7.1 (military). Light: 17.2 / 6.7 | ✅ Thick SDF halo; callsign in bold; altitude 11 px (FL / GND). |
| `/api/airspace`, with simulated CDN | p50/p95 | 240 / 324 ms, hit ratio 0.35 | **215 / 319 ms, hit ratio 0.49** | ✅ The cache key uses a zoom bucket (4/6/8/10), shared between the client URL and the server. |
| `/api/airspace`, origin only | — | 250 / 328 ms, hit ratio 0.28 | 231 / 326 ms, hit ratio 0.35 | ✅ |
| `/api/news`, cold miss | p95 | 5,026 ms | **2,021 ms** | ✅ 2 s deadline: answers with the feeds that are in, plus `feeds.stale`. |
| `/api/news`, with CDN | — | p95 20 ms, hit ratio 0.98 | p95 20 ms, hit ratio 0.98 | = |
| `npm run check:edge` | green | (did not exist) | ✅ 11 Edge functions, no Node built-ins | ✅ It detects the h3-js `fs` import that broke the Edge deploy. |
| Tests | green | 102 | **131** | ✅ Backoff, rate limit, cache, ADS-B grid, news deadline, logs, check:edge, labels, track history. |

## Backend (§3)

- **Timeouts and stale data:**
  - every upstream has a timeout;
  - when one fails, the endpoint answers with the last copy, marked `stale:true` (`X-Aegis-Stale: 1` on `/api/data/*`);
  - with no copy, it returns 502 with `Retry-After`. Never an empty silent 200.
- **Backoff:** one circuit breaker per provider (`api/_lib/backoff.js`).
  - Exponential cooldown 5 s → 10 min on 5xx, timeouts and network errors.
  - At least 30 s on 429, or `Retry-After` if the provider sends it.
  - 4xx other than 429 do not trip it.
- **Cache-Control:** set per endpoint (table in the README). No `Vary` is needed: responses depend on the URL only, and Vercel adds `Accept-Encoding` itself. Errors are `no-store`.
- **Rate limits per IP:**
  - intel-ai: 6 burst, then 1 per 20 s, per mode;
  - news: 20 burst, then 1 per 3 s.
  - Both return 429 with `Retry-After`; documented in the README.
- **Logs:** one JSON line per event (`api/_lib/log.js`): `upstream_error`, `all_providers_failed`, `feeds_partial`. No IP and no request content.

## Graphics audit (§2.2–2.3)

Run with all layers on, at 1440×900 and 390×844, in dark and light themes. The checks are automated (DOM geometry, contrast, focus) and backed by screenshots in [`audit/`](audit/).

| Check | Status |
|---|---|
| Text overflowing panels | ✅ none found |
| News badges overlapping | ✅ none (`news-actions-left` wraps) |
| Legend and status contrast, light theme | ✅ min 4.73:1 (dark 7.04:1) |
| Dossier scrolls; not behind the dock | ✅ |
| Dock icon alignment | ✅ spread ≤ 1.5 px |
| Loading and error states as text | ✅ every `error`/`stale` status has a text label |
| Tooltips, popups and panels inside the viewport | ✅ fixed: on mobile the layer flyout was 804 px tall and ran off the top (`#sidebar` beat `.panel` max-height) |
| Scrollbars match the theme | ✅ fixed: thin, token-coloured scrollbars everywhere (there were none) |
| Visible keyboard focus | ✅ fixed: text inputs and selects had `outline:none` with only a 1 px border change; the map canvas had an inline `outline:none` from the map library |
| Small text on mobile | ✅ fixed: 9–9.5 px micro labels now use `--fs-2xs`, which becomes 10.5 px on mobile |
| Hex colours outside tokens | ✅ moved to `tokens.css` (`--high`, `--idle`, `--scrim`, `--space-glow`…). The only `#000` left is a CSS mask, not a colour. |
| Transitions and reduced motion | ✅ every transition uses `--t-fast`/`--t-slow`; `prefers-reduced-motion` turns them off, along with the intro, rotation and deck animations |

## Bugs found along the way

- **FIRMS in performance mode:** FIRMS reused the deck id `firms-deck` for a different layer type. deck.gl threw on every frame and picking returned nothing. Fixed: the layer is now `firms-dot`, and `pickLayer` can be an array.
- **Panel positions:** a hidden panel's saved position was reset to 8,8 on reload. Fixed in `clampToViewport`.

## Not met, honestly

- **FPS ≥45/30 and first render < 2.5 s** cannot be shown in this container (no GPU). Both should be measured on a real device: open `?debug=1`, then the status bar shows fps, average, minimum and p95.
- Auto-perf can switch on in slow environments, such as a screen recorder. The opt-out is `localStorage.aegis_autoperf = '0'`.
