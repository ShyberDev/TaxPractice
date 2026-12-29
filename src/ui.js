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

// ---------------------------------------------------------------------------
// Accessible modal helper: focus moves into the dialog, Tab stays inside it,
// Escape/backdrop/close button all close it and focus returns to the opener.
// ---------------------------------------------------------------------------
let modalReturnFocus = null;
let modalOnClose = null;
let modalKeyHandler = null;
let modalFocusHandler = null;

function modalFocusables(container) {
  return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
    .filter((el) => !el.hidden && el.getAttribute('aria-hidden') !== 'true' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0));
}

function removeModalListeners() {
  if (modalKeyHandler) document.removeEventListener('keydown', modalKeyHandler, true);
  if (modalFocusHandler) document.removeEventListener('focusin', modalFocusHandler, true);
  modalKeyHandler = null;
  modalFocusHandler = null;
}

export function showModal({ title, body, wide = false, onMount, footer = '', onClose = null }) {
  const root = $('#modal-root');
  if (!root) return null;
  // Preserve the original opener when one modal opens another (for example a
  // confirm dialog launched from a form modal).
  const inheritedFocus = root.innerHTML ? modalReturnFocus : null;
  closeModal({ restoreFocus: false });
  modalReturnFocus = inheritedFocus || (document.activeElement && document.activeElement !== document.body ? document.activeElement : null);
  root.innerHTML = `<div class="modal-backdrop">
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" type="button" data-close-modal aria-label="Close">×</button></div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>
  </div>`;
  const modal = root.querySelector('.modal');
  modalOnClose = typeof onClose === 'function' ? onClose : null;
  root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => closeModal()));
  root.querySelector('.modal-backdrop').addEventListener('mousedown', (e) => {
    if (e.target.classList.contains('modal-backdrop')) closeModal();
  });
  modalKeyHandler = (e) => {
    const current = root.querySelector('.modal');
    if (!current) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    const list = modalFocusables(current);
    if (!list.length) { e.preventDefault(); current.focus(); return; }
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !current.contains(active)) { e.preventDefault(); last.focus(); }
    } else if (active === last || !current.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  };
  modalFocusHandler = (e) => {
    const current = root.querySelector('.modal');
    if (!current || current.contains(e.target)) return;
    const list = modalFocusables(current);
    (list[0] || current).focus();
  };
  document.addEventListener('keydown', modalKeyHandler, true);
  document.addEventListener('focusin', modalFocusHandler, true);
  if (onMount) onMount(modal);
  if (root.querySelector('.modal')) {
    const bodyFocus = modal.querySelector('.modal-body');
    const target = (bodyFocus && modalFocusables(bodyFocus)[0]) || modalFocusables(modal)[0] || modal;
    target.focus({ preventScroll: true });
  }
  return modal;
}

export function closeModal(options) {
  const root = $('#modal-root');
  const hadModal = Boolean(root && root.innerHTML);
  const restore = !options || options.restoreFocus !== false;
  const returnFocus = modalReturnFocus;
  const onClose = modalOnClose;
  modalReturnFocus = null;
  modalOnClose = null;
  removeModalListeners();
  if (root) root.innerHTML = '';
  if (hadModal && typeof onClose === 'function') onClose();
  if (restore && hadModal && returnFocus && document.contains(returnFocus) && typeof returnFocus.focus === 'function') {
    returnFocus.focus({ preventScroll: true });
  }
}

export function confirmDialog(message, { okText = 'Delete', title = 'Confirm' } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(value);
    };
    const modal = showModal({
      title,
      body: `<p class="modal-msg">${esc(message)}</p>`,
      footer: `<button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn danger" type="button" data-ok>${esc(okText)}</button>`,
      onClose: () => { if (!settled) { settled = true; resolve(false); } },
    });
    if (!modal) { settled = true; resolve(false); return; }
    modal.querySelector('[data-cancel]')?.addEventListener('click', () => finish(false));
    modal.querySelector('[data-ok]')?.addEventListener('click', () => finish(true));
    modal.querySelector('[data-cancel]')?.focus({ preventScroll: true });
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
  // Cut the link back to this page and block scripts in the print window.
  try { win.opener = null; } catch { /* ignore */ }
  const doc = win.document;
  doc.title = title;
  const csp = doc.createElement('meta');
  csp.setAttribute('http-equiv', 'Content-Security-Policy');
  csp.setAttribute('content', "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
  const style = doc.createElement('style');
  style.textContent = 'body{font-family:Georgia,serif;padding:32px;color:#111}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #bbb;padding:8px;text-align:left;font-size:13px}td.num,th.num{text-align:right}.muted{color:#555;font-size:12px}.box{border:1px solid #999;padding:14px;margin-top:14px}';
  doc.head.append(csp, style);
  const body = doc.createElement('div');
  body.innerHTML = html;
  doc.body.appendChild(body);
  win.focus();
  setTimeout(() => { try { win.print(); } catch { /* ignore */ } }, 250);
}
