import { ctx } from '../core/ctx.js';

export function initLog(container) {
  ctx.log = (msg, type = 'info') => {
    const el = document.createElement('div');
    el.className = `log-entry ${type === 'warn' ? 'log-warn' : type === 'err' ? 'log-err' : ''}`;
    const t = document.createElement('span');
    t.className = 'log-time';
    t.textContent = `[${new Date().toISOString().slice(11, 19)}]`;
    el.append(t, document.createTextNode(String(msg))); // textContent semantics: never parsed as HTML
    container.prepend(el);
    while (container.children.length > 25) container.lastChild.remove();
  };
}
