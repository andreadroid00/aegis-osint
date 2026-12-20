# AEGIS OSINT v5

Dashboard di *situational awareness* geopolitica su globo 3D (MapLibre GL): aerei ADS-B, navi AIS, satelliti con previsione dei passaggi, GPS jamming, anomalie termiche, conflitti, sismi, meteo, cavi sottomarini, webcam, notizie e briefing AI. Solo dati pubblici aggregati su infrastrutture, eventi e mezzi; nessuna funzione di profilazione di persone.

> **Stato:** v5 completa (fasi 1–5): fondamenta, grafica "Cinematic 3D", Fusion Alerts e strumenti di analisi, timeline 72 h, viste condivisibili, export, ottimizzazione, CI. Il merge su `main` pubblica la v5 e lo decide il proprietario. Bug e lacune note: `docs/BACKLOG.md`. Verifica finale: `docs/final/CHECKLIST.md`.

![Desktop](docs/screenshots/desktop.png)
![Dossier](docs/screenshots/desktop-dossier.png)
<img src="docs/screenshots/mobile.png" width="260"> <img src="docs/screenshots/mobile-dossier.png" width="260">

![Fusion Alerts](docs/screenshots/fusion.png)
![WHAT-IF](docs/screenshots/whatif.png)
![Aree di interesse](docs/screenshots/aoi.png)

<img src="docs/final/mobile-timeline-replay.png" width="260"> Timeline 72 h (replay).

*Gli screenshot usano dati di prova, non dati live.*

## Layer e fonti

| Layer | Fonte | Note |
|---|---|---|
| Aerei | airplanes.live → adsb.lol → adsb.fi (`api/airspace`) | failover, backoff su 429, cache su griglia |
| Navi | tile vettoriali `ais.openwaters.io` + `api/ships` | dossier per MMSI |
| Satelliti | CelesTrak → file TLE della pipeline | SGP4 nel client; passaggi a 24 h |
| GPS jamming | gpsjam.org (H3) | pipeline → branch `data` |
| Termico | NASA FIRMS | pipeline → branch `data` |
| Conflitti | GDELT Geo 2.0, fallback RSS (BBC, Al Jazeera) | solo dati, nessun HTML |
| Sismi / Hazard | USGS / NASA EONET | dal browser |
| Meteo | RainViewer | |
| Cavi | submarinecablemap.com | |
| Webcam | Windy (richiede `WINDY_API_KEY`) | |
| Notizie | 15 feed RSS parsati dal server (`api/news`) | |
| AI | Gemini (richiede `GEMINI_API_KEY`) | recap/info-war condivisi e cachati |

Se una fonte è giù la UI lo dice (pallino di stato + motivo su ogni card); non vengono mostrati dati inventati.

## Setup locale

```bash
npm ci
npm run dev        # http://localhost:5173 (le funzioni di api/ girano nel dev server)
npm test           # Vitest
npm run test:coverage  # copertura delle sole funzioni pure (src/lib, api/_lib)
npm run lint
npm run format:check   # Prettier (npm run format per applicarlo)
npm run check:edge # funzioni Edge senza moduli Node
npm run bench:api  # benchmark delle API con upstream simulati
npm run build && npm run preview
```

## Dove vederlo

- **Preview del branch v5:** `https://aegis-osint-git-claude-gifted-meitner-mr8w3k-osint-50ae.vercel.app` (protetta da Vercel Authentication: serve il login al team `osint-50ae`).
- **Produzione:** il dominio del progetto `aegis-osint` nel team `osint-50ae` (Vercel → Project → Domains), attivo dopo il merge su `main`. L'URL `aegis-osint-taupe.vercel.app` citato in passato non corrisponde a nessun deployment.

## Variabili d'ambiente (Vercel)

Vanno impostate **per ogni ambiente che le usa**: Production *e* Preview (Vercel → Settings → Environment Variables). Senza una chiave la funzione corrispondente lo dice nella UI, non inventa dati.

| Nome | Ruolo | Obbligatoria |
|---|---|---|
| `GEMINI_API_KEY` | briefing AI (recap, info-war, domande, area, what-if) in `api/intel-ai` | no |
| `GEMINI_MODELS` | modelli Gemini separati da virgola, in ordine di fallback | no |
| `WINDY_API_KEY` | webcam in `api/cam` | no |
| `DATA_REPO` | `owner/repo` da cui `api/data/*` legge il branch `data` (default: questo repo) | no |
| `FIRMS_MAP_KEY` | *secret GitHub Actions* (non Vercel) per scaricare NASA FIRMS nella pipeline | no |

