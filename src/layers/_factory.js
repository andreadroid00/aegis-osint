// Factory for the common "fetch -> GeoJSON source -> styled layers -> popup" layer shape.
import { ctx } from '../core/ctx.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { addLayer, upsertGeoJson, setVisibility, EMPTY_FC } from '../core/layerKit.js';
import { registerInteractive } from '../core/events.js';
import { openDossier } from '../ui/dossier.js';
import { registerDeck, setDeckVisible, requestDeck } from '../core/deck.js';
import { staleText } from '../lib/format.js';

/**
 * @param o.load      async () => ({ data: FeatureCollection, stats?, text })  (throw on failure)
 * @param o.sourceId  map source id
 * @param o.layers    [{ spec (without source), group }]
 * @param o.popup     (props, feature) => dossier data
 * @param o.anomalyFilter  expression applied to `o.filterLayers` when ANOMALIES mode is on
 * @param o.deck      { build(features, frame) => deck layers, animated?, pickLayer (id or ids), anomalyPredicate?(feature), source?: 'features'|'collection' }
 *                    deck.gl visuals; `layers` may then be empty (deck is the only renderer) or additive (e.g. cables)
 */
export function defineGeoJsonLayer(o) {
  let lastData = EMPTY_FC;
  let liveData = EMPTY_FC; // what the feed last delivered; lastData is what is on screen (differs while the timeline replays the past)
  let liveStatus = null;
  let replaying = false;
  let loaded = false;
  let lastOkAt = 0; // last successful load: stale statuses show how old the screen is
  let inited = false;
  const ids = o.layers.map((l) => l.spec.id);
  const deck = o.deck;
  const shownFeatures = () => {
    const feats = lastData.features || [];
    return deck?.anomalyPredicate && store.get().anomaliesOnly ? feats.filter(deck.anomalyPredicate) : feats;
  };
  const applyAnomaly = () => {
    if (!o.anomalyFilter) return;
    const f = store.get().anomaliesOnly ? o.anomalyFilter : null;
    for (const id of o.filterLayers || ids) if (ctx.map.getLayer(id)) ctx.map.setFilter(id, f);
  };

  return {
    id: o.id,
    label: o.label,
    icon: o.icon,
    color: o.color,
    group: o.group,
    defaultVisible: o.defaultVisible !== false,
    refreshEvery: o.refreshEvery,
    alwaysRefresh: !!o.alwaysRefresh,
    legend: o.legend,

    init() {
      setLayerStatus(o.id, 'loading', 'SYNCING...');
      this.onStyleReload();
      if (inited) return;
      inited = true;
      if (deck)
        registerDeck(o.id, { animated: !!deck.animated, visible: false, build: (f) => (deck.source === 'collection' ? deck.build(lastData, f) : deck.build(shownFeatures(), f)) });
      if (o.popup) {
        const handler = {
          area: !!deck?.area,
          click: (f, e) =>
            openDossier({
              id: o.id,
              coords: f.geometry.type === 'Point' ? f.geometry.coordinates.slice() : [e.lngLat.lng, e.lngLat.lat],
              build: () => o.popup(f.properties, f),
              onAction: () => {}
            })
        };
        // pickLayer may list several ids (e.g. a different layer class in performance mode)
        for (const id of [].concat(o.popupLayer || deck?.pickLayer || ids[0])) registerInteractive(id, handler);
      }
      if (o.anomalyFilter) store.subscribe((_s, patch) => patch.anomaliesOnly !== undefined && applyAnomaly());
    },

    onStyleReload() {
      const map = ctx.map;
      if (!deck || o.layers.length) upsertGeoJson(map, o.sourceId, lastData, o.sourceOptions);
      for (const l of o.layers) addLayer(map, { ...l.spec, source: o.sourceId }, l.group);
      applyAnomaly();
    },

    setVisible: (_c, v) => {
      setVisibility(ctx.map, ids, v);
      if (deck) setDeckVisible(o.id, v);
    },

    async refresh() {
      try {
        const { data, stats, text, state } = await o.load();
        liveData = data;
        lastOkAt = Date.now();
        liveStatus = [state || 'live', text];
        loaded = true;
        if (stats) setStats(o.id, stats);
        if (replaying) return; // the screen shows the archive; the live copy is kept for when the timeline returns to LIVE
        lastData = data;
        ctx.map.getSource(o.sourceId)?.setData(data);
        if (deck) requestDeck();
        setLayerStatus(o.id, ...liveStatus);
        applyAnomaly();
      } catch (e) {
        setLayerStatus(o.id, loaded ? 'stale' : 'error', loaded ? staleText(lastOkAt, e.message) : e.message || 'ERRORE');
        throw e;
      }
    },

    getStats: () => store.get().stats[o.id],
    getData: () => lastData,
    getLiveData: () => liveData,

    /** Timeline: show `data` (a past instant) instead of the live feed; `null` goes back to live. */
    setReplay(data, text) {
      replaying = !!data;
      lastData = data || liveData;
      ctx.map?.getSource(o.sourceId)?.setData(lastData);
      if (deck) requestDeck();
      applyAnomaly();
      if (data) setLayerStatus(o.id, 'stale', text || 'ARCHIVIO');
      else if (liveStatus) setLayerStatus(o.id, ...liveStatus);
    }
  };
}

export async function fetchEnvelope(url, opts) {
  const res = await fetch(url, opts);
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok || !json?.ok) throw new Error(json?.message || json?.error || `HTTP ${res.status}`);
  return json;
}
