import { state, save, uid } from '../store.js';
import { esc, toast } from '../ui.js';
import { hasContent, normalizeLang, uiText, languageNative } from '../i18n.js';
import { isPracticeTabUnlocked } from './progression.js';

export const TRAINING_BANNER = 'TRAINING ONLY. This is not an official portal: it is a practice screen for training purposes only. Nothing is filed or sent anywhere, and the numbers it gives (TRN, ARN, GSTIN, TAN, acknowledgement) are dummy numbers. Anyone who misuses it is personally liable.';

export const STATES = [
  ['Andhra Pradesh', '37'], ['Telangana', '36'], ['Delhi', '07'], ['Tamil Nadu', '33'],
  ['Karnataka', '29'], ['Maharashtra', '27'], ['Gujarat', '24'], ['Uttar Pradesh', '09'],
  ['West Bengal', '19'], ['Rajasthan', '08'], ['Kerala', '32'], ['Bihar', '10'],
  ['Madhya Pradesh', '23'], ['Haryana', '06'], ['Punjab', '03'], ['Odisha', '21'],
  ['Assam', '18'], ['Chhattisgarh', '22'], ['Jharkhand', '20'], ['Uttarakhand', '05'],
  ['Himachal Pradesh', '02'], ['Goa', '30'], ['Arunachal Pradesh', '12'], ['Manipur', '14'],
  ['Meghalaya', '17'], ['Mizoram', '15'], ['Nagaland', '13'], ['Sikkim', '11'],
  ['Tripura', '16'], ['Jammu and Kashmir', '01'], ['Ladakh', '38'], ['Chandigarh', '04'],
  ['Puducherry', '34'], ['Andaman and Nicobar Islands', '35'], ['Dadra and Nagar Haveli and Daman and Diu', '26'],
  ['Lakshadweep', '31'],
];

export const TELANGANA_DISTRICTS = [
  'Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial', 'Jangaon',
  'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam',
  'Kumuram Bheem Asifabad', 'Mahabubabad', 'Mahabubnagar', 'Mancherial', 'Medak',
  'Medchal-Malkajgiri', 'Mulugu', 'Nagarkurnool', 'Nalgonda', 'Narayanpet', 'Nirmal',
  'Nizamabad', 'Peddapalli', 'Rajanna Sircilla', 'Rangareddy', 'Sangareddy', 'Siddipet',
  'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri',
];

