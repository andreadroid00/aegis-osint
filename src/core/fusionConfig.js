// Fusion Alert rules. Everything that influences a score lives here, in one readable place.
// A "group" is an independent source family: two FIRMS hotspots are NOT two independent signals,
// a FIRMS hotspot + a GPS-jamming cell are.
export const FUSION = {
  h3Resolution: 3, // ~70 km cell edge; neighbours (ring 1) are merged into the same candidate
  mergeRings: 1, // signals within this many H3 rings of a cell count towards it
  suppressRings: 2, // a weaker candidate this close to a stronger alert is absorbed
  windowHours: 24, // signals older than this are ignored; the rest decay linearly down to `minRecency`
  minRecency: 0.5,
  minGroups: 2, // independent groups required to raise an alert
  maxAlerts: 25,
  groups: {
    thermal: { label: 'ANOMALIE TERMICHE', weight: 22, types: ['firms', 'eonet'] },
    ew: { label: 'EW / GPS JAMMING', weight: 22, windowHours: 48, /* daily product */ types: ['gpsjam'] },
    air: { label: 'ATTIVITÀ AEREA', weight: 24, types: ['mil', 'emergency'] },
    seismic: { label: 'SISMICA', weight: 14, types: ['quake'] },
    news: { label: 'NOTIZIE CRITICHE', weight: 18, types: ['news'] },
    net: { label: 'OUTAGE INTERNET', weight: 22, types: ['outage'] }
  },
  // Repeated signals in the same group add a little (saturating): +REPEAT_BONUS per extra signal, up to REPEAT_MAX extras.
  repeatBonus: 0.12,
  repeatMax: 4,
  // Bonus on top of the weighted sum when many independent groups agree.
  synergy: { 2: 0, 3: 8, 4: 16, 5: 24, 6: 30 },
  // Per-type intensity thresholds (below them a signal is not used at all)
  thresholds: {
    firmsFrp: 35, // MW
    gpsjamPct: 10, // % of aircraft affected
    quakeMag: 4.5,
    outageScore: 0.5 // 0..1 normalised severity (IODA score >= 1000)
  },
  severity: [
    [70, 'CRITICA'],
    [50, 'ALTA'],
    [30, 'MEDIA'],
    [0, 'BASSA']
  ]
};

export const severityOf = (score, cfg = FUSION) => cfg.severity.find(([min]) => score >= min)[1];
