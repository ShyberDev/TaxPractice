// Learning Path page and reusable progress UI helpers. All numbers are
// derived from computeProgress(state) on each render — nothing here writes
// progress flags or mutates state.

import { state } from '../store.js';
import { computeProgress } from '../progress.js';
import { scenarioById } from '../scenarios.js';
import { esc } from '../ui.js';
import { trainingShell } from './common.js';
import { hrefLockInfo } from './progression.js';

const STATUS = {
  done: { icon: '✓', label: 'Done' },
  next: { icon: '▶', label: 'Next up' },
  upcoming: { icon: '○', label: 'Upcoming' },
};

function statusMarkup(status) {
  const meta = STATUS[status] || STATUS.upcoming;
  return `${meta.icon} ${meta.label}`;
}

function stepNode(step) {
  const lock = step.done ? null : hrefLockInfo(step.href);
  const meta = lock ? { icon: '🔒', label: 'Locked' } : (STATUS[step.status] || STATUS.upcoming);
  const action = step.done ? 'Review' : lock ? '🔒 Locked' : 'Open';
  return `<li class="path-step is-${esc(step.status)}${lock ? ' is-locked' : ''}" data-step="${esc(step.id)}" data-step-status="${esc(step.status)}" data-step-locked="${lock ? 'true' : 'false'}">
    <span class="path-step-icon" aria-hidden="true">${meta.icon}</span>
    <div class="path-step-main">
      <div class="path-step-head">
        <span class="path-step-status">${lock ? '🔒 Locked' : statusMarkup(step.status)}</span>
        <h3>${esc(step.title)}</h3>
      </div>
      <p class="small muted path-step-detail">${esc(step.detail)}</p>
      ${lock ? `<p class="small topic-lock-req">🔒 ${esc(lock.message)}</p>` : ''}
      <a class="btn sm ${step.done ? 'ghost' : ''}" href="${esc(step.href)}" aria-label="${action} step: ${esc(step.title)}">${action}</a>
    </div>
  </li>`;
}

function trackCardHtml(track, optional = false) {
  const remaining = track.total - track.done;
  return `<section class="card path-track ${optional ? 'path-optional' : ''} ${track.complete ? 'is-complete' : ''}" data-track="${esc(track.id)}" data-track-optional="${optional ? 'true' : 'false'}">
    <div class="path-track-head">
      <div class="path-track-title">
        <div class="eyebrow">${optional ? 'Optional track' : 'Core track'}</div>
        <h2>${esc(track.title)}</h2>
        <p class="small muted">${esc(track.description)}</p>
        ${optional ? '<div class="inline-note path-optional-note"><b>Optional — does not affect core progress</b></div>' : ''}
      </div>
      <div class="path-track-progress">
        <div class="path-track-count"><b>${track.done} of ${track.total}</b> <span class="muted">· ${track.pct}%</span></div>
        <div class="meter" aria-hidden="true"><span style="width:${track.pct}%"></span></div>
        <div class="small muted">${track.complete ? 'Track complete' : `${remaining} step${remaining === 1 ? '' : 's'} to go`}</div>
      </div>
    </div>
    <ol class="path-steps">${track.steps.map(stepNode).join('')}</ol>
  </section>`;
}

