import { todayISO } from './calc.js';
import { buildScenario, scenarioById } from './scenarios.js';
import { emptyGamification, normalizeGamification, syncGamification } from './gamification.js';
import { normalizeMockExams } from './training/mock-data.js';
import { normalizeRevision } from './training/revision-data.js';
import { normalizeClassroom } from './classroom-data.js';
import { normalizeLang } from './i18n.js';

const KEY = 'taxpractice.state.v1';
const ACCOUNTS_KEY = 'taxpractice.accounts.v1';
const ACTIVE_KEY = 'taxpractice.session.v1';

// Format version written into every exported backup. Version 1 backups had no
// schemaVersion and are accepted and migrated through mergeDefaults(); backups
// from a newer format are refused so newer data is never silently truncated.
export const SCHEMA_VERSION = 2;

export const DEMO_USER = 'SHYAMSAI';
export const DEMO_PASSWORD = 'demo123';
export const DEMO_NAME = 'Shyam Sai';

const BOOK_KEYS = ['contacts', 'items', 'invoices', 'challans', 'notes', 'purchases', 'quotations',
  'purchaseOrders', 'requisitions', 'expenses', 'payments', 'journals', 'objects', 'tickets'];
const TRAINING_ARRAYS = ['gstApplications', 'taxpayers', 'itrs', 'itrChallans', 'tan', 'tdsChallans',
  'tdsStatements', 'establishments', 'employees', 'ecrReturns', 'esiReturns', 'fastds'];
const EMPTY_SETUP = { choice: '', scenarioId: '', loadedAt: '', decidedAt: '' };
const ITR_FORM_CODES = ['ITR-1', 'ITR-2', 'ITR-3', 'ITR-4', 'ITR-5', 'ITR-6', 'ITR-7'];
const ITR_STATUSES = ['Draft', 'Ready', 'Filed'];

function normalizeLabs(raw) {
  const src = plainObject(raw);
  const attempts = {};
  const rawAttempts = plainObject(src.attempts);
  for (const [id, attempt] of Object.entries(rawAttempts)) {
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) continue;
    attempts[id] = {
      openedAt: asString(attempt.openedAt),
      updatedAt: asString(attempt.updatedAt),
      completedAt: asString(attempt.completedAt),
      inputs: plainObject(attempt.inputs),
      cases: plainObject(attempt.cases),
      progress: plainObject(attempt.progress),
    };
  }
  return { attempts };
}

function normalizeItrs(list) {
  if (!Array.isArray(list)) return [];
  return list.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
    const itr = { ...raw };
    if (!ITR_FORM_CODES.includes(itr.form)) itr.form = 'ITR-1';
    if (typeof itr.ay !== 'string' || !/^\d{4}-\d{2}$/.test(itr.ay)) itr.ay = '2026-27';
    if (!ITR_STATUSES.includes(itr.status)) itr.status = 'Draft';
    if (itr.data && typeof itr.data === 'object' && !Array.isArray(itr.data)) itr.schemaVersion = 2;
    // Legacy `income` is preserved untouched; missing `data` stays absent (lazy migration).
    return itr;
  });
}

// Starting business profile for a student. The demo account keeps its existing
// practice profile (with a neutral contact number); every other account gets a
// profile derived from its own name.
export function freshCompanyFor(userId = DEMO_USER, name = DEMO_NAME) {
  const company = {
    name: 'SAI TRADING CO', legalName: 'SAI KRISHNA', pan: 'AAAPA1234A',
    state: 'Telangana', stateCode: '36', gstin: '',
    address: 'Hyderabad, Telangana', phone: '9000000000', email: '',
    bank: '', branch: '', ifsc: '', accountNo: '',
  };
  if (userId !== DEMO_USER) {
    const full = String(name || userId).trim();
    const first = full.split(/\s+/)[0].toUpperCase();
    company.name = `${first} PRACTICE CO`;
    company.legalName = full.toUpperCase();
  }
  return company;
}

function freshTraining() {
  const training = { gstReturns: { gstr1: [], gstr3b: [], gstr9: [] } };
  for (const key of TRAINING_ARRAYS) training[key] = [];
  return training;
}

