import { ctx } from '../core/ctx.js';

let host = null;
/** Small non-blocking notice (textContent only). */
export function initToast() {
  host = document.createElement('div');
  host.id = 'toasts';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.appendChild(host);
  ctx.toast = (msg, { ms = 5000, onClick } = {}) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'toast glass';
    el.textContent = String(msg);
    el.addEventListener('click', () => (onClick?.(), el.remove()));
    host.appendChild(el);
    setTimeout(() => el.remove(), ms);
    while (host.children.length > 4) host.firstChild.remove();
  };
}