export function pathPage(params) {
  const progress = computeProgress(state);
  const { overall, nextStep } = progress;
  const optionalDone = progress.optionalTracks.reduce((n, t) => n + t.done, 0);
  const optionalTotal = progress.optionalTracks.reduce((n, t) => n + t.total, 0);
  const fdTrack = progress.optionalTracks.find((t) => t.id === 'fastds');
  const exTrack = progress.optionalTracks.find((t) => t.id === 'exercise-files');
  const optionalLine = [
    fdTrack ? `FAST-DS 2026 ${fdTrack.done}/${fdTrack.total}` : '',
    exTrack ? `Exercise Files ${exTrack.done}/${exTrack.total}` : '',
  ].filter(Boolean).join(' · ');

  const body = `
    <section class="card path-hero" data-path-hero>
      <div class="path-hero-top">
        <div>
          <div class="eyebrow">Your progress</div>
          <h2 class="path-hero-pct">${overall.pct}% complete</h2>
          <p class="small muted">${overall.done} of ${overall.total} core steps done${optionalLine ? ` · optional tracks: ${optionalLine}` : ''}</p>
        </div>
        <div class="toolbar">
          ${nextStep ? `<a class="btn" href="${esc(nextStep.href)}">Continue learning</a>` : ''}
          <a class="btn ghost" href="#practice-data">Practice Data</a>
          <a class="btn ghost" href="#dashboard">← Dashboard</a>
        </div>
      </div>
      <div class="meter" aria-hidden="true"><span style="width:${overall.pct}%"></span></div>
      <p class="small muted path-hero-note" style="margin:10px 0 0">Steps tick off automatically from records you save in the books, training modules, Learning Hub and Question Bank — there is nothing to mark manually. The next step is only a suggestion; a locked step opens after you finish the listed guide. Only the 29 core steps count toward this overall percentage; the optional tracks (FAST-DS 2026 and Exercise Files) are tracked separately.</p>
      ${nextStep ? `<p class="small path-hero-next" style="margin:8px 0 0"><b>Next up:</b> ${esc(nextStep.title)} <span class="muted">· ${esc(nextStep.trackTitle)}${nextStep.optional ? ' (optional)' : ''}</span> · <a href="${esc(nextStep.href)}">open step →</a></p>` : '<p class="small path-hero-next" style="margin:8px 0 0"><b>All steps complete.</b> Review anything below whenever you want.</p>'}
    </section>

    <div class="section-title-row between" style="margin:18px 0 10px"><h2 style="margin:0">Core tracks</h2><span class="muted small">5 tracks · 29 steps · counted in overall progress</span></div>
    <div class="path-tracks">${progress.coreTracks.map((t) => trackCardHtml(t, false)).join('')}</div>

    <div class="section-title-row between" style="margin:22px 0 10px"><h2 style="margin:0">Optional tracks</h2><span class="muted small">FAST-DS 2026 5 steps · Exercise Files 8 steps · excluded from overall progress</span></div>
    <p class="small muted" style="margin:0 0 10px">Optional tracks — these do not change the core percentage. Work on them any time after or alongside the core path.</p>
    <div class="path-tracks path-optional-tracks">${progress.optionalTracks.map((t) => trackCardHtml(t, true)).join('')}</div>
  `;
  return { html: trainingShell(params || new URLSearchParams(), 'Learning Path', body, { active: 'path', showTabs: false }), mount() {} };
}

export function onboardingBannerHtml(progress) {
  const o = progress && progress.overall;
  return `<section class="onboarding-banner" data-onboarding-banner role="region" aria-label="Choose how to start">
    <div class="onboarding-copy">
      <p><b>Choose how to start.</b> Load a ready-made starter scenario or skip and use your own data. Existing records are kept either way.</p>
      ${o ? `<p class="small">Your current records already count toward your Learning Path: ${o.done} of ${o.total} core steps (${o.pct}%).</p>` : ''}
    </div>
    <div class="toolbar">
      <a class="btn sm" href="#welcome">Choose a starter scenario</a>
      <button class="btn sm ghost" type="button" data-skip-starter>Skip for now</button>
    </div>
  </section>`;
}

