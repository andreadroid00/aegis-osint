import { describe, it, expect } from 'vitest';
import { parseFeed, decodeEntities } from '../api/_lib/rss.js';
import { dedupeNews, normalizeTitle } from '../api/_lib/dedupe.js';
import { hashId } from '../api/_lib/hash.js';
import { normalizeItem } from '../api/_lib/newsService.js';
import { extractLinks } from '../api/_lib/gdelt.js';

const RSS = `<?xml version="1.0"?><rss xmlns:media="http://search.yahoo.com/mrss/"><channel>
<item><title><![CDATA[Missile attack on Kyiv &amp; more]]></title><link>https://ex.com/a?x=1&amp;y=2</link>
<description><![CDATA[<p>Big <b>news</b> <img src="https://ex.com/i.jpg"></p>]]></description>
<pubDate>Wed, 18 Dec 2026 10:00:00 GMT</pubDate><media:thumbnail url="https://ex.com/t.png" /></item>
<item><title>Plain &quot;title&quot; &#8211; ok</title><link>https://ex.com/b</link><description>&lt;p&gt;escaped &lt;b&gt;html&lt;/b&gt;&lt;/p&gt;</description>
<enclosure url="https://ex.com/e.jpg" type="image/jpeg"/></item></channel></rss>`;

const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom one</title>
<link rel="self" href="https://ex.com/self"/><link rel="alternate" href="https://ex.com/alt"/><updated>2026-12-18T10:00:00Z</updated><summary>S</summary></entry></feed>`;

const RDF = `<rdf:RDF xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/"><item rdf:about="x"><title>RDF item</title><link>https://ex.com/rdf</link><dc:date>2026-12-18T09:00:00Z</dc:date></item></rdf:RDF>`;

describe('rss parser', () => {
  it('handles CDATA, entities, media:thumbnail and enclosure', () => {
    const items = parseFeed(RSS);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe('Missile attack on Kyiv & more');
    expect(items[0].link).toBe('https://ex.com/a?x=1&y=2');
    expect(items[0].imgUrl).toBe('https://ex.com/t.png');
    expect(items[0].desc).toBe('Big news');
    expect(items[0].ts).toBe(Date.parse('2026-12-18T10:00:00Z'));
    expect(items[1].title).toBe('Plain "title" – ok');
    expect(items[1].desc).toBe('escaped html');
    expect(items[1].imgUrl).toBe('https://ex.com/e.jpg');
  });
  it('parses Atom (alternate link) and RDF', () => {
    expect(parseFeed(ATOM)[0].link).toBe('https://ex.com/alt');
    const rdf = parseFeed(RDF)[0];
    expect(rdf.link).toBe('https://ex.com/rdf');
    expect(rdf.ts).toBe(Date.parse('2026-12-18T09:00:00Z'));
  });
  it('is safe on garbage', () => {
    expect(parseFeed('')).toEqual([]);
    expect(parseFeed('<html>nope</html>')).toEqual([]);
    expect(decodeEntities('&#99999999999;')).toBe('&#99999999999;');
  });
});

describe('dedupe + ids', () => {
  it('normalises and dedupes near-identical titles', () => {
    expect(normalizeTitle('  Évacuation: LIVE! ')).toBe('evacuation live');
    const items = [
      { title: 'Russia launches massive missile attack on Kyiv overnight' },
      { title: 'Russia launches massive missile attack on Kyiv overnight, officials say' },
      { title: 'Russia launches massive missile attack on Kyiv overnight' },
      { title: 'Earthquake hits southern Italy' }
    ];
    expect(dedupeNews(items)).toHaveLength(2);
  });
  it('hash ids do not collide on the same 28-char prefix', () => {
    const a = hashId('https://a|Breaking: very long identical prefix title number one');
    const b = hashId('https://b|Breaking: very long identical prefix title number two');
    expect(a).not.toBe(b);
  });
  it('classifies critical + geotags', () => {
    const it = normalizeItem({ cat: 'world', name: 'X' }, { title: 'Missile strike near Kharkiv', desc: '', link: 'https://x', ts: 1 }, 5);
    expect(it.critical).toBe(true);
    expect(it.geo.label).toBe('UKRAINE');
  });
  it('gdelt html -> plain links, javascript: urls dropped', () => {
    const links = extractLinks(`<a href="https://a.com/x?a=1&amp;b=2">Hi &amp; <b>bye</b></a><a href="javascript:alert(1)">bad</a>`);
    expect(links).toEqual([{ src: 'GDELT', title: 'Hi & bye', url: 'https://a.com/x?a=1&b=2' }]);
  });
});