export function defaultState(userId = DEMO_USER, name = DEMO_NAME) {
  const out = {
    schemaVersion: SCHEMA_VERSION,
    lastBackupAt: '',
    lang: 'en',
    session: { loggedIn: false, userId, name },
    setup: { ...EMPTY_SETUP },
    company: freshCompanyFor(userId, name),
    quiz: { answered: {}, sessions: [] },
    revision: { cleared: {} },
    learn: { learned: {}, checks: {}, lastTopic: '' },
    labs: { attempts: {} },
    mockExams: { active: null, attempts: [] },
    progression: { teacherUnlocked: false },
    classroom: { assignments: [] },
    gamification: emptyGamification(),
    training: freshTraining(),
  };
  for (const key of BOOK_KEYS) out[key] = [];
  return out;
}

function plainObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

const asString = (v) => (typeof v === 'string' ? v : '');

// Fills missing setup fields for old saves/backups, discards unknown choices and
// falls back to undecided for corrupt scenario references.
function normalizeSetup(raw) {
  const s = plainObject(raw);
  const choice = asString(s.choice);
  if (choice === 'scenario') {
    const scenarioId = asString(s.scenarioId);
    if (!scenarioById(scenarioId)) return { ...EMPTY_SETUP };
    return {
      choice: 'scenario',
      scenarioId,
      loadedAt: asString(s.loadedAt),
      decidedAt: asString(s.decidedAt),
    };
  }
  if (choice === 'skip') {
    return { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: asString(s.decidedAt) };
  }
  return { ...EMPTY_SETUP };
}

