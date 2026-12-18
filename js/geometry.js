/* ==========================================================
   geometry.js – hit testing, handles and wall snapping
   ========================================================== */
import { itemBounds } from './model.js';

/** Distance from point p to segment ab, plus the projected point. */
export function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = dx * dx + dy * dy || 1e-9;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L;
  t = Math.max(0, Math.min(1, t));
  const q = { x: a.x + t * dx, y: a.y + t * dy };
  return { d: Math.hypot(p.x - q.x, p.y - q.y), q, t };
}

/** Resize / endpoint handles for the selected item (plan coords). */
export function handlesFor(it) {
  if (it.kind === 'room' || it.kind === 'furniture') {
    const b = itemBounds(it);
    return [
      { id: 'nw', x: b.x, y: b.y }, { id: 'ne', x: b.x + b.w, y: b.y },
      { id: 'sw', x: b.x, y: b.y + b.h }, { id: 'se', x: b.x + b.w, y: b.y + b.h },
    ];
  }
  if (it.kind === 'wall' || it.kind === 'dim') {
    return [{ id: 'p1', x: it.x1, y: it.y1 }, { id: 'p2', x: it.x2, y: it.y2 }];
  }
  return [];
}

/** Which handle (if any) is under point p. tol is in feet. */
export function hitHandle(it, p, tol) {
  return handlesFor(it).find((h) => Math.abs(h.x - p.x) <= tol && Math.abs(h.y - p.y) <= tol) || null;
}

/** Point-in-item test. px = one screen pixel in feet. */
function hitItem(it, p, px) {
  const pad = 4 * px;
  switch (it.kind) {
    case 'wall':
      return segDist(p, { x: it.x1, y: it.y1 }, { x: it.x2, y: it.y2 }).d <= it.t / 2 + pad;
    case 'dim':
      return segDist(p, { x: it.x1, y: it.y1 }, { x: it.x2, y: it.y2 }).d <= 6 * px;
    case 'label': {
      const b = itemBounds(it);
      return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    }
    case 'door':
    case 'window': {
      // transform p into the opening's local frame
      const a = (-it.rot * Math.PI) / 180;
      const dx = p.x - it.x, dy = p.y - it.y;
      let lx = dx * Math.cos(a) - dy * Math.sin(a);
      const ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (it.flip) lx = -lx;
      const half = it.w / 2 + pad;
      if (it.kind === 'window') return Math.abs(lx) <= half && Math.abs(ly) <= 0.6 + pad;
      return Math.abs(lx) <= half && ly <= 0.6 + pad && ly >= -it.w - pad;
    }
    default: {
      const b = itemBounds(it);
      return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
    }
  }
}

/** Topmost item under p. Small things win over rooms. */
export function hitTest(items, p, px) {
  const order = ['label', 'dim', 'door', 'window', 'furniture', 'wall', 'room'];
  for (const kind of order) {
    const list = items.filter((i) => i.kind === kind);
    // smaller rooms first so a room inside a room stays selectable
    if (kind === 'room') list.sort((a, b) => a.w * a.h - b.w * b.h);
    else list.reverse();
    const hit = list.find((it) => hitItem(it, p, px));
    if (hit) return hit;
  }
  return null;
}

/**
 * Find the nearest wall edge (room sides or free walls) to place a
 * door/window on. Returns { x, y, rot } or null.
 * rot is chosen so a door swings into the side the user clicked on.
 */
export function snapOpening(items, p, maxDist = 2) {
  let best = null;
  const consider = (a, b) => {
    const r = segDist(p, a, b);
    if (r.d <= maxDist && (!best || r.d < best.d)) {
      const horiz = Math.abs(b.y - a.y) < Math.abs(b.x - a.x);
      let rot;
      if (horiz) rot = p.y > r.q.y ? 180 : 0;
      else rot = p.x > r.q.x ? 90 : 270;
      best = { d: r.d, x: r.q.x, y: r.q.y, rot };
    }
  };
  for (const it of items) {
    if (it.kind === 'room') {
      const { x, y, w, h } = it;
      consider({ x, y }, { x: x + w, y });
      consider({ x, y: y + h }, { x: x + w, y: y + h });
      consider({ x, y }, { x, y: y + h });
      consider({ x: x + w, y }, { x: x + w, y: y + h });
    } else if (it.kind === 'wall') {
      consider({ x: it.x1, y: it.y1 }, { x: it.x2, y: it.y2 });
    }
  }
  return best;
}

/** Snap a value to a step. */
export const snapV = (v, step) => (step ? Math.round(v / step) * step : v);

/** Collect x / y edges of rooms for "magnet" snapping while moving. */
export function roomEdges(items, exceptId) {
  const xs = [], ys = [];
  for (const it of items) {
    if (it.kind !== 'room' || it.id === exceptId) continue;
    xs.push(it.x, it.x + it.w); ys.push(it.y, it.y + it.h);
  }
  return { xs, ys };
}

/** Snap a moving rect's edges to nearby edges within tol. */
export function magnet(x, w, edges, tol) {
  let best = null;
  for (const e of edges) {
    for (const off of [0, w]) {
      const d = e - (x + off);
      if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best))) best = d;
    }
  }
  return best == null ? x : x + best;
}
