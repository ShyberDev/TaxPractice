export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function money(n) {
  return Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function dmy(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso);
}

export function badge(status) {
  const s = String(status || '');
  const cls = /filed|approved|saved|paid|complete|resolved/i.test(s) ? 'ok'
    : /pending|draft|open|submitted/i.test(s) ? 'warn'
    : /cancel|overdue|late/i.test(s) ? 'bad' : '';
  return `<span class="badge ${cls}">${esc(s || '—')}</span>`;
}

export function emptyState(text, action = '') {
  return `<div class="empty"><div class="empty-icon">∅</div><p>${esc(text)}</p>${action}</div>`;
}

export function table(headers, rows, emptyText = 'Nothing here yet.') {
  if (!rows || !rows.length) return emptyState(emptyText);
  return `<div class="table-wrap"><table>
    <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

export function showModal({ title, body, wide = false, onMount, footer = '' }) {
  closeModal();
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop">
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close-modal aria-label="Close">×</button></div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>
  </div>`;
  root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
  root.querySelector('.modal-backdrop').addEventListener('mousedown', (e) => {
    if (e.target.classList.contains('modal-backdrop')) closeModal();
  });
  if (onMount) onMount(root.querySelector('.modal'));
  return root.querySelector('.modal');
}

export function closeModal() {
  const root = $('#modal-root');
  if (root) root.innerHTML = '';
}

export function confirmDialog(message, { okText = 'Delete', title = 'Confirm' } = {}) {
  return new Promise((resolve) => {
    const modal = showModal({
      title,
      body: `<p class="modal-msg">${esc(message)}</p>`,
      footer: `<button class="btn ghost" data-cancel>Cancel</button><button class="btn danger" data-ok>${esc(okText)}</button>`,
    });
    modal.querySelector('[data-cancel]').addEventListener('click', () => { closeModal(); resolve(false); });
    modal.querySelector('[data-ok]').addEventListener('click', () => { closeModal(); resolve(true); });
  });
}

let toastTimer;
export function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

export function formObject(form) {
  const out = {};
  new FormData(form).forEach((value, key) => {
    if (key.endsWith('[]')) {
      const k = key.slice(0, -2);
      out[k] = out[k] || [];
      out[k].push(value);
    } else out[key] = value;
  });
  return out;
}

export function numVal(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function printView(title, html) {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) { toast('Allow pop-ups to print'); return; }
  win.document.write(`<!doctype html><html><head><title>${esc(title)}</title>
    <style>body{font-family:Georgia,serif;padding:32px;color:#111}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #bbb;padding:8px;text-align:left;font-size:13px}td.num,th.num{text-align:right}.muted{color:#555;font-size:12px}.box{border:1px solid #999;padding:14px;margin-top:14px}</style>
    </head><body>${html}<script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`);
  win.document.close();
}
