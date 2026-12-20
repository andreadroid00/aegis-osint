import { describe, it, expect } from 'vitest';
import { humanizeStatus } from '../src/lib/statusText.js';

describe('humanizeStatus', () => {
  it('rewrites known codes in error lines', () => {
    expect(humanizeStatus('error', 'ERRORE ADS-B: ALL_ADSB_PROVIDERS_UNAVAILABLE')).toBe('ERRORE ADS-B: nessun provider ADS-B raggiungibile, riprovo a breve');
    expect(humanizeStatus('error', 'AGGIUNGI WINDY_API_KEY SU VERCEL')).toBe('webcam non configurate su questo server');
  });
  it('lowercases leftover snake-case tokens', () => {
    expect(humanizeStatus('error', 'INIT ERROR: SOME_WEIRD_CODE')).toBe('INIT ERROR: some weird code');
  });
  it('leaves healthy lines alone', () => {
    expect(humanizeStatus('live', '12 NAVI IN VISTA')).toBe('12 NAVI IN VISTA');
    expect(humanizeStatus('live', 'DATA_BRANCH')).toBe('archivio dati');
  });
});
