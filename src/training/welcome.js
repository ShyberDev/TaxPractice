// Welcome onboarding (#welcome): choose one of four starter scenarios or skip
// and use your own books. Shown after creating an account and whenever an
// undecided learner opens the onboarding banner.

import { state, startScenario, skipStarter } from '../store.js';
import { SCENARIOS, scenarioById, hasStoredData } from '../scenarios.js';
import { esc, $, $$, toast } from '../ui.js';
import { confirmDestructive } from '../backup.js';
import { TRAINING_BANNER, go } from './common.js';

// Shared confirmation + load helper used by both #welcome and Practice Data.
export async function confirmAndStartScenario(id) {
  const meta = scenarioById(id);
  if (!meta) {
    toast('That starter scenario is not available');
    return null;
  }
  if (hasStoredData(state)) {
    const ok = await confirmDestructive(
      `Replace practice data with “${meta.title}”? Your business profile, books and training records will be replaced. Learning Hub ticks, quiz answers and mock exam history are kept.`,
      { title: 'Replace practice data with this starter?', okText: 'Load starter' },
    );
    if (!ok) return null;
  }
  try {
    const loaded = startScenario(id);
    toast(`${loaded.title} loaded — starter books are ready`);
    return loaded;
  } catch (err) {
    toast(err.message || 'Could not load that starter');
    return null;
  }
}

// Scenario cards are reused on the welcome page and in Practice Data.
export function scenarioCardsHtml({ currentId = '', mode = 'welcome' } = {}) {
  return SCENARIOS.map((s) => {
    const current = Boolean(currentId) && s.id === currentId;
    const actionLabel = current ? 'Reload starter data' : mode === 'welcome' ? 'Load starter' : 'Load scenario';
    return `<article class="card scenario-card ${current ? 'current' : ''}" data-scenario="${esc(s.id)}" data-scenario-current="${current ? 'true' : 'false'}">
      <div class="scenario-card-top">
        <span class="badge">Starter scenario</span>
        ${current ? '<span class="badge ok">Current</span>' : ''}
      </div>
      <h3>${esc(s.title)}</h3>
      <div class="scenario-business small">${esc(s.business)}</div>
      <p class="small muted scenario-summary">${esc(s.summary)}</p>
      <div class="scenario-list">
        <h4>What's included</h4>
        <ul>${s.included.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
      </div>
      <div class="scenario-list">
        <h4>What you'll practise</h4>
        <ul>${s.practice.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
      </div>
      <div class="scenario-actions">
        <button class="btn" type="button" data-load-scenario="${esc(s.id)}" data-scenario-load="${esc(s.id)}">${actionLabel}</button>
      </div>
    </article>`;
  }).join('');
}

export function welcomePage() {
  if (state.setup?.choice) {
    // The router normally redirects before this point; keep a safe fallback.
    return {
      html: `<div class="card"><h1>You have already chosen how to start</h1>
        <p class="muted">Your starter choice is saved. Open Practice Data to change it.</p>
        <div class="toolbar"><a class="btn" href="#dashboard">Go to Dashboard</a><a class="btn ghost" href="#practice-data">Practice Data</a></div></div>`,
      mount() { go('#dashboard'); },
    };
  }
  const html = `<div class="welcome-page">
    <div class="page-head">
      <div>
        <div class="eyebrow">Getting started</div>
        <h1>Choose how to start</h1>
        <p>Load a ready-made starter scenario to fill your practice business profile, books and master data — or skip and enter your own. You will not have to re-type these details in every practice module.</p>
      </div>
      <div class="toolbar">
        <a class="btn sm ghost" href="#dashboard">Go to Dashboard</a>
      </div>
    </div>
    <div class="training-banner"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))}</div>
    <div class="inline-note" style="margin-bottom:14px">
      A starter scenario only loads fictional practice books and master data. It does <b>not</b> approve any registration, file any return or mark guides, quiz questions or Learning Path steps complete — steps still tick only when you actually save the matching records. Your Learning Hub ticks and quiz answers are kept, and you can change the starter later in <a href="#practice-data">Practice Data</a>.
      ${hasStoredData(state) ? ' Your account already has saved records — we will ask before replacing them.' : ''}
    </div>
    <div class="scenario-grid">${scenarioCardsHtml({ mode: 'welcome' })}</div>
    <section class="card welcome-skip" data-welcome-skip>
      <div>
        <h2 style="font-size:17px;margin-bottom:4px">Prefer to use your own data?</h2>
        <p class="small muted" style="margin:0">Skip this step and start with your own books. Any records already saved are kept, and you can load a starter scenario later from Practice Data.</p>
      </div>
      <div class="toolbar">
        <button class="btn ghost" type="button" data-skip-welcome>Skip — use my own data</button>
      </div>
    </section>
  </div>`;

  return {
    html,
    mount(root) {
      $$('[data-load-scenario]', root).forEach((btn) => btn.addEventListener('click', async () => {
        const meta = await confirmAndStartScenario(btn.dataset.loadScenario);
        if (meta) go('#path');
      }));
      $('[data-skip-welcome]', root)?.addEventListener('click', () => {
        skipStarter();
        toast('Using your own data — you can load a starter later from Practice Data');
        go('#dashboard');
      });
    },
  };
}
