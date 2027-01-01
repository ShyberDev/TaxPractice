// Lightweight deterministic force-directed layout. Pure math — no DOM, no
// canvas and no random numbers, so it can be unit-tested in Node.
//
// Small graphs use exact all-pairs repulsion. Larger graphs (hundreds to
// thousands of nodes) use a spatial grid so each node only tests nearby
// neighbours, which keeps each tick close to O(n).

const BASE_RADIUS = { subject: 19, chapter: 13, lesson: 10, practical: 8.5, resource: 8 };
const LINK_DISTANCE = { contains: 72, prerequisite: 96, related: 138, practice: 96, resource: 118 };
const LINK_STRENGTH = { contains: 0.06, prerequisite: 0.045, related: 0.018, practice: 0.045, resource: 0.03 };
const GRID_THRESHOLD = 320;
const CELL_SIZE = 170;

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function initialPosition(node, index) {
  const hash = hashString(node.id);
  const layer = { subject: 60, chapter: 215, lesson: 390, practical: 520, resource: 610 }[node.type] || 380;
  const angle = ((index * 137.508 + (hash % 360)) * Math.PI) / 180;
  const spread = 0.72 + ((hash % 1000) / 1000) * 0.55;
  return { x: Math.cos(angle) * layer * spread, y: Math.sin(angle) * layer * spread };
}

