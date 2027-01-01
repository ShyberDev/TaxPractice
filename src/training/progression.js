// Learning paths and stage locks. Students open the first guide of each path,
// then each studied guide unlocks the next guide in that path. Quizzes, labs,
// practice modules, practical papers and mock tests unlock from that progress.
// A teacher unlock switch opens everything without changing student progress.

import { state, save } from '../store.js';
import { esc, showModal, closeModal, toast } from '../ui.js';
import { LEARN_CATEGORIES, LEARN_TOPICS, topicById } from './learn-data.js';
import { LABS } from './tutor/labs/catalog.js';
import { paperById } from './quiz-data.js';
import { MOCK_SECTIONS } from './mock-data.js';
import { GUIDE_ORDER } from './guide-order.js';

export const TEACHER_CODE = 'TP-TEACHER-2026';
export const FULL_MOCK_PATHS_REQUIRED = 3;

// Guide order comes from the ordered course curriculum so the Learning Hub
// and the Course Path unlock guides in the same sequence.
export const PATHS = LEARN_CATEGORIES.map((category) => {
  const ordered = (GUIDE_ORDER[category] || []).filter((id) => topicById(id)?.category === category);
  const seen = new Set(ordered);
  const rest = LEARN_TOPICS.filter((t) => t.category === category && !seen.has(t.id)).map((t) => t.id);
  return { category, guideIds: [...ordered, ...rest] };
});

const GUIDE_INFO = new Map();
for (const path of PATHS) {
  path.guideIds.forEach((id, index) => GUIDE_INFO.set(id, { category: path.category, index }));
}

// Practice modules in the Training tabs need their related guide first.
export const PRACTICE_TAB_GUIDE = {
  gstreg: 'gst-registration',
  gstret: 'gst-returns',
  gst2: 'gst-returns',
  itax: 'itr-1',
  tds: 'tan-registration',
  pfesi: 'pf-registration',
  fastds: 'itr-u',
  '26as': 'ais-26as',
};

const LAB_GUIDES = new Map();
for (const topic of LEARN_TOPICS) {
  for (const labId of topic.relatedLabs || []) {
    if (!LAB_GUIDES.has(labId)) LAB_GUIDES.set(labId, []);
    LAB_GUIDES.get(labId).push(topic.id);
  }
}

export function isTeacherUnlocked() {
  return Boolean(state.progression?.teacherUnlocked);
}

export function setTeacherUnlocked(flag) {
  if (!state.progression || typeof state.progression !== 'object' || Array.isArray(state.progression)) {
    state.progression = { teacherUnlocked: false };
  }
  state.progression.teacherUnlocked = Boolean(flag);
  save();
}

export function checkTeacherCode(value) {
  return String(value || '').trim().toUpperCase() === TEACHER_CODE;
}

export function isGuideStudied(guideId) {
  return Boolean(state.learn?.learned?.[guideId]);
}

export function pathOfGuide(guideId) {
  return GUIDE_INFO.get(guideId)?.category || '';
}

export function isGuideUnlocked(guideId) {
  const topic = topicById(guideId);
  if (!topic) return true;
  if (isTeacherUnlocked() || isGuideStudied(guideId)) return true;
  const info = GUIDE_INFO.get(guideId);
  if (!info) return true;
  if (info.index === 0) return true;
  const path = PATHS.find((p) => p.category === info.category);
  const prevId = path?.guideIds[info.index - 1];
  return Boolean(prevId && isGuideStudied(prevId));
}

// The guide the student must finish before this guide opens.
export function guideRequirement(guideId) {
  if (isGuideUnlocked(guideId)) return null;
  const info = GUIDE_INFO.get(guideId);
  if (!info || info.index === 0) return null;
  const path = PATHS.find((p) => p.category === info.category);
  const prevId = path?.guideIds[info.index - 1];
  return prevId ? topicById(prevId) : null;
}

