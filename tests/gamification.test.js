import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyGamification, normalizeGamification, syncGamification, levelInfo, streakInfo,
  summaryForState, deriveEvents, MODULES, moduleProgress, XP_RULES,
} from '../src/gamification.js';
import { QUIZ_QUESTIONS } from '../src/training/quiz-data.js';
import { SCENARIOS, scenarioThemeOf } from '../src/scenarios.js';

const NOW = '2026-12-25T10:00:00.000Z';
const baseState = (over = {}) => ({
  gamification: emptyGamification(),
  learn: { learned: {} }, quiz: { answered: {} }, labs: { attempts: {} },
  training: { gstReturns: { gstr1: [], gstr3b: [], gstr9: [] } },
  invoices: [], purchases: [], expenses: [], journals: [], contacts: [], items: [],
  ...over,
});

test('levels use the configured XP thresholds', () => {
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(99).level, 1);
  assert.equal(levelInfo(100).level, 2);
  assert.equal(levelInfo(250).level, 3);
  assert.equal(levelInfo(850).level, 5);
  assert.equal(levelInfo(4300).level, 10);
  assert.equal(levelInfo(99999).nextLevel, null);
  assert.equal(levelInfo(99999).pct, 100);
});

test('a guide and a correct quiz answer earn XP once; wrong answers earn nothing', () => {
  const s = baseState({
    learn: { learned: { 'itr-1': '2026-12-25' } },
    quiz: { answered: { [QUIZ_QUESTIONS[0].id]: { chosen: QUIZ_QUESTIONS[0].answer, correct: true, at: '2026-12-25' } } },
  });
  const first = syncGamification(s, { nowISO: NOW });
  s.gamification = first.gamification;
  assert.equal(first.gamification.xp, XP_RULES.guide + XP_RULES.quizCorrect);
  assert.ok(first.gamification.awards['guide:itr-1']);
  assert.ok(first.gamification.badges['first-step']);
  // Sync again with the same records: no new awards and no new XP.
  const second = syncGamification(s, { nowISO: NOW });
  assert.equal(second.changed, false);
  assert.equal(second.gamification.xp, first.gamification.xp);

  const wrong = baseState({ quiz: { answered: { [QUIZ_QUESTIONS[0].id]: { chosen: (QUIZ_QUESTIONS[0].answer + 1) % 4, correct: false } } } });
  const res = syncGamification(wrong, { nowISO: NOW });
  assert.equal(res.gamification.xp, 0);
  assert.equal(res.newAwards.length, 0);
});

test('baseline mode marks starter records as seen without flooding XP', () => {
  const s = baseState({ invoices: [{ id: 'inv1', status: 'Saved' }], contacts: [{ id: 'c1' }] });
  const baseline = syncGamification(s, { nowISO: NOW, mode: 'baseline' });
  assert.equal(baseline.gamification.xp, 0);
  assert.equal(baseline.gamification.awards['invoice:inv1'].seeded, true);
  assert.equal(baseline.gamification.awards['invoice:inv1'].xp, 0);
  const later = syncGamification({ ...s, gamification: baseline.gamification }, { nowISO: NOW });
  assert.equal(later.changed, false);
  assert.equal(later.gamification.xp, 0);
});

test('a passed lab case earns XP and the daily hands-on mission pays once', () => {
  const s = baseState({
    labs: { attempts: { 'itr1-cases': { inputs: {}, progress: {}, cases: { p1: { passed: true } } } } },
  });
  const first = syncGamification(s, { nowISO: NOW });
  s.gamification = first.gamification;
  assert.ok(first.gamification.awards['lab:itr1-cases:case:p1']);
  const practice = first.gamification.awards['mission:daily:2026-12-25:daily-practice'];
  assert.ok(practice, 'daily practice mission is claimed');
  assert.equal(first.gamification.xp, XP_RULES.labCase + practice.xp);
  const second = syncGamification(s, { nowISO: NOW });
  assert.equal(second.changed, false);
  assert.equal(second.gamification.xp, first.gamification.xp);
});

test('streaks count today or yesterday as current and keep the best run', () => {
  assert.equal(streakInfo(['2026-12-23', '2026-12-24', '2026-12-25'], NOW).current, 3);
  assert.equal(streakInfo(['2026-12-23', '2026-12-24'], NOW).current, 2);
  assert.equal(streakInfo(['2026-12-20', '2026-12-21'], NOW).current, 0);
  assert.equal(streakInfo(['2026-12-20', '2026-12-21'], NOW).best, 2);
  assert.equal(streakInfo([], NOW).current, 0);
});

test('six modules exist and locked stages still expose preview links', () => {
  assert.deepEqual(MODULES.map((m) => m.id), ['income-tax', 'gst', 'tds', 'pf', 'esi', 'accounting']);
  const state = baseState({ learn: { learned: { 'itr-1': '2026-12-25' } } });
  const tax = moduleProgress(state, 'income-tax', 1);
  assert.equal(tax.stages[0].locked, false);
  const inter = tax.stages.find((s) => s.id === 'intermediate');
  assert.equal(inter.locked, true);
  assert.ok(inter.steps.every((s) => typeof s.href === 'string' && s.href.startsWith('#')));
  assert.equal(moduleProgress(state, 'income-tax', 3).stages.find((s) => s.id === 'intermediate').locked, false);
  assert.equal(moduleProgress(state, 'nope', 1), null);
});

test('summary normalises corrupt gamification and reports badges and personal bests', () => {
  const g = normalizeGamification({ xp: 'bad', awards: { 'guide:x': { xp: 15, at: NOW, seeded: false }, bad: 7 }, badges: { 'first-step': NOW }, activeDays: ['2026-12-25', 'bad'] });
  assert.equal(g.xp, 15);
  assert.equal(g.awards.bad, undefined);
  assert.deepEqual(g.activeDays, ['2026-12-25']);
  assert.ok(Array.isArray(deriveEvents({})));
  const summary = summaryForState(baseState({ gamification: g }), NOW);
  assert.equal(summary.modules.length, 6);
  assert.equal(summary.missions.daily.length, 3);
  assert.equal(summary.missions.weekly.length, 3);
  assert.ok(summary.badges.find((b) => b.id === 'first-step').earned);
  assert.equal(summary.streak.current, 1);
});

test('each starter scenario maps to its own workspace theme', () => {
  const ids = SCENARIOS.map((s) => s.theme);
  assert.equal(new Set(ids).size, SCENARIOS.length);
  assert.equal(scenarioThemeOf({ choice: 'scenario', scenarioId: 'income-tax-starter' }).id, 'azure');
  assert.equal(scenarioThemeOf({ choice: 'skip' }).id, 'aurora');
  assert.equal(scenarioThemeOf(null).id, 'aurora');
});
