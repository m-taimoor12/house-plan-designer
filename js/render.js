/* ==========================================================
   render.js – draws a plan floor onto a 2D canvas.
   view = { scale: px per foot, ox, oy: screen offset in px }
   ========================================================== */
import { ROOM_TYPES, WALL_T, fmtFt, fmtNum, itemBounds } from './model.js';
import { drawFurniture } from './furniture.js';
import { handlesFor } from './geometry.js';

const THEMES = {
  light: {
    bg: '#eef1f0', plot: '#fbfbfa', gridMinor: 'rgba(15,23,42,0.06)', gridMajor: 'rgba(15,23,42,0.13)',
    plotLine: '#64748b', wall: '#273449', text: '#1e293b', sub: '#475569', accent: '#0f766e', dim: '#b45309', ghost: 'rgba(100,116,139,0.45)',
  },
  dark: {
    bg: '#0f1514', plot: '#2b3936', gridMinor: 'rgba(226,232,240,0.05)', gridMajor: 'rgba(226,232,240,0.11)',
    plotLine: '#94a3b8', wall: '#0b1220', text: '#1e293b', sub: '#475569', accent: '#2dd4bf', dim: '#fbbf24', ghost: 'rgba(148,163,184,0.45)',
  },
};

/**
 * Main render entry.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} o  { plan, floorIndex, view, width, height, dpr, theme, selectedId, hoverId, grid, ghost, preview, print }
 */
