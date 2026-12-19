# AEGIS OSINT v5

Dashboard di *situational awareness* geopolitica su globo 3D (MapLibre GL): aerei ADS-B, navi AIS, satelliti con previsione dei passaggi, GPS jamming, anomalie termiche, conflitti, sismi, meteo, cavi sottomarini, webcam, notizie e briefing AI. Solo dati pubblici aggregati su infrastrutture, eventi e mezzi; nessuna funzione di profilazione di persone.

> **Stato:** Fasi 1–3 (fondamenta, grafica "Cinematic 3D", Fusion Alerts e strumenti di analisi) completate. Timeline/replay, condivisione ed export e la chiusura qualità sono le fasi 4–5 (vedi `docs/DECISIONS.md`).

![Desktop](docs/screenshots/desktop.png)
![Dossier](docs/screenshots/desktop-dossier.png)
<img src="docs/screenshots/mobile.png" width="260"> <img src="docs/screenshots/mobile-dossier.png" width="260">

![Fusion Alerts](docs/screenshots/fusion.png)
![WHAT-IF](docs/screenshots/whatif.png)
![Aree di interesse](docs/screenshots/aoi.png)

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
npm run lint
npm run build && npm run preview
```

## Variabili d'ambiente (Vercel)

| Nome | Uso |
|---|---|
| `GEMINI_API_KEY` | briefing AI (opzionale) |
| `GEMINI_MODELS` | lista di modelli separati da virgola (opzionale) |
| `WINDY_API_KEY` | webcam (opzionale) |
| `DATA_REPO` | `owner/repo` da cui leggere il branch `data` (default: questo repo) |
| `FIRMS_MAP_KEY` | *secret GitHub* per la pipeline FIRMS (opzionale) |

## Deploy

1. Importa il repo su Vercel (Vite viene rilevato; output `dist/`, funzioni in `api/`).
2. Imposta le variabili sopra.
3. Lancia **una volta** a mano il workflow *Update data* (Actions → Run workflow): crea il branch orfano `data`. Poi gira ogni 6 ore e non genera deploy.

## Sicurezza

CSP stretta in `vercel.json`, output HTML sempre con escape (`src/lib/escape.js`), API same-origin con rate limit sull'AI, nessun contenuto non attendibile nei prompt senza delimitatori. Dettagli in `docs/DECISIONS.md`.
