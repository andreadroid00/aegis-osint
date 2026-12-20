# Changelog

## 5.0.0 — in corso

### Debug completo
- **Offline:** un link `?v=` mai visitato si apre anche senza rete (app shell unica precaricata con gli asset); banner OFFLINE con ora ed età della cache, layer marcati `stale`.
- **Aerei:** icone non più tagliate o schiacciate da globo, rilievo, inclinazione o aloni delle etichette; voli oltre l'orizzonte esclusi.
- **Tension Score:** misura l'eccesso sopra il normale (una giornata ordinaria passa da 93 a 0/100); la scheda mostra valore, livello normale e peso.
- **Stati:** `DATI VECCHI · 7 MIN FA · motivo`; `retryAfter` nullo se assente.
- **Timeline:** voli, navi e satelliti nascosti in archivio (nessun dato storico), la barra elenca cosa resta live.
- **Modalità prestazioni:** suggerita con un avviso, non più attivata da sola.
- **Ricerca:** testo dei risultati sui token (10,5 px su mobile).
- **GitHub:** `main` unito nel branch (solo commit di dati, rimossi); PR senza conflitti.

### Fase 5 — qualità, CI, documentazione
- **Qualità:** Prettier (`format`, `format:check`) applicato a tutto il codice con un solo commit di sola formattazione; ESLint senza regole disattivate globalmente.
- **Test:** 187 test (da 150). Copertura delle funzioni pure (`src/lib`, `api/_lib`): statement 77,3 → 90,0 %, rami 64,0 → 79,2 %. Nuovo `test:coverage`. Input ostili su tutti gli 11 endpoint (`tests/api-inputs.test.js`).
- **Codice morto** rimosso in un commit separato (export e CSS non usati).
- **Sicurezza:** 13 punti di scrittura HTML in produzione, tutti con `html```/`escapeHtml`/`formatAiMarkdown`; URL esterni solo via `safeUrl`.
- **CI** (`.github/workflows/ci.yml`): lint, format, test, build, `check:edge`; dimostrata con rami sonda.
- **Documentazione:** README, CLAUDE.md, `docs/DECISIONS.md` (41–52), `docs/BACKLOG.md` (9 voci aperte), `docs/final/CHECKLIST.md` con screenshot.

### Fase 4 — timeline, viste condivisibili, export
- **Timeline 72 h** (bottone TIMELINE): slider orario e play/pausa. FIRMS e GPS jamming dagli snapshot del branch `data` (si usa l'ultimo snapshot non successivo all'istante scelto), sismi dal feed USGS, Fusion Alerts ricalcolate sull'archivio (solo FIRMS, GPS, sismi, EONET), Tension dallo storico di questo dispositivo. Voli, navi, satelliti e notizie non sono ricostruiti e la barra lo dice. Durante il replay AOI e notifiche sono sospese e il tag in alto diventa ARCHIVIO.
- **Viste condivisibili:** `?v=` (base64url, validato) con centro, zoom, rotazione, inclinazione, globo/piano, layer attivi, bersaglio aperto (voli e Fusion Alerts) e istante della timeline; la barra degli indirizzi segue la vista; pulsante CONDIVIDI. I vecchi link `#c=lon,lat,zoom` funzionano ancora.
- **Esporta:** PNG della mappa a pixel ratio ≥2 con legenda dei layer visibili, data/ora (LIVE o ARCHIVIO) e attribuzioni; briefing AI in Markdown con intestazione di provenienza (.MD nel pannello Intel).

### Ottimizzazione — prestazioni, grafica, backend
Misure prima/dopo in `docs/perf/BASELINE.md` e `docs/perf/AFTER.md`.
- **Client:** maplibre e satellite.js caricati in lazy (entry JS 328 → 53 kB gzip); font solo latin/latin-ext con i pesi usati (CSS 40 → 19,5 kB gzip); boot senza attesa di 3,5 s sulla basemap.
- **Scheduler unico** (`core/scheduler.js`): pausa completa a scheda nascosta (corretto il bug di `trigger()` che si riarmava), aggiornamenti non essenziali sospesi durante pan/zoom, ricalcoli con debounce di 250 ms.
- **Aerei:** culling sul viewport con margine, etichette deck.gl con alone spesso, callsign in grassetto e quota FL/GND, priorità per zoom (militari, emergenze, alta quota), nessuna sovrapposizione (anche sotto i pannelli); storia tracce limitata e potata dopo 10 min.
- **UI incrementale:** pannello notizie e lista layer aggiornati per id/hash; miniature con dimensioni e `loading="lazy"`.
- **Modalità prestazioni automatica** se il frame supera 40 ms per 3 s, con avviso discreto.
- **Grafica:** colori nei token, scrollbar a tema, focus visibile su input e mappa, testi minimi più grandi su mobile, flyout layer non più fuori schermo su mobile.
- **Backend:** circuit breaker con backoff esponenziale per fornitore, fallback `stale:true` ovunque, cache ADS-B per bucket di zoom (hit ratio 0,35 → 0,49), news con scadenza di 2 s (p95 a freddo 5,0 → 2,0 s), rate limit per IP su news, log JSON senza dati personali, `npm run check:edge`.
- **Bug corretti:** picking FIRMS rotto in modalità prestazioni; posizione dei pannelli nascosti persa al ricaricamento.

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
