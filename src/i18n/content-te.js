// te study content: guide summaries and sections, glossary explanations,
// FAQ, quiz explanations, lab text, Right to Know cases and legal meanings.
// Draft translation with technical terms and form names kept in English.
// English stays the reference; English is also the fallback for missing keys.
// Split into small modules to stay under the bundle size limit.

import c0 from './content-te-guides-1.js';
import c1 from './content-te-guides-2.js';
import c2 from './content-te-guides-3.js';
import c3 from './content-te-quiz-1.js';
import c4 from './content-te-quiz-2.js';
import c5 from './content-te-reference.js';
import c6 from './content-te-cases.js';
import c7 from './content-te-legal.js';

export default {
  guides: { ...c0, ...c1, ...c2 },
  glossary: c5.glossary,
  faq: c5.faq,
  labs: c5.labs,
  quiz: { ...c3, ...c4 },
  cases: c6,
  legal: c7,
};
