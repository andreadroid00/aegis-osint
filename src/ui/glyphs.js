// One coherent SVG glyph set (24px grid, 1.6 stroke, round caps) for the layer cards and the dock.
const g = (d) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const GLYPHS = {
  aircraft: g('<path d="M21 15.5v-1.7l-7.5-4.6V4.3a1.5 1.5 0 0 0-3 0v4.9L3 13.8v1.7l7.5-2.2v4.2L8.8 19v1.5l3.2-.9 3.2.9V19l-1.7-1.5v-4.2l7.5 2.2Z"/>'),
  ships: g('<path d="M3 17.5 5 11h14l2 6.5"/><path d="M12 11V4l4 3.5H12"/><path d="M2.5 20.5c1.6 0 1.6-1 3.2-1s1.6 1 3.2 1 1.6-1 3.2-1 1.6 1 3.2 1 1.6-1 3.2-1 1.6 1 3.2 1"/>'),
  satellites: g('<rect x="9.5" y="9.5" width="5" height="5" rx=".6" transform="rotate(45 12 12)"/><path d="m5 8 3 3M16 13l3 3M3.5 9.5 7 6M17 18l3.5-3.5M12 3.5V6M12 18v2.5"/>'),
  terminator: g('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 3.5a8.5 8.5 0 0 1 0 17" fill="currentColor" fill-opacity=".35"/>'),
  imagery: g('<rect x="3.5" y="5" width="17" height="14" rx="1"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 3.5 3L15 13l5 5"/>'),
  terrain: g('<path d="m3 19 6-10 4 6 2.5-3.5L21 19Z"/><path d="M9 9l1.6 2.6"/>'),
  weather: g('<path d="M7 18a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 8.6 3.7 3.7 0 0 1 17 18Z"/>'),
  cables: g('<path d="M3 8c4 0 4 8 9 8s5-8 9-8"/><circle cx="3" cy="8" r="1.4"/><circle cx="21" cy="8" r="1.4"/>'),
  gpsjam: g('<path d="m12 3 7.8 4.5v9L12 21l-7.8-4.5v-9Z"/><path d="M8.5 12a3.5 3.5 0 0 1 7 0M6 12a6 6 0 0 1 12 0" opacity=".0"/><path d="m8 16 8-8"/>'),
  firms: g('<path d="M12 3c.4 3.2-2.6 4.6-2.6 7.6 0 1.4.8 2.4 1.8 2.9-.1-1.6.9-2.6 1.8-3.4.4 1.4 2.6 2.4 2.6 5 0 2.5-2.1 4.4-4.6 4.4S6 19.1 6 16.4C6 11 11.6 9 12 3Z"/>'),
  conflicts: g('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5" stroke-dasharray="2 3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'),
  earthquakes: g('<path d="M2.5 12h4l2-5 3 10 2.5-8 2 3h5.5"/>'),
  hazards: g('<path d="M12 3.5 21.5 20h-19Z"/><path d="M12 10v4.5M12 17.5v.2"/>'),
  webcams: g('<rect x="3" y="7" width="12.5" height="10" rx="1.2"/><path d="m15.5 11 5.5-3v8l-5.5-3"/>'),
  fusion: g('<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="12" r="6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'),
  outages: g('<path d="M3 9a14 14 0 0 1 18 0M6 12.5a9.5 9.5 0 0 1 12 0M9 16a5 5 0 0 1 6 0"/><path d="m4 4 16 16"/>'),
  spaceweather: g('<circle cx="12" cy="12" r="3.4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'),
  whatif: g('<path d="M9.5 3.5h5M10.5 3.5v6.2L5.2 18.2A1.8 1.8 0 0 0 6.8 21h10.4a1.8 1.8 0 0 0 1.6-2.8l-5.3-8.5V3.5"/><path d="M8.2 15h7.6" opacity=".6"/>')
};

export const glyph = (id) => GLYPHS[id] || '';
