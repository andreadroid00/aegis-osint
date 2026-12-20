// Dependency-free RSS 2.0 / Atom / RDF (RSS 1.0) parser that works on any runtime (no DOMParser).
const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  euro: '€',
  laquo: '«',
  raquo: '»'
};

export function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => safeCodePoint(parseInt(h, 16), m))
    .replace(/&#(\d+);/g, (m, d) => safeCodePoint(parseInt(d, 10), m))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
}

function safeCodePoint(cp, fallback) {
  try {
    return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : fallback;
  } catch {
    return fallback;
  }
}

function unwrapCdata(s) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

/** Text content of a tag; CDATA is preserved verbatim (not entity-decoded), plain text is entity-decoded. */
function tagText(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  const raw = m[1];
  if (/<!\[CDATA\[/.test(raw)) return unwrapCdata(raw).trim();
  return decodeEntities(raw).trim();
}

function attr(tagSrc, name) {
  const m = tagSrc.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntities(m[2] ?? m[3] ?? '') : '';
}

export function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function firstImgFromHtml(html) {
  const m = String(html || '').match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i);
  return m ? decodeEntities(m[1]) : '';
}

function pickImage(block, descHtml) {
  const media = [...block.matchAll(/<media:(?:content|thumbnail)\b[^>]*>/gi)].map((m) => m[0]);
  for (const t of media) {
    const type = attr(t, 'type');
    const medium = attr(t, 'medium');
    const url = attr(t, 'url');
    if (url && (!type || type.startsWith('image')) && (!medium || medium === 'image')) return url;
  }
  const enc = [...block.matchAll(/<enclosure\b[^>]*>/gi)].map((m) => m[0]).find((t) => /image/i.test(attr(t, 'type')) || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(attr(t, 'url')));
  if (enc) return attr(enc, 'url');
  return firstImgFromHtml(descHtml);
}

function parseDate(s) {
  if (!s) return NaN;
  const t = Date.parse(s.trim());
  return t;
}

export function parseFeed(xml) {
  const src = String(xml || '');
  const isAtom = /<feed\b/i.test(src) && /<entry\b/i.test(src);
  const blocks = src.match(isAtom ? /<entry\b[\s\S]*?<\/entry>/gi : /<item\b[\s\S]*?<\/item>/gi) || [];
  const items = [];

  for (const block of blocks) {
    const title = stripTags(tagText(block, 'title'));
    let link = '';
    if (isAtom) {
      const links = [...block.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
      const alt = links.find((l) => !attr(l, 'rel') || attr(l, 'rel') === 'alternate') || links[0];
      link = alt ? attr(alt, 'href') : '';
    } else {
      link = stripTags(tagText(block, 'link'));
      if (!link) link = stripTags(tagText(block, 'guid'));
      if (!/^https?:/i.test(link)) {
        const m = block.match(/<link\b[^>]*href=["']([^"']+)["']/i);
        link = m ? decodeEntities(m[1]) : link;
      }
    }

    const descRaw = tagText(block, 'description') || tagText(block, 'summary') || tagText(block, 'content:encoded') || tagText(block, 'content');
    // Description may be entity-escaped HTML: decode once more if it still looks escaped.
    const descHtml = /&lt;\w/.test(descRaw) ? decodeEntities(descRaw) : descRaw;
    const desc = stripTags(descHtml);

    const dateStr = tagText(block, 'pubDate') || tagText(block, 'dc:date') || tagText(block, 'published') || tagText(block, 'updated');
    const ts = parseDate(dateStr);

    if (!title || !link) continue;
    items.push({ title, link, desc, imgUrl: pickImage(block, descHtml), ts: Number.isNaN(ts) ? null : ts });
  }
  return items;
}
