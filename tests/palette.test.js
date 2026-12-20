import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Colour-vision-deficiency check: the data palette must stay distinguishable under protanopia / deuteranopia / tritanopia
// (Machado et al. 2009, severity 1.0 matrices applied in linear RGB, then CIE76 ΔE in Lab).
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const get = (name) => css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];

const MATRICES = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998]
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881]
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039]
  ]
};
const toLin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16)));
const sim = (c, m) => m.map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])));
function lab([r, g, b]) {
  let x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  let y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  [x, y, z] = [f(x), f(y), f(z)];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

// Sets that appear TOGETHER in one legend and must be told apart by colour.
const SETS = {
  ships: ['--d-mil', '--d-tanker', '--d-cargo', '--d-pass', '--d-fish', '--d-pleasure', '--d-tug'],
  air: ['--d-civ', '--d-mil'],
  hazards: ['--d-fire', '--d-jam', '--d-conflict', '--d-quake']
};

describe('data palette under colour-vision deficiency', () => {
  for (const [setName, vars] of Object.entries(SETS)) {
    for (const [mode, m] of [['none', null], ...Object.entries(MATRICES)]) {
      it(`${setName}: every pair differs (ΔE ≥ 12) — ${mode}`, () => {
        const cols = vars.map((v) => {
          const hex = get(v);
          expect(hex, `${v} missing`).toBeTruthy();
          return m ? sim(rgb(hex), m) : rgb(hex);
        });
        const weak = [];
        for (let i = 0; i < cols.length; i++)
          for (let j = i + 1; j < cols.length; j++) if (dE(cols[i], cols[j]) < 12) weak.push(`${vars[i]} / ${vars[j]} = ${dE(cols[i], cols[j]).toFixed(1)}`);
        // ships additionally carry a different silhouette per category, so only flag pairs that are practically identical
        expect(weak).toEqual([]);
      });
    }
  }
});
