// Duolingo-style ordered Course Path (#course-path): courses → units → lessons
// with practical labs, XP, streak, local leaderboard, Legendary units and XP
// rewards. All values come from curriculum.js and saved progress.

import { state, currentStudent, listStudents, userKey } from '../store.js';
import { esc, $ } from '../ui.js';
import { summaryForState, normalizeGamification, levelInfo } from '../gamification.js';
import { trainingShell } from './common.js';
import {
  COURSES, UNITS, PRACTICALS, RESOURCES,
  lessonById, courseStatus, unitStatus, lessonStatus, labStatus, resourceStatus,
  isLessonDone, isLabDone, isUnitLegendary, nextLesson, curriculumProgress, rewardStatus,
  legendaryUnits,
} from './curriculum.js';

const practicalById = new Map(PRACTICALS.map((p) => [p.id, p]));
const unitResourceById = new Map(RESOURCES.map((r) => [r.id, r]));
const unitById = new Map(UNITS.map((u) => [u.id, u]));

const STATUS_ICON = { completed: '✓', available: '▶', locked: '🔒' };
const STATUS_TEXT = { completed: 'Completed', available: 'Available', locked: 'Locked' };

function badge(status) {
  return `<span class="badge cp-status st-${esc(status)}">${STATUS_ICON[status] || '○'} ${esc(STATUS_TEXT[status] || status)}</span>`;
}

function localXp(userId) {
  if (userId === currentStudent().userId) return normalizeGamification(state.gamification).xp;
  try {
    const raw = localStorage.getItem(userKey(userId));
    const parsed = raw ? JSON.parse(raw) : null;
    return normalizeGamification(parsed?.gamification).xp;
  } catch {
    return 0;
  }
}

