// Browser-side backup helpers: download (plain or WebCrypto encrypted),
// destructive-action backup reminder, storage snapshot and restore preview.
// All data stays local; the download anchors use blob URLs created at runtime.

import {
  state, exportBackup, importBackup, inspectBackup, recordBackup,
} from './store.js';
import { hasStoredData } from './scenarios.js';
import {
  esc, $, showModal, closeModal, toast,
} from './ui.js';
import { todayISO } from './calc.js';
import {
  encryptBackup, decryptBackup, isEncryptedBackup,
} from './backup-crypto.js';
import {
  storageUsageBytes, storageMeterInfo,
} from './backup-info.js';

export function downloadBlobFile(name, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function practiceHasRecords(s = state) {
  if (hasStoredData(s)) return true;
  const nonEmpty = (v) => Boolean(v && typeof v === 'object' && Object.keys(v).length);
  if (nonEmpty(s?.quiz?.answered) || nonEmpty(s?.learn?.learned) || nonEmpty(s?.labs?.attempts)) return true;
  if ((Number(s?.gamification?.xp) || 0) > 0) return true;
  if (Array.isArray(s?.mockExams?.attempts) && s.mockExams.attempts.length) return true;
  if (s?.mockExams?.active) return true;
  if (Array.isArray(s?.classroom?.assignments) && s.classroom.assignments.length) return true;
  return false;
}

export async function backupTextForDownload({ encrypted = false, passphrase = '' } = {}) {
  const raw = exportBackup();
  if (!encrypted) {
    return { name: `taxpractice-backup-${todayISO()}.json`, text: raw, mime: 'application/json' };
  }
  const text = await encryptBackup(raw, passphrase);
  return { name: `taxpractice-backup-${todayISO()}.encrypted.json`, text, mime: 'application/json' };
}

export async function downloadBackupFile(options = {}) {
  const file = await backupTextForDownload(options);
  downloadBlobFile(file.name, file.text, file.mime);
  recordBackup();
  return file.name;
}

// Confirmation used before destructive actions. Offers a backup download
// (checked by default) so data can be restored if the action was a mistake.
export function confirmDestructive(message, { title = 'Confirm', okText = 'Continue' } = {}) {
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
      body: `<p class="modal-msg">${esc(message)}</p>
        <label class="check-row backup-first-row"><input type="checkbox" data-backup-first checked>
          <span><b>Download a backup first</b><span class="small muted">Recommended — this action cannot be undone from inside the app. A backup file is saved to your Downloads folder.</span></span>
        </label>`,
      footer: `<button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn danger" type="button" data-ok>${esc(okText)}</button>`,
      onClose: () => { if (!settled) { settled = true; resolve(false); } },
    });
    if (!modal) { settled = true; resolve(false); return; }
    modal.querySelector('[data-cancel]')?.addEventListener('click', () => finish(false));
    modal.querySelector('[data-ok]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const box = modal.querySelector('[data-backup-first]');
      btn.disabled = true;
      try {
        if (box?.checked) await downloadBackupFile();
        finish(true);
      } catch (err) {
        btn.disabled = false;
        toast(err.message || 'Could not download the backup — action cancelled');
      }
    });
    modal.querySelector('[data-cancel]')?.focus({ preventScroll: true });
  });
}

export function openEncryptedBackupDialog({ onDone } = {}) {
  const modal = showModal({
    title: 'Download encrypted backup',
    body: `<p class="small muted" style="margin-top:0">Protect this backup with a passphrase using AES-GCM-256 and PBKDF2-SHA-256 in your browser. The passphrase is never stored or uploaded — if you forget it, the backup cannot be restored.</p>
      <form id="enc-backup-form" autocomplete="off" novalidate>
        <div class="field"><label class="req" for="enc-backup-pass">Passphrase</label>
          <input id="enc-backup-pass" name="passphrase" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters">
          <span class="hint">Use a phrase only you know. Minimum 8 characters.</span></div>
        <div class="field"><label class="req" for="enc-backup-confirm">Confirm passphrase</label>
          <input id="enc-backup-confirm" name="confirm" type="password" minlength="8" autocomplete="new-password"></div>
        <p class="small lab-wrong" data-enc-error role="alert" hidden></p>
        <div class="form-actions"><button type="button" class="btn ghost" data-close-modal>Cancel</button><button type="submit" class="btn" data-enc-submit>Encrypt &amp; download</button></div>
      </form>`,
  });
  if (!modal) return;
  const form = $('#enc-backup-form', modal);
  const error = $('[data-enc-error]', modal);
  const submit = $('[data-enc-submit]', modal);
  const fail = (message) => {
    if (error) { error.textContent = message; error.hidden = false; }
    toast(message);
  };
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (error) error.hidden = true;
    const pass = $('#enc-backup-pass', modal).value;
    const confirm = $('#enc-backup-confirm', modal).value;
    if (pass.length < 8) { fail('Use a passphrase of at least 8 characters'); $('#enc-backup-pass', modal).focus(); return; }
    if (pass !== confirm) { fail('Passphrases do not match'); $('#enc-backup-confirm', modal).focus(); return; }
    submit.disabled = true;
    try {
      const name = await downloadBackupFile({ encrypted: true, passphrase: pass });
      closeModal();
      toast(`Encrypted backup downloaded (${name}). Keep the passphrase safe.`);
      onDone?.();
    } catch (err) {
      submit.disabled = false;
      fail(err.message || 'Could not create the encrypted backup');
    }
  });
  $('#enc-backup-pass', modal)?.focus({ preventScroll: true });
}

