import { ctx } from '../core/ctx.js';
import { html } from '../lib/escape.js';
import { getAois, onAoiChange, startDraw, updateAoi, removeAoi, askNotificationPermission, notificationSupport } from '../core/aoi.js';
import { isMobile, setOpen } from './panels.js';

const $ = (id) => document.getElementById(id);

function bbox(a) {
  if (a.shape.type === 'circle') {
    const { lon, lat, radiusKm: r } = a.shape;
    const dLat = r / 111;
    const dLon = r / (111 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
    return [Math.max(-180, lon - dLon), Math.max(-85, lat - dLat), Math.min(180, lon + dLon), Math.min(85, lat + dLat)];
  }
  const lons = a.shape.ring.map((p) => p[0]);
  const lats = a.shape.ring.map((p) => p[1]);
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
}

function render() {
  const list = getAois();
  $('aoi-count').textContent = list.length ? `(${list.length})` : '';
  $('dock-aoi').textContent = list.length || '';
  const perm = notificationSupport();
  $('aoi-notify').textContent =
    perm === 'granted' ? 'Notifiche attive' : perm === 'denied' ? 'Notifiche disattivate' : perm === 'unsupported' ? 'Notifiche non supportate' : 'Attiva notifiche';
  $('aoi-notify').disabled = perm !== 'default';
  $('aoi-notify').title =
    perm === 'denied'
      ? 'Le notifiche sono bloccate nel browser: abilitale dalle impostazioni del sito (icona del lucchetto accanto all’indirizzo), poi ricarica la pagina.'
      : perm === 'unsupported'
        ? 'Questo browser non supporta le notifiche.'
        : 'Ricevi una notifica quando una condizione scatta, con la scheda aperta';
  let hint = document.getElementById('aoi-notify-hint');
  if (!hint) {
    hint = document.createElement('p');
    hint.id = 'aoi-notify-hint';
    hint.className = 'fusion-intro';
    $('aoi-notify').closest('.aoi-add').after(hint);
  }
  hint.hidden = perm !== 'denied' && perm !== 'unsupported';
  hint.textContent =
    perm === 'denied'
      ? 'Notifiche bloccate nel browser: abilitale dalle impostazioni del sito (lucchetto accanto all’indirizzo) e ricarica la pagina.'
      : 'Questo browser non supporta le notifiche.';
  $('aoi-list').innerHTML = list.length
    ? String(
        html`${list.map(
          (a) => html`<div class="aoi-item ${a.enabled ? '' : 'off'}" data-id="${a.id}">
          <div class="aoi-hdr"><input class="tac-input aoi-name" data-f="name" value="${a.name}" maxlength="40" aria-label="Nome area" /><button type="button" class="btn-tac btn-sm" data-go>VAI</button><button type="button" class="btn-tac btn-sm btn-crit" data-del aria-label="Elimina area">✕</button></div>
          <div class="aoi-sub">${a.shape.type === 'circle' ? `CERCHIO R=${a.shape.radiusKm} KM` : `POLIGONO ${a.shape.ring.length} VERTICI`}</div>
          <label class="aoi-cond"><input type="checkbox" data-f="enabled" ${a.enabled ? 'checked' : ''}> area attiva</label>
          <label class="aoi-cond"><input type="checkbox" data-f="fusion" ${a.conditions.fusion ? 'checked' : ''}> nuova Fusion Alert</label>
          <label class="aoi-cond"><input type="checkbox" data-f="squawk" ${a.conditions.squawk ? 'checked' : ''}> squawk 7500/7600/7700</label>
          <label class="aoi-cond"><input type="checkbox" data-f="mil" ${a.conditions.mil ? 'checked' : ''}> volo militare</label>
          <label class="aoi-cond"><input type="checkbox" data-f="firms" ${a.conditions.firms.on ? 'checked' : ''}> incendio FRP ≥ <input type="number" class="tac-input aoi-num" data-f="frp" min="1" max="1000" value="${a.conditions.firms.frp}" aria-label="Soglia FRP"> MW</label>
          <label class="aoi-cond"><input type="checkbox" data-f="quake" ${a.conditions.quake.on ? 'checked' : ''}> terremoto M ≥ <input type="number" class="tac-input aoi-num" data-f="mag" min="1" max="10" step="0.1" value="${a.conditions.quake.mag}" aria-label="Magnitudo minima"> </label>
        </div>`
        )}`
      )
    : String(html`<div class="fusion-empty">NESSUNA AREA DEFINITA</div>`);
}

export function initAoiPanel() {
  const created = (a) => {
    setOpen('aoi-panel', true);
    if (a) ctx.toast?.(`${a.name} creata: scegli le condizioni nel pannello`);
    if (a && notificationSupport() === 'default') ctx.toast?.('Per le notifiche del browser premi "Attiva notifiche"');
  };
  const begin = (mode) => {
    if (isMobile()) setOpen('aoi-panel', false);
    startDraw(mode, created);
  };
  $('aoi-add-circle').addEventListener('click', () => begin('circle'));
  $('aoi-add-poly').addEventListener('click', () => begin('polygon'));
  $('aoi-notify').addEventListener('click', async () => {
    await askNotificationPermission();
    render();
  });
  const list = $('aoi-list');
  list.addEventListener('click', (e) => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    const a = getAois().find((x) => x.id === id);
    if (!a) return;
    if (e.target.closest('[data-del]')) removeAoi(id);
    if (e.target.closest('[data-go]')) {
      const [w, s, ea, n] = bbox(a);
      ctx.map.fitBounds(
        [
          [w, s],
          [ea, n]
        ],
        { padding: 80, maxZoom: 8, duration: 1200 }
      );
    }
  });
  list.addEventListener('change', (e) => {
    const row = e.target.closest('[data-id]');
    const f = e.target.dataset.f;
    if (!row || !f) return;
    const a = getAois().find((x) => x.id === row.dataset.id);
    if (!a) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (f === 'name') updateAoi(a.id, { name: String(v).slice(0, 40) || a.name });
    else if (f === 'enabled') updateAoi(a.id, { enabled: v });
    else if (f === 'fusion' || f === 'squawk' || f === 'mil') updateAoi(a.id, { conditions: { [f]: v } });
    else if (f === 'firms') updateAoi(a.id, { conditions: { firms: { ...a.conditions.firms, on: v } } });
    else if (f === 'frp') updateAoi(a.id, { conditions: { firms: { ...a.conditions.firms, frp: Math.min(1000, Math.max(1, Number(v) || 50)) } } });
    else if (f === 'quake') updateAoi(a.id, { conditions: { quake: { ...a.conditions.quake, on: v } } });
    else if (f === 'mag') updateAoi(a.id, { conditions: { quake: { ...a.conditions.quake, mag: Math.min(10, Math.max(1, Number(v) || 5)) } } });
  });
  onAoiChange(render);
  render();
}
