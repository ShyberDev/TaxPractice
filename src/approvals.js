// Practice approval simulator.
//
// There is no trainer / admin role in this build. When an application is
// submitted to a "government office" (GST registration, TAN allotment) it
// waits for a real-time countdown and is approved automatically when the
// timer runs out: the waiting period is simulated, the approval is dummy.
import { state, save } from './store.js';
import { todayISO } from './calc.js';
import { esc } from './ui.js';
import { dummyGSTIN, dummyTAN, digits } from './training/common.js';

export const APPROVAL_SECONDS = 30;

export function fmtCountdown(ms) {
  const secs = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function clockTime(ms) {
  try {
    return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  } catch {
    return '';
  }
}

export function startWait(rec, seconds = APPROVAL_SECONDS) {
  const now = Date.now();
  rec.approvalStartedAt = now;
  rec.approvalDueAt = now + seconds * 1000;
  rec.approvalSeconds = seconds;
  return rec;
}

export function hasPendingApprovals() {
  const t = state.training || {};
  return (t.gstApplications || []).some((a) => a.status === 'Pending')
    || (t.tan || []).some((x) => x.status === 'Pending');
}

function completeGst(app, now) {
  const b = app.partB || {};
  app.status = 'Approved';
  app.approvedOn = todayISO();
  app.approvedAtMs = now;
  app.effectiveDate = b.dateLiability || todayISO();
  app.gstin = dummyGSTIN(app.stateCode, app.pan, (state.training.gstApplications || []).filter((a) => a.id !== app.id));
  app.certificateNo = `REG${app.stateCode}${digits(9)}`;
  // Make this the practice book's GSTIN so GST returns can be filed.
  state.company.gstin = app.gstin;
  state.company.legalName = app.legalName;
  state.company.state = app.state;
  state.company.stateCode = app.stateCode;
  return {
    kind: 'gst', id: app.id,
    message: `GSTIN ${app.gstin} allotted to ${app.tradeName || app.legalName} — application approved (practice)`,
  };
}

function completeTan(t, now) {
  const others = (state.training.tan || []).filter((x) => x.id !== t.id && x.tan);
  t.tan = dummyTAN(others);
  t.status = 'Allotted';
  t.allottedOn = todayISO();
  t.allottedAtMs = now;
  return { kind: 'tan', id: t.id, message: `TAN ${t.tan} allotted to ${t.name} (practice)` };
}

// Completes every pending application whose countdown has finished.
// Returns [{ kind: 'gst' | 'tan', id, message }].
export function processDueApprovals(now = Date.now()) {
  const done = [];
  const t = state.training || {};
  for (const app of t.gstApplications || []) {
    if (app.status !== 'Pending') continue;
    if (!Number.isFinite(Number(app.approvalDueAt))) app.approvalDueAt = now; // legacy pending record
    if (Number(app.approvalDueAt) <= now) done.push(completeGst(app, now));
  }
  for (const rec of t.tan || []) {
    if (rec.status !== 'Pending') continue;
    if (!Number.isFinite(Number(rec.approvalDueAt))) rec.approvalDueAt = now;
    if (Number(rec.approvalDueAt) <= now) done.push(completeTan(rec, now));
    else if (!rec.arn) rec.arn = `TANAPP${digits(10)}`;
  }
  if (done.length) save();
  return done;
}

// Updates every live countdown / progress bar on the page without re-rendering
// (re-rendering could wipe a form the student is filling in elsewhere).
export function tickCountdowns(now = Date.now()) {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-countdown-to]').forEach((el) => {
    const due = Number(el.dataset.countdownTo);
    if (!Number.isFinite(due)) return;
    el.textContent = fmtCountdown(due - now);
    if (due - now <= 0) el.classList.add('is-done');
  });
  document.querySelectorAll('[data-progress-from][data-progress-to]').forEach((el) => {
    const from = Number(el.dataset.progressFrom) || 0;
    const to = Number(el.dataset.progressTo) || 0;
    const pct = to > from ? Math.min(100, Math.max(0, ((now - from) / (to - from)) * 100)) : 100;
    el.style.width = `${pct.toFixed(1)}%`;
  });
}

export function timerChip(dueAt) {
  const due = Number(dueAt);
  if (!Number.isFinite(due)) return '';
  return `<span class="timer-chip" title="Auto-approval timer"><span class="timer-ico">◷</span><span data-countdown-to="${due}">${fmtCountdown(due - Date.now())}</span></span>`;
}

// The highlighted "submitted to the government office" panel with the live
// countdown shown while an application is pending.
export function waitTimerHtml({
  dueAt, startedAt, seconds = APPROVAL_SECONDS, title, subtitle = '', refHtml = '', office = 'the government office', steps = [],
}) {
  const due = Number(dueAt) || (Date.now() + seconds * 1000);
  const from = Number(startedAt) || (due - seconds * 1000);
  return `<div class="approval-wait" data-approval-box>
    <div class="approval-head">
      <span class="pulse-dot" aria-hidden="true"></span>
      <div class="approval-title"><b>${esc(title)}</b>${subtitle ? `<div class="small muted">${esc(subtitle)}</div>` : ''}</div>
      <span class="badge warn">Awaiting approval</span>
    </div>
    <div class="approval-grid">
      <div class="approval-clock-wrap">
        <div class="muted small">Time remaining for approval</div>
        <div class="approval-clock" data-countdown-to="${due}">${fmtCountdown(due - Date.now())}</div>
        <div class="muted small">Expected by <b>${esc(clockTime(due))}</b></div>
      </div>
      <div class="approval-copy">
        ${refHtml ? `<p class="small" style="margin:0 0 6px">${refHtml}</p>` : ''}
        <p class="small" style="margin:0 0 6px">Your application has been submitted to ${esc(office)} and is <b>pending approval</b>. In this practice build the officer approves it automatically in <b>${seconds} seconds</b> (simulating the real waiting period), and your dummy number is generated then.</p>
        <p class="small muted" style="margin:0">You can keep working elsewhere in the app — the timer keeps running and you will get a notification when it is approved.</p>
        ${steps.length ? `<div class="approval-steps small">${steps.map((s) => `<span>${s}</span>`).join('')}</div>` : ''}
      </div>
    </div>
    <div class="meter" aria-hidden="true"><span data-progress-from="${from}" data-progress-to="${due}"></span></div>
    <div class="approval-foot small"><span class="dot-live" aria-hidden="true"></span> Live status · auto-approval after ${seconds} sec (no trainer action needed)</div>
  </div>`;
}

export function approvedStamp(atMs, extra = '') {
  const when = Number.isFinite(Number(atMs)) ? new Date(Number(atMs)).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }) : '';
  return `<div class="approval-done"><span class="tick-dot" aria-hidden="true">✓</span><div><b>Approved</b>${when ? ` on ${esc(when)}` : ''}${extra ? ` · ${extra}` : ''}</div></div>`;
}