// Main districts for each state and union territory. Students can choose
// 'Other' when their district is not in this practice list. Telangana keeps
// the full district list above.
export const STATE_DISTRICTS = {
  'Andhra Pradesh': ['Anantapur', 'Chittoor', 'East Godavari', 'Guntur', 'Krishna', 'Kurnool', 'Nellore', 'Prakasam', 'Srikakulam', 'Visakhapatnam', 'Vizianagaram', 'West Godavari', 'YSR Kadapa', 'Other'],
  'Telangana': TELANGANA_DISTRICTS,
  'Delhi': ['Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'South Delhi', 'West Delhi', 'Other'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Other'],
  'Karnataka': ['Bengaluru Urban', 'Bengaluru Rural', 'Mysuru', 'Dakshina Kannada', 'Dharwad', 'Belagavi', 'Other'],
  'Maharashtra': ['Mumbai City', 'Mumbai Suburban', 'Pune', 'Thane', 'Nagpur', 'Nashik', 'Other'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Bhavnagar', 'Jamnagar', 'Other'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur Nagar', 'Gautam Buddha Nagar', 'Ghaziabad', 'Varanasi', 'Prayagraj', 'Other'],
  'West Bengal': ['Kolkata', 'Howrah', 'North 24 Parganas', 'South 24 Parganas', 'Darjeeling', 'Hooghly', 'Other'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Other'],
  'Kerala': ['Thiruvananthapuram', 'Ernakulam', 'Kozhikode', 'Thrissur', 'Kollam', 'Other'],
  'Bihar': ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur', 'Darbhanga', 'Purnia', 'Other'],
  'Madhya Pradesh': ['Bhopal', 'Indore', 'Gwalior', 'Jabalpur', 'Ujjain', 'Other'],
  'Haryana': ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Hisar', 'Karnal', 'Other'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Mohali', 'Other'],
  'Odisha': ['Khordha', 'Cuttack', 'Ganjam', 'Sambalpur', 'Balasore', 'Other'],
  'Assam': ['Kamrup Metropolitan', 'Dibrugarh', 'Cachar', 'Sonitpur', 'Nagaon', 'Jorhat', 'Other'],
  'Chhattisgarh': ['Raipur', 'Bilaspur', 'Durg', 'Bastar', 'Korba', 'Rajnandgaon', 'Other'],
  'Jharkhand': ['Ranchi', 'East Singhbhum', 'Dhanbad', 'Bokaro', 'Hazaribagh', 'Other'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Nainital', 'Udham Singh Nagar', 'Other'],
  'Himachal Pradesh': ['Shimla', 'Kangra', 'Mandi', 'Solan', 'Una', 'Other'],
  'Goa': ['North Goa', 'South Goa', 'Other'],
  'Arunachal Pradesh': ['Itanagar', 'Tawang', 'West Kameng', 'East Kameng', 'Papum Pare', 'Lower Subansiri', 'Other'],
  'Manipur': ['Imphal West', 'Imphal East', 'Thoubal', 'Churachandpur', 'Other'],
  'Meghalaya': ['East Khasi Hills', 'West Garo Hills', 'Ri Bhoi', 'Other'],
  'Mizoram': ['Aizawl', 'Lunglei', 'Champhai', 'Other'],
  'Nagaland': ['Kohima', 'Dimapur', 'Mokokchung', 'Other'],
  'Sikkim': ['Gangtok', 'East Sikkim', 'West Sikkim', 'Other'],
  'Tripura': ['West Tripura', 'Sepahijala', 'Gomati', 'Other'],
  'Jammu and Kashmir': ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur', 'Other'],
  'Ladakh': ['Leh', 'Kargil', 'Other'],
  'Chandigarh': ['Chandigarh'],
  'Puducherry': ['Puducherry', 'Karaikal', 'Mahe', 'Yanam', 'Other'],
  'Andaman and Nicobar Islands': ['Port Blair', 'Nicobar', 'Other'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Daman', 'Diu', 'Silvassa', 'Other'],
  'Lakshadweep': ['Kavaratti', 'Other'],
};

export const STATE_CAPITALS = {
  'Andhra Pradesh': 'Amaravati', 'Telangana': 'Hyderabad', 'Delhi': 'New Delhi',
  'Tamil Nadu': 'Chennai', 'Karnataka': 'Bengaluru', 'Maharashtra': 'Mumbai',
  'Gujarat': 'Gandhinagar', 'Uttar Pradesh': 'Lucknow', 'West Bengal': 'Kolkata',
  'Rajasthan': 'Jaipur', 'Kerala': 'Thiruvananthapuram', 'Bihar': 'Patna',
  'Madhya Pradesh': 'Bhopal', 'Haryana': 'Chandigarh', 'Punjab': 'Chandigarh',
  'Odisha': 'Bhubaneswar', 'Assam': 'Dispur', 'Chhattisgarh': 'Raipur',
  'Jharkhand': 'Ranchi', 'Uttarakhand': 'Dehradun', 'Himachal Pradesh': 'Shimla',
  'Goa': 'Panaji', 'Arunachal Pradesh': 'Itanagar', 'Manipur': 'Imphal',
  'Meghalaya': 'Shillong', 'Mizoram': 'Aizawl', 'Nagaland': 'Kohima',
  'Sikkim': 'Gangtok', 'Tripura': 'Agartala', 'Jammu and Kashmir': 'Jammu',
  'Ladakh': 'Leh', 'Chandigarh': 'Chandigarh', 'Puducherry': 'Puducherry',
  'Andaman and Nicobar Islands': 'Port Blair', 'Dadra and Nagar Haveli and Daman and Diu': 'Daman',
  'Lakshadweep': 'Kavaratti',
};

// True for the eight union territories.
export const UNION_TERRITORIES = [
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

export const MONTHS_2026 = [
  ['2026-11', 'November 2026'], ['2026-10', 'October 2026'], ['2026-09', 'September 2026'],
  ['2026-08', 'August 2026'], ['2026-07', 'July 2026'], ['2026-06', 'June 2026'],
  ['2026-05', 'May 2026'], ['2026-04', 'April 2026'],
];

export const refresh = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

export function go(hash) {
  if (location.hash === hash) refresh(); else location.hash = hash;
}

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

export function stateCodeOf(name) {
  return (STATES.find(([n]) => n === name) || [])[1] || '';
}
export function stateNameOfCode(code) {
  return (STATES.find(([, c]) => String(c) === String(code).padStart(2, '0')) || [])[0] || '';
}

export function stateOptions(selected = '') {
  return STATES.map(([name, code]) => `<option value="${esc(name)}" ${name === selected ? 'selected' : ''}>${esc(name)} (${code})</option>`).join('');
}

export function stateCodeOptions(selected = '') {
  return STATES.map(([name, code]) => `<option value="${code}" ${String(code) === String(selected) ? 'selected' : ''}>${esc(name)} (${code})</option>`).join('');
}

export function districtsForState(name) {
  const list = STATE_DISTRICTS[name];
  return Array.isArray(list) && list.length ? list : ['Other'];
}

export function stateCapital(name) {
  return STATE_CAPITALS[name] || name || '';
}

export function isUnionTerritory(name) {
  return UNION_TERRITORIES.includes(name);
}

// Random numbers for dummy IDs use the browser crypto source.
export function randomInt(max) {
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== 'function') {
    throw new Error('Secure random is not available in this browser');
  }
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    c.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

export function dummyPAN(existing = []) {
  const used = new Set(existing.map((x) => String(typeof x === 'string' ? x : x.pan || '').toUpperCase()));
  for (let i = 0; i < 200; i += 1) {
    const pan = `AAAPA${1000 + randomInt(9000)}${String.fromCharCode(65 + randomInt(26))}`;
    if (!used.has(pan)) return pan;
  }
  return `AAAPA${String(Date.now()).slice(-4)}Z`;
}

export function dummyTAN(existing = []) {
  const used = new Set(existing.map((x) => String(x.tan || '').toUpperCase()));
  for (let i = 0; i < 200; i += 1) {
    const tan = `HYDR${10000 + randomInt(90000)}${String.fromCharCode(65 + randomInt(26))}`;
    if (!used.has(tan)) return tan;
  }
  return `HYDR${String(Date.now()).slice(-5)}X`;
}

export function dummyGSTIN(stateCode, pan, existing = []) {
  const used = new Set(existing.map((x) => String(x.gstin || '').toUpperCase()));
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const base13 = `${String(stateCode).padStart(2, '0')}${pan}1Z`;
  for (let i = 0; i < chars.length; i += 1) {
    const sum = [...base13].reduce((a, ch) => a + chars.indexOf(ch), 0) + i;
    const gstin = base13 + chars[sum % 36];
    if (!used.has(gstin)) return gstin;
  }
  return `${base13}0`;
}

export function digits(n) {
  let s = '';
  for (let i = 0; i < n; i += 1) s += randomInt(10);
  return s;
}

export function dummyRef(prefix, len = 12) {
  return `${prefix}${digits(len)}`;
}

export function newId(prefix) {
  return uid(prefix);
}

export function todayLong() {
  return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function isoToLong(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function addMonthsISO(iso, months) {
  const d = new Date(iso + 'T00:00:00');
  d.setMonth(d.getMonth() + months);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function endOfMonthISO(year, month /* 1-12 */) {
  const d = new Date(year, month, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const TABS = [
  ['home', 'Training Home'], ['learn', 'Learning Hub'], ['quiz', 'Question Bank'],
  ['gstreg', 'GST Registration'], ['gstret', 'GST Returns'], ['gst2', 'GSTR-2A / 2B'],
  ['itax', 'Income Tax'], ['tds', 'TDS / TCS'], ['26as', 'Form 168 / 26AS'],
  ['fastds', 'FAST-DS 2026'], ['pfesi', 'PF / ESI'], ['labs', 'Practice Labs'],
];

export function trainingTabOf(params) {
  const tab = params.get('tab') || 'home';
  if (['gstr1', 'gstr3b', 'gstann'].includes(tab)) return 'gstret';
  if (tab === 'gstret' && ['gstann'].includes(params.get('view'))) return 'gstret';
  return TABS.some(([k]) => k === tab) ? tab : 'home';
}

// Each practice module is shown inside a portal-style strip that makes clear
// which government portal it is modelled on — and that it is a DEMO.
export const PORTALS = {
  home: { emblem: 'TP', line1: 'TaxPractice Training Console', line2: 'Practice modules · demo build', note: 'TRAINING BUILD — dummy numbers only' },
  gst: { emblem: 'GST', line1: 'Goods and Services Tax', line2: 'Practice Portal · modelled on the GST portal', note: 'DEMO — not the official GST portal' },
  it: { emblem: 'IT', line1: 'Income Tax e-Filing', line2: 'Practice Portal · modelled on the e-filing portal', note: 'DEMO — not the official e-filing portal' },
  tds: { emblem: 'TDS', line1: 'TDS / TCS e-Filing', line2: 'Practice Portal · modelled on the TDS portal', note: 'DEMO — not the official TDS portal' },
  payroll: { emblem: 'PF·ESI', line1: 'EPFO & ESIC Payroll', line2: 'Practice Portal · PF, ESI and payroll', note: 'DEMO — not the official EPFO or ESIC portal' },
  learn: { emblem: 'L', line1: 'Learning Hub', line2: 'Tax and compliance study library', note: 'STUDY MATERIAL — verify rates before real use' },
  quiz: { emblem: 'Q', line1: 'Question Bank & FAQ', line2: 'Practice quiz with explanations', note: 'PRACTICE — answers are explained' },
  path: { emblem: 'LP', line1: 'Learning Path', line2: 'Practice journey · steps tick off from saved records', note: 'TRAINING ONLY — dummy numbers, nothing is filed' },
  coursePath: { emblem: 'CP', line1: 'Course Path', line2: 'Ordered lessons · guide → practical → questions', note: 'TRAINING ONLY — dummy numbers, nothing is filed' },
  graph: { emblem: 'KG', line1: 'Knowledge Graph', line2: 'Connected learning map · local canvas', note: 'TRAINING ONLY — progress comes from saved records' },
};

export function portalOfTab(tab) {
  if (tab === 'gstreg' || tab === 'gstret' || tab === 'gst2') return { portal: PORTALS.gst, theme: 'theme-gst' };
  if (tab === 'itax' || tab === 'fastds' || tab === '26as') return { portal: PORTALS.it, theme: 'theme-it' };
  if (tab === 'tds') return { portal: PORTALS.tds, theme: 'theme-tds' };
  if (tab === 'pfesi') return { portal: PORTALS.payroll, theme: 'theme-payroll' };
  if (tab === 'course-path') return { portal: PORTALS.coursePath, theme: 'theme-learn' };
  if (tab === 'knowledge-graph') return { portal: PORTALS.graph, theme: 'theme-learn' };
  if (tab === 'learn' || tab === 'labs') return { portal: PORTALS.learn, theme: 'theme-learn' };
  if (tab === 'quiz') return { portal: PORTALS.quiz, theme: 'theme-quiz' };
  if (tab === 'path') return { portal: PORTALS.path, theme: 'theme-learn' };
  return { portal: PORTALS.home, theme: 'theme-home' };
}

export function trainingShell(params, title, body, { active, wide = false, showTabs = true, titleAttrs = '' } = {}) {
  const act = active || trainingTabOf(params);
  const { portal, theme } = portalOfTab(act);
  const lang = normalizeLang(state.lang);
  const reviewNote = hasContent(lang)
    ? `<div class="inline-note warn-note small" data-content-review-note role="note">${esc(uiText('content.reviewNote', lang, { language: languageNative(lang) }))}</div>`
    : '';
  return `<div class="portal-wrap ${theme}">
    <div class="portal-strip">
      <div class="portal-id"><span class="portal-emblem">${esc(portal.emblem)}</span>
        <div><b>${esc(portal.line1)}</b><span>${esc(portal.line2)}</span></div></div>
      <span class="portal-flag">${esc(portal.note)}</span>
    </div>
    <div class="page-head">
      <div><div class="muted small" style="font-weight:600;color:var(--brand);text-transform:uppercase;letter-spacing:.1em;font-size:11px">Training module</div>
        <h1${titleAttrs}>${esc(title)}</h1></div>
      <div class="toolbar"><a class="btn sm ghost" href="#dashboard">← Dashboard</a><a class="btn sm ghost" href="#training?tab=home">Training Home</a></div>
    </div>
    <div class="training-banner"><b>TRAINING ONLY.</b> ${esc(TRAINING_BANNER.replace('TRAINING ONLY. ', ''))}</div>
    ${reviewNote}
    ${showTabs ? `<nav class="training-tabs" aria-label="Training tabs">${TABS.map(([key, label]) => {
      const locked = !isPracticeTabUnlocked(key);
      return `<a class="tab ${act === key ? 'active' : ''}${locked ? ' is-locked' : ''}" href="#training?tab=${key}" data-tab-locked="${locked ? 'true' : 'false'}">${locked ? '🔒 ' : ''}${esc(label)}</a>`;
    }).join('')}</nav>` : ''}
    <div class="${wide ? 'training-wide' : ''}">${body}</div>
  </div>`;
}

export function sectionTitle(eyebrow, title, sub = '') {
  return `<div class="page-head" style="margin-bottom:12px"><div><div class="muted small">${esc(eyebrow)}</div><h2 style="margin-bottom:4px">${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div>`;
}

export function pill(label, active, href) {
  return `<a class="pill ${active ? 'active' : ''}" href="${href}">${esc(label)}</a>`;
}

export function kvRows(rows) {
  return `<div class="kv">${rows.map(([k, v, cls = '']) => `<span class="k ${cls}">${k}</span><span class="v ${cls}">${v}</span>`).join('')}</div>`;
}

export function saveAndToast(message, hash) {
  save();
  toast(message);
  if (hash) go(hash); else refresh();
}

export function ensureArrays() {
  const t = state.training;
  for (const key of ['gstApplications', 'taxpayers', 'itrs', 'itrChallans', 'tan', 'tdsChallans',
    'tdsStatements', 'establishments', 'employees', 'ecrReturns', 'esiReturns', 'fastds']) {
    if (!Array.isArray(t[key])) t[key] = [];
  }
  if (!t.gstReturns || typeof t.gstReturns !== 'object') t.gstReturns = { gstr1: [], gstr3b: [], gstr9: [] };
  for (const key of ['gstr1', 'gstr3b', 'gstr9']) if (!Array.isArray(t.gstReturns[key])) t.gstReturns[key] = [];
  return t;
}

export function ensureLabs() {
  if (!state.labs || typeof state.labs !== 'object' || Array.isArray(state.labs)) {
    state.labs = { attempts: {} };
  }
  if (!state.labs.attempts || typeof state.labs.attempts !== 'object' || Array.isArray(state.labs.attempts)) {
    state.labs.attempts = {};
  }
  return state.labs;
}

export function fakeAck(prefix = '', len = 15) {
  return `${prefix}${digits(len)}`;
}
