export const NEWS_FEEDS = [
  { cat: 'world', name: 'BBC WORLD', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { cat: 'world', name: 'AL JAZEERA', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { cat: 'world', name: 'THE GUARDIAN', url: 'https://www.theguardian.com/world/rss' },
  { cat: 'world', name: 'DW WORLD', url: 'https://rss.dw.com/rdf/rss-en-world' },
  { cat: 'cyber', name: 'THE HACKER NEWS', url: 'https://feeds.feedburner.com/TheHackersNews' },
  { cat: 'cyber', name: 'BLEEPINGCOMPUTER', url: 'https://www.bleepingcomputer.com/feed/' },
  { cat: 'cyber', name: 'KREBS SECURITY', url: 'https://krebsonsecurity.com/feed/' },
  { cat: 'europe', name: 'FRANCE 24', url: 'https://www.france24.com/en/rss' },
  { cat: 'europe', name: 'BBC EUROPE', url: 'https://feeds.bbci.co.uk/news/world/europe/rss.xml' },
  { cat: 'europe', name: 'POLITICO EU', url: 'https://www.politico.eu/feed/' },
  { cat: 'europe', name: 'EURONEWS', url: 'https://www.euronews.com/rss' },
  { cat: 'italia', name: 'ANSA MONDO', url: 'https://www.ansa.it/sito/notizie/mondo/mondo_rss.xml' },
  { cat: 'italia', name: 'ANSA CRONACA', url: 'https://www.ansa.it/sito/notizie/cronaca/cronaca_rss.xml' },
  { cat: 'italia', name: 'RAI NEWS', url: 'https://www.rainews.it/rss/tutti' },
  { cat: 'italia', name: 'SOLE 24 ORE', url: 'https://www.ilsole24ore.com/rss/mondo.xml' }
];

export const CRITICAL_RX =
  /\b(war|attack|missile|airstrike|strike|invasion|nuclear|explosion|earthquake|tsunami|cyberattack|ransomware|zero-day|breach|blackout|sanctions|emergency|alert|hostage|military|guerra|attacco|missil[ei]|raid|invasione|nucleare|esplosione|terremoto|emergenza|allerta|ostaggi|militare|crisi|abbattuto|drone)\b/i;
