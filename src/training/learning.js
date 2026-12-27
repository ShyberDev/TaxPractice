// Premium learning command center (#learning): module mastery, XP, levels,
// streaks, missions, badges, soft preview unlocks and personal bests.
// Every value comes from saved records and state.gamification — no server.

import { state, currentStudent } from '../store.js';
import { esc } from '../ui.js';
import { TRAINING_BANNER } from './common.js';
import { scenarioById, scenarioThemeOf, SCENARIO_THEMES } from '../scenarios.js';
import { computeProgress } from '../progress.js';
import { summaryForState } from '../gamification.js';
import { contentMetaHtml } from '../content-meta.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function missionHtml(m) {
  const stateLabel = m.claimed ? 'Claimed' : m.complete ? 'Ready' : 'In progress';
  const cls = m.claimed ? 'ok' : m.complete ? 'warn' : '';
  return `<div class="mission-row ${m.claimed ? 'is-claimed' : ''}" data-mission="${esc(m.id)}">
    <span class="mission-mark" aria-hidden="true">${m.claimed ? '✓' : m.complete ? '★' : '○'}</span>
    <div class="mission-main">
      <div class="mission-top"><b>${esc(m.title)}</b><span class="badge ${cls}">${stateLabel}</span><span class="mission-xp">+${m.xp} XP</span></div>
      <p class="small muted">${esc(m.description)}</p>
      <div class="mission-progress"><span class="meter" aria-hidden="true"><span style="width:${m.pct}%"></span></span><span class="small muted">${m.value}/${m.target}</span></div>
    </div>
  </div>`;
}

function stageHtml(stage, moduleId) {
  const locked = stage.locked;
  const open = !stage.complete && stage.steps.some((s) => !s.done) && !locked;
  const badge = stage.complete
    ? '<span class="badge ok">Complete</span>'
    : locked ? `<span class="badge lock-badge">Preview · Lv ${stage.minLevel}</span>` : '';
  return `<details class="module-stage ${locked ? 'is-preview' : ''}" ${open ? 'open' : ''} data-stage="${esc(moduleId)}:${esc(stage.id)}">
    <summary>
      <span class="stage-title">${esc(stage.title)}</span>
      <span class="small muted">${stage.done}/${stage.total}</span>
      ${badge}
      <span class="meter" aria-hidden="true"><span style="width:${stage.pct}%"></span></span>
    </summary>
    <div class="stage-note small muted">${esc(locked ? `${stage.note}. All links stay open for preview.` : stage.note)}</div>
    <ul class="stage-steps">${stage.steps.map((s) => `<li class="${s.done ? 'is-done' : ''}">
      <span class="stage-step-mark" aria-hidden="true">${s.done ? '✓' : '›'}</span>
      <a href="${esc(s.href)}">${esc(s.label)}</a>
    </li>`).join('')}</ul>
  </details>`;
}

function moduleHtml(m) {
  const next = m.next;
  return `<article class="module-card tone-${esc(m.tone)}" data-module="${esc(m.id)}" data-module-pct="${m.pct}">
    <div class="module-top">
      <span class="module-mono" aria-hidden="true">${esc(m.mono)}</span>
      <div class="module-title"><h3>${esc(m.title)}</h3><span class="module-tier">${esc(m.tier)}${m.mastered ? ' · Mastered' : ''}</span></div>
      <span class="module-pct">${m.pct}%</span>
    </div>
    <p class="small muted module-desc">${esc(m.description)}</p>
    <div class="meter" aria-hidden="true"><span style="width:${m.pct}%"></span></div>
    <div class="module-stages">${m.stages.map((s) => stageHtml(s, m.id)).join('')}</div>
    <div class="toolbar module-actions">
      ${next ? `<a class="btn sm" href="${esc(next.href)}">Continue: ${esc(next.label)}</a>` : '<span class="badge ok">All steps complete</span>'}
      <a class="btn sm ghost" href="${esc(m.href)}">Open module</a>
    </div>
  </article>`;
}

