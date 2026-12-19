# Changelog

## 5.0.0 — in corso

### Fase 1 — fondamenta
- Migrazione a Vite/ES modules; `app.js` monolitico sostituito da `src/` modulare con layer a interfaccia comune.
- **Sicurezza:** XSS eliminato (escape centralizzato, `safeUrl`, API solo-dati); CSP; AI same-origin con rate limit, input validati, notizie recuperate dal server e delimitate come non attendibili; recap condiviso/cachato.
- **Correttezza:** cambio tema stabile (icone e layer ripristinati, handler registrati una volta); previsione passaggi satellitari reale (SGP4); rimossi TLE fittizi (+ scarto TLE > 30 giorni); ISS trail disegnato; swath/cerchi corretti ad antimeridiano e poli; id notizie hash(link+titolo) e dedup normalizzato; conteggio conflitti reale.
- **Prestazioni:** statistiche aerei solo a dati nuovi, rendering a 1–2 Hz; cache ADS-B su griglia con backoff 429; payload ADS-B ridotto.
- **Dati:** pipeline su branch orfano `data` (un solo commit), TLE e storia 72 h inclusi, `ignoreCommand` su Vercel, `api/data/[name]`.
- **News:** `api/news` (parser RSS/Atom/RDF, dedup, geotag) al posto di 15 chiamate rss2json dal client.
- **PWA:** service worker senza versione manuale; icone PNG; manifest.
- **Rimosso:** radio ATC/SDR, scanlines, `onclick` inline, globali su `window`, dipendenze da unpkg/jsdelivr (ora npm bloccate).

### Fase 2 — design system "Cinematic 3D"
- Token di design (`src/styles/tokens.css`), pannelli glass trascinabili, dock, barra di stato, dossier laterale con sparkline, bottom sheet mobile, tema chiaro, modalità prestazioni, `prefers-reduced-motion`.
- Basemap vettoriale propria (OpenFreeMap) con fallback Carto, atmosfera, terminatore a bande e luci delle città, cambio tema senza `setStyle`.
- deck.gl: colonne FIRMS, esagoni H3 GPS jam estrusi, anelli conflitti, onde sismiche, impulsi sui cavi, scia con gradiente; caricato in lazy.
- Intro cinematica (prima visita) e auto-rotazione; icone SVG coerenti; palette sicura per daltonismo con test; `styleguide.html` (solo dev).

### Fase 3 — nuove funzionalità
- **Fusion Alerts:** convergenza di ≥2 fonti indipendenti su griglia H3, punteggio spiegabile (regole e pesi in `src/core/fusionConfig.js`), anelli pulsanti e archi sul globo, pannello ordinato per punteggio.
- **Tension Score** solo su dati globali, con scomposizione per componente e storico 72 h (locale).
- **Internet outages** (IODA) con cavi vicini evidenziati; **meteo spaziale** (NOAA SWPC): badge Kp/G/brillamento e ovale aurorale.
- **Briefing AI per area** (clic destro), **passaggi satellitari** su un punto, **WHAT-IF** con raggio trascinabile e conteggi su dati reali.
- **Aree di interesse** con notifiche del browser (scheda aperta); **palette comandi** Ctrl/⌘+K con scorciatoie (`?`).
