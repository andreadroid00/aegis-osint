// Fails if a Vercel Edge function (api/*.js with runtime 'edge') reaches, through its import graph,
// a Node built-in (fs, path, node:*, …) or a package that needs Node/native code (h3-js pulled fs/path
// and broke the Edge deploy). Usage: npm run check:edge   (exit 1 + report on failure)
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUILTINS = new Set(builtinModules.filter((m) => !m.startsWith('_')));
const IMPORT_RX = /(?:import\s[^'"]*?from\s*|import\s*\(\s*|export\s[^'"]*?from\s*|require\s*\(\s*|^\s*import\s*)['"]([^'"]+)['"]/gm;
// in a package's shipped code: require('fs') / from "path" / import("node:crypto") …
const PKG_NODE_RX = /(?:require\s*\(\s*|from\s*|import\s*\(\s*)['"](node:[\w/]+|fs|path|os|child_process|net|tls|worker_threads|crypto|zlib|stream|http|https)['"]/;

export const importsOf = (src) =>
  [
    ...src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
      .matchAll(IMPORT_RX)
  ].map((m) => m[1]);

const isBuiltin = (spec) => spec.startsWith('node:') || BUILTINS.has(spec.split('/')[0]);

function resolveRelative(from, spec) {
  const base = resolve(dirname(from), spec);
  for (const c of [base, `${base}.js`, `${base}.mjs`, join(base, 'index.js')]) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}

function pkgName(spec) {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Why a package cannot run on Edge, or null. Checks native addons and Node built-ins in its entry files. */
export function packageProblem(root, name) {
  const dir = join(root, 'node_modules', name);
  const pj = join(dir, 'package.json');
  if (!existsSync(pj)) return `package "${name}" is not installed`;
  const pkg = JSON.parse(readFileSync(pj, 'utf8'));
  if (pkg.gypfile || existsSync(join(dir, 'binding.gyp'))) return `package "${name}" has a native addon (binding.gyp)`;
  const entries = new Set();
  const exp = pkg.exports?.['.'] ?? pkg.exports;
  const pick = (e) => (typeof e === 'string' ? e : e && (e.worker || e.browser || e.import || e.default || e.require));
  for (const e of [pick(exp), pick(pick(exp)), pkg.module, pkg.main, 'index.js']) if (typeof e === 'string') entries.add(e);
  for (const e of entries) {
    const f = join(dir, e);
    if (!existsSync(f) || !statSync(f).isFile()) continue;
    const m = PKG_NODE_RX.exec(readFileSync(f, 'utf8'));
    if (m) return `package "${name}" uses the Node module "${m[1]}" (${relative(root, f)})`;
  }
  return null;
}

export function checkEdge(root) {
  const apiDir = join(root, 'api');
  const files = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) {
        if (n !== '_lib') walk(p);
      } else if (n.endsWith('.js')) files.push(p);
    }
  };
  walk(apiDir);
  const edge = files.filter((f) => /runtime\s*:\s*['"]edge['"]/.test(readFileSync(f, 'utf8')));
  const problems = [];
  for (const entry of edge) {
    const seen = new Set();
    const stack = [[entry, [relative(root, entry)]]];
    while (stack.length) {
      const [file, chain] = stack.pop();
      if (seen.has(file)) continue;
      seen.add(file);
      for (const spec of importsOf(readFileSync(file, 'utf8'))) {
        if (spec.startsWith('.')) {
          const next = resolveRelative(file, spec);
          if (next) stack.push([next, [...chain, relative(root, next)]]);
          else problems.push({ entry: relative(root, entry), chain, problem: `unresolved import "${spec}"` });
        } else if (isBuiltin(spec)) {
          problems.push({ entry: relative(root, entry), chain, problem: `Node built-in "${spec}"` });
        } else {
          const why = packageProblem(root, pkgName(spec));
          if (why) problems.push({ entry: relative(root, entry), chain, problem: why });
        }
      }
    }
  }
  return { edge: edge.map((f) => relative(root, f)), problems };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { edge, problems } = checkEdge(root);
  if (problems.length) {
    console.error(`check:edge FAILED (${problems.length})`);
    for (const p of problems) console.error(`  ${p.entry}: ${p.problem}\n    via ${p.chain.join(' → ')}`);
    process.exit(1);
  }
  console.log(`check:edge OK — ${edge.length} Edge functions, no Node built-ins or native packages in their import graphs.`);
}