export function renderPlan(ctx, o) {
  const T = THEMES[o.theme] || THEMES.light;
  const { plan, view, width, height, dpr } = o;
  const s = view.scale;
  const px = 1 / s; // one screen px in feet
  const floor = plan.floors[o.floorIndex];

  // --- background
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = o.print ? '#ffffff' : T.bg;
  ctx.fillRect(0, 0, width, height);

  const world = () => ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * view.ox, dpr * view.oy);
  const screen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const toS = (x, y) => [x * s + view.ox, y * s + view.oy];

  // --- plot paper
  world();
  ctx.fillStyle = o.print ? '#ffffff' : T.plot;
  ctx.fillRect(0, 0, plan.plot.w, plan.plot.h);

  // --- grid (only on screen, and only when lines are far enough apart)
  if (o.grid && !o.print) drawGrid(ctx, o, T, world);

  // --- ghost of the floor below (onion skin)
  if (o.ghost && o.floorIndex > 0) {
    world();
    ctx.strokeStyle = T.ghost; ctx.lineWidth = 1.5 * px; ctx.setLineDash([4 * px, 3 * px]);
    for (const it of plan.floors[o.floorIndex - 1].items) {
      if (it.kind === 'room') ctx.strokeRect(it.x, it.y, it.w, it.h);
      if (it.kind === 'wall') { ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke(); }
    }
    ctx.setLineDash([]);
  }

  // --- plot boundary + overall dimensions + road marker
  world();
  ctx.strokeStyle = T.plotLine; ctx.lineWidth = 1.5 * px; ctx.setLineDash([8 * px, 5 * px]);
  ctx.strokeRect(0, 0, plan.plot.w, plan.plot.h);
  ctx.setLineDash([]);
  screen();
  drawDimLine(ctx, toS(0, -2.2), toS(plan.plot.w, -2.2), fmtFt(plan.plot.w), T.plotLine, true);
  drawDimLine(ctx, toS(-2.2, 0), toS(-2.2, plan.plot.h), fmtFt(plan.plot.h), T.plotLine, true);
  {
    const [rx, ry] = toS(plan.plot.w / 2, plan.plot.h + 2.2);
    ctx.fillStyle = T.plotLine; ctx.font = `600 ${clamp(s * 1.1, 10, 15)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('▼  ROAD / FRONT  ▼', rx, ry);
  }

  const items = floor.items;
  const rooms = items.filter((i) => i.kind === 'room');

  // --- room floors
  world();
  for (const r of rooms) {
    ctx.fillStyle = ROOM_TYPES[r.type]?.fill || '#f1f5f9';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (ROOM_TYPES[r.type]?.open) hatch(ctx, r, px);
  }
  // --- room walls (drawn after all fills so shared walls look solid)
  ctx.strokeStyle = T.wall; ctx.lineJoin = 'miter';
  for (const r of rooms) {
    if (ROOM_TYPES[r.type]?.open) { ctx.lineWidth = 2 * px; ctx.setLineDash([6 * px, 4 * px]); }
    else { ctx.lineWidth = WALL_T; ctx.setLineDash([]); }
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }
  ctx.setLineDash([]);
  // --- free walls
  ctx.lineCap = 'square';
  for (const w of items.filter((i) => i.kind === 'wall')) {
    ctx.lineWidth = w.t; ctx.strokeStyle = T.wall;
    ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke();
  }
  ctx.lineCap = 'butt';

  // --- doors & windows cut the walls
  const gapColor = o.print ? '#ffffff' : T.plot;
  for (const it of items) {
    if (it.kind === 'door') drawDoor(ctx, it, px, doorGapColor(it, rooms) || gapColor, T);
    else if (it.kind === 'window') drawWindow(ctx, it, px, gapColor, T);
  }

  // --- furniture
  for (const it of items) if (it.kind === 'furniture') { world(); drawFurniture(ctx, it, px); }

  // --- room labels (screen space for crisp text)
  screen();
  for (const r of rooms) drawRoomLabel(ctx, r, s, toS, T);

  // --- free labels and dimensions
  for (const it of items) {
    if (it.kind === 'label') {
      const [x, y] = toS(it.x, it.y);
      ctx.font = `600 ${Math.max(8, (it.size * s) / 12)}px system-ui, sans-serif`;
      ctx.fillStyle = o.theme === 'dark' && !o.print ? '#e2e8f0' : T.text;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(it.text, x, y);
    } else if (it.kind === 'dim') {
      const len = Math.hypot(it.x2 - it.x1, it.y2 - it.y1);
      drawDimLine(ctx, toS(it.x1, it.y1), toS(it.x2, it.y2), fmtFt(len), T.dim, false);
    }
  }

  // --- hover + selection
  if (!o.print) {
    const hov = o.hoverId && o.hoverId !== o.selectedId && items.find((i) => i.id === o.hoverId);
    if (hov) outline(ctx, hov, toS, T.accent, s, true);
    const sel = o.selectedId && items.find((i) => i.id === o.selectedId);
    if (sel) {
      outline(ctx, sel, toS, T.accent, s, false);
      for (const h of handlesFor(sel)) {
        const [hx, hy] = toS(h.x, h.y);
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = T.accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.rect(hx - 5, hy - 5, 10, 10); ctx.fill(); ctx.stroke();
      }
    }
  }

  // --- live drawing preview
  if (o.preview) drawPreview(ctx, o.preview, toS, T, s);
}

/* ---------- pieces ---------- */

function drawGrid(ctx, o, T, world) {
  const { view, width, height, plan } = o;
  const s = view.scale;
  const x0 = Math.floor(-view.ox / s), x1 = Math.ceil((width - view.ox) / s);
  const y0 = Math.floor(-view.oy / s), y1 = Math.ceil((height - view.oy) / s);
  const step = s < 4 ? 5 : 1;
  world();
  ctx.lineWidth = 1 / s;
  ctx.beginPath();
  for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) if (x % 5) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) if (y % 5) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
  ctx.strokeStyle = T.gridMinor; ctx.stroke();
  ctx.beginPath();
  for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
  for (let y = Math.ceil(y0 / 5) * 5; y <= y1; y += 5) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
  ctx.strokeStyle = T.gridMajor; ctx.stroke();
  void plan;
}

function hatch(ctx, r, px) {
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  ctx.strokeStyle = 'rgba(21,128,61,0.18)'; ctx.lineWidth = px;
  ctx.beginPath();
  for (let d = -r.h; d < r.w; d += 1.5) { ctx.moveTo(r.x + d, r.y + r.h); ctx.lineTo(r.x + d + r.h, r.y); }
  ctx.stroke();
  ctx.restore();
}

function localFrame(ctx, it) {
  ctx.translate(it.x, it.y);
  ctx.rotate((it.rot * Math.PI) / 180);
}

/** Floor colour of the room a door opens into, so the cut wall blends in. */
function doorGapColor(d, rooms) {
  const a = (d.rot * Math.PI) / 180;
  // local (0, -1) is the swing side; rotate into plan space
  const px = d.x + Math.sin(a), py = d.y - Math.cos(a);
  let best = null;
  for (const r of rooms) {
    if (px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h && (!best || r.w * r.h < best.w * best.h)) best = r;
  }
  return best ? ROOM_TYPES[best.type]?.fill : null;
}

function drawDoor(ctx, d, px, gap, T) {
  ctx.save();
  localFrame(ctx, d);
  if (d.flip) ctx.scale(-1, 1);
  const w = d.w;
  ctx.fillStyle = gap;
  ctx.fillRect(-w / 2, -WALL_T / 2 - 0.06, w, WALL_T + 0.12);
  // jambs
  ctx.fillStyle = T.wall;
  ctx.fillRect(-w / 2 - 0.08, -WALL_T / 2, 0.16, WALL_T);
  ctx.fillRect(w / 2 - 0.08, -WALL_T / 2, 0.16, WALL_T);
  // swing arc + leaf
  ctx.strokeStyle = T.wall; ctx.lineWidth = 1 * px; ctx.setLineDash([3 * px, 3 * px]);
  ctx.beginPath(); ctx.arc(-w / 2, -WALL_T / 2, w, -Math.PI / 2, 0); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2.5 * px;
  ctx.beginPath(); ctx.moveTo(-w / 2, -WALL_T / 2); ctx.lineTo(-w / 2, -WALL_T / 2 - w); ctx.stroke();
  ctx.restore();
}

function drawWindow(ctx, win, px, gap, T) {
  ctx.save();
  localFrame(ctx, win);
  const w = win.w, t = WALL_T;
  ctx.fillStyle = gap;
  ctx.fillRect(-w / 2, -t / 2 - 0.04, w, t + 0.08);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(-w / 2, -t / 2, w, t);
  ctx.strokeStyle = T.wall; ctx.lineWidth = 1.2 * px;
  ctx.strokeRect(-w / 2, -t / 2, w, t);
  ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.stroke();
  ctx.restore();
}

function drawRoomLabel(ctx, r, s, toS, T) {
  const [cx, cy] = toS(r.x + r.w / 2, r.y + r.h / 2);
  const wPx = r.w * s, hPx = r.h * s;
  if (wPx < 34 || hPx < 18) return;
  const f = clamp(Math.min(wPx / 9, hPx / 4, s * 1.05), 8, 15);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${f}px system-ui, sans-serif`;
  ctx.fillStyle = T.text;
  const name = fitText(ctx, r.name || ROOM_TYPES[r.type]?.label || 'Room', wPx - 8);
  const lines = [[name, `700 ${f}px system-ui, sans-serif`, T.text]];
  if (hPx > f * 3.2) lines.push([`${fmtFt(r.w)} × ${fmtFt(r.h)}`, `${f * 0.82}px system-ui, sans-serif`, T.sub]);
  if (hPx > f * 4.8) lines.push([`${fmtNum(r.w * r.h)} sq ft`, `${f * 0.76}px system-ui, sans-serif`, T.sub]);
  const lh = f * 1.2;
  let y = cy - ((lines.length - 1) * lh) / 2;
  // soft backdrop so the label stays readable over furniture
  let maxW = 0;
  for (const [txt, font] of lines) { ctx.font = font; maxW = Math.max(maxW, Math.min(ctx.measureText(txt).width, wPx - 6)); }
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  const bw = maxW + 10, bh = lines.length * lh + 4;
  ctx.roundRect ? ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 5) : ctx.rect(cx - bw / 2, cy - bh / 2, bw, bh);
  ctx.fill();
  for (const [txt, font, color] of lines) {
    ctx.font = font; ctx.fillStyle = color;
    ctx.fillText(fitText(ctx, txt, wPx - 6), cx, y);
    y += lh;
  }
}

