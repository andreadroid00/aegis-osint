// Datasets produced by the GitHub Actions pipeline (orphan `data` branch), served by /api/data/<name>.
const fmt = (iso) => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')} ${d.toISOString().slice(11, 16)}Z`;
};

async function lastUpdate(name, fetchImpl) {
  try {
    const res = await fetchImpl('/api/data/meta');
    if (!res.ok) return null;
    const meta = await res.json();
    return fmt(meta?.datasets?.[name] || meta?.updated);
  } catch {
    return null;
  }
}

/**
 * @returns {Promise<{ data: object, updated: string|null }>} throws Error('DATI NON DISPONIBILI — ultimo aggiornamento: X')
 */
export async function loadDataset(name, fetchImpl = fetch) {
  let res = null;
  try {
    res = await fetchImpl(`/api/data/${name}`);
  } catch {
    /* network error: handled below */
  }
  const [updated, data] = await Promise.all([lastUpdate(name, fetchImpl), res?.ok ? res.json().catch(() => null) : null]);
  if (!data) throw new Error(`DATI NON DISPONIBILI — ultimo aggiornamento: ${updated || 'mai'}`);
  return { data, updated };
}
