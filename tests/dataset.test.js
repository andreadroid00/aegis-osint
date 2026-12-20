import { describe, it, expect } from 'vitest';
import { loadDataset } from '../src/lib/dataset.js';

const resp = (status, body) => ({ ok: status < 400, status, json: async () => body });
const fake = (map) => async (url) => (url in map ? map[url] : resp(404, {}));

describe('loadDataset', () => {
  it('returns data and the per-dataset update time', async () => {
    const r = await loadDataset(
      'gpsjam',
      fake({ '/api/data/gpsjam': resp(200, { features: [1] }), '/api/data/meta': resp(200, { datasets: { gpsjam: '2026-12-20T06:15:00Z' } }) })
    );
    expect(r.data.features).toHaveLength(1);
    expect(r.updated).toBe('20/12 06:15Z');
  });
  it('says DATI NON DISPONIBILI with the last update when the dataset is missing', async () => {
    await expect(loadDataset('firms', fake({ '/api/data/meta': resp(200, { updated: '2026-12-19T18:00:00Z' }) }))).rejects.toThrow(
      'DATI NON DISPONIBILI — ultimo aggiornamento: 19/12 18:00Z'
    );
  });
  it('says "mai" when nothing was ever generated, also on network errors', async () => {
    await expect(
      loadDataset('firms', async () => {
        throw new Error('offline');
      })
    ).rejects.toThrow('ultimo aggiornamento: mai');
  });
});
