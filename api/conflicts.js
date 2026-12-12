export const config = { runtime: 'edge' };

// Dizionario zone geopolitiche / conflitti per geolocalizzazione live
const ZONES = [
  { name: 'UKRAINE', keys: ['ukraine', 'kyiv', 'kharkiv', 'donetsk', 'zelensky', 'crimea'], coords: [31.16, 48.37] },
  { name: 'RUSSIA', keys: ['russia', 'moscow', 'kremlin', 'putin', 'belgorod'], coords: [37.61, 55.75] },
  { name: 'GAZA / ISRAEL', keys: ['gaza', 'israel', 'idf', 'hamas', 'tel aviv', 'west bank', 'jerusalem'], coords: [34.46, 31.50] },
  { name: 'LEBANON', keys: ['lebanon', 'beirut', 'hezbollah'], coords: [35.50, 33.89] },
  { name: 'SYRIA', keys: ['syria', 'damascus', 'aleppo'], coords: [36.29, 33.51] },
  { name: 'IRAN', keys: ['iran', 'tehran', 'irgc'], coords: [51.38, 35.68] },
  { name: 'YEMEN / RED SEA', keys: ['yemen', 'houthi', 'red sea', 'sanaa', 'aden'], coords: [44.20, 15.35] },
  { name: 'IRAQ', keys: ['iraq', 'baghdad'], coords: [44.36, 33.31] },
  { name: 'SUDAN', keys: ['sudan', 'khartoum', 'darfur'], coords: [32.55, 15.50] },
  { name: 'TAIWAN STRAIT', keys: ['taiwan', 'taipei'], coords: [121.56, 25.03] },
  { name: 'CHINA', keys: ['china', 'beijing', 'south china sea'], coords: [116.40, 39.90] },
  { name: 'NORTH KOREA', keys: ['north korea', 'pyongyang', 'kim jong'], coords: [125.76, 39.03] },
  { name: 'MYANMAR', keys: ['myanmar', 'burma'], coords: [96.19, 19.76] },
  { name: 'DR CONGO', keys: ['congo', 'drc', 'goma', 'kinshasa'], coords: [29.22, -1.65] },
  { name: 'SOMALIA', keys: ['somalia', 'mogadishu', 'al-shabab'], coords: [45.31, 2.04] },
  { name: 'AFGHANISTAN', keys: ['afghanistan', 'kabul', 'taliban'], coords: [69.20, 34.55] },
  { name: 'PAKISTAN', keys: ['pakistan', 'islamabad'], coords: [73.04, 33.68] },
  { name: 'INDIA', keys: ['india', 'new delhi', 'kashmir'], coords: [77.20, 28.61] },
  { name: 'USA', keys: ['us ', 'u.s.', 'pentagon', 'washington', 'white house', 'trump'], coords: [-77.03, 38.90] },
  { name: 'EUROPE / NATO', keys: ['nato', 'eu ', 'brussels', 'europe', 'poland', 'germany', 'france'], coords: [4.35, 50.85] },
  { name: 'VENEZUELA', keys: ['venezuela', 'caracas'], coords: [-66.90, 10.48] },
  { name: 'MEXICO', keys: ['mexico', 'cartel'], coords: [-99.13, 19.43] },
  { name: 'HAITI', keys: ['haiti', 'port-au-prince'], coords: [-72.33, 18.53] },
  { name: 'LIBYA', keys: ['libya', 'tripoli'], coords: [13.19, 32.88] },
  { name: 'TURKEY', keys: ['turkey', 'ankara', 'istanbul', 'erdogan'], coords: [32.85, 39.93] },
  { name: 'ITALY', keys: ['italy', 'rome', 'meloni', 'mediterranean'], coords: [12.49, 41.90] }
];

async function fetchRssHotspots() {
  const feeds = [
    { src: 'BBC', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
    { src: 'AL JAZEERA', url: 'https://www.aljazeera.com/xml/rss/all.xml' }
  ];

  const grouped = new Map();

  await Promise.all(feeds.map(async (f) => {
    try {
      const res = await fetch(f.url, { headers: { 'User-Agent': 'AEGIS-OSINT/2.6' } });
      if (!res.ok) return;
      const xml = await res.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];

      for (const item of items) {
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/);
        const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/);
        if (!titleMatch || !linkMatch) continue;

        const title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
        const link = linkMatch[1].trim();
        const lower = title.toLowerCase();

        for (const z of ZONES) {
          if (z.keys.some(k => lower.includes(k))) {
            if (!grouped.has(z.name)) {
              grouped.set(z.name, { name: z.name, coords: z.coords, links: [] });
            }
            const entry = grouped.get(z.name);
            if (entry.links.length < 6) {
              entry.links.push(`<a href="${link}" target="_blank" rel="noopener">[${f.src}] ${title}</a>`);
            }
            break;
          }
        }
      }
    } catch {}
  }));

  const features = Array.from(grouped.values()).map(g => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: g.coords },
    properties: {
      name: g.name,
      count: g.links.length * 3,
      html: g.links.join('')
    }
  }));

  return { type: 'FeatureCollection', features };
}

export default async function handler() {
  // 1. Prova GDELT Geo 2.0
  try {
    const gdeltUrl = 'https://api.gdeltproject.org/api/v2/geo/geo?query=(conflict%20OR%20airstrike%20OR%20missile%20OR%20war)&mode=PointData&format=geojson&timespan=1d&maxpoints=80';
    const res = await fetch(gdeltUrl, { headers: { 'User-Agent': 'AEGIS-OSINT/2.6' } });
    if (res.ok) {
      const text = await res.text();
      if (text.trim().startsWith('{')) {
        const data = JSON.parse(text);
        if (data?.features?.length > 0) {
          return new Response(JSON.stringify(data), {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 's-maxage=300' }
          });
        }
      }
    }
  } catch {}

  // 2. Fallback garantito: Geolocalizzazione live da BBC World + Al Jazeera
  const fallbackData = await fetchRssHotspots();
  return new Response(JSON.stringify(fallbackData), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 's-maxage=180, stale-while-revalidate=300' }
  });
}
