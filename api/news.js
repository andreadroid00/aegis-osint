import { ok, fail } from './_lib/respond.js';
import { loadNews } from './_lib/newsService.js';

export const config = { runtime: 'edge' };

export default async function handler() {
  try {
    const news = await loadNews();
    return ok(news, { source: 'RSS', cache: 's-maxage=120, stale-while-revalidate=600' });
  } catch {
    return fail(502, 'NEWS_UNAVAILABLE', 'Nessun feed raggiungibile al momento.');
  }
}