export function isPathComplete(category) {
  const path = PATHS.find((p) => p.category === category);
  return Boolean(path && path.guideIds.length && path.guideIds.every(isGuideStudied));
}

export function completedPathCount() {
  return PATHS.filter((p) => isPathComplete(p.category)).length;
}

export function pathProgress(category) {
  const path = PATHS.find((p) => p.category === category);
  const total = path ? path.guideIds.length : 0;
  const done = path ? path.guideIds.filter(isGuideStudied).length : 0;
  return { done, total, complete: total > 0 && done === total };
}

// --- Labs -----------------------------------------------------------------
export function labRequiredGuides(labId) {
  return LAB_GUIDES.get(labId) || [];
}

export function isLabUnlocked(labId) {
  if (isTeacherUnlocked()) return true;
  const attempt = state.labs?.attempts?.[labId];
  if (attempt && (attempt.completedAt || attempt.openedAt)) return true;
  const lab = LABS.find((l) => l.id === labId);
  if (!lab) return true;
  const links = labRequiredGuides(labId);
  if (links.length) return links.some(isGuideStudied);
  const path = PATHS.find((p) => p.category === lab.category);
  return path ? path.guideIds.some(isGuideStudied) : true;
}

export function labRequirement(labId) {
  if (isLabUnlocked(labId)) return null;
  const links = labRequiredGuides(labId);
  if (links.length) return topicById(links[0]);
  const lab = LABS.find((l) => l.id === labId);
  const path = lab ? PATHS.find((p) => p.category === lab.category) : null;
  const firstId = path?.guideIds[0];
  return firstId ? topicById(firstId) : null;
}

// --- Question Bank ----------------------------------------------------------
export function isQuestionUnlocked(q) {
  if (!q) return true;
  if (isTeacherUnlocked()) return true;
  if (state.quiz?.answered?.[q.id]) return true;
  if (!q.topicId || !topicById(q.topicId)) return true;
  return isGuideStudied(q.topicId);
}

export function questionRequirement(q) {
  if (isQuestionUnlocked(q)) return null;
  return q.topicId ? topicById(q.topicId) : null;
}

export function isPaperUnlocked(paperId) {
  if (isTeacherUnlocked()) return true;
  const paper = paperById(paperId);
  if (!paper) return true;
  if ((state.quiz?.sessions || []).some((s) => s.paper === paperId)) return true;
  return isPathComplete(paper.category);
}

export function paperRequirement(paperId) {
  if (isPaperUnlocked(paperId)) return null;
  const paper = paperById(paperId);
  if (!paper) return null;
  return { category: paper.category, ...pathProgress(paper.category) };
}

// --- Mock tests -------------------------------------------------------------
export function isMockSectionUnlocked(sectionId) {
  if (isTeacherUnlocked()) return true;
  const section = MOCK_SECTIONS.find((s) => s.id === sectionId);
  if (!section) return true;
  if (state.mockExams?.active?.sectionId === sectionId) return true;
  if ((state.mockExams?.attempts || []).some((a) => a.sectionId === sectionId)) return true;
  if (section.id === 'full') return completedPathCount() >= FULL_MOCK_PATHS_REQUIRED;
  return section.categories.every(isPathComplete);
}

export function mockRequirement(sectionId) {
  if (isMockSectionUnlocked(sectionId)) return null;
  const section = MOCK_SECTIONS.find((s) => s.id === sectionId);
  if (!section) return null;
  if (section.id === 'full') {
    return { kind: 'paths', required: FULL_MOCK_PATHS_REQUIRED, done: completedPathCount() };
  }
  return { kind: 'categories', categories: section.categories.filter((c) => !isPathComplete(c)) };
}

// --- Practice modules in Training tabs --------------------------------------
export function practiceTabGuide(tab) {
  const id = PRACTICE_TAB_GUIDE[tab];
  return id ? topicById(id) : null;
}

