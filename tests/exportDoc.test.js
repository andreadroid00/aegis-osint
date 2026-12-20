import { describe, it, expect } from 'vitest';
import { exportFilename, buildBriefingMarkdown, legendRows } from '../src/lib/exportDoc.js';

describe('export helpers', () => {
  it('file names are UTC and safe', () => {
    const d = Date.UTC(2026, 0, 5, 9, 7);
    expect(exportFilename('png', d)).toBe('aegis-20260105-0907Z.png');
    expect(exportFilename('md', d, '../Briefing AI!')).toBe('aegis-briefing-ai-20260105-0907Z.md');
  });
  it('briefing markdown keeps the model text verbatim under a provenance header', () => {
    const md = buildBriefingMarkdown({
      markdown: '### 1. QUADRO\n- punto',
      mode: 'recap',
      model: 'gemini',
      generatedAt: Date.UTC(2026, 0, 5, 9),
      instant: Date.UTC(2026, 0, 5, 10)
    });
    expect(md.startsWith('# AEGIS OSINT — briefing AI')).toBe(true);
    expect(md).toContain('**Tipo:** Recap notizie');
    expect(md).toContain('2026-01-05T09:00:00Z');
    expect(md).toContain('### 1. QUADRO\n- punto');
    expect(md.endsWith('\n')).toBe(true);
  });
  it('unknown mode and missing fields do not break it', () => {
    expect(buildBriefingMarkdown({ markdown: 'x' })).toContain('**Tipo:** Briefing');
  });
  it('legend only lists visible layers that have one', () => {
    const layers = [
      { id: 'a', label: 'A', legend: [['#fff', 'x']] },
      { id: 'b', label: 'B', legend: [['#000', 'y']] },
      { id: 'c', label: 'C' }
    ];
    expect(legendRows(layers, (id) => id !== 'b')).toEqual([{ title: 'A', items: [['#fff', 'x']] }]);
  });
});
