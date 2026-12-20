# Completamento v5 — report

Verified on a local `vite preview` (the `api/` functions run through `scripts/dev-api.js`) with Playwright, CSP from `vercel.json` active.
The Vercel preview URL was not reachable from this environment: items marked **(preview)** must be confirmed there.
FPS cannot be measured here (software rendering gives ~3 fps before and after), so the ≥45 avg / ≥30 min criterion is **not verified**.

| § | Item | Status | Proof / note |
|---|------|--------|--------------|
| 1 | Already-done items (dock icons, globe, glass, conflicts, intel wire, telemetry bar, PERF, SGP4, TLE) | ✅ not touched | regression run: 0 CSP errors, icons/layers intact |
| 2 | Pipeline `update-gpsjam.yml` / `update-firms.yml` → orphan `data` branch | ✅ | both runs succeeded; `data` has gpsjam.geojson (1914 cells, 2026-12-18), firms.geojson (3500), meta.json |
| 2 | `/api/data/[name]` allowlist + `s-maxage=1800, stale-while-revalidate=3600` | ✅ | code + `tests/dataset.test.js`; **(preview)** `features.length>0` |
| 2 | UI counts + last update, "DATI NON DISPONIBILI — ultimo aggiornamento: X" on failure | ✅ local | `src/lib/dataset.js`, layer text `N CELLE … AGG. <data>` |
| 2 | No GeoJSON on main | ⚠️ partial | `.gitignore` + `ignoreCommand` in place; files still on `main` until the merge |
| 3 | Dock ≤64px, flyout on hover/click, closed at start, status dot per icon | ✅ | dock 52px measured; screenshots `dock-*.png` |
| 4 | Aircraft: no GeoJSON rebuild without new data | ✅ | 20 s window: before 22 `setData`, after 0; deck rebuilds = new reports (1/1); same-ts polls skipped |
| 4 | Tension/counters only on data change | ✅ | status written only when text changes (`statusWrites` = 1) |
| 4 | ADS-B centre quantised (0.5°/0.1°), 429 backoff | ✅ pre-existing | `api/_lib/airGrid.js`, phase 1 |
| 4 | avg ≥45 / min ≥30 FPS on laptop | ❌ not measurable here | PERF readout now shows `media / min` over 30 s; run with `?debug` |
| 5 | Escape audit | ✅ | 17 HTML write points in 11 files; all go through `html\`\``/`escapeHtml`/`raw()` of vetted markup; XSS fixtures render as text |
| 5 | News from `/api/news` (no rss2json) | ✅ | no `rss2json` in repo; client calls `/api/news` |
| 5 | "RSS_FALLBACK" on conflicts | ✅ explained | by design: GDELT geo fails/times out (6 s) → BBC/Al Jazeera RSS headlines; not a bug |
| 5 | `/api/intel-ai` guards | ✅ | same-origin check, per-IP token bucket (429 + Retry-After), 6 KB body / 500-char question limit, server-fetched news, shared cached recap |
| 5 | Theme ×10 | ✅ | 0 style reloads, icons/layers intact, no duplicate popups |
| 5 | Phase 3 (Fusion, Tension 72 h, IODA, NOAA, area AI, AOI, palette, WHAT-IF) | ✅ local | e2e on mocked APIs; screenshots `fusion-alerts.png`, `whatif.png`, `aoi.png` |
| 5 | Aircraft click opens AIR dossier (not the GPS cell below) | ✅ | `aircraft-dossier.png` |

Open points: set `GEMINI_API_KEY` / `WINDY_API_KEY` on Vercel (UI keeps saying they are missing); `FIRMS_MAP_KEY` secret used by the pipeline.
