// Single place for output encoding. All dynamic HTML in the app goes through html`` (auto-escape).
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => MAP[c]);
}

/** Only http(s) URLs survive; everything else becomes ''. */
export function safeUrl(u) {
  try {
    const url = new URL(String(u ?? '').trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

class Raw {
  constructor(s) {
    this.s = s;
  }
  toString() {
    return this.s;
  }
}

/** Mark an already-safe HTML string (built by html``) so it is not escaped again. */
export const raw = (s) => new Raw(s);

/** Tagged template: interpolations are escaped unless wrapped in raw() / produced by html``; arrays are joined. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    const parts = Array.isArray(v) ? v : [v];
    out += parts.map((p) => (p instanceof Raw ? p.s : escapeHtml(p))).join('') + strings[i + 1];
  });
  return new Raw(out);
}

export const toHtml = (r) => (r instanceof Raw ? r.s : escapeHtml(r));
