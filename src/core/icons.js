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

export async function preloadIcons() {
  await Promise.all([...defs].map(async ([name, svg]) => cache.set(name, await rasterise(svg))));
}

export function installIcons(map) {
  const add = name => {
    const c = cache.get(name);
    if (c && !map.hasImage(name)) map.addImage(name, c.data);
  };
  map.on('styleimagemissing', e => add(e.id));
  return () => cache.forEach((_, n) => add(n));
}

const plane = c => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="${c}" stroke="#03070c" stroke-width="1.2" d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>`;
const ship = c => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="${c}" stroke="#03070c" stroke-width="1.4" d="M12 2L17 10V21L12 18.5L7 21V10L12 2Z"/></svg>`;
const cam = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2" fill="#00ff66" stroke="#03070c" stroke-width="1.5"/><polygon points="16,10 22,7 22,17 16,14" fill="#00ff66" stroke="#03070c" stroke-width="1.5"/><circle cx="7" cy="11" r="2" fill="#03070c"/></svg>`;

export function registerBuiltinIcons() {
  defineIcon('plane-civ', plane('#00f0ff'));
  defineIcon('plane-mil', plane('#ff2a4b'));
  defineIcon('ship-mil', ship('#ff2a4b'));
  defineIcon('ship-tanker', ship('#ff7b00'));
  defineIcon('ship-cargo', ship('#00ff66'));
  defineIcon('ship-pass', ship('#38bdf8'));
  defineIcon('ship-fish', ship('#c084fc'));
  defineIcon('ship-pleasure', ship('#f472b6'));
  defineIcon('ship-tug', ship('#facc15'));
  defineIcon('ship-other', ship('#94a3b8'));
  defineIcon('cam-icon', cam);
}
