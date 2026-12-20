# Verifica finale (fase 5, ripetuta dopo il debug)

**Fase di debug (20/12/2026):** checklist ripetuta in locale sulla build di produzione con le correzioni (desktop e mobile, tema scuro e chiaro). Sulla preview reale `aegis-osint-git-claude-gifted-meitner-mr8w3k-osint-50ae.vercel.app` (deployment Ready) **non è stato possibile**: risponde `302 Protected by Vercel Authentication` e il connettore Vercel di questa sessione vede solo il progetto `gigi-web` (BL-008). Le voci restano quindi verificate **solo in locale**.

Differenze dopo il debug: 1 → l'età compare (`DATI VECCHI · 7 S FA · Failed to fetch`); 4 → voli, navi e satelliti nascosti in archivio; 9 → ✅ (link `?v=` mai visitato si apre offline, banner con età della cache, `docs/debug/bl003-bl004-after-offline-link.png`); modalità prestazioni non più automatica (suggerita).


**Dove è stata eseguita:** in locale sulla build di produzione (`npm run build` + `vite preview`), con Chromium/Playwright a 1440×900 e 390×844, API simulate (le fonti reali non sono raggiungibili dal container) e, dove indicato, con la CSP di `vercel.json`.
**Non eseguita sulla preview Vercel:** nel team Vercel collegato non esiste il progetto AEGIS (c'è solo `gigi-web`) e `aegis-osint-taupe.vercel.app` non è raggiungibile da qui (BL-008). Le voci sono quindi *parziali* finché il proprietario non le ripete sulla preview.

Legenda: ✅ verificato · ❌ non soddisfatto (vedi `docs/BACKLOG.md`) · ◐ parziale

| # | Voce | Esito | Prova |
|---|---|---|---|
| 1 | Tutti i layer si attivano e mostrano stato | ◐ (solo locale) | 16/16 layer hanno stato e testo (live, errore con motivo: «EONET HTTP 404», «AGGIUNGI WINDY_API_KEY SU VERCEL»). dati vecchi con età (BL-002 ✅). [desktop](desktop-layers-all.png) · [mobile](mobile-layers-all.png) |
| 2 | Cambio tema ×10 | ✅ | 39 layer di stile prima e dopo, 0 popup/dossier duplicati, tema coerente. [desktop](desktop-theme-after-10.png) · [mobile](mobile-theme-after-10.png) |
| 3 | Ricerca, what-if, AOI, palette, menu contestuale, dossier | ✅ | palette [desktop](desktop-palette.png) · [mobile](mobile-palette.png); menu contestuale (clic destro / pressione lunga) [desktop](desktop-contextmenu.png) · [mobile](mobile-contextmenu.png); ricerca → risultati; what-if, AOI e dossier nei test end-to-end (nessun errore, escape verificato con payload ostili) |
| 4 | Timeline: apertura, slider, play/pausa, «nessuno snapshot», vista ferma | ◐ | Funziona su snapshot **simulati**: [replay](desktop-timeline-replay.png) · [nessuno snapshot](desktop-timeline-no-snapshot.png) · [mobile](mobile-timeline-replay.png). La vista (centro, zoom, pitch, rotazione) è identica prima e dopo 5 spostamenti dello slider. **Non verificata su dati reali: vedi sotto** |
| 5 | Link `?v=` | ✅ | Ricarica da storage pulito: layer, centro, zoom, istante e timeline ripristinati; `v` malformato, enorme o con `<script>` ignorato senza errori (test unitari + end-to-end) |
| 6 | Export PNG e briefing Markdown | ✅ | PNG con legenda e timestamp (`docs/phase4/export-example.png`), `.md` con intestazione di provenienza (`docs/phase4/briefing-example.md`); anche con la CSP di produzione |
| 7 | Mobile 390×844 | ✅ | Nessun controllo fuori schermo, nessun testo < 10 px, focus visibile (audit automatico, 0 problemi). Il flyout layer è alto al massimo 72 vh. Il bottone PERF della barra di stato non c'è su mobile: si usa quello del dock |
| 8 | Modalità prestazioni | ✅ | On → `localStorage.aegis_perf=1` → dopo il ricaricamento è ancora attiva → off. Desktop e mobile |
| 9 | Offline | ✅ (solo locale) | Il root già visitato si apre dalla cache (shell + ultimo stato API) [screenshot](offline-root.png), dopo il debug anche un link `?v=` mai visitato si apre e un banner dichiara ora ed età dei dati in cache (BL-003, BL-004 ✅) |
| 10 | Nessun errore in console | ✅ | 0 `pageerror` e 0 `console.error` (esclusi i fallimenti di rete dovuti all'allowlist del container) in tutte le sessioni |

## Storico della timeline sul ramo `data`

- Snapshot esistenti: **1** per FIRMS e **1** per GPS jamming (`hist_firms_2026122000`, `hist_gpsjam_2026122000`).
- Intervallo coperto: un solo istante, **2026-12-20 00:00Z**; nessun intervallo.
- I workflow pianificati girano solo dal ramo predefinito: la pipeline con lo storico parte (ogni 6 h) dopo il merge su `main`; una finestra di 72 h si riempie in 3 giorni, con snapshot ogni ~6 h.
- Quindi la timeline **non è verificata sui dati reali**: tutte le prove usano snapshot simulati con lo stesso formato.

## Da ripetere sulla preview (proprietario)

1. Apri la preview del branch `claude/gifted-meitner-mr8w3k` e ripeti le voci 1–10.
2. `GET /api/data/hist_index` deve elencare gli snapshot; `GET /api/spaceweather`, `/api/outages`, `/api/news` devono rispondere con `ok:true`.
3. Con `?debug=1` la barra di stato mostra fps, media, minimo e p95 (criteri di `docs/perf/AFTER.md`).
4. Imposta `GEMINI_API_KEY` e `WINDY_API_KEY` anche per l'ambiente **Preview** di Vercel.