function leaderboardRows() {
  const me = currentStudent();
  const rows = listStudents().map((student) => ({ ...student, xp: localXp(student.userId), isMe: student.userId === me.userId }));
  rows.sort((a, b) => (b.xp - a.xp) || a.name.localeCompare(b.name));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

function prerequisiteNote(lesson) {
  if (!lesson || !lesson.prerequisites.length) return 'Finish the previous lesson to open this.';
  const pending = lesson.prerequisites.map((id) => lessonById(id)).filter(Boolean);
  if (!pending.length) return 'Locked until prerequisites are done.';
  return `Complete first: ${pending.slice(0, 2).map((p) => `<a href="${esc(p.href)}">${esc(p.title)}</a>`).join(' and ')}`;
}

function lessonRowHtml(lesson) {
  const status = lessonStatus(lesson.id, state);
  const locked = status === 'locked';
  const title = locked
    ? `<span class="cp-lesson-title">${esc(lesson.title)}</span>`
    : `<a class="cp-lesson-title" href="${esc(lesson.href)}">${esc(lesson.title)}</a>`;
  const cta = locked
    ? ''
    : `<a class="btn xs ${status === 'completed' ? 'ghost' : ''}" href="${esc(lesson.href)}">${status === 'completed' ? 'Review' : 'Start'}</a>`;
  return `<li class="cp-lesson st-${esc(status)}" data-cp-lesson="${esc(lesson.id)}" data-cp-status="${esc(status)}">
    <span class="cp-step" aria-hidden="true">${STATUS_ICON[status]}</span>
    <div class="cp-lesson-main">
      <div class="cp-lesson-top">
        ${title}
        <span class="cp-lesson-meta small muted">${esc(lesson.level)} · ${lesson.xp} XP</span>
      </div>
      <div class="small muted cp-lesson-note">${locked ? prerequisiteNote(lesson) : esc(lesson.description || '')}</div>
    </div>
    ${cta}
  </li>`;
}

function practicalRowHtml(lab) {
  const status = labStatus(lab.id, state);
  const locked = status === 'locked';
  const req = lab.requiredLessons.map((id) => lessonById(id)).filter(Boolean);
  const title = locked
    ? `<span class="cp-practical-title">${esc(lab.title)}</span>`
    : `<a class="cp-practical-title" href="${esc(lab.href)}">${esc(lab.title)}</a>`;
  const cta = locked ? '' : `<a class="btn xs ${status === 'completed' ? 'ghost' : 'soft'}" href="${esc(lab.href)}">${status === 'completed' ? 'Review' : 'Practise'}</a>`;
  return `<li class="cp-practical st-${esc(status)}" data-cp-lab="${esc(lab.id)}" data-cp-status="${esc(status)}">
    <span class="cp-step" aria-hidden="true">${status === 'completed' ? '✓' : locked ? '🔒' : '✎'}</span>
    <div class="cp-lesson-main">
      <div class="cp-lesson-top">${title}<span class="cp-lesson-meta small muted">${esc(lab.type || 'Practice')}${lab.minutes ? ` · ${lab.minutes} min` : ''}</span></div>
      <div class="small muted cp-lesson-note">${locked
        ? `Complete first: ${req.map((r) => `<a href="${esc(r.href)}">${esc(r.title)}</a>`).join(' and ') || 'the linked guide'}`
        : esc(lab.description || '')}</div>
    </div>
    ${cta}
  </li>`;
}

function resourceChipsHtml(unit) {
  if (!unit.resourceIds.length) return '';
  const chips = unit.resourceIds.map((id) => {
    const resource = (unitResourceById.get(id));
    if (!resource) return '';
    const status = resourceStatus(resource.id, state);
    const label = `${STATUS_ICON[status]} ${esc(resource.label)}`;
    if (status === 'locked') {
      return `<span class="cp-chip st-locked" title="Locked until its guides are done">🔒 ${esc(resource.label)}</span>`;
    }
    return `<a class="cp-chip st-${esc(status)}" href="${esc(resource.href)}">${label}</a>`;
  }).filter(Boolean);
  if (!chips.length) return '';
  return `<div class="cp-resources"><span class="small muted">Practice resources</span><div class="cp-chip-row">${chips.join('')}</div></div>`;
}

function unitHtml(unit, course, index) {
  const status = unitStatus(unit.id, state);
  const legendary = isUnitLegendary(unit.id, state);
  const lessonsDone = unit.lessonIds.filter((id) => isLessonDone(state, id)).length;
  const labsDone = unit.labIds.filter((id) => isLabDone(state, id)).length;
  const lessons = unit.lessonIds.map((id) => lessonById(id)).filter(Boolean);
  const lessonsHtml = lessons.map(lessonRowHtml).join('');
  const labs = unit.labIds.map((id) => practicalById.get(id)).filter(Boolean);
  const labsHtml = labs.length
    ? `<div class="cp-subhead"><span class="eyebrow">Practical guide</span><span class="small muted">${labsDone}/${labs.length} practical${labs.length === 1 ? '' : 's'} done · after the guides</span></div>
       <ul class="cp-practicals">${labs.map(practicalRowHtml).join('')}</ul>`
    : '';
  return `<section class="cp-unit st-${esc(status)}${legendary ? ' is-legendary' : ''}" data-cp-unit="${esc(unit.id)}" data-cp-status="${esc(status)}" data-cp-legendary="${legendary ? 'true' : 'false'}">
    <div class="cp-unit-head">
      <div class="cp-unit-title">
        <span class="cp-unit-index" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
        <div>
          <h3>${esc(unit.title)} ${legendary ? '<span class="badge cp-legendary-badge">👑 Legendary</span>' : ''}</h3>
          <p class="small muted" style="margin:2px 0 0">${esc(unit.description || '')}</p>
        </div>
      </div>
      <div class="cp-unit-meta">
        ${badge(status)}
        <span class="small muted">${lessonsDone}/${unit.lessonIds.length} guides</span>
        ${!legendary && status === 'completed' ? '<span class="small cp-legendary-hint">Answer all unit quiz questions correctly for 👑 Legendary</span>' : ''}
      </div>
    </div>
    <ol class="cp-lessons">${lessonsHtml}</ol>
    ${labsHtml}
    ${resourceChipsHtml(unit)}
  </section>`;
}

function courseHtml(course) {
  const status = courseStatus(course.id, state);
  const lessons = course.units.flatMap((u) => u.lessonIds);
  const done = lessons.filter((id) => isLessonDone(state, id)).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const firstLesson = lessonById(lessons[0]);
  const pending = firstLesson?.prerequisites.map((id) => lessonById(id)).filter((p) => p && !isLessonDone(state, p.id)) || [];
  const lockNote = status === 'locked' && pending.length
    ? `<p class="small cp-course-lock">🔒 This course opens after you complete <a href="${esc(pending[0].href)}">${esc(pending[0].title)}</a> in the previous course.</p>`
    : '';
  return `<section class="cp-course st-${esc(status)}" data-cp-course="${esc(course.id)}" data-cp-status="${esc(status)}">
    <header class="cp-course-head">
      <div class="cp-course-title">
        <span class="cp-course-order">Course ${course.order + 1}</span>
        <h2>${esc(course.title)}</h2>
        <p class="small muted" style="margin:4px 0 0">${esc(course.goal)}</p>
        ${lockNote}
      </div>
      <div class="cp-course-progress">
        ${badge(status)}
        <div class="small muted">${done} of ${lessons.length} guides · ${pct}%</div>
        <div class="meter" aria-hidden="true"><span style="width:${pct}%"></span></div>
      </div>
    </header>
    <div class="cp-units">${course.units.map((unit, i) => unitHtml(unit, course, i)).join('')}</div>
  </section>`;
}

export function coursePathPage(params) {
  const summary = summaryForState(state);
  const level = summary.level || levelInfo(normalizeGamification(state.gamification).xp);
  const progress = curriculumProgress(state);
  const next = nextLesson(state);
  const rewards = rewardStatus(summary.level.xp);
  const earnedRewards = rewards.filter((r) => r.earned).length;
  const legendaries = legendaryUnits(state).length;
  const leaderboard = leaderboardRows();
  const me = currentStudent();
  const myRank = leaderboard.find((r) => r.isMe);

  const nextTitle = next ? next.title : '';
  const nextHref = next ? next.href : '#knowledge-graph';
  const hero = `
    <section class="cp-hero card" data-cp-hero>
      <div class="cp-hero-main">
        <div class="eyebrow">Ordered course path · guide → practice → questions</div>
        <h2>Learn every subject in one clear order</h2>
        <p class="small muted" style="margin:6px 0 0">Start with <b>Accounting &amp; business records</b> (invoices, sales, purchases and books), then <b>Income Tax</b>, <b>TDS &amp; TCS</b>, <b>GST</b>, and the remaining subjects. Finish a guide to open the next lesson, then use its practical lab. Each unit also has a 👑 Legendary challenge.</p>
        <div class="cp-stats">
          <div class="cp-stat"><span class="small muted">Total XP</span><b>${summary.level.xp.toLocaleString('en-IN')}</b><span class="small muted">Level ${level.level} · ${esc(level.title)}</span></div>
          <div class="cp-stat"><span class="small muted">Streak</span><b>${summary.streak.current} day${summary.streak.current === 1 ? '' : 's'}</b><span class="small muted">Best ${summary.streak.best}</span></div>
          <div class="cp-stat"><span class="small muted">Course progress</span><b>${progress.pct}%</b><span class="small muted">${progress.lessonsDone}/${progress.lessonsTotal} guides · ${progress.labsDone}/${progress.labsTotal} practicals</span></div>
          <div class="cp-stat"><span class="small muted">Legendary units</span><b>${legendaries}/${progress.unitsTotal}</b><span class="small muted">All unit quiz answers correct</span></div>
          <div class="cp-stat"><span class="small muted">Rewards</span><b>${earnedRewards}/${rewards.length}</b><span class="small muted">XP milestones</span></div>
        </div>
        <div class="meter cp-hero-meter" aria-hidden="true"><span style="width:${progress.pct}%"></span></div>
        <div class="toolbar cp-hero-actions">
          ${next ? `<a class="btn" href="${esc(nextHref)}">Continue: ${esc(nextTitle)}</a>` : '<span class="badge ok">All guides complete — review any lesson</span>'}
          <a class="btn ghost" href="#knowledge-graph">Open Knowledge Graph</a>
          <a class="btn ghost" href="#path">Learning Path</a>
          <a class="btn ghost" href="#training?tab=learn">Learning Hub</a>
        </div>
      </div>
    </section>`;

  const rewardsHtml = `<section class="card cp-rewards" data-cp-rewards>
      <div class="card-title-row"><div><div class="eyebrow">Rewards</div><h2>XP milestones</h2></div><span class="badge">${earnedRewards}/${rewards.length} earned</span></div>
      <p class="small muted" style="margin-top:0">Rewards are practice motivation only, not tax rules. Complete guides, labs and returns to earn XP.</p>
      <div class="cp-reward-grid">${rewards.map((r) => `<div class="cp-reward ${r.earned ? 'is-earned' : ''}" data-cp-reward="${esc(r.id)}" data-earned="${r.earned ? 'true' : 'false'}">
        <span class="cp-reward-xp">${r.xp} XP</span>
        <b>${esc(r.title)}</b>
        <span class="small muted">${esc(r.description)}</span>
      </div>`).join('')}</div>
    </section>`;

  const boardHtml = `<section class="card cp-leaderboard" data-cp-leaderboard>
      <div class="card-title-row"><div><div class="eyebrow">Leaderboard</div><h2>Students on this browser</h2></div><span class="badge">Offline · no server</span></div>
      <p class="small muted" style="margin-top:0">This leaderboard ranks the student accounts saved in this browser by XP. There is no online leaderboard and no data leaves this device.</p>
      <ol class="cp-board">${leaderboard.map((row) => `<li class="cp-board-row ${row.isMe ? 'is-me' : ''}" data-cp-leader-row="${esc(row.userId)}">
          <span class="cp-rank">${row.rank}</span>
          <span class="cp-board-name">${esc(row.name)}${row.isMe ? ' <span class="badge">You</span>' : ''}</span>
          <b class="cp-board-xp">${row.xp.toLocaleString('en-IN')} XP</b>
        </li>`).join('')}</ol>
      <p class="small muted" style="margin:10px 0 0">${myRank ? `Your rank: <b>${myRank.rank}</b> of ${leaderboard.length}.` : ''} ${leaderboard.length < 2 ? 'Create another student account on this browser with Logout → Create account to practise together.' : ''}</p>
    </section>`;

  const body = `
    <div class="cp-page" data-course-path>
      ${hero}
      <div class="cp-course-list">${COURSES.map(courseHtml).join('')}</div>
      <div class="cp-lower">
        ${rewardsHtml}
        ${boardHtml}
      </div>
      <p class="small muted" style="margin-top:12px">Every lesson link uses the real guide, lab or practice screen in this app. Teacher unlock opens all stages for a class.</p>
    </div>`;

  return { html: trainingShell(params || new URLSearchParams(), 'Course Path', body, { active: 'course-path', showTabs: false, wide: true }), mount() {} };
}

