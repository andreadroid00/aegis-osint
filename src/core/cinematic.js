// Entrance sequence (first visit only, skippable) and idle auto-rotation of the globe.
// Both are disabled by prefers-reduced-motion and by performance mode.
import { ctx } from './ctx.js';
import { store } from './store.js';
import { activeDossier } from '../ui/dossier.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const INTRO_KEY = 'aegis_intro_seen';

export function shouldRunIntro() {
  try {
    return !reduced() && localStorage.getItem('aegis_perf') !== '1' && !localStorage.getItem(INTRO_KEY) && !/[?&]nointro\b/.test(location.search);
  } catch {
    return false;
  }
}

/** Camera the map is created with when the intro will run: far out, over the opposite hemisphere. */
export const introStartView = (view) => ({ center: [(view?.center?.[0] ?? 14.5) - 110, 18], zoom: 0.75, pitch: 0, bearing: 0 });

let introDone = true;
export const isIntroRunning = () => !introDone;

export function runIntro(target, onDone) {
  const map = ctx.map;
  const intro = document.getElementById('intro');
  introDone = false;
  document.body.classList.add('intro-run');
  intro.classList.add('on');
  const finish = () => {
    if (introDone) return;
    introDone = true;
    removeEventListener('keydown', skip, true);
    removeEventListener('pointerdown', skip, true);
    removeEventListener('wheel', skip, true);
    document.body.classList.remove('intro-run');
    intro.classList.remove('on');
    try {
      localStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* private mode */
    }
    onDone?.();
  };
  const skip = () => {
    map.stop();
    map.jumpTo(target);
    finish();
  };
  addEventListener('keydown', skip, true);
  addEventListener('pointerdown', skip, true);
  addEventListener('wheel', skip, true);
  map.once('moveend', finish);
  map.flyTo({ ...target, duration: 3400, curve: 1.7, essential: true, easing: (t) => 1 - Math.pow(1 - t, 3) });
}

// ---- idle rotation ----
let rotating = false;
export const isRotating = () => rotating;

export function initAutoRotate({ idleMs = 20000, maxZoom = 3.4 } = {}) {
  const map = ctx.map;
  let timer = 0;

  const canSpin = () =>
    !rotating &&
    !document.hidden &&
    !reduced() &&
    !store.get().perf &&
    store.get().globe &&
    !store.get().tool &&
    !store.get().locked &&
    !activeDossier() &&
    !isIntroRunning() &&
    map.getZoom() < maxZoom;

  const spin = () => {
    if (!rotating) return;
    const c = map.getCenter();
    map.easeTo({ center: [c.lng + 30, c.lat], duration: 8000, easing: (t) => t, essential: false });
    map.once('moveend', () => rotating && spin());
  };
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (canSpin()) {
        rotating = true;
        spin();
      } else arm();
    }, idleMs);
  };
  const interrupt = () => {
    if (rotating) {
      rotating = false;
      map.stop();
    }
    arm();
  };
  for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, interrupt, { passive: true, capture: true });
  arm();
}
