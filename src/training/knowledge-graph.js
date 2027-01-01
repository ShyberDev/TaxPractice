// Obsidian-style interactive knowledge graph (#knowledge-graph).
// Canvas force-directed view built from knowledge-graph-data.js (real lessons,
// labs, resources and saved progress). No external library and no network.

import { state } from '../store.js';
import { esc, $, $$ } from '../ui.js';
import { trainingShell } from './common.js';
import { normalizeLang, uiText } from '../i18n.js';
import { createForceLayout } from './force-layout.js';
import {
  buildKnowledgeGraph, localSubgraph, GRAPH_NODE_TYPES, GRAPH_NODE_TYPE_BY_ID, GRAPH_LINK_KINDS,
} from './knowledge-graph-data.js';

const THEMES = {
  dark: {
    bg: '#050505',
    bgGlow: 'rgba(121, 11, 19, 0.34)',
    grid: 'rgba(255, 240, 220, 0.055)',
    label: '#FFF0DC',
    labelBg: 'rgba(5, 5, 5, 0.72)',
    labelDim: 'rgba(255, 240, 220, 0.58)',
    edge: '#8c7f80',
    edgeDim: 'rgba(140, 127, 128, 0.18)',
    select: '#FFF0DC',
    completedRing: '#FFF0DC',
    check: '#050505',
    lockedStroke: 'rgba(255, 240, 220, 0.34)',
  },
  light: {
    bg: '#FFF0DC',
    bgGlow: 'rgba(23, 63, 173, 0.16)',
    grid: 'rgba(5, 5, 5, 0.07)',
    label: '#050505',
    labelBg: 'rgba(255, 240, 220, 0.86)',
    labelDim: 'rgba(5, 5, 5, 0.55)',
    edge: '#7a6660',
    edgeDim: 'rgba(122, 102, 96, 0.2)',
    select: '#790B13',
    completedRing: '#790B13',
    check: '#FFF0DC',
    lockedStroke: 'rgba(5, 5, 5, 0.34)',
  },
};

const STATUS_LABEL = { completed: 'Completed', available: 'Available', locked: 'Locked' };
const STATUS_ICON = { completed: '✓', available: '▶', locked: '🔒' };

function typeColor(type, themeName) {
  const meta = GRAPH_NODE_TYPE_BY_ID.get(type);
  if (!meta) return '#FFF0DC';
  return themeName === 'light' ? meta.lightColor : meta.color;
}

function actionLabel(node) {
  if (node.type === 'lesson') return 'Open lesson';
  if (node.type === 'practical') return 'Open practical';
  if (node.type === 'resource') return 'Open resource';
  return 'Open course path';
}

function overviewPanelHtml(graph) {
  const nextNode = graph.nodes.find((n) => n.type === 'lesson' && n.status === 'available');
  const types = GRAPH_NODE_TYPES.map((t) => `<li><span class="kg-dot" style="--kg-dot:${t.color}"></span><b>${esc(t.label)}</b> <span class="muted">${graph.summary.byType[t.id] || 0}</span><span class="small muted"> — ${esc(t.description)}</span></li>`).join('');
  return `<div class="kg-panel-head">
      <span class="badge">Knowledge map</span>
      <h2>Explore connected knowledge</h2>
    </div>
    <p class="small muted">Every node is a real subject, chapter, guide, practical lab or resource from this app. Drag to pan, use the wheel or pinch to zoom, drag a node to move it, and click a node for its details. Double-click a node to open its local graph.</p>
    <div class="kg-counts">
      <span><b>${graph.summary.nodes}</b> nodes</span>
      <span><b>${graph.summary.links}</b> links</span>
      <span><b>${graph.summary.byStatus.completed || 0}</b> completed</span>
      <span><b>${graph.summary.byStatus.available || 0}</b> available</span>
      <span><b>${graph.summary.byStatus.locked || 0}</b> locked</span>
    </div>
    ${nextNode ? `<button type="button" class="btn sm" data-kg-select="${esc(nextNode.id)}">Start with: ${esc(nextNode.label)}</button>` : ''}
    <div class="kg-legend">
      <div class="eyebrow">Node types</div>
      <ul class="kg-legend-list">${types}</ul>
      <div class="eyebrow" style="margin-top:10px">Status</div>
      <div class="kg-status-legend">
        <span class="kg-status-dot st-completed" aria-hidden="true"></span> Completed
        <span class="kg-status-dot st-available" aria-hidden="true"></span> Available
        <span class="kg-status-dot st-locked" aria-hidden="true"></span> Locked
      </div>
      <div class="eyebrow" style="margin-top:10px">Links</div>
      <ul class="kg-link-legend">${GRAPH_LINK_KINDS.map((k) => `<li><span class="kg-line" style="--kg-dot:${k.color}"></span>${esc(k.label)}</li>`).join('')}</ul>
    </div>`;
}