function previewHtml(preview) {
  const c = preview.counts || {};
  const tiles = [
    ['Invoices', c.invoices], ['Purchases', c.purchases], ['Contacts & parties', c.contacts],
    ['Help tickets', c.tickets], ['GST applications', c.gstApplications], ['ITR records', c.itrs],
    ['Guides studied', c.guidesStudied], ['Quiz answers', c.quizAnswers], ['XP', c.xp],
  ];
  const backupDate = preview.lastBackupAt && Number.isFinite(Date.parse(preview.lastBackupAt))
    ? new Date(preview.lastBackupAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Not recorded';
  return `<p class="small muted" style="margin-top:0">Check what this backup contains before replacing the current student's practice data.</p>
    <div class="kv backup-preview-kv">
      <span class="k">Backup format</span><span class="v">v${esc(String(preview.schemaVersion))}${preview.legacy ? ' <span class="badge warn">Older backup — migrated automatically</span>' : ''}</span>
      <span class="k">Student in backup</span><span class="v">${esc(preview.student)}${preview.studentId ? ` <span class="mono muted">(${esc(preview.studentId)})</span>` : ''}</span>
      <span class="k">Backup date</span><span class="v">${esc(backupDate)}</span>
    </div>
    <div class="vault-stats backup-preview-stats">${tiles.map(([label, value]) => `<div class="vault-stat"><span class="vault-stat-label">${esc(label)}</span><b>${esc(String(Number(value) || 0))}</b></div>`).join('')}</div>
    <div class="inline-note warn-note" style="margin:12px 0">Restoring replaces the current business profile, books, training records, study ticks, quiz answers and progress for <b>${esc(state.session.name || 'this student')}</b>. Anything not in the backup is removed.</div>
    <label class="check-row backup-first-row"><input type="checkbox" data-backup-first checked>
      <span><b>Download a backup of my current data first</b><span class="small muted">Recommended before replacing what is saved now.</span></span>
    </label>`;
}

// Validates/decrypts a backup, shows a preview summary and only replaces the
// current state after explicit confirmation. Resolves true when restored.
export async function restoreBackupWithPreview(text, { passphrase = '' } = {}) {
  const raw = String(text ?? '').trim();
  if (!raw) throw new Error('Paste backup JSON or choose a backup file first');
  let jsonText = raw;
  if (isEncryptedBackup(raw)) {
    if (!String(passphrase || '')) throw new Error('This backup is encrypted — enter its passphrase to restore it');
    jsonText = await decryptBackup(raw, passphrase);
  }
  const preview = inspectBackup(jsonText);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(value);
    };
    const modal = showModal({
      title: 'Restore backup — preview',
      body: previewHtml(preview),
      footer: '<button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn" type="button" data-confirm-restore>Restore backup</button>',
      onClose: () => { if (!settled) { settled = true; resolve(false); } },
    });
    if (!modal) { settled = true; resolve(false); return; }
    modal.querySelector('[data-cancel]')?.addEventListener('click', () => finish(false));
    modal.querySelector('[data-confirm-restore]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const box = modal.querySelector('[data-backup-first]');
      btn.disabled = true;
      try {
        if (box?.checked) await downloadBackupFile();
        importBackup(jsonText);
        settled = true;
        closeModal();
        resolve(true);
      } catch (err) {
        btn.disabled = false;
        toast(err.message || 'Could not restore that backup');
      }
    });
    modal.querySelector('[data-cancel]')?.focus({ preventScroll: true });
  });
}

export async function storageSnapshot() {
  let usage = storageUsageBytes();
  let quota = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const estimate = await navigator.storage.estimate();
      if (Number.isFinite(Number(estimate.usage))) usage = Number(estimate.usage);
      if (Number.isFinite(Number(estimate.quota))) quota = Number(estimate.quota);
    }
  } catch {
    // Fall back to the localStorage estimate above.
  }
  return storageMeterInfo(usage, quota);
}
