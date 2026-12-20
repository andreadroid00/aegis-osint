// Runs the Vercel edge-style handlers in api/ inside `vite dev` / `vite preview` (no `vercel dev` login needed).
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

function resolveFile(pathname) {
  const rel = pathname.replace(/^\/api\//, '');
  if (rel.includes('..')) return null;
  const direct = resolve('api', `${rel}.js`);
  if (existsSync(direct) && !rel.startsWith('_')) return direct;
  const m = rel.match(/^([^/]+)\/([^/]+)$/);
  if (m) {
    const dyn = resolve('api', m[1], '[name].js');
    if (existsSync(dyn)) return dyn;
  }
  return null;
}

export function devApiPlugin() {
  const handle = (loader) => async (req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next();
    const url = new URL(req.url, `http://${req.headers.host}`);
    const file = resolveFile(url.pathname);
    if (!file) return next();
    try {
      const mod = await loader(file);
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
      const request = new Request(url, { method: req.method, headers: req.headers, body });
      const response = await mod.default(request);
      res.statusCode = response.status;
      response.headers.forEach((v, k) => res.setHeader(k, v));
      Readable.fromWeb(response.body).pipe(res);
    } catch (e) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'DEV_API_ERROR', message: String(e?.message || e) }));
    }
  };
  return {
    name: 'aegis-dev-api',
    configureServer(server) {
      server.middlewares.use(handle((f) => server.ssrLoadModule(f)));
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle((f) => import(`${f}?t=${Date.now()}`)));
    }
  };
}