Nessuna chiave viene mai inviata al client o scritta nei log.

## Deploy

1. Importa il repo su Vercel (Vite viene rilevato; output `dist/`, funzioni Edge in `api/`).
2. Imposta le variabili sopra (Production e Preview).
3. Lancia **una volta** a mano i workflow *Update …* (Actions → Run workflow): creano il branch orfano `data`. Poi girano ogni 6 ore e non generano deploy (`ignoreCommand` in `vercel.json`).
4. Ogni pull request verso `main` esegue la CI (`.github/workflows/ci.yml`): `npm ci`, lint, format check, test, build, `check:edge`. Non servono segreti.

## Pipeline dati e branch `data`

`update-gpsjam.yml` (GPS jamming, TLE, storia) e `update-firms.yml` (FIRMS, storia) chiamano `_data-pipeline.yml`, che ripristina il branch orfano `data`, rigenera i propri file, aggiorna `meta.json` e fa force-push di **un solo commit** (la storia non cresce). Contiene `gpsjam.geojson`, `firms.geojson`, `tle.txt`, `meta.json` e gli snapshot `hist_*` delle ultime 72 h. Il client li legge da `/api/data/<nome>` (lista bianca di nomi, cache CDN). Non si committano file dati su `main`.

## Timeline, viste condivisibili ed export

- **TIMELINE:** ultime 72 h con slider e play. Gli snapshot orari di FIRMS e GPS jamming vengono dalla pipeline (`hist_*` sul branch `data`): finché la pipeline non ne ha accumulati, la barra mostra «nessuno snapshot disponibile» invece di inventare dati. Gli snapshot FIRMS contengono al massimo 1500 punti (i più intensi).
- **CONDIVIDI:** copia un link `?v=…` con vista, layer, istante e bersaglio aperto.
- **PNG** (mappa con legenda e data) e **.MD** (briefing AI) dal pannello Intel o dalla palette (Ctrl/⌘+K).

## Limiti, cache e resilienza delle API

| Endpoint | Rate limit per IP | Cache-Control (ok) | Fallback |
|---|---|---|---|
| `/api/intel-ai` | 6 richieste di burst, poi 1 ogni 20 s (per modalità) → `429` + `Retry-After` | `s-maxage=1800` (recap/infowar), `no-store` per domande e simulazioni | `400 MISSING_GEMINI_KEY` se manca la chiave |
| `/api/news` | 20 di burst, poi 1 ogni 3 s → `429` + `Retry-After` | `s-maxage=120, stale-while-revalidate=600` | feed in cache con `stale:true` (`s-maxage=30`) |
| `/api/airspace` | — | `s-maxage=5, stale-while-revalidate=10` | settore in cache con `stale:true`, altrimenti `502` + `Retry-After` |
| `/api/data/<nome>` | — | `s-maxage=1800, stale-while-revalidate=3600` | ultima copia con header `X-Aegis-Stale: 1` |
| altri (`conflicts`, `satellites`, `cables`, `outages`, `spaceweather`, `ships`, `cam`) | — | per endpoint (`s-maxage` 60 s…24 h) | copia in memoria con `stale:true` |

Le richieste ADS-B sono quantizzate su una griglia che dipende dal bucket di zoom (4/6/8/10), così utenti vicini condividono la stessa chiave di cache CDN. Ogni fornitore esterno ha un circuit breaker con backoff esponenziale su `429`/`5xx`/timeout (`api/_lib/backoff.js`, rispetta `Retry-After`). I log sono righe JSON (`api/_lib/log.js`) senza IP né dati personali. `npm run check:edge` verifica che le funzioni Edge non importino moduli Node o pacchetti nativi. Le risposte non dipendono da header della richiesta, quindi non serve `Vary` oltre a quello che aggiunge Vercel (`Accept-Encoding`).

## Sicurezza

CSP stretta in `vercel.json`, output HTML sempre con escape (`src/lib/escape.js`), API same-origin con rate limit sull'AI, nessun contenuto non attendibile nei prompt senza delimitatori. Dettagli in `docs/DECISIONS.md`.
