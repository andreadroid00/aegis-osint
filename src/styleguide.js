// Dev-only design-system page (/styleguide.html). Not part of the production build (index.html is the only Vite entry).
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import { registerBuiltinIcons, iconSvgs } from './core/icons.js';
import { GLYPHS } from './ui/glyphs.js';
import { sparkline } from './lib/spark.js';

registerBuiltinIcons();
const root = document.getElementById('sg-root');

const groups = {
  Superfici: ['--bg', '--bg-space', '--glass-solid', '--surface-solid'],
  Testo: ['--text', '--text-strong', '--text-dim'],
  Semantici: ['--accent', '--crit', '--warn', '--ok', '--info', '--violet'],
  'Dati (Okabe-Ito, sicuri per daltonici)': [
    '--d-civ',
    '--d-mil',
    '--d-tanker',
    '--d-cargo',
    '--d-pass',
    '--d-fish',
    '--d-pleasure',
    '--d-tug',
    '--d-other',
    '--d-fire',
    '--d-jam',
    '--d-conflict',
    '--d-quake',
    '--d-cable'
  ]
};

const swatches = (names) =>
  `<div class="grid">${names.map((n) => `<div class="sw"><i style="background:var(${n})"></i><span>${n}</span><small data-val="${n}"></small></div>`).join('')}</div>`;

root.innerHTML = `
  <h2>PALETTE</h2>
  ${Object.entries(groups)
    .map(([t, n]) => `<p class="mono" style="color:var(--text-dim);margin:12px 0 6px">${t}</p>${swatches(n)}`)
    .join('')}

  <h2>TIPOGRAFIA</h2>
  <div class="stage" style="background:var(--glass-solid)">
    <div style="font-size:var(--fs-xl);font-weight:700;letter-spacing:.04em">Space Grotesk 700 — titoli</div>
    <div style="font-size:var(--fs-md);margin:6px 0">Space Grotesk 400 — testo di interfaccia, etichette e descrizioni.</div>
    <div class="mono" style="font-size:var(--fs-md)">JetBrains Mono — 38.5000° N, 14.5000° E · 1 234 567 · 12:34:56 Z</div>
    <div class="mono" style="font-size:var(--fs-md)">Cifre tabulari: 1111 / 8888 (stessa larghezza)</div>
  </div>

  <h2>CONTROLLI</h2>
  <div class="row">
    <button class="btn-tac">PRIMARIO</button><button class="btn-tac active">ATTIVO</button>
    <button class="btn-tac btn-green">OK</button><button class="btn-tac btn-crit">CRITICO</button><button class="btn-tac btn-violet">INFO-WAR</button>
    <button class="btn-mode">MODE</button><button class="btn-mode active">MODE ON</button><button class="btn-mode btn-mode-alert active">ALERT</button><button class="btn-mode btn-mode-warn active">WARN</button>
    <label class="switch"><input type="checkbox" checked><span class="slider"></span></label>
    <input class="tac-input flat" style="width:220px" placeholder="Campo di testo" />
    <span class="status-dot live"></span>live <span class="status-dot loading"></span>loading <span class="status-dot stale"></span>stale <span class="status-dot error"></span>error
  </div>

  <h2>VETRO, PANNELLI E CARD</h2>
  <div class="stage"><div class="row" style="align-items:flex-start">
    <section class="panel glass"><header class="panel-hdr"><div class="panel-title">LAYER &amp; ORBITE</div><div class="panel-ctl"><button class="icon-btn">–</button></div></header>
      <div class="panel-body">
        <div class="layer-card" style="--layer-color:var(--d-fire)"><div class="layer-row"><div class="layer-meta"><span class="layer-title"><span class="gly">${GLYPHS.firms}</span>THERMAL ANOMALIES</span><span class="layer-sub"><span class="status-dot live"></span>60 HOTSPOTS</span></div><label class="switch"><input type="checkbox" checked><span class="slider"></span></label></div>
          <div class="legend-row"><span><i style="background:var(--d-mil)"></i>FRP ≥100 MW</span><span><i style="background:var(--d-fire)"></i>FRP ≥35</span></div></div>
      </div></section>
    <aside class="glass" style="width:348px"><header class="panel-hdr"><div class="panel-title">AIR</div></header>
      <div class="panel-body"><div class="dossier-hdr"><span class="dossier-badge">MIL</span><span>AIR // RCH123</span></div>
        <div class="dossier-row"><span class="dossier-k">QUOTA</span><span class="dossier-v">31 000 ft</span></div>
        <div class="dossier-row"><span class="dossier-k">VELOCITÀ</span><span class="dossier-v">452 kn</span></div>
        <div class="dossier-spark"><div class="spark-lbl"><span>QUOTA (FT)</span><b>31 000</b></div>${sparkline([12, 14, 18, 22, 26, 28, 31, 31], { color: '#00e5ff' })}</div>
        <div class="dossier-actions"><button class="dossier-btn active">SCIA</button><button class="dossier-btn">LOCK CAM</button><button class="dossier-btn">CONDIVIDI</button></div></div></aside>
  </div></div>

  <h2>ICONE MAPPA (rasterizzate a 32 px, tutte rivolte verso l'alto)</h2>
  <div class="icons">${iconSvgs()
    .map(([n, svg]) => `<figure>${svg.replace(/width="\d+" height="\d+"/, '')}${n}</figure>`)
    .join('')}</div>
  <h2>GLIFI UI (24 px, tratto 1.6)</h2>
  <div class="icons" style="color:var(--accent)">${Object.entries(GLYPHS)
    .map(([n, svg]) => `<figure>${svg.replace('width="16" height="16"', '')}${n}</figure>`)
    .join('')}</div>

  <h2>CONTRASTO TESTO (WCAG AA ≥ 4.5:1)</h2>
  <div class="contrast" id="sg-contrast"></div>
`;

const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => {
    x /= 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

function refresh() {
  const c = getComputedStyle(document.documentElement);
  const val = (n) => c.getPropertyValue(n).trim();
  document.querySelectorAll('[data-val]').forEach((el) => (el.textContent = val(el.dataset.val)));
  const bg = val('--glass-solid');
  const rows = ['--text', '--text-strong', '--text-dim', '--accent', '--crit', '--warn', '--ok', '--info', '--violet'].map((n) => {
    const r = ratio(val(n), bg);
    return `<div><span class="${r >= 4.5 ? 'ok' : 'bad'}">${r.toFixed(2)}:1</span> ${n} su ${bg}</div>`;
  });
  document.getElementById('sg-contrast').innerHTML = rows.join('');
}
refresh();
document.getElementById('sg-theme').addEventListener('click', () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  refresh();
});