function mergeDefaults(base, saved) {
  if (!saved || typeof saved !== 'object') return base;
  const out = { ...base, ...saved };
  out.schemaVersion = SCHEMA_VERSION;
  out.lastBackupAt = asString(saved.lastBackupAt);
  out.lang = normalizeLang(saved.lang);
  out.session = { ...base.session, ...plainObject(saved.session) };
  out.setup = normalizeSetup(saved.setup);
  out.company = { ...base.company, ...plainObject(saved.company) };
  out.quiz = { ...base.quiz, ...plainObject(saved.quiz), answered: { ...plainObject(saved.quiz?.answered) }, sessions: Array.isArray(saved.quiz?.sessions) ? saved.quiz.sessions : [] };
  out.revision = normalizeRevision(saved.revision);
  out.learn = { ...base.learn, ...plainObject(saved.learn), learned: { ...plainObject(saved.learn?.learned) }, checks: { ...plainObject(saved.learn?.checks) } };
  out.labs = normalizeLabs(saved.labs);
  out.mockExams = normalizeMockExams(saved.mockExams);
  out.progression = { teacherUnlocked: Boolean(plainObject(saved.progression).teacherUnlocked) };
  out.classroom = normalizeClassroom(saved.classroom);
  out.gamification = normalizeGamification(saved.gamification);
  out.training = { ...base.training, ...plainObject(saved.training) };
  out.training.gstReturns = { ...base.training.gstReturns, ...plainObject(saved.training?.gstReturns) };
  for (const key of TRAINING_ARRAYS) {
    if (!Array.isArray(out.training[key])) out.training[key] = [];
  }
  out.training.itrs = normalizeItrs(out.training.itrs);
  for (const key of ['gstr1', 'gstr3b', 'gstr9']) {
    if (!Array.isArray(out.training.gstReturns[key])) out.training.gstReturns[key] = [];
  }
  for (const key of BOOK_KEYS) {
    if (!Array.isArray(out[key])) out[key] = [];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Local student accounts (stored in this browser only)
// ---------------------------------------------------------------------------
// Passwords are stored as salted PBKDF2-SHA-256 hashes using the browser
// WebCrypto API. Accounts exist only in this browser's local storage: anyone
// with full access to this browser profile can change local data, so this
// protects the stored password value, not the account from the device owner.
export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_ITERATIONS = 210000;
const PASSWORD_SALT_BYTES = 16;
const PASSWORD_HASH_BYTES = 32;
const LEGACY_PREFIX = 'taxpractice:';

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(text) {
  try {
    const binary = atob(String(text || ''));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function subtleCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    throw new Error('Secure password hashing needs a secure connection (HTTPS or localhost)');
  }
  return c;
}

async function derivePassword(password, salt, iterations) {
  const subtle = subtleCrypto().subtle;
  const base = await subtle.importKey('raw', new TextEncoder().encode(String(password ?? '')), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    PASSWORD_HASH_BYTES * 8,
  );
  return new Uint8Array(bits);
}

export async function hashPass(text) {
  const salt = subtleCrypto().getRandomValues(new Uint8Array(PASSWORD_SALT_BYTES));
  const hash = await derivePassword(text, salt, PASSWORD_ITERATIONS);
  return {
    algo: 'PBKDF2-SHA-256',
    iterations: PASSWORD_ITERATIONS,
    salt: bytesToBase64(salt),
    hash: bytesToBase64(hash),
  };
}

// Old accounts used a small non-cryptographic hash. Keep it only to verify
// and upgrade a legacy password once on the next successful sign-in.
function legacyHashPass(text) {
  const s = `${LEGACY_PREFIX}${String(text ?? '')}`;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(36)}${(h1 >>> 0).toString(36)}`;
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyPassword(user, password) {
  const stored = user.passwordHash;
  if (stored && typeof stored === 'object' && stored.algo === 'PBKDF2-SHA-256') {
    const iterations = Number(stored.iterations);
    const salt = base64ToBytes(stored.salt);
    const expected = base64ToBytes(stored.hash);
    if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 2000000) return { ok: false };
    if (!salt || salt.length !== PASSWORD_SALT_BYTES || !expected || expected.length !== PASSWORD_HASH_BYTES) return { ok: false };
    const actual = await derivePassword(password, salt, iterations);
    return { ok: safeEqual(bytesToBase64(actual), stored.hash) };
  }
  // Legacy hash string, or the built-in demo account before its first login.
  const legacy = typeof stored === 'string' && stored
    ? stored
    : (user.builtin ? legacyHashPass(DEMO_PASSWORD) : '');
  if (legacy && safeEqual(legacyHashPass(password), legacy)) {
    return { ok: true, upgrade: await hashPass(password) };
  }
  return { ok: false };
}

function builtinDemo() {
  return {
    userId: DEMO_USER, name: DEMO_NAME,
    createdAt: '2026-12-24', builtin: true,
  };
}

export function normalizeUserId(raw) {
  return String(raw || '').trim().toUpperCase();
}

function readAccounts() {
  let parsed = null;
  try {
    parsed = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || 'null');
  } catch {
    parsed = null;
  }
  const users = { ...plainObject(parsed?.users) };
  users[DEMO_USER] = { ...builtinDemo(), ...(users[DEMO_USER] || {}), userId: DEMO_USER, builtin: true };
  return { users, lastUser: parsed?.lastUser || DEMO_USER };
}

function writeAccounts(accounts) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // storage unavailable — account still lives in this tab's memory
  }
}

export function listStudents() {
  const { users } = readAccounts();
  return Object.values(users).map((u) => ({
    userId: u.userId, name: u.name || u.userId, createdAt: u.createdAt || '', builtin: Boolean(u.builtin),
  })).sort((a, b) => (a.builtin ? -1 : b.builtin ? 1 : a.name.localeCompare(b.name)));
}

export function userKey(userId) {
  const id = normalizeUserId(userId);
  return id === DEMO_USER ? KEY : `${KEY}.${id}`;
}

function readStateFor(userId) {
  try {
    const raw = localStorage.getItem(userKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function freshStateFor(userId, name) {
  const fresh = defaultState(userId, name);
  fresh.session.loggedIn = true;
  return fresh;
}

function applyState(next) {
  Object.keys(state).forEach((k) => { delete state[k]; });
  Object.assign(state, next);
}

function readActive() {
  try {
    return normalizeUserId(localStorage.getItem(ACTIVE_KEY) || '');
  } catch {
    return '';
  }
}

function writeActive(userId) {
  try {
    if (userId) localStorage.setItem(ACTIVE_KEY, userId);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // storage unavailable — session lasts for this page view
  }
}

// ---------------------------------------------------------------------------
// State for the active student
// ---------------------------------------------------------------------------
// The active session is remembered in ACTIVE_KEY so a page reload returns to
// the student who was signed in, never silently to a different account.
function initialState() {
  const active = readActive();
  if (active) {
    const accounts = readAccounts();
    const user = accounts.users[active];
    if (user) {
      const stored = readStateFor(active);
      const next = stored ? mergeDefaults(defaultState(active, user.name), stored) : freshStateFor(active, user.name);
      next.session.loggedIn = true;
      next.session.userId = active;
      next.session.name = user.name;
      return next;
    }
  }
  // No active student: show the login page. The demo student's saved book is
  // loaded (its loggedIn flag is kept for data saved by the older single-user
  // build, which had no accounts).
  const stored = readStateFor(DEMO_USER);
  const base = stored ? mergeDefaults(defaultState(), stored) : defaultState();
  // Data from the older single-user build could carry any typed login ID; it
  // is the one practice book, so it belongs to the demo student.
  if (normalizeUserId(base.session.userId) !== DEMO_USER) {
    base.session.userId = DEMO_USER;
  }
  base.session.name = DEMO_NAME;
  return base;
}

export const state = initialState();

export function save() {
  const id = normalizeUserId(state.session.userId || DEMO_USER);
  try {
    localStorage.setItem(userKey(id), JSON.stringify(state));
  } catch {
    // storage unavailable (private mode/quota) — practice still works in memory
  }
  const keep = state.session.loggedIn ? id : '';
  writeActive(keep);
}

export async function loginUser(rawId, password) {
  const accounts = readAccounts();
  const id = normalizeUserId(rawId);
  const user = accounts.users[id];
  if (!id) throw new Error('Enter your student login ID');
  if (!user) throw new Error('No student account with that ID on this browser — create one or use the demo login');
  const result = await verifyPassword(user, password);
  if (!result.ok) throw new Error('Incorrect password — try again');
  if (result.upgrade) {
    accounts.users[id].passwordHash = result.upgrade;
    writeAccounts(accounts);
  }
  save(); // keep the previous student's work before switching
  const stored = readStateFor(id);
  const next = stored ? mergeDefaults(defaultState(id, user.name), stored) : freshStateFor(id, user.name);
  next.session.loggedIn = true;
  next.session.userId = id;
  next.session.name = user.name;
  applyState(next);
  accounts.lastUser = id;
  writeAccounts(accounts);
  save();
  return { userId: id, name: user.name };
}

export async function registerUser({ userId, name, password }) {
  const accounts = readAccounts();
  const id = normalizeUserId(userId);
  const cleanName = String(name || '').trim();
  if (!/^[A-Z0-9._-]{3,20}$/.test(id)) throw new Error('Student ID must be 3–20 letters, numbers, dot, dash or underscore');
  if (id === DEMO_USER) throw new Error('That ID is reserved — choose another (or just use the demo login)');
  if (cleanName.length < 2) throw new Error('Enter the student’s full name');
  if (String(password || '').length < PASSWORD_MIN_LENGTH) throw new Error(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  if (accounts.users[id]) throw new Error('That student ID is already registered on this browser — sign in instead');
  accounts.users[id] = { userId: id, name: cleanName, passwordHash: await hashPass(password), createdAt: new Date().toISOString().slice(0, 10) };
  save();
  const next = freshStateFor(id, cleanName);
  applyState(next);
  accounts.lastUser = id;
  writeAccounts(accounts);
  save();
  return { userId: id, name: cleanName };
}

export function logoutUser() {
  state.session.loggedIn = false;
  save();
}

export function currentStudent() {
  return { userId: state.session.userId || DEMO_USER, name: state.session.name || DEMO_NAME };
}

export function resetAll() {
  const { userId, name } = currentStudent();
  const fresh = freshStateFor(userId, name);
  fresh.session.loggedIn = true;
  // A teacher unlock stays on after a student data reset; use Teacher access to turn it off.
  fresh.progression.teacherUnlocked = Boolean(state.progression?.teacherUnlocked);
  applyState(fresh);
  save();
}

// Load a starter scenario: replaces the business profile, every book
// collection and all training records/drafts. Keeps session, learn and quiz.
export function startScenario(id) {
  const meta = scenarioById(id);
  if (!meta) throw new Error('Unknown starter scenario');
  const slice = buildScenario(id);
  state.company = slice.company;
  for (const key of BOOK_KEYS) state[key] = slice[key];
  state.training = slice.training;
  // Seeded scenario records are marked as already seen, so loading a starter
  // never floods the XP ledger. Existing genuine awards and XP are kept.
  const baseline = syncGamification(state, { mode: 'baseline' });
  if (baseline.changed) state.gamification = baseline.gamification;
  const now = todayISO();
  state.setup = { choice: 'scenario', scenarioId: meta.id, loadedAt: now, decidedAt: now };
  save();
  return meta;
}

// Undecided learner chooses to keep their own books. Never clears records.
export function skipStarter() {
  state.setup = { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: todayISO() };
  save();
  return { ...state.setup };
}

// Reset business profile, books, training records and drafts while keeping
// session, Learning Hub ticks and quiz answers. Decision becomes "skip".
export function resetBusinessData() {
  const { userId, name } = currentStudent();
  const fresh = defaultState(userId, name);
  state.company = fresh.company;
  for (const key of BOOK_KEYS) state[key] = fresh[key];
  state.training = fresh.training;
  state.setup = { choice: 'skip', scenarioId: '', loadedAt: '', decidedAt: todayISO() };
  save();
  return { ...state.setup };
}

export function exportBackup() {
  return JSON.stringify(state, null, 2);
}

function parseBackupText(text) {
  let parsed;
  try {
    parsed = JSON.parse(String(text ?? ''));
  } catch {
    throw new Error('That backup is not valid JSON — paste the whole backup file and try again');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Not a valid practice backup file');
  }
  if (!parsed.company || typeof parsed.company !== 'object' || Array.isArray(parsed.company)) {
    throw new Error('Not a valid practice backup file (missing business profile)');
  }
  const rawVersion = parsed.schemaVersion;
  let schemaVersion = 1;
  if (rawVersion !== undefined && rawVersion !== null && rawVersion !== '') {
    if (!Number.isInteger(rawVersion) || rawVersion < 1) {
      throw new Error('Not a valid practice backup file (unknown format version)');
    }
    schemaVersion = rawVersion;
  }
  if (schemaVersion > SCHEMA_VERSION) {
    throw new Error(`This backup uses a newer format (v${schemaVersion}). This app supports up to v${SCHEMA_VERSION} — update TaxPractice before restoring it.`);
  }
  return { parsed, schemaVersion, legacy: schemaVersion < SCHEMA_VERSION };
}

// Validates a backup and returns a read-only preview summary. Never changes
// the current state, so the UI can confirm before replacing anything.
export function inspectBackup(text) {
  const { parsed, schemaVersion, legacy } = parseBackupText(text);
  const t = plainObject(parsed.training);
  const quiz = plainObject(parsed.quiz);
  const learn = plainObject(parsed.learn);
  const gamification = plainObject(parsed.gamification);
  const session = plainObject(parsed.session);
  const count = (v) => (Array.isArray(v) ? v.length : 0);
  return {
    schemaVersion,
    legacy,
    student: asString(session.name) || asString(session.userId) || '—',
    studentId: asString(session.userId),
    lastBackupAt: asString(parsed.lastBackupAt),
    counts: {
      invoices: count(parsed.invoices),
      purchases: count(parsed.purchases),
      contacts: count(parsed.contacts),
      tickets: count(parsed.tickets),
      gstApplications: count(t.gstApplications),
      itrs: count(t.itrs),
      guidesStudied: Object.keys(plainObject(learn.learned)).length,
      quizAnswers: Object.keys(plainObject(quiz.answered)).length,
      xp: Number(gamification.xp) || 0,
      mockAttempts: count(parsed.mockExams?.attempts),
      classroomAssignments: count(parsed.classroom?.assignments),
    },
  };
}

export function importBackup(text) {
  const { parsed } = parseBackupText(text);
  const { userId, name } = currentStudent();
  const loggedIn = state.session.loggedIn;
  const merged = mergeDefaults(defaultState(userId, name), parsed);
  merged.session.loggedIn = loggedIn;
  merged.session.userId = userId;
  merged.session.name = name;
  applyState(merged);
  save();
}

// Marks a successful backup export in the saved state so the reminder can show
// when the last backup was taken.
export function recordBackup(atISO = new Date().toISOString()) {
  const candidate = asString(atISO);
  const at = candidate && Number.isFinite(Date.parse(candidate)) ? candidate : new Date().toISOString();
  state.lastBackupAt = at;
  save();
  return at;
}

let seq = 1;
export function uid(prefix = 'id') {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}${seq.toString(36)}`;
}

export function nextSerial(prefix, list, field = 'no', pad = 4) {
  const nums = (list || []).map((x) => {
    const m = String(x[field] || '').match(/(\d+)$/);
    return m ? Number(m[1]) : 0;
  });
  const next = Math.max(0, ...nums, (list || []).length) + 1;
  return `${prefix}-${String(next).padStart(pad, '0')}`;
}