function detailPanelHtml(node, graph) {
  const related = [...new Set([...(node.related || []), ...(node.dependents || [])])]
    .filter((id) => id !== node.id)
    .map((id) => graph.byId.get(id))
    .filter(Boolean);
  const prereqs = (node.prerequisites || [])
    .map((id) => graph.byId.get(id))
    .filter(Boolean);
  const firstReq = prereqs.find((p) => p.status !== 'completed');
  const locked = node.status === 'locked';
  const action = locked
    ? `<button class="btn" type="button" disabled aria-disabled="true">🔒 Locked</button>
       ${firstReq ? `<p class="small muted kg-lock-note">Finish <button type="button" class="kg-link" data-kg-node="${esc(firstReq.id)}">${esc(firstReq.label)}</button> first, then this opens.</p>` : ''}`
    : `<a class="btn" href="${esc(node.href)}" data-kg-open="${esc(node.id)}">${esc(actionLabel(node))} →</a>`;

  return `<div class="kg-panel-head">
      <span class="badge">${esc(GRAPH_NODE_TYPE_BY_ID.get(node.type)?.label || node.type)}</span>
      <span class="badge kg-status-badge st-${esc(node.status)}">${STATUS_ICON[node.status]} ${esc(STATUS_LABEL[node.status])}</span>
    </div>
    <h2 data-kg-title>${esc(node.label)}</h2>
    <p class="small kg-desc">${esc(node.description || '')}</p>
    <dl class="kg-meta">
      <div><dt>Subject</dt><dd>${esc(node.subject || '—')}</dd></div>
      ${node.chapter ? `<div><dt>Chapter</dt><dd>${esc(node.chapter)}</dd></div>` : ''}
      ${node.meta ? `<div><dt>Details</dt><dd>${esc(node.meta)}</dd></div>` : ''}
      <div><dt>Progress</dt><dd>${node.progress}% — ${esc(node.progressText)}</dd></div>
    </dl>
    <div class="meter" aria-hidden="true"><span style="width:${node.progress}%"></span></div>
    <div class="kg-action-row">${action}</div>
    ${prereqs.length ? `<div class="kg-related">
      <div class="eyebrow">Prerequisite lessons</div>
      <div class="kg-chip-list">${prereqs.map((p) => `<button type="button" class="kg-chip st-${esc(p.status)}" data-kg-node="${esc(p.id)}">${esc(p.label)}</button>`).join('')}</div>
    </div>` : ''}
    ${related.length ? `<div class="kg-related">
      <div class="eyebrow">Related topics (${related.length})</div>
      <div class="kg-chip-list">${related.slice(0, 14).map((r) => `<button type="button" class="kg-chip st-${esc(r.status)}" data-kg-node="${esc(r.id)}">${esc(r.label)}</button>`).join('')}</div>
    </div>` : ''}
    <div class="toolbar kg-panel-actions">
      <button type="button" class="btn sm ghost" data-kg-focus-local="${esc(node.id)}">Focus local graph</button>
      <button type="button" class="btn sm ghost" data-kg-clear>Clear selection</button>
    </div>`;
}

function pageBody(graph) {
  const subjects = [...new Set(graph.nodes.filter((n) => n.type === 'subject').map((n) => n.label))];
  const chapters = graph.nodes.filter((n) => n.type === 'chapter');
  const lang = normalizeLang(state.lang);
  const bannerTitle = lang === 'en' ? 'Knowledge Graph' : uiText('nav.learningPath', lang) || 'Knowledge Graph';
  return `
    <div class="kg-page" data-kg-theme="dark">
      <div class="kg-page-head">
        <div>
          <div class="eyebrow">Interactive learning map</div>
          <h2 style="margin:2px 0 4px">${esc(bannerTitle)}</h2>
          <p class="small muted" style="margin:0">Subject → chapter → lesson → practical → resource. Completed, available and locked nodes update from your saved progress.</p>
        </div>
        <div class="toolbar">
          <a class="btn sm ghost" href="#course-path">Course Path</a>
          <a class="btn sm ghost" href="#path">Learning Path</a>
        </div>
      </div>

      <div class="kg-controls card" role="group" aria-label="Graph controls">
        <form class="kg-search" id="kg-search-form" role="search">
          <label class="sr-only" for="kg-search">Search topics</label>
          <input id="kg-search" list="kg-search-list" type="search" placeholder="Search topics, chapters or practicals…" autocomplete="off">
          <datalist id="kg-search-list">${graph.nodes.map((n) => `<option value="${esc(n.label)}"></option>`).join('')}</datalist>
          <button class="btn sm" type="submit">Search</button>
        </form>
        <div class="kg-filter-row">
          <label class="kg-field"><span>Subject</span>
            <select id="kg-subject"><option value="all">All subjects</option>${subjects.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select>
          </label>
          <label class="kg-field"><span>Chapter</span>
            <select id="kg-chapter"><option value="all">All chapters</option>${chapters.map((c) => `<option value="${esc(c.unitId)}">${esc(c.label)}</option>`).join('')}</select>
          </label>
          <label class="kg-field"><span>Node type</span>
            <select id="kg-type"><option value="all">All types</option>${GRAPH_NODE_TYPES.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join('')}</select>
          </label>
        </div>
        <div class="kg-toggles">
          <label class="kg-check"><input type="checkbox" id="kg-labels" checked> Show labels</label>
          <label class="kg-check"><input type="checkbox" id="kg-connections" checked> Show connections</label>
          <div class="kg-mode" role="group" aria-label="Graph mode">
            <button type="button" class="kg-mode-btn active" data-kg-mode="global">Global Graph</button>
            <button type="button" class="kg-mode-btn" data-kg-mode="local">Local Graph</button>
          </div>
        </div>
        <div class="kg-actions">
          <button type="button" class="btn sm ghost" data-kg-zoom="in" aria-label="Zoom in">＋</button>
          <button type="button" class="btn sm ghost" data-kg-zoom="out" aria-label="Zoom out">－</button>
          <button type="button" class="btn sm ghost" data-kg-reset-view>Reset view</button>
          <button type="button" class="btn sm ghost" data-kg-reset-layout>Reset positions</button>
          <button type="button" class="btn sm ghost" data-kg-theme-toggle aria-label="Toggle dark or light mode">◐ Light mode</button>
          <button type="button" class="btn sm ghost" data-kg-fullscreen aria-label="Full-screen graph view">⛶ Full screen</button>
        </div>
        <div class="kg-status-line small muted" id="kg-status" aria-live="polite">Ready</div>
      </div>

      <div class="kg-stage card" data-kg-stage>
        <div class="kg-canvas-wrap">
          <canvas id="kg-canvas" tabindex="0" role="img" aria-label="Interactive force-directed knowledge graph of subjects, chapters, lessons, practicals and resources"></canvas>
          <div class="kg-tooltip" id="kg-tooltip" hidden></div>
          <div class="kg-overlay kg-loading" data-kg-loading>
            <div class="newton-loader" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
            <p class="small muted" style="margin:6px 0 0">Building the knowledge graph…</p>
          </div>
          <div class="kg-overlay kg-empty" data-kg-empty hidden>
            <p><b>No nodes match these filters.</b></p>
            <button type="button" class="btn sm" data-kg-clear-filters>Clear filters</button>
          </div>
        </div>
        <aside class="kg-panel" data-kg-panel aria-live="polite" aria-label="Node details">${overviewPanelHtml(graph)}</aside>
      </div>
      <p class="small muted kg-foot">Kinetic graph is drawn on a local canvas — no remote library and no network. Progress comes from your saved practice data on this browser.</p>
    </div>`;
}

