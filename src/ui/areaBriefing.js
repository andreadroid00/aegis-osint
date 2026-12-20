// AI "Briefing area": collects what AEGIS knows around a point and asks the server for a structured briefing.
import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import { haversineKm } from '../lib/geo.js';
import { aircraftTools } from '../layers/aircraft.js';
import { shipTools } from '../layers/ships.js';
import { cablesNear } from '../layers/outages.js';
import { setOpen } from './panels.js';
import { runAreaBrief } from './aiPanel.js';
import * as registry from '../core/layerRegistry.js';

const within = (id, lat, lon, km, pred = () => true) =>
  (registry.get(id)?.getData?.()?.features || []).filter((f) => {
    const [x, y] = f.geometry?.coordinates || [];
    return Number.isFinite(x) && haversineKm(lat, lon, y, x) <= km && pred(f.properties || {});
  });

/** Aggregated, public, non-personal context for an area. Never includes anything about individuals. */
export function areaContext(lat, lon, radiusKm) {
  const ships = shipTools.within(lat, lon, radiusKm, haversineKm);
  const air = aircraftTools.within(lat, lon, radiusKm, haversineKm);
  const alerts = (store.get().fusion || []).filter((a) => haversineKm(lat, lon, a.lat, a.lon) <= radiusKm + 150);
  const news = (store.get().news.items || []).filter((n) => n.geo && haversineKm(lat, lon, n.geo.lat, n.geo.lon) <= radiusKm + 200).slice(0, 8);
  return {
    lat,
    lon,
    radiusKm,
    counts: {
      aircraft: air.length,
      militaryAircraft: air.filter((p) => p.mil).length,
      ships: ships.total,
      militaryShips: ships.mil,
      thermal: within('firms', lat, lon, radiusKm).length,
      gpsJamCells: within('gpsjam', lat, lon, radiusKm, (p) => Number(p.pct) >= 10).length,
      quakes: within('earthquakes', lat, lon, radiusKm, (p) => Number(p.mag) >= 4).length,
      outages: within('outages', lat, lon, radiusKm + 400).length
    },
    cables: cablesNear(lat, lon).map((c) => c.name),
    alerts: alerts.slice(0, 5).map((a) => `${a.place}: ${a.score}/100 (${a.parts.map((p) => p.label).join(' + ')})`),
    headlines: news.map((n) => n.title),
    weather: store.get().stats.spaceweather ? `Kp ${store.get().stats.spaceweather.kp}, G${store.get().stats.spaceweather.g}` : ''
  };
}

export function areaBriefing(lat, lon, radiusKm = 250, label = '') {
  setOpen('intel-panel', true);
  ctx.log(`AI AREA BRIEFING @ ${lat.toFixed(2)}, ${lon.toFixed(2)} R=${radiusKm}km`, 'warn');
  return runAreaBrief({ ...areaContext(lat, lon, radiusKm), label });
}
