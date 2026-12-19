// Single geotagging dictionary shared by news + conflicts fallback. Order matters (first match wins).
export const PLACES = [
  { label: 'UKRAINE', rx: /\b(ukraine|ucraina|kyiv|kiev|kharkiv|odessa|donbas|donetsk|zelensky|crimea)\b/i, lon: 31.5, lat: 48.5, zoom: 5.8 },
  { label: 'RUSSIA', rx: /\b(russia|moscow|mosca|kremlin|cremlino|putin|belgorod)\b/i, lon: 37.6, lat: 55.7, zoom: 5.5 },
  { label: 'GAZA / ISRAEL', rx: /\b(gaza|israel|israele|tel aviv|jerusalem|gerusalemme|west bank|idf|hamas)\b/i, lon: 34.8, lat: 31.5, zoom: 7.0 },
  { label: 'LEBANON', rx: /\b(lebanon|libano|beirut|hezbollah)\b/i, lon: 35.5, lat: 33.9, zoom: 7.5 },
  { label: 'SYRIA', rx: /\b(syria|siria|damascus|damasco|aleppo)\b/i, lon: 38.0, lat: 35.0, zoom: 6.5 },
  { label: 'IRAN / HORMUZ', rx: /\b(iran|tehran|teheran|hormuz|irgc)\b/i, lon: 54.0, lat: 27.5, zoom: 5.8 },
  { label: 'RED SEA / YEMEN', rx: /\b(red sea|mar rosso|yemen|houthi|bab el-mandeb|sanaa|aden)\b/i, lon: 42.5, lat: 15.0, zoom: 6.0 },
  { label: 'IRAQ', rx: /\b(iraq|baghdad)\b/i, lon: 44.36, lat: 33.31, zoom: 6.5 },
  { label: 'SUDAN', rx: /\b(sudan|khartoum|darfur)\b/i, lon: 32.55, lat: 15.5, zoom: 5.5 },
  { label: 'TAIWAN', rx: /\b(taiwan|taipei|strait of taiwan)\b/i, lon: 121.0, lat: 24.0, zoom: 6.8 },
  { label: 'CHINA', rx: /\b(china|cina|beijing|pechino|south china sea)\b/i, lon: 116.4, lat: 39.9, zoom: 5.0 },
  { label: 'KOREA', rx: /\b(north korea|corea del nord|pyongyang|kim jong)\b/i, lon: 125.7, lat: 39.0, zoom: 6.2 },
  { label: 'MYANMAR', rx: /\b(myanmar|burma)\b/i, lon: 96.19, lat: 19.76, zoom: 5.5 },
  { label: 'DR CONGO', rx: /\b(congo|goma|kinshasa)\b/i, lon: 29.22, lat: -1.65, zoom: 5.5 },
  { label: 'SOMALIA', rx: /\b(somalia|mogadishu|al-shabab)\b/i, lon: 45.31, lat: 2.04, zoom: 5.5 },
  { label: 'AFGHANISTAN', rx: /\b(afghanistan|kabul|taliban)\b/i, lon: 69.2, lat: 34.55, zoom: 6.0 },
  { label: 'PAKISTAN / INDIA', rx: /\b(pakistan|islamabad|kashmir|new delhi|india)\b/i, lon: 73.04, lat: 33.68, zoom: 5.0 },
  { label: 'VENEZUELA', rx: /\b(venezuela|caracas)\b/i, lon: -66.9, lat: 10.48, zoom: 5.5 },
  { label: 'MEXICO', rx: /\b(mexico|messico|cartel)\b/i, lon: -99.13, lat: 19.43, zoom: 5.5 },
  { label: 'HAITI', rx: /\b(haiti|port-au-prince)\b/i, lon: -72.33, lat: 18.53, zoom: 6.5 },
  { label: 'LIBYA', rx: /\b(libya|libia|tripoli)\b/i, lon: 13.19, lat: 32.88, zoom: 6.0 },
  { label: 'TURKEY', rx: /\b(turkey|turchia|ankara|istanbul|erdogan)\b/i, lon: 32.85, lat: 39.93, zoom: 5.5 },
  { label: 'ITALY', rx: /\b(italy|italia|roma|rome|milano|napoli|sicilia|meloni)\b/i, lon: 12.5, lat: 41.9, zoom: 6.0 },
  { label: 'FRANCE', rx: /\b(france|francia|paris|parigi)\b/i, lon: 2.35, lat: 48.85, zoom: 6.0 },
  { label: 'GERMANY', rx: /\b(germany|germania|berlin|berlino)\b/i, lon: 13.4, lat: 52.5, zoom: 6.0 },
  { label: 'UK', rx: /\b(uk|britain|london|londra)\b/i, lon: -0.12, lat: 51.5, zoom: 6.0 },
  { label: 'EUROPE / NATO', rx: /\b(nato|brussels|poland|polonia)\b/i, lon: 4.35, lat: 50.85, zoom: 4.5 },
  { label: 'USA', rx: /\b(usa|united states|washington|pentagon|pentagono|new york|white house|trump)\b/i, lon: -77.0, lat: 38.9, zoom: 5.5 }
];

export function geotag(text) {
  for (const p of PLACES) {
    if (p.rx.test(text)) return { label: p.label, lon: p.lon, lat: p.lat, zoom: p.zoom };
  }
  return null;
}
