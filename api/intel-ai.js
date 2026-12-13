export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: 'MISSING_GEMINI_KEY',
      message: 'Aggiungi GEMINI_API_KEY nelle Environment Variables di Vercel per attivare il briefing AI.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const mode = ['ask', 'cascade', 'infowar'].includes(body.mode) ? body.mode : 'recap';
    const question = String(body.question || '').trim().slice(0, 500);
    const items = Array.isArray(body.items) ? body.items.slice(0, 28) : [];
    const simContext = body.simContext || null;

    // Digest compatto per risparmiare token/minuto sul Free Tier
    const feedDigest = items
      .map((n, idx) => {
        const flags = [n.critical ? 'CRIT' : '', n.breaking ? 'NEW' : ''].filter(Boolean).join('/');
        const shortDesc = String(n.desc || '').slice(0, 140);
        return `${idx + 1}. [${n.src || 'WIRE'}${flags ? '|' + flags : ''}] ${n.title}${shortDesc ? ' — ' + shortDesc : ''}`;
      })
      .join('\n');

    const systemInstruction =
      'Sei l’analista strategico OSINT di AEGIS. Rispondi in italiano chiaro, oggettivo e operativo. ' +
      'Escludi cronaca leggera, sport o spettacolo. Non usare tabelle ASCII con caratteri + o |; usa solo titoli ### e punti elenco.';

    let userPrompt = '';

    if (mode === 'ask') {
      userPrompt = `NOTIZIE ATTIVE:\n${feedDigest}\n\nDOMANDA:\n${question}`;
    } else if (mode === 'cascade') {
      userPrompt =
        `SIMULAZIONE EFFETTO DOMINO ("WHAT-IF"):\n` +
        `Coordinate: ${simContext?.lat}, ${simContext?.lon} (Raggio: ${simContext?.radiusKm || 140} km)\n` +
        `Cavi sottomarini impattati: ${(simContext?.cables || []).join(', ') || 'Nessuno rilevato nel raggio'}\n` +
        `Navi AIS nell'area: ${simContext?.shipsCount || 0} (Militari/SAR: ${simContext?.milShips || 0})\n` +
        `Velivoli nell'area: ${simContext?.airCount || 0}\n\n` +
        `Fornisci una valutazione tecnica in 3 sezioni:\n` +
        `### 1. IMPATTO TELECOMUNICAZIONI & ROTTE\n` +
        `### 2. RISCHI ENERGETICI & LOGISTICI (24-72H)\n` +
        `### 3. SCENARIO PROBABLE & CONTROMISURE`;
    } else if (mode === 'infowar') {
      userPrompt =
        `ANALISI COMPARATIVA DELLE FONTI (INFO-WAR):\n` +
        `Confronta i titoli seguenti evidenziando differenze di enfasi e copertura tra fonti occidentali/europee e internazionali, oltre a eventuali discrepanze numeriche o fattuali.\n` +
        `Mantieni un tono analitico e neutrale, senza tabelle ASCII. Usa 3 sezioni:\n` +
        `### 1. INDICE DI DIVERGENZA TRA FONTI\n` +
        `### 2. CONFRONTO TEMATICO OCCIDENTE VS INTERNAZIONALE\n` +
        `### 3. DISCREPANZE FATTUALI O SEGNALI DI AMPLIFICAZIONE\n\n` +
        `NOTIZIE:\n${feedDigest}`;
    } else {
      userPrompt =
        `Genera un RECAP INTELLIGENCE sintetico delle notizie geopolitiche, militari, cyber ed emergenziali.\n` +
        `Usa esattamente queste 4 sezioni con punti elenco:\n` +
        `### 1. ALLERTE CRITICHE\n` +
        `### 2. ULTIMA ORA\n` +
        `### 3. CYBER & INFRASTRUTTURE\n` +
        `### 4. QUADRO GENERALE\n\n` +
        `NOTIZIE:\n${feedDigest}`;
    }

    // Modelli con Free Tier attivo su Google AI Studio
    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
    let lastError = 'AI_UNAVAILABLE';

    for (const model of models) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 1800
            }
          })
        });

        const data = await apiRes.json();
        if (!apiRes.ok) {
          lastError = data?.error?.message || `HTTP_${apiRes.status}`;
          continue;
        }

        const reply =
          data?.candidates?.[0]?.content?.parts
            ?.map(p => p.text || '')
            .join('\n')
            .trim() || '';

        if (reply) {
          return res.status(200).json({ reply, model, mode, ts: new Date().toISOString() });
        }
      } catch (err) {
        lastError = err?.message || 'NETWORK_ERROR';
      }
    }

    return res.status(429).json({ error: 'GEMINI_QUOTA_OR_MODEL', message: lastError });
  } catch (err) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err?.message || 'Errore interno' });
  }
}