function fitText(ctx, txt, max) {
  if (ctx.measureText(txt).width <= max) return txt;
  while (txt.length > 1 && ctx.measureText(txt + '…').width > max) txt = txt.slice(0, -1);
  return txt + '…';
}

/** Dimension line in screen coordinates with end ticks and centred text. */
function drawDimLine(ctx, [x1, y1], [x2, y2], text, color, quiet) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 4) return;
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = quiet ? 1 : 1.5;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    ctx.moveTo(x + (nx - ux) * 5, y + (ny - uy) * 5); ctx.lineTo(x - (nx - ux) * 5, y - (ny - uy) * 5);
  }
  ctx.stroke();
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  ctx.font = `600 12px system-ui, sans-serif`;
  const tw = ctx.measureText(text).width + 8;
  ctx.save();
  ctx.translate(mx, my);
  let ang = Math.atan2(uy, ux);
  if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
  ctx.rotate(ang);
  ctx.fillStyle = quiet ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,0.92)';
  ctx.fillRect(-tw / 2, -8, tw, 16);
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, quiet ? -9 : 0);
  ctx.restore();
}

function outline(ctx, it, toS, color, s, faint) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = faint ? 1.5 : 2; ctx.setLineDash(faint ? [4, 3] : [6, 4]);
  if (faint) ctx.globalAlpha = 0.7;
  if (it.kind === 'wall' || it.kind === 'dim') {
    const [a, b] = toS(it.x1, it.y1), [c, d] = toS(it.x2, it.y2);
    ctx.lineWidth = faint ? 6 : 8; ctx.globalAlpha = 0.35; ctx.setLineDash([]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
  } else {
    const b = itemBounds(it);
    const [x, y] = toS(b.x, b.y);
    ctx.strokeRect(x - 3, y - 3, b.w * s + 6, b.h * s + 6);
  }
  ctx.restore();
}

