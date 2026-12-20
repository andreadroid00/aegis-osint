// Icons are rasterised once to ImageData and (re)registered synchronously on `styleimagemissing`,
// so they survive map.setStyle() and never need a manual re-registration pass.
const defs = new Map(); // name -> svg string
const cache = new Map(); // name -> { data, width, height }

export function defineIcon(name, svg) {
  defs.set(name, svg);
}

function rasterise(svg, size = 32) {
  return new Promise((resolve, reject) => {
    const img = new Image(size, size);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, size, size);
      resolve({ data: g.getImageData(0, 0, size, size), width: size, height: size });
    };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/**
 * Pack rasterised icons into one canvas atlas for deck.gl (no fetch of data: URLs, which the CSP's
 * connect-src forbids). Returns { atlas, mapping } or null before preloadIcons() has run.
 */
export function iconAtlas(names) {
  const imgs = names.map((n) => cache.get(n));
  if (imgs.some((i) => !i)) return null;
  const c = document.createElement('canvas');
  c.width = imgs.reduce((w, i) => w + i.width, 0);
  c.height = Math.max(...imgs.map((i) => i.height));
  const g = c.getContext('2d');
  const mapping = {};
  let x = 0;
  imgs.forEach((img, k) => {
    g.putImageData(img.data, x, 0);
    mapping[names[k]] = { x, y: 0, width: img.width, height: img.height, mask: false };
    x += img.width;
  });
  return { atlas: c, mapping };
}

/** Raw SVG strings of every registered icon (used by the dev styleguide). */
export const iconSvgs = () => [...defs];

export async function preloadIcons() {
  await Promise.all([...defs].map(async ([name, svg]) => cache.set(name, await rasterise(svg))));
}

export function installIcons(map) {
  const add = (name) => {
    const c = cache.get(name);
    if (c && !map.hasImage(name)) map.addImage(name, c.data);
  };
  map.on('styleimagemissing', (e) => add(e.id));
  return () => cache.forEach((_, n) => add(n));
}

// Custom icon set: same 24px grid, same 1.2 dark outline, same visual weight. All shapes point UP (the layers rotate them).
const wrap = (body, size = 32) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="#03070c" stroke-width="1.2" stroke-linejoin="round">${body}</svg>`;

const plane = (c) => wrap(`<path fill="${c}" d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>`);
// military: swept-delta fighter silhouette
const jet = (c) =>
  wrap(
    `<path fill="${c}" d="M12 1.5c.9 0 1.4 1.2 1.5 3.2l.5 5.3 7.5 5.2v2.3l-7.6-2-.3 3.5 2.4 1.9v1.6L12 21.2 8 22.5v-1.6l2.4-1.9-.3-3.5-7.6 2v-2.3L10 10l.5-5.3C10.6 2.7 11.1 1.5 12 1.5Z"/>`
  );

const hull = (c, deck = '') => wrap(`<path fill="${c}" d="M12 2.2c2.2 2.6 4 6.2 4 9.6V20l-4 2-4-2v-8.2c0-3.4 1.8-7 4-9.6Z"/>${deck}`);
const shipBody = {
  mil: (c) => wrap(`<path fill="${c}" d="M12 1.5 16.8 12l-1.3 8.5H8.5L7.2 12 12 1.5Z"/><path d="M12 7v9" stroke="#03070c" stroke-width="1"/>`),
  tanker: (c) =>
    wrap(
      `<path fill="${c}" d="M12 2 15.6 6v14.2c0 .9-.7 1.6-1.6 1.6h-4c-.9 0-1.6-.7-1.6-1.6V6L12 2Z"/><circle cx="12" cy="10" r="1.5" fill="#03070c" stroke="none"/><circle cx="12" cy="14.5" r="1.5" fill="#03070c" stroke="none"/>`
    ),
  cargo: (c) =>
    wrap(
      `<path fill="${c}" d="M12 2 15.6 6.5v13.7c0 .9-.7 1.6-1.6 1.6h-4c-.9 0-1.6-.7-1.6-1.6V6.5L12 2Z"/><path d="M9.2 9.5h5.6M9.2 12.5h5.6M9.2 15.5h5.6" stroke="#03070c" stroke-width="1"/>`
    ),
  pass: (c) => hull(c, `<rect x="9.6" y="9" width="4.8" height="7" rx=".8" fill="#03070c" stroke="none" opacity=".75"/>`),
  fish: (c) =>
    wrap(`<path fill="${c}" d="M12 3.5 15 9v9.5c0 .8-.6 1.5-1.4 1.5h-3.2c-.8 0-1.4-.7-1.4-1.5V9l3-5.5Z"/><path d="M12 9V3M9.5 6.5h5" stroke="#03070c" stroke-width="1"/>`),
  pleasure: (c) => wrap(`<path fill="${c}" d="M12 2.5 17 16H7L12 2.5Z"/><path d="M12 16v4.5" stroke="#03070c" stroke-width="1.4"/>`),
  tug: (c) =>
    wrap(
      `<path fill="${c}" d="M12 6c2.6 0 4.2 2 4.2 4.6V18c0 1.1-.9 2-2 2H9.8c-1.1 0-2-.9-2-2v-7.4C7.8 8 9.4 6 12 6Z"/><rect x="10" y="10.5" width="4" height="4" fill="#03070c" stroke="none" opacity=".7"/>`
    ),
  other: (c) => hull(c)
};
const cam = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" stroke="#03070c" stroke-width="1.2" stroke-linejoin="round"><rect x="2.5" y="6.5" width="13" height="11" rx="2" fill="#2bff88"/><path d="m15.5 10.5 6-3.3v9.6l-6-3.3Z" fill="#2bff88"/><circle cx="8.6" cy="12" r="2.3" fill="#03070c" stroke="none"/></svg>`;

export function registerBuiltinIcons() {
  defineIcon('plane-civ', plane('#00e5ff'));
  defineIcon('plane-mil', jet('#ff4a5e'));
  defineIcon('ship-mil', shipBody.mil('#ff4a5e'));
  defineIcon('ship-tanker', shipBody.tanker('#e69f00'));
  defineIcon('ship-cargo', shipBody.cargo('#56b4e9'));
  defineIcon('ship-pass', shipBody.pass('#f0e442'));
  defineIcon('ship-fish', shipBody.fish('#cc79a7'));
  defineIcon('ship-pleasure', shipBody.pleasure('#a58bff'));
  defineIcon('ship-tug', shipBody.tug('#d55e00'));
  defineIcon('ship-other', shipBody.other('#9aa8b6'));
  defineIcon('cam-icon', cam);
}