export function isPracticeTabUnlocked(tab) {
  if (isTeacherUnlocked()) return true;
  const guide = practiceTabGuide(tab);
  if (!guide) return true;
  return isGuideStudied(guide.id);
}

// --- Link check for overview pages ------------------------------------------
// Returns null when the link is open, or { guide, message } when the link
// needs a guide to be studied first. Training Home and the Learning Path list
// use it so locks are visible before a student clicks.
export function hrefLockInfo(href) {
  if (typeof href !== 'string' || !href.startsWith('#training?')) return null;
  const q = new URLSearchParams(href.slice(href.indexOf('?') + 1));
  const tab = q.get('tab') || '';
  if (tab === 'learn') {
    const id = q.get('topic');
    if (!id || isGuideUnlocked(id)) return null;
    const req = guideRequirement(id);
    return req ? { guide: req, message: `Complete: ${req.title}` } : null;
  }
  if (tab === 'labs') {
    const id = q.get('lab');
    if (!id || isLabUnlocked(id)) return null;
    const req = labRequirement(id);
    return req ? { guide: req, message: `Complete: ${req.title}` } : null;
  }
  if (!isPracticeTabUnlocked(tab)) {
    const req = practiceTabGuide(tab);
    return req ? { guide: req, message: `Complete: ${req.title}` } : null;
  }
  return null;
}

// --- Shared lock UI ---------------------------------------------------------
export function lockPanelHtml({ title = 'Locked', message, backHref = '#training?tab=learn', backLabel = 'Back to Learning Hub', actionHref = '', actionLabel = '' }) {
  return `<div class="card lock-card" data-lock-card>
    <div class="lock-icon" aria-hidden="true">🔒</div>
    <h2>${esc(title)}</h2>
    <p>${esc(message)}</p>
    <div class="toolbar">
      ${actionHref ? `<a class="btn" href="${esc(actionHref)}">${esc(actionLabel)}</a>` : ''}
      <a class="btn ghost" href="${esc(backHref)}">${esc(backLabel)}</a>
    </div>
  </div>`;
}

export function openTeacherDialog() {
  const unlocked = isTeacherUnlocked();
  const body = `<form id="teacher-unlock-form" class="lock-form">
    <p class="small muted">${unlocked
      ? 'Teacher unlock is ON. Every guide, quiz, lab, practice module, paper and mock is open for this student.'
      : 'Enter the teacher code to open every guide, quiz, lab, practice module, paper and mock for this student. Student progress is not changed.'}</p>
    ${unlocked ? '' : `<label class="small muted" for="teacher-code">Teacher code</label>
    <input id="teacher-code" name="code" type="password" autocomplete="off" required> `}
    <div class="inline-note bad-note small" data-teacher-error hidden>Wrong code. Check the code and try again.</div>
    <div class="toolbar" style="margin-top:10px">
      ${unlocked
        ? '<button type="submit" class="btn sm" data-teacher-off>Turn off teacher unlock</button>'
        : '<button type="submit" class="btn sm">Unlock all</button>'}
      <button type="button" class="btn sm ghost" data-close-modal>Cancel</button>
    </div>
  </form>`;
  showModal({
    title: 'Teacher access',
    body,
    onMount(root) {
      const form = root.querySelector('#teacher-unlock-form');
      const error = root.querySelector('[data-teacher-error]');
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (isTeacherUnlocked()) {
          setTeacherUnlocked(false);
          closeModal();
          toast('Teacher unlock is OFF. Stage locks are active again.');
        } else {
          const value = root.querySelector('#teacher-code')?.value || '';
          if (!checkTeacherCode(value)) {
            if (error) error.hidden = false;
            root.querySelector('#teacher-code')?.focus();
            return;
          }
          setTeacherUnlocked(true);
          closeModal();
          toast('Teacher unlock is ON. All guides, quizzes, labs and mocks are open.');
        }
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
    },
  });
}