export function journeyCardHtml(progress, setup = state.setup) {
  const o = progress.overall;
  const s = setup || {};
  const scenario = s.choice === 'scenario' ? scenarioById(s.scenarioId) : null;
  const starter = scenario
    ? `Starter: ${scenario.title}`
    : s.choice === 'skip' ? 'Starting with my own books' : 'Not chosen yet';
  const tracks = progress.coreTracks.map((t) => `<div class="journey-track-row" data-journey-track="${esc(t.id)}">
      <span class="journey-track-name">${esc(t.title)}</span>
      <span class="journey-track-count">${t.done}/${t.total}</span>
      <div class="meter" aria-hidden="true"><span style="width:${t.pct}%"></span></div>
    </div>`).join('');
  const optionalLines = progress.optionalTracks.map((t) => `<div class="journey-track-row journey-optional-row" data-journey-optional="${esc(t.id)}">
      <span class="journey-track-name">${esc(t.title)} optional track</span>
      <span class="journey-track-count">${t.done}/${t.total}</span>
      <span class="badge">Optional</span>
    </div>`).join('');
  const steps = progress.nextSteps || [];
  const stepsHtml = steps.length
    ? `<ol class="journey-step-list">${steps.map((step) => `<li data-next-step="${esc(step.id)}">
        <span class="journey-step-track">${esc(step.trackTitle)}${step.optional ? ' <span class="badge">Optional</span>' : ''}</span>
        <a href="${esc(step.href)}">${esc(step.title)}</a>
      </li>`).join('')}</ol>`
    : '<p class="small muted" style="margin:0">All core and optional steps are complete — review anything on the Learning Path.</p>';

  return `<section class="card journey-card" data-journey-card>
    <div class="card-title-row">
      <div><div class="eyebrow">Learning Path</div><h2>Your learning journey</h2></div>
      <a class="small" href="#path">View full path →</a>
    </div>
    <div class="journey-overall">
      <div class="journey-overall-text"><b>${o.pct}% complete</b> <span class="muted small">· ${o.done} of ${o.total} core steps</span></div>
      <div class="meter" aria-hidden="true"><span style="width:${o.pct}%"></span></div>
    </div>
    <div class="journey-tracks">${tracks}${optionalLines}</div>
    <p class="small journey-starter"><span data-journey-starter>${esc(starter)}</span> <span class="muted">·</span> <a href="#practice-data">Practice Data</a></p>
    <div class="journey-next">
      <div class="journey-next-label">Next up</div>
      ${stepsHtml}
    </div>
    <div class="toolbar journey-actions">
      ${progress.nextStep
        ? `<a class="btn" href="${esc(progress.nextStep.href)}">Continue learning</a>`
        : '<a class="btn" href="#path">Review on Learning Path</a>'}
      <a class="btn ghost" href="#path">Open Learning Path</a>
      <a class="btn ghost" href="#training?tab=labs">Practice Labs</a>
    </div>
  </section>`;
}

export function pathCalloutHtml(progress) {
  const o = progress.overall;
  const next = progress.nextStep;
  const fd = progress.optionalTracks?.find((t) => t.id === 'fastds');
  const ex = progress.optionalTracks?.find((t) => t.id === 'exercise-files');
  const optionalText = [
    fd ? `FAST-DS 2026 ${fd.done}/${fd.total}` : '',
    ex ? `Exercise Files optional track ${ex.done}/${ex.total}` : '',
  ].filter(Boolean).join(' · ');
  return `<section class="card path-callout" data-path-callout>
    <div class="path-callout-main">
      <div class="card-title-row" style="margin-bottom:6px">
        <h2 style="font-size:17px;margin:0">Learning Path</h2>
        <span class="small muted">${o.pct}% complete · ${o.done} of ${o.total} core steps</span>
      </div>
      <div class="meter" aria-hidden="true"><span style="width:${o.pct}%"></span></div>
      <p class="small muted" style="margin:8px 0 0">${next
        ? `Next up: <b>${esc(next.title)}</b> · ${esc(next.trackTitle)}${next.optional ? ' (optional)' : ''}`
        : 'All core and optional steps are complete — review them on the Learning Path.'}</p>
      ${optionalText ? `<p class="small muted" style="margin:4px 0 0" data-path-optional>${esc(optionalText)}</p>` : ''}
    </div>
    <div class="toolbar path-callout-actions">
      <a class="btn sm" href="#path">Open Learning Path</a>
      <a class="btn sm ghost" href="#training?tab=labs">Practice Labs</a>
    </div>
  </section>`;
}

export function trackProgressHtml(progress, trackId) {
  const track = progress?.tracks?.find((t) => t.id === trackId);
  if (!track) return '';
  return `<div class="track-progress" data-track-progress="${esc(trackId)}">
    <div class="track-progress-line">
      <span class="small muted">Learning Path · ${track.optional ? 'optional' : 'core'} track</span>
      <b class="small">${track.done}/${track.total} · ${track.pct}%</b>
    </div>
    <div class="meter" aria-hidden="true"><span style="width:${track.pct}%"></span></div>
  </div>`;
}