export function createForceLayout(nodes, links, options = {}) {
  const minAlpha = options.minAlpha ?? 0.015;
  const decay = options.decay ?? 0.976;
  const maxTicks = options.maxTicks ?? 420;
  const simNodes = [];
  const byId = new Map();
  nodes.forEach((node, index) => {
    const pos = initialPosition(node, index);
    const sim = {
      id: node.id, type: node.type, degree: node.degree || 0,
      x: pos.x, y: pos.y, vx: 0, vy: 0, fixed: false,
      r: (BASE_RADIUS[node.type] || 9) + Math.min(5, Math.sqrt(node.connections || node.degree || 0) * 1.05),
    };
    simNodes.push(sim);
    byId.set(sim.id, sim);
  });
  const simLinks = [];
  for (const link of links) {
    if (!byId.has(link.source) || !byId.has(link.target)) continue;
    simLinks.push({
      source: link.source, target: link.target, kind: link.kind,
      distance: LINK_DISTANCE[link.kind] || 110,
      strength: LINK_STRENGTH[link.kind] || 0.03,
    });
  }

  let alpha = 1;
  let ticks = 0;
  let draggingId = '';

  function applyPairRepulsion(a, b, strength) {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    let dist2 = dx * dx + dy * dy;
    if (dist2 < 0.01) {
      dx = ((hashString(a.id) % 7) - 3) * 0.1 || 0.1;
      dy = ((hashString(b.id) % 7) - 3) * 0.1 || 0.1;
      dist2 = dx * dx + dy * dy;
    }
    const dist = Math.sqrt(dist2);
    const force = (strength / Math.max(dist2, 180)) * alpha;
    const fx = (dx / dist) * force;
    const fy = (dy / dist) * force;
    if (!a.fixed) { a.vx -= fx; a.vy -= fy; }
    if (!b.fixed) { b.vx += fx; b.vy += fy; }
  }

  function repulsion() {
    const n = simNodes.length;
    if (n <= 1) return;
    if (n <= GRID_THRESHOLD) {
      const strength = 1500;
      for (let i = 0; i < n; i += 1) {
        for (let j = i + 1; j < n; j += 1) applyPairRepulsion(simNodes[i], simNodes[j], strength);
      }
      return;
    }
    // Spatial grid: test only nodes in the same or adjacent cells.
    const grid = new Map();
    const cellOf = (v) => Math.floor(v / CELL_SIZE);
    for (const node of simNodes) {
      const key = `${cellOf(node.x)},${cellOf(node.y)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(node);
    }
    const strength = 2600;
    for (const node of simNodes) {
      const cx = cellOf(node.x);
      const cy = cellOf(node.y);
      for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
        for (let gy = cy - 1; gy <= cy + 1; gy += 1) {
          const bucket = grid.get(`${gx},${gy}`);
          if (!bucket) continue;
          for (const other of bucket) {
            if (other === node || other.id < node.id) continue;
            applyPairRepulsion(node, other, strength);
          }
        }
      }
      // Weak long-range pull keeps distant clusters compact.
      if (!node.fixed) {
        node.vx -= node.x * 0.00002 * alpha * node.degree;
        node.vy -= node.y * 0.00002 * alpha * node.degree;
      }
    }
  }

  function springs() {
    for (const link of simLinks) {
      const a = byId.get(link.source);
      const b = byId.get(link.target);
      if (!a || !b) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const delta = (dist - link.distance) * link.strength * alpha;
      const fx = (dx / dist) * delta;
      const fy = (dy / dist) * delta;
      if (!a.fixed) { a.vx += fx; a.vy += fy; }
      if (!b.fixed) { b.vx -= fx; b.vy -= fy; }
    }
  }

  function gravityAndDamping() {
    for (const node of simNodes) {
      if (node.fixed) { node.vx = 0; node.vy = 0; continue; }
      node.vx -= node.x * 0.0085 * alpha;
      node.vy -= node.y * 0.0085 * alpha;
      node.vx *= 0.84;
      node.vy *= 0.84;
      const speed = Math.sqrt(node.vx * node.vx + node.vy * node.vy);
      if (speed > 16) { node.vx = (node.vx / speed) * 16; node.vy = (node.vy / speed) * 16; }
      node.x += node.vx;
      node.y += node.vy;
    }
  }

  function step() {
    if (alpha <= minAlpha || ticks >= maxTicks) return false;
    repulsion();
    springs();
    gravityAndDamping();
    alpha = Math.max(minAlpha, alpha * decay);
    ticks += 1;
    return true;
  }

  function run(limit = maxTicks) {
    let count = 0;
    while (count < limit && step()) count += 1;
    return count;
  }

  function reheat(amount = 0.85) {
    alpha = Math.max(alpha, Math.min(1, amount));
    ticks = 0;
  }

  return {
    get alpha() { return alpha; },
    get ticks() { return ticks; },
    get draggingId() { return draggingId; },
    get nodes() { return simNodes; },
    get links() { return simLinks; },
    nodeById(id) { return byId.get(id) || null; },
    step,
    run,
    reheat,
    startDrag(id) {
      const node = byId.get(id);
      if (!node) return;
      node.fixed = true;
      node.vx = 0;
      node.vy = 0;
      draggingId = id;
    },
    dragTo(id, x, y) {
      const node = byId.get(id);
      if (!node) return;
      node.x = x;
      node.y = y;
      node.vx = 0;
      node.vy = 0;
    },
    endDrag() {
      const node = byId.get(draggingId);
      if (node) node.fixed = false;
      draggingId = '';
      reheat(0.45);
    },
    bounds(ids = null) {
      const pool = ids ? simNodes.filter((n) => ids.has(n.id)) : simNodes;
      if (!pool.length) return { minX: -100, minY: -100, maxX: 100, maxY: 100 };
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const node of pool) {
        minX = Math.min(minX, node.x - node.r);
        maxX = Math.max(maxX, node.x + node.r);
        minY = Math.min(minY, node.y - node.r);
        maxY = Math.max(maxY, node.y + node.r);
      }
      return { minX, minY, maxX, maxY };
    },
    resetPositions() {
      simNodes.forEach((node, index) => {
        const pos = initialPosition({ id: node.id, type: node.type }, index);
        node.x = pos.x; node.y = pos.y; node.vx = 0; node.vy = 0; node.fixed = false;
      });
      alpha = 1;
      ticks = 0;
    },
  };
}
