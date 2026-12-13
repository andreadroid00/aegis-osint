export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(400).json({
      error: 'MISSING_GEMINI_KEY',
      message: 'Aggiungi GEMINI_API_KEY nelle Environment Variables di Vercel per attivare il briefing AI.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const mode = body.mode === 'ask' ? 'ask' : 'recap';
    const question = String(body.question || '').trim().slice(0, 500);
    const items = Array.isArray(body.items) ? body.items.slice(0, 45) : [];

    if (!items.length) {
      return res.status(400).json({ error: 'NO_NEWS_CONTEXT', message: 'Nessuna notizia caricata nel feed.' });
    }

    const feedDigest = items
      .map((n, idx) => {
        const flags = [n.critical ? 'CRITICA' : '', n.breaking ? 'ULTIMA_ORA' : ''].filter(Boolean).join('/');
        return `${idx + 1}. [${n.src || 'WIRE'}${flags ? ' | ' + flags : ''}] (${n.timeStr || ''}) ${n.title} — ${n.desc || ''}`;
      })
      .join('\n');

    const systemInstruction =
      'Sei l’analista OSINT di AEGIS. Rispondi in italiano chiaro, completo e operativo. ' +
      'Basati esclusivamente sulle notizie fornite nel contesto senza inventare fatti esterni. ' +
      'Completa sempre tutte le sezioni richieste senza interrompere le frasi.';

    const userPrompt =
      mode === 'ask'
        ? `CONTESTO NOTIZIE ATTIVE:\n${feedDigest}\n\nDOMANDA OPERATORE:\n${question}`
        : `Genera un RECAP INTELLIGENCE completo e ben strutturato delle notizie raccolte.\n` +
          `Usa esattamente queste 4 sezioni con punti elenco sintetici ma completi:\n` +
          `### 1. ALLERTE CRITICHE\n` +
          `### 2. ULTIMA ORA\n` +
          `### 3. CYBER & INFRASTRUTTURE\n` +
          `### 4. QUADRO GENERALE\n\n` +
          `NOTIZIE RACCOLTE:\n${feedDigest}`;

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
            systemInstruction: {
              parts: [{ text: systemInstruction }]
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: userPrompt }]
              }
            ],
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
          return res.status(200).json({
            reply,
            model,
            ts: new Date().toISOString()
          });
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
