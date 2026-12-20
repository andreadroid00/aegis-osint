// deck.gl + luma.gl are ~1 MB: keep them out of the entry chunk. Builders resolve on first use, then ask the hub to redraw.
import { requestDeck } from '../core/deck.js';

let mod = null;
let loading = null;
const load = () => (loading ||= import('./deckViz.js').then((m) => ((mod = m), requestDeck())));

/** @param name export of deckViz.js */
export const lazyViz = (name) => (data, frame) => {
  if (!mod) {
    load();
    return [];
  }
  return mod[name](data, frame);
};
