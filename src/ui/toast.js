import { ctx } from '../core/ctx.js';

let host = null;
/** Small non-blocking notice (textContent only), always dismissible. */
export function initToast() {
  host = document.createElement('div');
  host.id = 'toasts';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.appendChild(host);
  ctx.toast = (msg, { ms = 8000, onClick } = {}) => {
    const row = document.createElement('div');
    row.className = 'toast-row';
    const body = document.createElement(onClick ? 'button' : 'div');
    body.className = 'toast-msg';
    if (onClick) {
      body.type = 'button';
      body.addEventListener('click', () => (onClick(), row.remove()));
    }
    body.textContent = String(msg);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'toast-x';
    x.setAttribute('aria-label', 'Chiudi avviso');
    x.textContent = '✕';
    x.addEventListener('click', () => row.remove());
    row.append(body, x);
    host.appendChild(row);
    setTimeout(() => row.remove(), ms);
    while (host.children.length > 3) host.firstChild.remove();
  };
}
