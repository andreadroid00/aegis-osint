import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { AIR_LABEL } from '../src/lib/labels.js';

// Parses src/styles/tokens.css and checks WCAG AA (4.5:1) for every text colour against the panel surface, in both themes.
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function block(selectorRx) {
  const m = css.match(selectorRx);
  const vars = {};
  for (const [, k, v] of (m?.[1] || '').matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[k] = v.trim();
  return vars;
}
const base = block(/:root,\s*:root\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/);
const light = { ...base, ...block(/:root\[data-theme='light'\]\s*\{([\s\S]*?)\n\}/) };

const lin = (c) => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = ['--text', '--text-strong', '--text-dim', '--accent', '--crit', '--warn', '--ok', '--info', '--violet'];

describe('design tokens: text contrast (WCAG AA 4.5:1)', () => {
  for (const [name, vars] of [
    ['dark', base],
    ['light', light]
  ]) {
    for (const t of TEXT) {
      it(`${name}: ${t} on the glass surface`, () => {
        expect(vars[t], `${t} missing`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(ratio(vars[t], vars['--glass-solid'])).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`${name}: accent ink on an accent fill`, () => {
      expect(ratio(vars['--accent-ink'], vars['--accent'])).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('flight labels: text vs halo (WCAG AA 4.5:1)', () => {
  for (const [theme, c] of Object.entries(AIR_LABEL)) {
    for (const k of ['civ', 'mil']) {
      it(`${theme}: ${k} label on its halo`, () => expect(ratio(c[k], c.halo)).toBeGreaterThanOrEqual(4.5));
    }
  }
});
