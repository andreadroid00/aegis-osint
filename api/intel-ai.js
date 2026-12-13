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
    const question = String(body.question || '').trim().slice(0, 600);
    const items = Array.isArray(body.items) ? body.items.slice(0, 45) : [];
    const simContext = body.simContext || null;

    const feedDigest = items
      .map((n, idx) => {
        const flags = [n.critical ? 'CRITICA' : '', n.breaking ? 'ULTIMA_ORA' : ''].filter(Boolean).join('/');
        return `${idx + 1}. [${n.src || 'WIRE'}${flags ? ' | ' + flags : ''}] (${n.timeStr || ''}) ${n.title} — ${n.desc || ''}`;
      })
      .join('\n');

    const systemInstruction =
      'Sei l’analista strategico OSINT di AEGIS v4.0. Rispondi in italiano chiaro, tecnico e operativo. ' +
      'Escludi cronaca leggera, sport o spettacolo. Completa sempre tutte le sezioni senza troncare le frasi.';

    let userPrompt = '';

    if (mode === 'ask') {
      userPrompt = `CONTESTO NOTIZIE ATTIVE:\n${feedDigest}\n\nDOMANDA OPERATORE:\n${question}`;
    } else if (mode === 'cascade') {
      userPrompt =
        `SIMULAZIONE EFFETTO DOMINO ("WHAT-IF") SU INFRASTRUTTURA CRITICA:\n` +
        `Coordinate impatto: ${simContext?.lat}, ${simContext?.lon} (Raggio: ${simContext?.radiusKm || 120} km)\n` +
        `Cavi sottomarini nel raggio: ${(simContext?.cables || []).join(', ') || 'Nessuno rilevato'}\n` +
        `Unità navali AIS nell'area: ${simContext?.shipsCount || 0} (di cui militari/SAR: ${simContext?.milShips || 0})\n` +
        `Velivoli nell'area: ${simContext?.airCount || 0}\n\n` +
        `Analizza in 3 brevi sezioni:\n` +
        `### 1. IMPATTO TELECOMUNICAZIONI & ROTTE\n` +
        `### 2. RISCHI ENERGETICI & LOGISTICI (24-72H)\n` +
        `### 3. CONTROMISURE & SCENARIO PROBABLE`;
    } else if (mode === 'infowar') {
      userPrompt =
        `ANALISI GUERRA COGNITIVA & DIVERGENZA NARRATIVA:\n` +
        `Confronta i titoli e le fonti seguenti identificando differenze di framing tra media occidentali/europei e internazionali, eventuali campagne coordinate o narrazioni polarizzanti.\n` +
        `Struttura in 3 sezioni:\n` +
        `### 1. INDICE DI DIVERGENZA NARRATIVA\n` +
        `### 2. NARRATIVE DOMINANTI A CONFRONTO\n` +
        `### 3. SEGNALI DI AMPLIFICAZIONE / DISINFORMAZIONE\n\n` +
        `NOTIZIE:\n${feedDigest}`;
    } else {
      userPrompt =
        `Genera un RECAP INTELLIGENCE completo e strutturato delle notizie geopolitiche, militari, cyber ed emergenziali.\n` +
        `Usa esattamente queste 4 sezioni:\n` +
        `### 1. ALLERTE CRITICHE\n` +
        `### 2. ULTIMA ORA\n` +
        `### 3. CYBER & INFRASTRUTTURE\n` +
        `### 4. QUADRO GENERALE\n\n` +
        `NOTIZIE RACCOLTE:\n${feedDigest}`;
    }

    const models = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-4-neon'];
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
              maxOutputTokens: 2400,
              thinkingConfig: { thinkingBudget: 0 }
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

    return res.status(502).json({ error: 'GEMINI_FAILED', message: lastError });
  } catch (err) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err?.message || 'Errore interno' });
  }
}
