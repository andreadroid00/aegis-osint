# CLAUDE.md — AEGIS OSINT v5

## Comandi
- `npm run dev` — Vite + le funzioni `api/` eseguite da `scripts/dev-api.js` (nessun login Vercel)
- `npm test` — Vitest (`tests/`) · `npm run test:coverage` — copertura solo di `src/lib` e `api/_lib` · `npm run lint` — ESLint · `npm run format:check` / `format` — Prettier (template `html``` non riformattati) · `npm run check:edge` — le funzioni `api/` non importano moduli Node · `npm run build` — output `dist/`
- `PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.js node scripts/make-icons.mjs` — rigenera le icone PNG PWA

## Architettura
```
index.html            scheletro DOM (nessun onclick inline)
src/main.js           bootstrap: registra i layer, crea la mappa, avvia polling
src/core/             store, scheduler, ctx, map (stile/tema/proiezione), events (click/hover UNA volta),
                      layerRegistry, layerKit (z-order), icons, tactical (scia/lock), tension
src/layers/*.js       un layer per file (+ _factory.js per i layer GeoJSON "semplici")
src/styles/           tokens.css (design tokens), base.css, components.css
src/ui/               pannelli (panels.js), dossier (card laterale), ricerca, chrome (topbar/drawer), news, AI, CCTV
src/lib/              funzioni pure testabili: escape, geo, orbit, aircraft, ais, markdown, format
api/*.js              funzioni edge Vercel; api/_lib/ = http, cache, rateLimit, rss, dedupe, prompts…
scripts/              pipeline dati Python (branch orfano `data`) + dev-api
```
Convenzioni: codice e commenti in inglese, testi UI in italiano. API → `{ ok, data, source, ts, error? }`.
**Mai** inserire dati esterni in HTML senza `html\`\``/`escapeHtml`/`textContent`; ogni URL passa da `safeUrl()`.
Niente `onclick` inline, niente funzioni su `window`. Registra gli eventi mappa solo con `registerInteractive`.

deck.gl: `core/deck.js` (hub lazy) + `layers/deckViz.js`; la factory accetta `deck:{build, animated, pickLayer, area}`. Basemap: `core/mapStyle.js` (+ fallback Carto in `core/map.js`). Intro/rotazione: `core/cinematic.js`.

Timeline 72 h: `lib/timeline.js` (puro) + `core/timeline.js` (replay: i layer factory espongono `setReplay(data|null)`, `getLiveData()`; store `timeline.t`, null = live). Viste condivisibili `?v=`: `lib/urlState.js` (encode/decode validati) + `core/urlState.js`. Export: `lib/exportDoc.js`, `core/exportMap.js` (PNG con legenda), `exportAiMarkdown` in `ui/aiPanel.js`.

Fusion: `lib/fusion.js` (motore puro) + `core/fusionConfig.js` (regole/pesi) + `core/signals.js` (raccolta segnali) + `layers/fusion.js`. Strumenti mappa (what-if, AOI) si registrano con `core/tools.js`; AOI in `lib/aoi.js` + `core/aoi.js`; palette in `ui/palette.js`; menu contestuale in `ui/contextMenu.js`. Le API esterne senza chiave (IODA, NOAA) passano da `api/outages.js` e `api/spaceweather.js` (parser puri in `api/_lib/`).

## Come aggiungere un layer
1. Crea `src/layers/mio.js`. Per un layer GeoJSON semplice usa `defineGeoJsonLayer({ id, label, icon, group, refreshEvery, sourceId, layers:[{group:'points', spec}], load(), popup() })`; `load()` ritorna `{data, stats?, text}` o lancia.
2. Per un layer custom esporta un oggetto con `init/onStyleReload/setVisible/refresh/getStats/destroy` (vedi `aircraft.js`). `onStyleReload` deve ricreare sorgenti e layer (dopo `setStyle` sono spariti) con `upsertGeoJson`/`addLayer(map, spec, zGroup)`.
3. Icone: `defineIcon(name, svg)` in `core/icons.js` (registrate su `styleimagemissing`).
4. Click: `registerInteractive(layerId, { click(feature, e) })`; dossier con `openDossier({ coords, build(expanded) })` (dati strutturati, l'escape lo fa il renderer).
5. Stato per la UI: `setLayerStatus(id, 'live'|'loading'|'stale'|'error', testo)`, statistiche con `setStats(id, {...})`.
5b. Per mostrare dati storici nella timeline, il layer factory espone `setReplay(data|null)` e `getLiveData()` (null = tornare al live); un layer custom deve ascoltare lo store `timeline.t`.
6. Registralo in `src/main.js` (`registry.register`). La card nella sidebar è generata automaticamente (`filters`, `legend`, `actions` opzionali).

## Pipeline dati
`.github/workflows/update-gpsjam.yml` (gpsjam, tle, storia) e `update-firms.yml` (firms, storia) chiamano `_data-pipeline.yml`: ripristina tutto il branch orfano `data`, rigenera i propri file, aggiorna `meta.json` e fa force-push di un solo commit (stesso gruppo di concurrency). Il client legge `/api/data/<nome>`. Non committare file dati su `main`.
