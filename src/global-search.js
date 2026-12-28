// Global search dialog. Loads the search index module on demand so the first
// screen stays light. The pure index and ranking live in search-index.js.

import { esc, $, showModal } from './ui.js';
import { state } from './store.js';
import { normalizeLang, ensureLangPack, langAttrs } from './i18n.js';

const TRANSLATED_KINDS = new Set(['Guide', 'Glossary']);

function resultHtml(items, lang = 'en') {
  if (!items.length) {
    return `<p class="small muted">No guide, lab, question, case or term matches. Try a shorter word, for example “GSTR”, “ITR-4”, “TDS” or “depreciation”.</p>`;
  }
  const attrs = langAttrs(lang);
  return `<div class="global-search-list" role="list">${items.map((item) => {
    const titleAttrs = TRANSLATED_KINDS.has(item.kind) ? attrs : '';
    return `<a class="global-search-item" role="listitem" href="${esc(item.href)}" data-search-kind="${esc(item.kind)}">
      <span class="badge">${esc(item.kind)}</span>
      <span class="global-search-main"><b${titleAttrs}>${esc(item.title)}</b>${item.sub ? `<span class="small muted">${esc(item.sub)}</span>` : ''}</span>
      <span class="small muted" aria-hidden="true">→</span>
    </a>`;
  }).join('')}</div>`;
}

export async function openGlobalSearch() {
  const lang = normalizeLang(state.lang);
  await ensureLangPack(lang);
  const mod = await import('./search-index.js');
  const index = mod.getSearchIndex(lang);
  showModal({
    title: 'Search study content',
    wide: true,
    body: `<form id="global-search-form" class="learn-search" role="search">
        <span class="search-ico" aria-hidden="true">⌕</span>
        <input id="global-search-input" type="search" placeholder="Search guides, glossary, labs, questions, cases and legal terms — try &quot;GSTR-2B&quot;, &quot;depreciation&quot;, &quot;ITR-4&quot;…" aria-label="Search all study content" autocomplete="off">
        <button class="btn sm" type="submit">Search</button>
      </form>
      <div class="small muted" id="global-search-count" aria-live="polite">${index.length} items in the index</div>
      <div id="global-search-results">${resultHtml([], lang)}</div>`,
    onMount(modal) {
      const input = $('#global-search-input', modal);
      const results = $('#global-search-results', modal);
      const count = $('#global-search-count', modal);
      const paint = () => {
        const q = input ? input.value : '';
        if (!String(q).trim()) {
          if (results) results.innerHTML = resultHtml([], lang);
          if (count) count.textContent = `${index.length} items in the index`;
          return;
        }
        const items = mod.searchContent(q, { limit: 30, index });
        if (results) results.innerHTML = resultHtml(items, lang);
        if (count) count.textContent = `${items.length} result${items.length === 1 ? '' : 's'} for “${String(q).trim()}”`;
      };
      $('#global-search-form', modal)?.addEventListener('submit', (e) => { e.preventDefault(); paint(); });
      input?.addEventListener('input', paint);
    },
  });
}