export function knowledgeGraphPage(params) {
  const graph = buildKnowledgeGraph(state);
  return {
    html: trainingShell(params || new URLSearchParams(), 'Knowledge Graph', pageBody(graph), { active: 'knowledge-graph', showTabs: false, wide: true }),
    mount(root) {
      return mountGraph(root, graph);
    },
  };
}

function mountGraph(root, graph) {
  const page = root.querySelector('.kg-page');
  const canvas = root.querySelector('#kg-canvas');
  const stage = root.querySelector('[data-kg-stage]');
  const panel = root.querySelector('[data-kg-panel]');
  const tooltip = root.querySelector('#kg-tooltip');
  const loading = root.querySelector('[data-kg-loading]');
  const empty = root.querySelector('[data-kg-empty]');
  const statusLine = root.querySelector('#kg-status');
  const searchInput = root.querySelector('#kg-search');
  const searchForm = root.querySelector('#kg-search-form');
  const subjectSelect = root.querySelector('#kg-subject');
  const chapterSelect = root.querySelector('#kg-chapter');
  const typeSelect = root.querySelector('#kg-type');
  const labelsToggle = root.querySelector('#kg-labels');
  const connectionsToggle = root.querySelector('#kg-connections');
  const themeToggle = root.querySelector('[data-kg-theme-toggle]');
  const fullscreenBtn = root.querySelector('[data-kg-fullscreen]');
  if (!page || !canvas || !stage || !panel) return;

  const ctx = canvas.getContext('2d');
  const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layout = createForceLayout(graph.nodes, graph.links);

  let themeName = 'dark';
  let showLabels = true;
  let showConnections = true;
  let mode = 'global';
  let localRoot = '';
  let selectedId = '';
  let hoveredId = '';
  let hoverDirty = false;
  let pointerWorld = { x: 0, y: 0 };
  let dirty = true;
  let raf = 0;
  let width = 900;
  let height = 620;
  let dpr = 1;

  const cam = { x: 0, y: 0, k: 0.85 };
  const targetCam = { x: 0, y: 0, k: 0.85 };
  const filters = { subject: 'all', chapter: 'all', type: 'all' };
  const pointers = new Map();
  let drag = null;
  let panning = null;
  let pinch = null;

  const defaultLocalRoot = () => {
    const next = graph.nodes.find((n) => n.type === 'lesson' && n.status === 'available');
    return next ? next.id : (graph.nodes.find((n) => n.type === 'lesson')?.id || graph.nodes[0]?.id || '');
  };
  localRoot = defaultLocalRoot();
  if (!localRoot) {
    if (loading) loading.hidden = true;
    if (empty) { empty.hidden = false; empty.querySelector('p').textContent = 'No graph data is available.'; }
    return;
  }

  function matchesFilters(node) {
    if (filters.subject !== 'all' && node.subject !== filters.subject) return false;
    if (filters.chapter !== 'all' && node.unitId !== filters.chapter) return false;
    if (filters.type !== 'all' && node.type !== filters.type) return false;
    return true;
  }

  function currentVisibleNodes() {
    let base = graph.nodes;
    if (mode === 'local') {
      const sub = localSubgraph(graph, localRoot, 1);
      const keep = new Set(sub.nodes.map((n) => n.id));
      base = graph.nodes.filter((n) => keep.has(n.id));
    }
    return base.filter(matchesFilters);
  }

  // -------------------------------------------------------------------------
  // Camera helpers
  // -------------------------------------------------------------------------
  function screenToWorld(sx, sy) {
    return { x: (sx - width / 2) / cam.k + cam.x, y: (sy - height / 2) / cam.k + cam.y };
  }
  function worldToScreen(wx, wy) {
    return { x: (wx - cam.x) * cam.k + width / 2, y: (wy - cam.y) * cam.k + height / 2 };
  }
  function zoomAt(sx, sy, factor) {
    const before = screenToWorld(sx, sy);
    const nextK = Math.min(4.5, Math.max(0.18, cam.k * factor));
    cam.k = nextK;
    targetCam.k = nextK;
    cam.x = before.x - (sx - width / 2) / nextK;
    cam.y = before.y - (sy - height / 2) / nextK;
    targetCam.x = cam.x;
    targetCam.y = cam.y;
    dirty = true;
    kick();
  }
  function fitView(ids = null) {
    const bounds = layout.bounds(ids);
    const bw = Math.max(120, bounds.maxX - bounds.minX);
    const bh = Math.max(120, bounds.maxY - bounds.minY);
    const pad = 54;
    const k = Math.min(2.4, Math.max(0.2, Math.min((width - pad * 2) / bw, (height - pad * 2) / bh)));
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    targetCam.x = cx; targetCam.y = cy; targetCam.k = k;
    if (reducedMotion) { cam.x = cx; cam.y = cy; cam.k = k; }
    dirty = true;
    kick();
  }
  function focusNode(nodeId, zoom = 1.6) {
    const sim = layout.nodeById(nodeId);
    const node = graph.byId.get(nodeId);
    if (!sim || !node) return;
    targetCam.x = sim.x; targetCam.y = sim.y;
    targetCam.k = Math.max(cam.k, zoom);
    if (reducedMotion) { cam.x = targetCam.x; cam.y = targetCam.y; cam.k = targetCam.k; }
    dirty = true;
    kick();
  }

  // -------------------------------------------------------------------------
  // Selection, panel and status
  // -------------------------------------------------------------------------
  function setStatus(text) {
    if (statusLine) statusLine.textContent = text;
  }

  function renderPanel(nodeId) {
    const node = graph.byId.get(nodeId);
    if (!panel) return;
    panel.innerHTML = node ? detailPanelHtml(node, graph) : overviewPanelHtml(graph);
    const subjectFilter = node && node.subject && node.subject !== 'All subjects' ? node.subject : null;
    if (subjectFilter && filters.subject !== 'all' && filters.subject !== subjectFilter) { /* keep filter */ }
  }

  function selectNode(nodeId, opts = {}) {
    if (!nodeId || !graph.byId.has(nodeId)) {
      selectedId = '';
      renderPanel('');
      dirty = true;
      kick();
      return;
    }
    selectedId = nodeId;
    renderPanel(nodeId);
    const node = graph.byId.get(nodeId);
    if (opts.focus !== false) focusNode(nodeId, opts.zoom);
    if (node) setStatus(`${STATUS_ICON[node.status]} ${node.label} — ${STATUS_LABEL[node.status]}`);
    dirty = true;
    kick();
  }

  function ensureVisible(nodeId) {
    const node = graph.byId.get(nodeId);
    if (!node) return;
    let changed = false;
    if (filters.subject !== 'all' && node.subject !== filters.subject) { filters.subject = 'all'; if (subjectSelect) subjectSelect.value = 'all'; changed = true; }
    if (filters.chapter !== 'all' && node.unitId !== filters.chapter) { filters.chapter = 'all'; if (chapterSelect) chapterSelect.value = 'all'; changed = true; }
    if (filters.type !== 'all' && node.type !== filters.type) { filters.type = 'all'; if (typeSelect) typeSelect.value = 'all'; changed = true; }
    if (mode === 'local') {
      const sub = localSubgraph(graph, localRoot, 1);
      if (!sub.nodes.some((n) => n.id === nodeId)) {
        mode = 'global';
        updateModeButtons();
        changed = true;
      }
    }
    if (!connectionsToggle?.checked) {
      showConnections = true;
      if (connectionsToggle) connectionsToggle.checked = true;
    }
    if (!labelsToggle?.checked) {
      showLabels = true;
      if (labelsToggle) labelsToggle.checked = true;
    }
    if (changed) updateChapterOptions();
  }

  function updateModeButtons() {
    $$('[data-kg-mode]', page).forEach((btn) => btn.classList.toggle('active', btn.dataset.kgMode === mode));
    setStatus(mode === 'local'
      ? `Local graph: ${graph.byId.get(localRoot)?.label || 'selected node'} — 1 hop around the topic.`
      : `Global graph — all ${graph.nodes.length} nodes.`);
  }

  function updateChapterOptions() {
    if (!chapterSelect) return;
    const current = filters.chapter;
    const chapters = graph.nodes.filter((n) => n.type === 'chapter' && (filters.subject === 'all' || n.subject === filters.subject));
    chapterSelect.innerHTML = `<option value="all">All chapters</option>${chapters.map((c) => `<option value="${esc(c.unitId)}">${esc(c.label)}</option>`).join('')}`;
    if (current !== 'all' && chapters.some((c) => c.unitId === current)) chapterSelect.value = current;
    else { chapterSelect.value = 'all'; filters.chapter = 'all'; }
  }

  function applyFilters() {
    const visible = currentVisibleNodes();
    if (selectedId && !visible.some((n) => n.id === selectedId)) {
      selectedId = '';
      renderPanel('');
      hoveredId = '';
      if (tooltip) tooltip.hidden = true;
    }
    if (empty) empty.hidden = visible.length > 0;
    if (loading) loading.hidden = true;
    setStatus(`Showing ${visible.length} of ${graph.nodes.length} nodes${mode === 'local' ? ' in the local graph' : ''}.`);
    layout.reheat(0.5);
    dirty = true;
    kick();
  }

  // -------------------------------------------------------------------------
  // Canvas drawing
  // -------------------------------------------------------------------------
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(width * dpr);
    const ch = Math.round(height * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    dirty = true;
    kick();
  }

  function highlightInfo() {
    const active = selectedId || hoveredId;
    if (!active) return null;
    const neighbors = new Set([active]);
    const linkSet = new Set();
    for (const n of graph.adjacency.get(active) || []) {
      neighbors.add(n.id);
      linkSet.add(n.link.id);
    }
    return { active, neighbors, links: linkSet, lockedDim: Boolean(selectedId) };
  }

  function drawLabel(text, sx, sy, radius, theme, alpha, emphasized) {
    ctx.font = `${emphasized ? '700 12px' : '600 11px'} Inter, system-ui, sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = 5;
    const w = Math.min(210, metrics.width + padX * 2);
    const h = 17;
    const x = sx - w / 2;
    const y = sy + radius + 4;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.labelBg;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, 5) : ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.fillStyle = emphasized ? theme.label : theme.labelDim;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, sx, y + h / 2, w - padX * 2);
  }

  function draw() {
    if (!ctx || !canvas.isConnected) return;
    const theme = THEMES[themeName] || THEMES.dark;
    const visible = currentVisibleNodes();
    const visibleIds = new Set(visible.map((n) => n.id));
    const highlight = highlightInfo();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, width, height);
    // Soft palette glow.
    const grad = ctx.createRadialGradient(width * 0.22, height * 0.18, 10, width * 0.5, height * 0.5, Math.max(width, height) * 0.8);
    grad.addColorStop(0, theme.bgGlow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // Subtle dot grid.
    ctx.fillStyle = theme.grid;
    const step = 26;
    for (let gx = (width / 2 - cam.x * cam.k) % step; gx < width; gx += step) {
      for (let gy = (height / 2 - cam.y * cam.k) % step; gy < height; gy += step) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    const screen = new Map();
    for (const node of visible) {
      const sim = layout.nodeById(node.id);
      if (!sim) continue;
      const p = worldToScreen(sim.x, sim.y);
      screen.set(node.id, { x: p.x, y: p.y, r: Math.max(3.5, sim.r * cam.k) });
    }

    // Connections.
    if (showConnections) {
      for (const link of graph.links) {
        if (!visibleIds.has(link.source) || !visibleIds.has(link.target)) continue;
        const a = screen.get(link.source);
        const b = screen.get(link.target);
        if (!a || !b) continue;
        const kind = GRAPH_LINK_KINDS.find((k) => k.id === link.kind) || GRAPH_LINK_KINDS[0];
        const isActive = highlight && highlight.links.has(link.id);
        const dim = Boolean(highlight && !isActive && highlight.lockedDim);
        ctx.globalAlpha = dim ? 0.07 : isActive ? 0.95 : 0.36;
        ctx.strokeStyle = isActive ? kind.color : theme.edge;
        ctx.lineWidth = isActive ? 1.9 : 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (link.directed && isActive) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          const tx = b.x - ux * (b.r + 3);
          const ty = b.y - uy * (b.r + 3);
          ctx.fillStyle = kind.color;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - ux * 7 - uy * 4, ty - uy * 7 + ux * 4);
          ctx.lineTo(tx - ux * 7 + uy * 4, ty - uy * 7 - ux * 4);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Nodes.
    for (const node of visible) {
      const p = screen.get(node.id);
      if (!p) continue;
      if (p.x < -80 || p.x > width + 80 || p.y < -80 || p.y > height + 80) continue;
      const isNeighbor = highlight && highlight.neighbors.has(node.id);
      const dim = Boolean(highlight && !isNeighbor && highlight.lockedDim);
      const faded = Boolean(highlight && !isNeighbor && !highlight.lockedDim);
      const color = typeColor(node.type, themeName);
      const alpha = dim ? 0.13 : faded ? 0.42 : 1;
      ctx.globalAlpha = alpha;

      if (node.status === 'locked') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = themeName === 'light' ? 'rgba(5,5,5,0.06)' : 'rgba(255,240,220,0.07)';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha * 0.72;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        if (node.status === 'available') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.globalAlpha = alpha * 0.5;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.globalAlpha = alpha;
        }
        if (node.status === 'completed') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 2.2, 0, Math.PI * 2);
          ctx.strokeStyle = theme.completedRing;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = alpha * 0.9;
          ctx.stroke();
          ctx.globalAlpha = alpha;
          const cs = Math.max(5, p.r * 0.72);
          ctx.strokeStyle = theme.check;
          ctx.lineWidth = Math.max(1.4, p.r * 0.2);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - cs * 0.45, p.y + cs * 0.05);
          ctx.lineTo(p.x - cs * 0.1, p.y + cs * 0.4);
          ctx.lineTo(p.x + cs * 0.5, p.y - cs * 0.35);
          ctx.stroke();
        }
      }

      if (node.id === selectedId) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 6, 0, Math.PI * 2);
        ctx.strokeStyle = theme.select;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 1;
        ctx.stroke();
      } else if (node.id === hoveredId) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.85;
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }

    // Labels.
    for (const node of visible) {
      const p = screen.get(node.id);
      if (!p) continue;
      if (p.x < -120 || p.x > width + 120 || p.y < -60 || p.y > height + 60) continue;
      const active = node.id === selectedId || node.id === hoveredId;
      const neighbor = highlight && highlight.neighbors.has(node.id);
      let show = active;
      if (!show && showLabels) {
        if (node.type === 'subject') show = true;
        else if (node.type === 'chapter') show = cam.k > 1.08 || node.degree >= 16;
        else if (node.type === 'lesson') show = cam.k > 1.55 || node.degree >= 18;
        else show = cam.k > 2.05;
      }
      if (!active && neighbor && showLabels) show = true;
      if (!show) continue;
      const dim = Boolean(highlight && !active && !neighbor && highlight.lockedDim);
      const faded = Boolean(highlight && !active && !neighbor && !highlight.lockedDim);
      drawLabel(node.label, p.x, p.y, p.r, theme, dim ? 0.18 : faded ? 0.5 : 1, active || neighbor || node.type === 'subject');
    }
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------
  // Animation loop
  // -------------------------------------------------------------------------
  function frame() {
    raf = 0;
    if (!canvas.isConnected) return;
    let cameraMoving = false;
    const dx = targetCam.x - cam.x;
    const dy = targetCam.y - cam.y;
    const dk = targetCam.k - cam.k;
    if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4 || Math.abs(dk) > 0.002) {
      cameraMoving = true;
      cam.x += dx * 0.2;
      cam.y += dy * 0.2;
      cam.k += dk * 0.2;
      dirty = true;
    }
    const moving = layout.step();
    if (moving || cameraMoving || dirty || hoverDirty) draw();
    dirty = false;
    hoverDirty = false;
    if (moving || cameraMoving || layout.draggingId) {
      raf = requestAnimationFrame(frame);
    }
  }

  function kick() {
    if (!raf && canvas.isConnected) raf = requestAnimationFrame(frame);
  }

  // -------------------------------------------------------------------------
  // Hit testing and pointer interaction
  // -------------------------------------------------------------------------
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function nodeAt(sx, sy) {
    const visible = currentVisibleNodes();
    let best = null;
    let bestDist = Infinity;
    for (const node of visible) {
      const sim = layout.nodeById(node.id);
      if (!sim) continue;
      const p = worldToScreen(sim.x, sim.y);
      const r = Math.max(7, sim.r * cam.k + 3);
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d <= r && d < bestDist) { best = node.id; bestDist = d; }
    }
    return best;
  }

  function showTooltip(nodeId, sx, sy) {
    const node = graph.byId.get(nodeId);
    if (!tooltip || !node) return;
    tooltip.hidden = false;
    tooltip.innerHTML = `<b>${esc(node.label)}</b><span>${esc(GRAPH_NODE_TYPE_BY_ID.get(node.type)?.label || node.type)} · ${esc(STATUS_LABEL[node.status])}</span><span class="kg-tip-desc">${esc(node.description || '')}</span>`;
    const maxX = Math.max(8, width - 250);
    const maxY = Math.max(8, height - 110);
    tooltip.style.left = `${Math.min(maxX, Math.max(8, sx + 14))}px`;
    tooltip.style.top = `${Math.min(maxY, Math.max(8, sy + 14))}px`;
  }
  function hideTooltip() {
    if (tooltip) tooltip.hidden = true;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const pt = canvasPoint(event);
    pointers.set(event.pointerId, { x: pt.x, y: pt.y });
    try { canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      drag = null;
      panning = null;
      layout.endDrag();
      return;
    }
    if (pointers.size > 2) return;
    const hit = nodeAt(pt.x, pt.y);
    if (hit) {
      drag = { id: hit, startX: pt.x, startY: pt.y, moved: false };
    } else {
      panning = { x: pt.x, y: pt.y };
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const pt = canvasPoint(event);
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: pt.x, y: pt.y });

    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const factor = dist / pinch.dist;
      if (factor > 0.01) zoomAt(mx, my, factor);
      cam.x -= (mx - pinch.mx) / cam.k;
      cam.y -= (my - pinch.my) / cam.k;
      targetCam.x = cam.x; targetCam.y = cam.y;
      pinch = { dist, mx, my };
      dirty = true;
      kick();
      return;
    }

    if (drag) {
      if (!drag.moved && Math.hypot(pt.x - drag.startX, pt.y - drag.startY) > 5) {
        drag.moved = true;
        layout.startDrag(drag.id);
        layout.reheat(0.6);
      }
      if (drag.moved) {
        const w = screenToWorld(pt.x, pt.y);
        layout.dragTo(drag.id, w.x, w.y);
        dirty = true;
        kick();
      }
      return;
    }

    if (panning) {
      const dx = pt.x - panning.x;
      const dy = pt.y - panning.y;
      cam.x -= dx / cam.k;
      cam.y -= dy / cam.k;
      targetCam.x = cam.x; targetCam.y = cam.y;
      panning = { x: pt.x, y: pt.y };
      hideTooltip();
      dirty = true;
      kick();
      return;
    }

    const hit = nodeAt(pt.x, pt.y);
    if (hit !== hoveredId) {
      hoveredId = hit;
      dirty = true;
      hoverDirty = true;
      if (hit) showTooltip(hit, pt.x, pt.y);
      else hideTooltip();
      kick();
    } else if (hit) {
      showTooltip(hit, pt.x, pt.y);
    }
    canvas.style.cursor = hit ? 'pointer' : 'grab';
  });

  function endPointer(event) {
    const pt = canvasPoint(event);
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag) {
      const finished = drag;
      drag = null;
      if (finished.moved) {
        layout.endDrag();
      } else {
        selectNode(finished.id);
      }
    }
    panning = null;
    if (pointers.size === 0) canvas.style.cursor = 'grab';
    void pt;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => {
    if (hoveredId) { hoveredId = ''; dirty = true; kick(); }
    hideTooltip();
  });
  canvas.addEventListener('dblclick', (event) => {
    const pt = canvasPoint(event);
    const hit = nodeAt(pt.x, pt.y);
    if (!hit) return;
    localRoot = hit;
    mode = 'local';
    updateModeButtons();
    ensureVisible(hit);
    selectNode(hit, { focus: true, zoom: 1.5 });
    const sub = localSubgraph(graph, hit, 1);
    layout.reheat(0.55);
    fitView(new Set(sub.nodes.map((n) => n.id)));
    setStatus(`Local graph: ${graph.byId.get(hit)?.label || 'selected node'} — double-click another node to move the focus.`);
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const pt = canvasPoint(event);
    const factor = Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * 0.0022);
    zoomAt(pt.x, pt.y, factor);
  }, { passive: false });

  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (selectedId) { selectNode(''); setStatus('Selection cleared'); }
      else if (page.classList.contains('is-fullscreen')) setFullscreen(false);
    }
    if (event.key === 'Enter' && selectedId) {
      const node = graph.byId.get(selectedId);
      if (node && node.status !== 'locked' && node.href) location.hash = node.href;
    }
    if (event.key === 'ArrowLeft') { cam.x -= 40 / cam.k; targetCam.x = cam.x; dirty = true; kick(); }
    if (event.key === 'ArrowRight') { cam.x += 40 / cam.k; targetCam.x = cam.x; dirty = true; kick(); }
    if (event.key === 'ArrowUp') { cam.y -= 40 / cam.k; targetCam.y = cam.y; dirty = true; kick(); }
    if (event.key === 'ArrowDown') { cam.y += 40 / cam.k; targetCam.y = cam.y; dirty = true; kick(); }
  });

  // -------------------------------------------------------------------------
  // Controls
  // -------------------------------------------------------------------------
  function focusMatch(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return false;
    const nodes = graph.nodes;
    const exact = nodes.find((n) => n.label.toLowerCase() === q || n.id.toLowerCase() === q);
    const starts = nodes.find((n) => n.label.toLowerCase().startsWith(q));
    const includes = nodes.find((n) => n.label.toLowerCase().includes(q) || (n.description || '').toLowerCase().includes(q));
    const match = exact || starts || includes;
    if (!match) {
      setStatus(`No topic matches “${query.trim()}”. Try a different search.`);
      return false;
    }
    ensureVisible(match.id);
    selectNode(match.id, { focus: true, zoom: 1.8 });
    showTooltip(match.id, width * 0.5, height * 0.42);
    window.setTimeout(() => { if (hoveredId !== match.id) hideTooltip(); }, 2200);
    return true;
  }

  searchForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    focusMatch(searchInput?.value || '');
  });
  searchInput?.addEventListener('input', () => {
    const value = searchInput.value || '';
    if (value.trim().length < 2) return;
    const q = value.trim().toLowerCase();
    const match = graph.nodes.find((n) => n.label.toLowerCase() === q || n.label.toLowerCase().startsWith(q));
    if (match) focusMatch(match.label);
  });

  subjectSelect?.addEventListener('change', () => {
    filters.subject = subjectSelect.value || 'all';
    updateChapterOptions();
    applyFilters();
  });
  chapterSelect?.addEventListener('change', () => {
    filters.chapter = chapterSelect.value || 'all';
    applyFilters();
  });
  typeSelect?.addEventListener('change', () => {
    filters.type = typeSelect.value || 'all';
    applyFilters();
  });
  labelsToggle?.addEventListener('change', () => {
    showLabels = labelsToggle.checked;
    dirty = true;
    kick();
  });
  connectionsToggle?.addEventListener('change', () => {
    showConnections = connectionsToggle.checked;
    dirty = true;
    kick();
  });

  $$('[data-kg-mode]', page).forEach((btn) => btn.addEventListener('click', () => {
    mode = btn.dataset.kgMode;
    if (mode === 'local') {
      if (!localRoot) localRoot = defaultLocalRoot();
      if (selectedId) localRoot = selectedId;
      updateModeButtons();
      applyFilters();
      const sub = localSubgraph(graph, localRoot, 1);
      fitView(new Set(sub.nodes.map((n) => n.id)));
    } else {
      updateModeButtons();
      applyFilters();
      fitView(new Set(currentVisibleNodes().map((n) => n.id)));
    }
  }));

  page.addEventListener('click', (event) => {
    const zoomBtn = event.target.closest('[data-kg-zoom]');
    if (zoomBtn) {
      zoomAt(width / 2, height / 2, zoomBtn.dataset.kgZoom === 'in' ? 1.28 : 0.78);
      return;
    }
    if (event.target.closest('[data-kg-reset-view]')) {
      fitView(new Set(currentVisibleNodes().map((n) => n.id)));
      setStatus('View reset');
      return;
    }
    if (event.target.closest('[data-kg-reset-layout]')) {
      layout.resetPositions();
      layout.reheat(1);
      if (reducedMotion) layout.run(220);
      fitView(new Set(currentVisibleNodes().map((n) => n.id)));
      setStatus('Graph positions reset');
      return;
    }
    if (event.target.closest('[data-kg-theme-toggle]')) {
      themeName = themeName === 'dark' ? 'light' : 'dark';
      page.dataset.kgTheme = themeName;
      if (themeToggle) themeToggle.textContent = themeName === 'dark' ? '◐ Light mode' : '◑ Dark mode';
      dirty = true;
      kick();
      return;
    }
    if (event.target.closest('[data-kg-fullscreen]')) {
      setFullscreen(!page.classList.contains('is-fullscreen'));
      return;
    }
    if (event.target.closest('[data-kg-clear-filters]')) {
      filters.subject = 'all'; filters.chapter = 'all'; filters.type = 'all';
      if (subjectSelect) subjectSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';
      updateChapterOptions();
      applyFilters();
      fitView(new Set(currentVisibleNodes().map((n) => n.id)));
      return;
    }
    const selectBtn = event.target.closest('[data-kg-select]');
    if (selectBtn) {
      ensureVisible(selectBtn.dataset.kgSelect);
      selectNode(selectBtn.dataset.kgSelect);
      return;
    }
    const nodeBtn = event.target.closest('[data-kg-node]');
    if (nodeBtn) {
      const id = nodeBtn.dataset.kgNode;
      ensureVisible(id);
      selectNode(id);
      return;
    }
    const focusBtn = event.target.closest('[data-kg-focus-local]');
    if (focusBtn) {
      const id = focusBtn.dataset.kgFocusLocal;
      localRoot = id;
      mode = 'local';
      updateModeButtons();
      ensureVisible(id);
      applyFilters();
      const sub = localSubgraph(graph, id, 1);
      fitView(new Set(sub.nodes.map((n) => n.id)));
      return;
    }
    if (event.target.closest('[data-kg-clear]')) {
      selectNode('');
      setStatus(`Global graph — all ${graph.nodes.length} nodes.`);
    }
  });

  function setFullscreen(on) {
    page.classList.toggle('is-fullscreen', on);
    if (fullscreenBtn) {
      fullscreenBtn.textContent = on ? '⛶ Exit full screen' : '⛶ Full screen';
      fullscreenBtn.setAttribute('aria-label', on ? 'Exit full-screen graph view' : 'Full-screen graph view');
    }
    try {
      if (on && typeof page.requestFullscreen === 'function' && !document.fullscreenElement) {
        page.requestFullscreen().catch(() => { /* CSS fullscreen still applies */ });
      } else if (!on && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => { /* ignore */ });
      }
    } catch { /* ignore */ }
    window.setTimeout(resize, 80);
  }
  function onFullscreenChange() {
    if (!document.fullscreenElement) {
      page.classList.remove('is-fullscreen');
      if (fullscreenBtn) {
        fullscreenBtn.textContent = '⛶ Full screen';
        fullscreenBtn.setAttribute('aria-label', 'Full-screen graph view');
      }
      resize();
    }
  }
  function onDocKey(event) {
    if (event.key === 'Escape' && page.classList.contains('is-fullscreen')) setFullscreen(false);
  }
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('keydown', onDocKey);
  window.addEventListener('resize', resize);

  let observer = null;
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => resize());
    observer.observe(canvas);
  }

  // Settle the initial layout, then fit the whole graph in the view.
  layout.run(260);
  resize();
  fitView(new Set(graph.nodes.map((n) => n.id)));
  cam.x = targetCam.x; cam.y = targetCam.y; cam.k = targetCam.k;
  draw();
  if (loading) loading.hidden = true;
  if (empty) empty.hidden = currentVisibleNodes().length > 0;
  updateModeButtons();
  setStatus(`${graph.summary.nodes} nodes · ${graph.summary.links} links · ${graph.summary.byStatus.completed || 0} completed · ${graph.summary.byStatus.available || 0} available`);
  kick();

  return function cleanup() {
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('keydown', onDocKey);
    if (observer) observer.disconnect();
  };
}