function drawPreview(ctx, p, toS, T, s) {
  ctx.save();
  if (p.type === 'rect') {
    const [x, y] = toS(p.x, p.y);
    ctx.fillStyle = 'rgba(13,148,136,0.15)'; ctx.strokeStyle = T.accent; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.fillRect(x, y, p.w * s, p.h * s); ctx.strokeRect(x, y, p.w * s, p.h * s);
    ctx.setLineDash([]);
    ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = T.accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${fmtFt(p.w)} × ${fmtFt(p.h)}  ·  ${fmtNum(p.w * p.h)} sq ft`, x + (p.w * s) / 2, y + (p.h * s) / 2);
  } else if (p.type === 'line') {
    const len = Math.hypot(p.x2 - p.x1, p.y2 - p.y1);
    const a = toS(p.x1, p.y1), b = toS(p.x2, p.y2);
    if (p.wall) {
      ctx.strokeStyle = T.wall; ctx.globalAlpha = 0.6; ctx.lineWidth = WALL_T * s; ctx.lineCap = 'square';
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.globalAlpha = 1;
    }
    drawDimLine(ctx, a, b, fmtFt(len), p.wall ? T.accent : T.dim, false);
  } else if (p.type === 'snap') {
    const [x, y] = toS(p.x, p.y);
    ctx.strokeStyle = T.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
    if (p.len) {
      ctx.globalAlpha = 0.5; ctx.lineWidth = 4;
      const horiz = p.rot % 180 === 0;
      const half = (p.len * s) / 2;
      ctx.beginPath();
      horiz ? (ctx.moveTo(x - half, y), ctx.lineTo(x + half, y)) : (ctx.moveTo(x, y - half), ctx.lineTo(x, y + half));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/**
 * Render a whole floor to a new canvas that fits the plot (used for
 * PNG export, print sheet and template thumbnails).
 */
export function renderToCanvas(plan, floorIndex, { scale = 18, theme = 'light', print = true, title = '', maxW = 0, maxH = 0 } = {}) {
  const margin = 5;
  let s = scale;
  const wFt = plan.plot.w + margin * 2, hFt = plan.plot.h + margin * 2 + (title ? 3 : 0);
  if (maxW && maxH) s = Math.min(maxW / wFt, maxH / hFt);
  const W = Math.round(wFt * s), H = Math.round(hFt * s);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const view = { scale: s, ox: margin * s, oy: (margin + (title ? 3 : 0)) * s };
  renderPlan(ctx, { plan, floorIndex, view, width: W, height: H, dpr: 1, theme, grid: false, ghost: false, print });
  if (title) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0f172a'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `800 ${Math.max(12, s * 1.3)}px system-ui, sans-serif`;
    ctx.fillText(title, margin * s * 0.4, s * 0.8);
  }
  return c;
}
