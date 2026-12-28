// Language model for study headings: Learning Hub guide titles, guide page
// headings and the accounting glossary term names. English text stays on the
// page as the reference. Language packs load on demand so the first screen
// stays small. Pure data helpers: no DOM and no storage.

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', name: 'Hindi', native: 'हिंदी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'mr', name: 'Marathi', native: 'मराठी' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം' },
  { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'as', name: 'Assamese', native: 'অসমীয়া' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
];
export const LANGS = LANGUAGES.map((l) => l.code);
export const DEFAULT_LANG = 'en';

export function normalizeLang(value) {
  return LANGS.includes(value) ? value : DEFAULT_LANG;
}

export function isEnglish(lang) {
  return normalizeLang(lang) === 'en';
}

export function languageInfo(lang) {
  return LANGUAGES.find((l) => l.code === normalizeLang(lang)) || LANGUAGES[0];
}

export function languageName(lang) {
  return languageInfo(lang).name;
}

export function languageNative(lang) {
  return languageInfo(lang).native;
}

// Attributes for a translated heading. They mark the language for screen
// readers and set the text direction (Urdu reads right to left).
export function langAttrs(lang) {
  const code = normalizeLang(lang);
  if (code === DEFAULT_LANG) return '';
  return ` lang="${code}" dir="${code === 'ur' ? 'rtl' : 'ltr'}"`;
}

// English labels for headings. Each non-English pack in src/i18n/ supplies the
// same keys in its own language. %name% placeholders are filled by uiText().
export const UI_TEXT = {
  'hub.eyebrow': { en: 'Study library · %n% guides' },
  'hub.title': { en: 'Learn the rule, then practise it.' },
  'hub.intro': {
    en: 'Short, exam-friendly guides on GST, Income Tax, TDS, PF & ESI, registrations and accounting — each linked to the practice module where you can file it yourself. Search a topic, tick off the documents you have, and test yourself in the Question Bank.',
  },
  'hub.progress': { en: 'Your study progress' },
  'hub.studiedOf': { en: '%done% / %total% guides studied' },
  'hub.searchPlaceholder': { en: 'Search guides — try "e-way bill", "ITR-4", "TAN", "12A"…' },
  'hub.search': { en: 'Search' },
  'hub.shown': { en: '%n% guides shown' },
  'hub.howTitle': { en: 'How to use the Learning Hub' },
  'hub.glossaryBtn': { en: 'Open accounting glossary (%n% terms)' },
  'hub.allGuides': { en: 'All guides' },
  'hub.empty': { en: 'No guide matches your search.' },
  'hub.clear': { en: 'Clear search & filters' },
  'card.documents': { en: '%n% documents' },
  'card.readMins': { en: '%n% min read' },
  'card.readGuide': { en: 'Read guide →' },
  'card.studied': { en: 'Studied' },
  'detail.onThisPage': { en: 'On this page' },
  'detail.guide': { en: 'Guide' },
  'detail.sections': { en: '%n% sections' },
  'detail.allGuides': { en: '← All guides' },
  'detail.quickPractice': { en: 'Quick practice' },
  'detail.documentsTitle': { en: 'Documents & information needed' },
  'detail.collected': { en: '%done% of %total% collected' },
  'detail.keyFacts': { en: 'Key facts' },
  'detail.dueDates': { en: 'Due dates & timelines' },
  'detail.mistakes': { en: 'What goes wrong without compliance' },
  'detail.goodToKnow': { en: 'Good to know' },
  'detail.progress': { en: 'Your progress' },
  'detail.markStudied': { en: '✓ Mark as studied' },
  'detail.unmark': { en: 'Remove studied mark' },
  'detail.testYourself': { en: 'Test yourself' },
  'detail.moreIn': { en: 'More in %cat%' },
  'detail.practiseGuide': { en: 'Practise this guide' },
  'detail.relatedLab': { en: 'Practice Labs' },
  'detail.questionPapers': { en: 'Question papers' },
  'detail.englishTitle': { en: 'English title: %title%' },
  'detail.langNote': { en: 'Guide title and headings are shown in %language%. The study text below stays in English.' },
  'glossary.title': { en: 'Accounting glossary' },
  'glossary.intro': { en: '%n% accounting terms with definition, example, Tally group and double entry.' },
  'glossary.searchPlaceholder': { en: 'Search terms, for example depreciation, voucher or ITC…' },
  'glossary.allGroups': { en: 'All groups' },
  'glossary.terms': { en: '%n% terms' },
  'glossary.shown': { en: '%n% of %total% terms shown' },
  'glossary.empty': { en: 'No glossary term matches your search.' },
  'glossary.example': { en: 'Example:' },
  'glossary.doubleEntry': { en: 'Double entry:' },
  'glossary.langNote': { en: 'Term names are shown in %language%. Definitions and examples stay in English study notes.' },
  'app.langLabel': { en: 'Choose guide language' },
  'app.langTitle': { en: 'Change the language of guide headings and glossary terms' },
};

const PACKS = new Map();

export function setLangPack(lang, pack) {
  const code = normalizeLang(lang);
  if (code === DEFAULT_LANG) return;
  PACKS.set(code, pack || {});
}

export function hasLangPack(lang) {
  return normalizeLang(lang) === DEFAULT_LANG || PACKS.has(normalizeLang(lang));
}

// Load and cache the pack for one language. English needs no pack.
export async function ensureLangPack(lang) {
  const code = normalizeLang(lang);
  if (code === DEFAULT_LANG || PACKS.has(code)) return true;
  try {
    const mod = await import(`./i18n/${code}.js`);
    setLangPack(code, mod.default || mod);
    return true;
  } catch (err) {
    console.warn(`Could not load language pack: ${code}`, err);
    return false;
  }
}

function packFor(lang) {
  const code = normalizeLang(lang);
  if (code === DEFAULT_LANG) return null;
  return PACKS.get(code) || null;
}

export function guideTitle(topic, lang) {
  if (!topic) return '';
  const pack = packFor(lang);
  return (pack?.guideTitles && pack.guideTitles[topic.id]) || topic.title || '';
}

export function glossaryTerm(term, lang) {
  if (!term) return '';
  const pack = packFor(lang);
  return (pack?.glossaryTerms && pack.glossaryTerms[term.id]) || term.term || '';
}

export function uiText(key, lang, vars = {}) {
  const pack = packFor(lang);
  const row = UI_TEXT[key];
  const template = (pack?.ui && pack.ui[key]) ?? row?.en ?? key;
  return String(template ?? key).replace(/%(\w+)%/g, (_, name) => String(vars[name] ?? ''));
}
