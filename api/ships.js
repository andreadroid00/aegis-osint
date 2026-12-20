import { ok, fail } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';
import { guarded } from './_lib/backoff.js';
import { logger } from './_lib/log.js';

const log = logger('ships');

export const config = { runtime: 'edge' };

export default async function handler(request) {
  const mmsi = (new URL(request.url).searchParams.get('mmsi') || '').replace(/\D/g, '').slice(0, 9);
  if (mmsi.length < 5) return fail(400, 'INVALID_MMSI');
  try {
    const d = await guarded('openwaters', () => fetchJson(`https://ais.openwaters.io/v1/vessels/${mmsi}`, { timeout: 5000 }), log);
    const v = d?.properties || d?.vessel || d || {};
    // whitelist fields: the upstream is untrusted free text
    const s = (x) => (x == null ? null : String(x).slice(0, 80));
    return ok(
      {
        mmsi,
        name: s(v.name),
        type: v.type ?? v.ship_type ?? null,
        kind: s(v.kind),
        callsign: s(v.callsign || v.call_sign),
        imo: s(v.imo || v.imo_number),
        destination: s(v.destination),
        sog: v.sog ?? null,
        cog: v.cog ?? null,
        hdg: v.hdg ?? v.heading ?? null
      },
      { source: 'OPENWATERS', cache: 's-maxage=30, stale-while-revalidate=60' }
    );
  } catch {
    return fail(502, 'VESSEL_UNAVAILABLE', 'Dettagli nave non disponibili.');
  }
}