function badgeHtml(b) {
  return `<div class="badge-tile ${b.earned ? 'is-earned' : ''}" data-badge="${esc(b.id)}" title="${esc(b.description)}">
    <span class="badge-mono" aria-hidden="true">${esc(b.mono)}</span>
    <div><b>${esc(b.title)}</b><div class="small muted">${esc(b.description)}</div></div>
  </div>`;
}

export function learningPage() {
  const me = currentStudent();
  const s = summaryForState(state);
  const { level, streak, modules, missions, badges, personalBest, gamification } = s;
  const progress = computeProgress(state);
  const theme = scenarioThemeOf(state.setup);
  const scenario = state.setup?.choice === 'scenario' ? scenarioById(state.setup.scenarioId) : null;
  const nextModule = modules.find((m) => m.next) || null;
  const continueHref = nextModule ? nextModule.next.href : (progress.nextStep ? progress.nextStep.href : '#training?tab=labs');
  const continueLabel = nextModule ? nextModule.next.label : (progress.nextStep ? progress.nextStep.title : 'Open Practice Labs');
  const earnedBadges = badges.filter((b) => b.earned).length;
  const xpToday = Object.values(gamification.awards || {})
    .filter((a) => !a.seeded && String(a.at || '').slice(0, 10) === missions.today && String(a.module || '') !== 'missions')
    .reduce((n, a) => n + (Number(a.xp) || 0), 0);
  const themeList = Object.entries(SCENARIO_THEMES).map(([id, t]) => `<span class="theme-swatch ${id === theme.id ? 'active' : ''}" data-theme-swatch="${esc(id)}"><i aria-hidden="true"></i>${esc(t.name)}</span>`).join('');

  const body = `
    <div class="training-banner" role="note"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))} XP, levels and badges are practice motivation, not tax rules.</div>
    <p class="content-meta small muted" data-content-meta>${contentMetaHtml()}</p>

    <section class="learn-dashboard-hero" data-learning-hero>
      <div class="ldh-copy">
        <div class="ldh-eyebrow">Learning command center · ${esc(theme.name)} workspace</div>
        <h1>${esc(greeting())}, ${esc(me.name.split(/\s+/)[0] || me.userId)}</h1>
        <p>${scenario ? `You are practising with <b>${esc(scenario.title)}</b>.` : 'You are working with your own practice data.'} Build mastery across six modules, one small task at a time.</p>
        <div class="ldh-actions">
          <a class="btn" href="${esc(continueHref)}">Continue: ${esc(continueLabel)}</a>
          <a class="btn ghost" href="#training?tab=labs">Practice Labs</a>
          <a class="btn ghost" href="#path">Learning Path</a>
          <a class="btn ghost" href="#practice-data">Change scenario</a>
        </div>
        <div class="theme-strip" aria-label="Scenario themes">
          <span class="small muted">Scenario themes:</span>${themeList}
        </div>
      </div>
      <div class="level-card" aria-label="Level progress">
        <div class="level-ring" style="--ring:${level.pct * 3.6}deg">
          <div class="level-ring-inner"><span class="level-kicker">Level</span><b>${level.level}</b><span class="level-title">${esc(level.title)}</span></div>
        </div>
        <div class="level-meta">
          <div class="level-xp"><b>${level.xp.toLocaleString('en-IN')}</b> XP total</div>
          <div class="small muted">${level.nextAt ? `${level.xpForNext} XP to Level ${level.nextLevel} · ${esc(level.nextTitle)}` : 'Top level reached — keep practising'}</div>
          <div class="meter" aria-hidden="true"><span style="width:${level.pct}%"></span></div>
          <div class="level-next small">${nextModule ? `Next module step: <b>${esc(nextModule.title)}</b>` : 'All guided module steps are done.'}</div>
        </div>
      </div>
    </section>

    <section class="xp-strip" aria-label="Your progress at a glance">
      <div class="xp-stat" data-stat="xp"><span class="xp-stat-mono">XP</span><div><span class="xp-stat-label">Total XP</span><b>${level.xp.toLocaleString('en-IN')}</b><span class="small muted">${xpToday} earned today</span></div></div>
      <div class="xp-stat" data-stat="level"><span class="xp-stat-mono">LV</span><div><span class="xp-stat-label">Level</span><b>${level.level} · ${esc(level.title)}</b><span class="small muted">${level.pct}% to the next level</span></div></div>
      <div class="xp-stat" data-stat="streak"><span class="xp-stat-mono">ST</span><div><span class="xp-stat-label">Practice streak</span><b>${streak.current} day${streak.current === 1 ? '' : 's'}</b><span class="small muted">Best: ${streak.best} day${streak.best === 1 ? '' : 's'}</span></div></div>
      <div class="xp-stat" data-stat="badges"><span class="xp-stat-mono">BD</span><div><span class="xp-stat-label">Badges</span><b>${earnedBadges} of ${badges.length}</b><span class="small muted">${modules.filter((m) => m.mastered).length} module${modules.filter((m) => m.mastered).length === 1 ? '' : 's'} mastered</span></div></div>
    </section>

    <section class="mission-board" aria-label="Missions">
      <div class="mission-panel card">
        <div class="card-title-row"><div><div class="eyebrow">Today · ${esc(missions.today)}</div><h2>Daily missions</h2></div><span class="badge">Resets each day</span></div>
        <div class="week-strip" aria-label="This week">${missions.days.map((d) => `<div class="week-day ${d.active ? 'is-active' : ''} ${d.isToday ? 'is-today' : ''}" title="${esc(d.date)}"><span>${esc(d.label)}</span><i aria-hidden="true"></i></div>`).join('')}</div>
        <div class="mission-list">${missions.daily.map(missionHtml).join('')}</div>
      </div>
      <div class="mission-panel card">
        <div class="card-title-row"><div><div class="eyebrow">Week of ${esc(missions.monday)}</div><h2>Weekly missions</h2></div><span class="badge">Resets on Monday</span></div>
        <div class="mission-list">${missions.weekly.map(missionHtml).join('')}</div>
        <p class="small muted mission-foot">Mission rewards are added once. Repeating the same task does not add XP again.</p>
      </div>
    </section>

    <div class="section-title-row between learning-section-head">
      <div><div class="eyebrow">Six practice modules</div><h2>Your mastery path</h2></div>
      <span class="muted small">Beginner → Intermediate → Advanced · Intermediate and Advanced stay open for preview</span>
    </div>
    <section class="module-grid" aria-label="Learning modules">${modules.map(moduleHtml).join('')}</section>

    <div class="grid two learning-lower">
      <section class="card badge-cabinet">
        <div class="card-title-row"><div><div class="eyebrow">Achievements</div><h2>Badge cabinet</h2></div><span class="badge ok">${earnedBadges}/${badges.length} earned</span></div>
        <div class="badge-grid">${badges.map(badgeHtml).join('')}</div>
      </section>
      <section class="card personal-best">
        <div class="card-title-row"><div><div class="eyebrow">Personal bests</div><h2>Your record</h2></div><span class="badge">Offline</span></div>
        <div class="best-grid">
          <div class="best-tile"><span class="small muted">Quiz accuracy</span><b>${personalBest.attempted ? `${personalBest.accuracy}%` : '—'}</b><span class="small muted">${personalBest.quizCorrect} correct of ${personalBest.quizAttempted} attempted</span></div>
          <div class="best-tile"><span class="small muted">Missions claimed</span><b>${Object.keys(gamification.awards || {}).filter((id) => id.startsWith('mission:')).length}</b><span class="small muted">Daily and weekly</span></div>
          <div class="best-tile"><span class="small muted">Longest streak</span><b>${streak.best} day${streak.best === 1 ? '' : 's'}</b><span class="small muted">Current: ${streak.current}</span></div>
          <div class="best-tile"><span class="small muted">Core Learning Path</span><b>${progress.overall.pct}%</b><span class="small muted">${progress.overall.done} of ${progress.overall.total} steps</span></div>
        </div>
        <p class="small muted best-note">This build stores progress in this browser only. There is no server and no cross-user leaderboard, so these are your personal bests.</p>
        <div class="toolbar"><a class="btn sm ghost" href="#practice-data">Open Practice Data</a><a class="btn sm ghost" href="#path">Full Learning Path</a><a class="btn sm ghost" href="#training?tab=labs">All labs</a></div>
      </section>
    </div>`;

  return { html: `<div class="learning-page">${body}</div>`, mount() {} };
}
