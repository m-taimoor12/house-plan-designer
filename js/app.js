/* ==========================================================
   app.js – Naksha editor: state, input handling, panels, I/O
   ========================================================== */
import {
  ROOM_TYPES, PLOT_PRESETS, WALL_T, createPlan, createFloor, clone, uid,
  makeRoom, makeWall, makeDoor, makeWindow, makeFurniture, makeLabel, makeDim,
  fmtFt, fmtNum, fmtMarla, itemBounds, itemName, floorCovered,
} from './model.js';
import { FURNITURE, drawFurnitureIcon } from './furniture.js';
import { renderPlan, renderToCanvas } from './render.js';
import { hitTest, hitHandle, snapOpening, snapV, roomEdges, magnet } from './geometry.js';
import { TEMPLATES } from './templates.js';
import { renderEstimate, estimateTablesHTML, esc } from './estimate.js';
import * as store from './storage.js';

/* ---------- DOM ---------- */
const $ = (sel) => document.querySelector(sel);
const canvas = $('#board');
const ctx = canvas.getContext('2d');
const stage = canvas.parentElement;
const panels = {
  props: $('#panel-props'), lib: $('#panel-lib'), objects: $('#panel-objects'), estimate: $('#panel-estimate'),
};

/* ---------- State ---------- */
const prefs = { theme: null, grid: true, snap: 0.5, ghost: true, ...store.loadPrefs() };
let plan = null;
let floorIndex = 0;
let selectedId = null;
let hoverId = null;
let tool = 'select';
let view = { scale: 10, ox: 40, oy: 40 };
let drag = null;       // active pointer gesture
let preview = null;    // temporary drawing overlay
let spaceDown = false;
const pointers = new Map();
const undoStack = [];
const redoStack = [];
let cssW = 0, cssH = 0, dpr = 1;

const HINTS = {
  select: '',
  pan: 'Drag to move around · scroll or pinch to zoom',
  room: 'Drag to draw a room · sizes snap to the grid',
  wall: 'Drag to draw a wall · hold Shift for any angle',
  door: 'Click on a wall to add a door · it swings into the side you click',
  window: 'Click on a wall to add a window',
  label: 'Click to place a text label',
  dim: 'Drag to measure · hold Shift to keep it straight',
};

/* ==========================================================
   Helpers
   ========================================================== */
const floor = () => plan.floors[floorIndex];
const items = () => floor().items;
const getSel = () => items().find((i) => i.id === selectedId) || null;
const snapshot = () => JSON.stringify(plan);
const snap = (v, e) => (e?.altKey ? v : snapV(v, prefs.snap));
const round2 = (v) => Math.round(v * 100) / 100;

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

/** Record the state before a change so it can be undone. */
function pushUndo(before) {
  undoStack.push(before);
  if (undoStack.length > 120) undoStack.shift();
  redoStack.length = 0;
  updateUndoButtons();
}

/** Run a mutation as one undoable step. */
function mutate(fn, { props = true } = {}) {
  const before = snapshot();
  fn();
  if (snapshot() !== before) {
    pushUndo(before);
    changed({ props });
  }
}

let saveTimer;
/** Something in the plan changed: redraw, refresh panels, autosave. */
function changed({ props = true } = {}) {
  plan.updated = Date.now();
  if (props) renderProps();
  renderObjects();
  renderEstimateTab();
  renderFloorChips();
  updateStatus();
  draw();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!store.saveCurrent(plan)) toast('⚠️ Could not autosave (storage full or disabled)');
  }, 300);
}

function restore(json) {
  const id = selectedId;
  plan = JSON.parse(json);
  floorIndex = Math.min(floorIndex, plan.floors.length - 1);
  selectedId = items().some((i) => i.id === id) ? id : null;
  $('#planName').value = plan.name;
  changed();
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(snapshot());
  restore(undoStack.pop());
  updateUndoButtons();
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(snapshot());
  restore(redoStack.pop());
  updateUndoButtons();
}
function updateUndoButtons() {
  $('#btnUndo').disabled = !undoStack.length;
  $('#btnRedo').disabled = !redoStack.length;
}

/** Replace the whole plan (new / template / open / import). */
function loadPlan(p, { keepHistory = false } = {}) {
  plan = p;
  floorIndex = 0;
  selectedId = null;
  if (!keepHistory) { undoStack.length = 0; redoStack.length = 0; }
  $('#planName').value = plan.name;
  updateUndoButtons();
  fitView();
  changed();
}

/** Keep a copy of the current plan before replacing it. */
function stashCurrent() {
  if (plan && plan.floors.some((f) => f.items.length)) {
    store.savePlan(plan);
    return true;
  }
  return false;
}

/* ==========================================================
   Canvas sizing, view & drawing
   ========================================================== */
let drawQueued = false;
function draw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => {
    drawQueued = false;
    renderPlan(ctx, {
      plan, floorIndex, view, width: cssW, height: cssH, dpr,
      theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
      selectedId, hoverId, grid: prefs.grid, ghost: prefs.ghost, preview,
    });
    $('#zoomPct').textContent = `${Math.round((view.scale / 10) * 100)}%`;
  });
}

function resizeCanvas() {
  dpr = window.devicePixelRatio || 1;
  cssW = stage.clientWidth;
  cssH = stage.clientHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  draw();
}

function fitView() {
  if (!cssW) resizeCanvas();
  const pad = 7; // feet of breathing room (dimension labels, road text)
  const topPad = 50; // floor chips
  const s = Math.min((cssW - 20) / (plan.plot.w + pad * 2), (cssH - topPad - 40) / (plan.plot.h + pad * 2));
  view.scale = Math.max(2, Math.min(60, s));
  view.ox = (cssW - plan.plot.w * view.scale) / 2;
  view.oy = topPad + (cssH - topPad - 30 - plan.plot.h * view.scale) / 2;
  draw();
}

function zoomAt(factor, sx = cssW / 2, sy = cssH / 2) {
  const ns = Math.max(2, Math.min(80, view.scale * factor));
  const wx = (sx - view.ox) / view.scale, wy = (sy - view.oy) / view.scale;
  view.scale = ns;
  view.ox = sx - wx * ns;
  view.oy = sy - wy * ns;
  draw();
}

function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - view.ox) / view.scale, y: (e.clientY - r.top - view.oy) / view.scale, sx: e.clientX - r.left, sy: e.clientY - r.top };
}

/* ==========================================================
   Tools & selection
   ========================================================== */
function setTool(t) {
  tool = t;
  preview = null;
  document.querySelectorAll('.tool[data-tool]').forEach((b) => {
    const on = b.dataset.tool === t;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  $('#hint').textContent = HINTS[t] || '';
  canvas.style.cursor = t === 'pan' ? 'grab' : t === 'select' ? 'default' : 'crosshair';
  draw();
}

function select(id) {
  if (selectedId === id) return;
  selectedId = id;
  renderProps();
  renderObjects();
  draw();
}

function centerOfView() {
  return { x: snapV((cssW / 2 - view.ox) / view.scale, 0.5), y: snapV((cssH / 2 - view.oy) / view.scale, 0.5) };
}

function addItem(it, { selectIt = true } = {}) {
  mutate(() => {
    items().push(it);
    if (selectIt) selectedId = it.id;
  });
}

function deleteSel() {
  const sel = getSel();
  if (!sel) return;
  mutate(() => {
    floor().items = items().filter((i) => i.id !== sel.id);
    selectedId = null;
  });
  toast(`Deleted ${itemName(sel, FURNITURE)}`);
}

function duplicateSel() {
  const sel = getSel();
  if (!sel) return;
  const copy = { ...clone(sel), id: uid() };
  const off = 1;
  if ('x1' in copy) { copy.x1 += off; copy.x2 += off; copy.y1 += off; copy.y2 += off; }
  else { copy.x += off; copy.y += off; }
  if (copy.kind === 'room') copy.name = `${sel.name} copy`;
  addItem(copy);
}

function rotateSel() {
  const sel = getSel();
  if (!sel) return;
  mutate(() => {
    if (sel.kind === 'furniture' || sel.kind === 'window') sel.rot = (sel.rot + 90) % 360;
    else if (sel.kind === 'door') sel.rot = (sel.rot + 180) % 360;
    else if (sel.kind === 'room') {
      const cx = sel.x + sel.w / 2, cy = sel.y + sel.h / 2;
      [sel.w, sel.h] = [sel.h, sel.w];
      sel.x = snapV(cx - sel.w / 2, 0.25); sel.y = snapV(cy - sel.h / 2, 0.25);
    }
  });
}

function flipSel() {
  const sel = getSel();
  if (sel?.kind === 'door') mutate(() => { sel.flip = !sel.flip; });
}

function nudge(dx, dy) {
  const sel = getSel();
  if (!sel) return;
  mutate(() => {
    if ('x1' in sel) { sel.x1 += dx; sel.x2 += dx; sel.y1 += dy; sel.y2 += dy; }
    else { sel.x = round2(sel.x + dx); sel.y = round2(sel.y + dy); }
  });
}

function reorder(toFront) {
  const sel = getSel();
  if (!sel) return;
  mutate(() => {
    const list = items().filter((i) => i.id !== sel.id);
    floor().items = toFront ? [...list, sel] : [sel, ...list];
  });
}

/* ==========================================================
   Pointer input
   ========================================================== */
canvas.addEventListener('pointerdown', (e) => {
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  // two fingers = pinch zoom + pan
  if (pointers.size === 2) {
    if (drag?.before && snapshot() !== drag.before) pushUndo(drag.before);
    const [a, b] = [...pointers.values()];
    const r = canvas.getBoundingClientRect();
    drag = {
      mode: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y),
      mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top, scale0: view.scale, ox0: view.ox, oy0: view.oy,
    };
    preview = null;
    return;
  }

  const p = toWorld(e);
  const px = 1 / view.scale;

  if (e.button === 1 || tool === 'pan' || spaceDown) {
    drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, ox0: view.ox, oy0: view.oy };
    canvas.style.cursor = 'grabbing';
    return;
  }
  if (e.button !== 0) return;

  switch (tool) {
    case 'select': {
      const sel = getSel();
      const h = sel && hitHandle(sel, p, 8 * px);
      if (h) {
        drag = { mode: 'resize', handle: h.id, orig: clone(sel), before: snapshot() };
        return;
      }
      const hit = hitTest(items(), p, px);
      if (hit) {
        select(hit.id);
        // moving a room carries the furniture and labels that sit inside it
        const kids = hit.kind === 'room'
          ? items().filter((i) => (i.kind === 'furniture' || i.kind === 'label') &&
              i.x > hit.x && i.x < hit.x + hit.w && i.y > hit.y && i.y < hit.y + hit.h)
            .map((i) => ({ it: i, x: i.x, y: i.y }))
          : [];
        drag = { mode: 'move', start: p, orig: clone(hit), before: snapshot(), edges: roomEdges(items(), hit.id), kids };
        canvas.style.cursor = 'move';
      } else {
        select(null);
        drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, ox0: view.ox, oy0: view.oy };
      }
      break;
    }
    case 'room':
    case 'wall':
    case 'dim':
      drag = { mode: 'draw', start: { x: snap(p.x, e), y: snap(p.y, e) } };
      break;
    case 'door':
    case 'window': {
      const s = snapOpening(items(), p, 2.5);
      if (!s) { toast('Click closer to a wall'); return; }
      // snap along the wall to 3", but keep the exact wall line across it
      const vertical = s.rot % 180 !== 0;
      const x = round2(vertical ? s.x : snapV(s.x, 0.25));
      const y = round2(vertical ? snapV(s.y, 0.25) : s.y);
      addItem(tool === 'door' ? makeDoor(x, y, s.rot, 3) : makeWindow(x, y, vertical ? 90 : 0, 4));
      break;
    }
    case 'label': {
      const it = makeLabel(snap(p.x, e), snap(p.y, e), 'Label', 14);
      addItem(it);
      setTool('select');
      setTimeout(() => $('#propText')?.select(), 0);
      break;
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const p = toWorld(e);
  updateStatus(p);

  if (drag?.mode === 'pinch') {
    if (pointers.size < 2) return;
    const [a, b] = [...pointers.values()];
    const r = canvas.getBoundingClientRect();
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    const ns = Math.max(2, Math.min(80, drag.scale0 * (dist / drag.dist)));
    const wx = (drag.mx - drag.ox0) / drag.scale0, wy = (drag.my - drag.oy0) / drag.scale0;
    view.scale = ns; view.ox = mx - wx * ns; view.oy = my - wy * ns;
    draw();
    return;
  }

  if (!drag) {
    // hover feedback
    if (tool === 'select' && !spaceDown) {
      const sel = getSel();
      const onHandle = sel && hitHandle(sel, p, 8 / view.scale);
      const hit = onHandle ? null : hitTest(items(), p, 1 / view.scale);
      const newHover = hit?.id || null;
      canvas.style.cursor = onHandle ? (onHandle.id === 'nw' || onHandle.id === 'se' ? 'nwse-resize' : onHandle.id.startsWith('p') ? 'crosshair' : 'nesw-resize') : hit ? 'move' : 'default';
      if (newHover !== hoverId) { hoverId = newHover; draw(); }
    } else if (tool === 'door' || tool === 'window') {
      const s = snapOpening(items(), p, 2.5);
      preview = s ? { type: 'snap', x: s.x, y: s.y, rot: s.rot, len: tool === 'door' ? 3 : 4 } : null;
      draw();
    }
    return;
  }

  const sel = getSel();
  switch (drag.mode) {
    case 'pan':
      view.ox = drag.ox0 + (e.clientX - drag.sx);
      view.oy = drag.oy0 + (e.clientY - drag.sy);
      draw();
      break;
    case 'move': {
      if (!sel) break;
      const o = drag.orig;
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (sel.kind === 'room') {
        let nx = snap(o.x + dx, e), ny = snap(o.y + dy, e);
        if (!e.altKey) {
          nx = magnet(nx, sel.w, drag.edges.xs, 0.6);
          ny = magnet(ny, sel.h, drag.edges.ys, 0.6);
        }
        sel.x = round2(nx); sel.y = round2(ny);
        const ddx = sel.x - o.x, ddy = sel.y - o.y;
        for (const k of drag.kids) { k.it.x = round2(k.x + ddx); k.it.y = round2(k.y + ddy); }
      } else if (sel.kind === 'wall' || sel.kind === 'dim') {
        const sx = snap(o.x1 + dx, e) - o.x1, sy = snap(o.y1 + dy, e) - o.y1;
        sel.x1 = round2(o.x1 + sx); sel.y1 = round2(o.y1 + sy); sel.x2 = round2(o.x2 + sx); sel.y2 = round2(o.y2 + sy);
      } else if (sel.kind === 'door' || sel.kind === 'window') {
        const others = items().filter((i) => i.id !== sel.id);
        const s = !e.altKey && snapOpening(others, { x: o.x + dx, y: o.y + dy }, 1.5);
        if (s) {
          const vertical = s.rot % 180 !== 0;
          sel.x = round2(vertical ? s.x : snapV(s.x, 0.25));
          sel.y = round2(vertical ? snapV(s.y, 0.25) : s.y);
          if ((s.rot % 180) !== (sel.rot % 180)) sel.rot = sel.kind === 'door' ? s.rot : s.rot % 180;
        } else { sel.x = round2(snap(o.x + dx, e)); sel.y = round2(snap(o.y + dy, e)); }
      } else {
        sel.x = round2(snap(o.x + dx, e)); sel.y = round2(snap(o.y + dy, e));
      }
      draw();
      break;
    }
    case 'resize': {
      if (!sel) break;
      const o = drag.orig;
      const q = { x: snap(p.x, e), y: snap(p.y, e) };
      if (sel.kind === 'wall' || sel.kind === 'dim') {
        if (drag.handle === 'p1') { sel.x1 = round2(q.x); sel.y1 = round2(q.y); } else { sel.x2 = round2(q.x); sel.y2 = round2(q.y); }
        if (e.shiftKey) orthoFix(sel, drag.handle);
      } else {
        const b = itemBounds(o);
        const fx = drag.handle.includes('w') ? b.x + b.w : b.x;
        const fy = drag.handle.includes('n') ? b.y + b.h : b.y;
        const min = sel.kind === 'room' ? 2 : 0.5;
        let nw = Math.max(min, Math.abs(q.x - fx)), nh = Math.max(min, Math.abs(q.y - fy));
        const nx = q.x < fx ? fx - nw : fx, ny = q.y < fy ? fy - nh : fy;
        if (sel.kind === 'room') { sel.x = round2(nx); sel.y = round2(ny); sel.w = round2(nw); sel.h = round2(nh); }
        else {
          sel.x = round2(nx + nw / 2); sel.y = round2(ny + nh / 2);
          if (sel.rot % 180) [nw, nh] = [nh, nw];
          sel.w = round2(nw); sel.h = round2(nh);
        }
      }
      draw();
      break;
    }
    case 'draw': {
      const a = drag.start;
      let b = { x: snap(p.x, e), y: snap(p.y, e) };
      if (tool === 'room') {
        preview = { type: 'rect', x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
      } else {
        const ortho = tool === 'wall' ? !e.shiftKey : e.shiftKey;
        if (ortho) b = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
        preview = { type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, wall: tool === 'wall' };
      }
      draw();
      break;
    }
  }
});

function orthoFix(it, handle) {
  if (handle === 'p1') {
    if (Math.abs(it.x1 - it.x2) > Math.abs(it.y1 - it.y2)) it.y1 = it.y2; else it.x1 = it.x2;
  } else if (Math.abs(it.x1 - it.x2) > Math.abs(it.y1 - it.y2)) it.y2 = it.y1; else it.x2 = it.x1;
}

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (!drag) return;
  if (drag.mode === 'pinch') {
    if (pointers.size === 0) drag = null;
    return;
  }
  const d = drag;
  drag = null;

  if (d.mode === 'move' || d.mode === 'resize') {
    if (snapshot() !== d.before) {
      pushUndo(d.before);
      changed();
    }
  } else if (d.mode === 'draw' && preview) {
    const pv = preview;
    preview = null;
    if (pv.type === 'rect') {
      if (pv.w >= 2 && pv.h >= 2) {
        const n = items().filter((i) => i.kind === 'room').length + 1;
        addItem(makeRoom(round2(pv.x), round2(pv.y), round2(pv.w), round2(pv.h), `Room ${n}`, 'bedroom'));
        setTool('select');
        toast('Room added: set its name and type in Properties');
      } else toast('Drag a bigger area to draw a room');
    } else {
      const len = Math.hypot(pv.x2 - pv.x1, pv.y2 - pv.y1);
      if (len >= 1) {
        if (tool === 'wall') addItem(makeWall(pv.x1, pv.y1, pv.x2, pv.y2, WALL_T));
        else { addItem(makeDim(pv.x1, pv.y1, pv.x2, pv.y2)); setTool('select'); }
      }
    }
    draw();
  }
  if (tool === 'select') canvas.style.cursor = 'default';
  else if (tool === 'pan') canvas.style.cursor = 'grab';
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { if (hoverId) { hoverId = null; draw(); } });

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const p = toWorld(e);
  if (e.ctrlKey || !e.shiftKey) zoomAt(Math.exp(-e.deltaY * 0.0015), p.sx, p.sy);
  else { view.ox -= e.deltaY; draw(); }
}, { passive: false });

canvas.addEventListener('dblclick', (e) => {
  const hit = hitTest(items(), toWorld(e), 1 / view.scale);
  if (!hit) return;
  select(hit.id);
  showTab('props');
  openSheet(true);
  setTimeout(() => $('#propName, #propText')?.select(), 0);
});

/* ==========================================================
   Keyboard
   ========================================================== */
window.addEventListener('keydown', (e) => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); savePlanNow(); return; }
  if (typing) return;
  if (document.querySelector('dialog[open]')) return;
  // let buttons / tabs keep their own Space, Enter and arrow behaviour
  if (e.target.closest?.('button, a, [role="tab"]') && /^( |Enter|Arrow.*)$/.test(e.key)) return;

  if (mod) {
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    else if (k === 'd') { e.preventDefault(); duplicateSel(); }
    return;
  }
  const step = e.shiftKey ? 5 : 0.5;
  switch (e.key) {
    case 'v': case 'V': if (!e.shiftKey) setTool('select'); break;
    case 'h': case 'H': setTool('pan'); break;
    case 'r': case 'R': e.shiftKey ? rotateSel() : setTool('room'); break;
    case 'w': case 'W': setTool('wall'); break;
    case 'd': case 'D': setTool('door'); break;
    case 'n': case 'N': setTool('window'); break;
    case 't': case 'T': setTool('label'); break;
    case 'm': case 'M': setTool('dim'); break;
    case 'f': case 'F': flipSel(); break;
    case 'Delete': case 'Backspace': e.preventDefault(); deleteSel(); break;
    case 'Escape':
      if (drag?.mode === 'draw') { drag = null; preview = null; draw(); }
      else if (tool !== 'select') setTool('select');
      else select(null);
      break;
    case '+': case '=': zoomAt(1.2); break;
    case '-': case '_': zoomAt(1 / 1.2); break;
    case '0': fitView(); break;
    case ' ':
      if (!spaceDown) { spaceDown = true; canvas.style.cursor = 'grab'; }
      e.preventDefault();
      break;
    case 'ArrowLeft': if (getSel()) { e.preventDefault(); nudge(-step, 0); } break;
    case 'ArrowRight': if (getSel()) { e.preventDefault(); nudge(step, 0); } break;
    case 'ArrowUp': if (getSel()) { e.preventDefault(); nudge(0, -step); } break;
    case 'ArrowDown': if (getSel()) { e.preventDefault(); nudge(0, step); } break;
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') { spaceDown = false; setTool(tool); }
});

/* ==========================================================
   Side panel: tabs
   ========================================================== */
const tabs = [...document.querySelectorAll('.tab')];
function showTab(name) {
  tabs.forEach((t) => {
    const on = t.id === `tab-${name}`;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
  });
  Object.entries(panels).forEach(([k, el]) => { el.hidden = k !== name; });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => showTab(t.id.replace('tab-', '')));
  t.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); n.click();
  });
});

function openSheet(open) {
  const sb = $('#sidebar');
  const want = open ?? !sb.classList.contains('open');
  sb.classList.toggle('open', want);
  $('#btnSheet').setAttribute('aria-expanded', want);
}
$('#btnSheet').addEventListener('click', () => openSheet());
$('#btnSheetClose').addEventListener('click', () => { openSheet(false); $('#btnSheet').focus(); });

/* ==========================================================
   Properties panel
   ========================================================== */

/** Wire an input so typing previews live and the change is one undo step. */
function bind(input, apply, { live = true } = {}) {
  let before = null;
  input.addEventListener('focus', () => { before = snapshot(); });
  if (live) input.addEventListener('input', () => { if (before == null) before = snapshot(); apply(input); draw(); });
  input.addEventListener('change', () => {
    if (before == null) before = snapshot();
    if (!live) apply(input);
    if (snapshot() !== before) { pushUndo(before); changed({ props: false }); }
    before = snapshot();
  });
}
const num = (input, min = 0.25) => {
  const v = parseFloat(input.value);
  return isFinite(v) ? Math.max(min, round2(v)) : null;
};

function renderProps() {
  const el = panels.props;
  const sel = getSel();
  if (!sel) return renderPlanSettings(el);

  const common = `
    <div class="btn-row">
      <button class="btn sm" data-act="dup" title="Duplicate (Ctrl+D)">⧉ Duplicate</button>
      ${sel.kind !== 'label' && sel.kind !== 'dim' && sel.kind !== 'wall' ? `<button class="btn sm" data-act="rot" title="Rotate (Shift+R)">⟳ ${sel.kind === 'door' ? 'Swing side' : 'Rotate'}</button>` : ''}
      ${sel.kind === 'door' ? '<button class="btn sm" data-act="flip" title="Flip hinge (F)">⇋ Hinge</button>' : ''}
      <button class="btn sm" data-act="front" title="Bring to front">⬆ Front</button>
      <button class="btn sm" data-act="back" title="Send to back">⬇ Back</button>
      <button class="btn sm danger" data-act="del" title="Delete (Del)">🗑 Delete</button>
    </div>`;

  let body = '';
  if (sel.kind === 'room') {
    body = `
      <h3>Room</h3>
      <label class="field"><span>Name</span><input id="propName" type="text" maxlength="40" value="${esc(sel.name)}" /></label>
      <label class="field"><span>Type</span><select id="propType">
        ${Object.entries(ROOM_TYPES).map(([k, v]) => `<option value="${k}" ${k === sel.type ? 'selected' : ''}>${v.label}${v.open ? ' (open)' : ''}</option>`).join('')}
      </select></label>
      <div class="row2">
        <label class="field"><span>Width (ft)</span><input id="propW" type="number" step="0.5" min="2" value="${sel.w}" /></label>
        <label class="field"><span>Length (ft)</span><input id="propH" type="number" step="0.5" min="2" value="${sel.h}" /></label>
      </div>
      <div class="row2">
        <label class="field"><span>X from left (ft)</span><input id="propX" type="number" step="0.5" value="${sel.x}" /></label>
        <label class="field"><span>Y from back (ft)</span><input id="propY" type="number" step="0.5" value="${sel.y}" /></label>
      </div>
      <p class="muted" id="propArea"></p>`;
  } else if (sel.kind === 'furniture') {
    body = `
      <h3>${esc(FURNITURE[sel.type]?.label || 'Furniture')}</h3>
      <div class="row2">
        <label class="field"><span>Width (ft)</span><input id="propW" type="number" step="0.25" min="0.5" value="${sel.w}" /></label>
        <label class="field"><span>Depth (ft)</span><input id="propH" type="number" step="0.25" min="0.5" value="${sel.h}" /></label>
      </div>
      <p class="muted small">Rotation: ${sel.rot}° · ${fmtFt(sel.w)} × ${fmtFt(sel.h)}</p>`;
  } else if (sel.kind === 'door' || sel.kind === 'window') {
    body = `
      <h3>${sel.kind === 'door' ? 'Door' : 'Window'}</h3>
      <label class="field"><span>Opening width (ft)</span><input id="propW" type="number" step="0.25" min="1" max="20" value="${sel.w}" /></label>
      <p class="muted small">Common sizes: door 3' (room), 2'6" (bath), 4'–5' (main). Window 4'–6'.</p>
      <p class="muted small">Drag it along a wall to move it. It snaps onto the nearest wall.</p>`;
  } else if (sel.kind === 'wall') {
    const len = Math.hypot(sel.x2 - sel.x1, sel.y2 - sel.y1);
    body = `
      <h3>Wall</h3>
      <p>Length: <b>${fmtFt(len)}</b></p>
      <label class="field"><span>Thickness</span><select id="propT">
        ${[[0.375, '4.5" (half brick)'], [0.75, '9" (full brick)'], [1.125, '13.5" (outer wall)']].map(([v, l]) => `<option value="${v}" ${Math.abs(sel.t - v) < 0.01 ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>`;
  } else if (sel.kind === 'label') {
    body = `
      <h3>Text label</h3>
      <label class="field"><span>Text</span><input id="propText" type="text" maxlength="60" value="${esc(sel.text)}" /></label>
      <label class="field"><span>Size</span><input id="propSize" type="range" min="8" max="40" value="${sel.size}" /></label>`;
  } else if (sel.kind === 'dim') {
    body = `<h3>Dimension</h3><p>Length: <b>${fmtFt(Math.hypot(sel.x2 - sel.x1, sel.y2 - sel.y1))}</b></p>
      <p class="muted small">Drag the end handles to measure something else.</p>`;
  }
  el.innerHTML = body + common;

  // bind fields
  const areaEl = $('#propArea');
  const showArea = () => { if (areaEl) areaEl.textContent = `Area: ${fmtNum(sel.w * sel.h)} sq ft · ${fmtNum(sel.w * sel.h * 0.0929, 1)} m²`; };
  showArea();
  const f = (id) => el.querySelector(id);
  if (f('#propName')) bind(f('#propName'), (i) => { sel.name = i.value; });
  if (f('#propType')) bind(f('#propType'), (i) => {
    const oldLabel = ROOM_TYPES[sel.type]?.label;
    sel.type = i.value;
    if (/^Room \d+$/.test(sel.name) || sel.name === oldLabel) { sel.name = ROOM_TYPES[sel.type].label; f('#propName').value = sel.name; }
  });
  if (f('#propW')) bind(f('#propW'), (i) => { const v = num(i, sel.kind === 'room' ? 2 : 0.5); if (v) { sel.w = v; showArea(); } });
  if (f('#propH')) bind(f('#propH'), (i) => { const v = num(i, sel.kind === 'room' ? 2 : 0.5); if (v) { sel.h = v; showArea(); } });
  if (f('#propX')) bind(f('#propX'), (i) => { const v = parseFloat(i.value); if (isFinite(v)) sel.x = round2(v); });
  if (f('#propY')) bind(f('#propY'), (i) => { const v = parseFloat(i.value); if (isFinite(v)) sel.y = round2(v); });
  if (f('#propT')) bind(f('#propT'), (i) => { sel.t = +i.value; });
  if (f('#propText')) bind(f('#propText'), (i) => { sel.text = i.value || ' '; });
  if (f('#propSize')) bind(f('#propSize'), (i) => { sel.size = +i.value; });

  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    ({ dup: duplicateSel, rot: rotateSel, flip: flipSel, del: deleteSel, front: () => reorder(true), back: () => reorder(false) })[b.dataset.act]();
  }));
}

function renderPlanSettings(el) {
  const area = plan.plot.w * plan.plot.h;
  el.innerHTML = `
    <h3>Plot & settings</h3>
    <p class="muted small">Nothing selected. Click something on the plan to edit it, or change the plot here.</p>
    <div class="row2">
      <label class="field"><span>Plot width (ft)</span><input id="plotW" type="number" min="10" max="300" step="0.5" value="${plan.plot.w}" /></label>
      <label class="field"><span>Plot depth (ft)</span><input id="plotH" type="number" min="10" max="300" step="0.5" value="${plan.plot.h}" /></label>
    </div>
    <p class="muted" id="plotArea">${fmtNum(area)} sq ft · ${fmtMarla(area, plan.marla)}</p>
    <label class="field"><span>Marla size</span><select id="marlaSize">
      <option value="225" ${plan.marla === 225 ? 'selected' : ''}>225 sq ft (most housing societies)</option>
      <option value="272.25" ${plan.marla === 272.25 ? 'selected' : ''}>272.25 sq ft (traditional / revenue)</option>
      <option value="250" ${plan.marla === 250 ? 'selected' : ''}>250 sq ft</option>
    </select></label>

    <h4>Quick add room</h4>
    <div class="row2">
      <label class="field"><span>Type</span><select id="qaType">${Object.entries(ROOM_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
      <label class="field"><span>Name</span><input id="qaName" type="text" maxlength="40" placeholder="Bedroom" /></label>
    </div>
    <div class="row2">
      <label class="field"><span>Width (ft)</span><input id="qaW" type="number" min="2" step="0.5" value="12" /></label>
      <label class="field"><span>Length (ft)</span><input id="qaH" type="number" min="2" step="0.5" value="14" /></label>
    </div>
    <button class="btn primary" id="qaAdd">➕ Add room</button>

    <h4>Editor</h4>
    <label class="field"><span>Snap to</span><select id="snapStep">
      ${[[0, 'Off'], [0.25, '3 inches'], [0.5, '6 inches'], [1, '1 foot']].map(([v, l]) => `<option value="${v}" ${prefs.snap === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select></label>
    <label class="check"><input type="checkbox" id="optGrid" ${prefs.grid ? 'checked' : ''} /> Show grid (1 ft / 5 ft)</label>
    <label class="check"><input type="checkbox" id="optGhost" ${prefs.ghost ? 'checked' : ''} /> Show floor below as a guide</label>
  `;
  const f = (id) => el.querySelector(id);
  const updArea = () => { const a = plan.plot.w * plan.plot.h; f('#plotArea').textContent = `${fmtNum(a)} sq ft · ${fmtMarla(a, plan.marla)}`; };
  bind(f('#plotW'), (i) => { const v = num(i, 10); if (v) { plan.plot.w = Math.min(300, v); updArea(); } });
  bind(f('#plotH'), (i) => { const v = num(i, 10); if (v) { plan.plot.h = Math.min(300, v); updArea(); } });
  bind(f('#marlaSize'), (i) => { plan.marla = +i.value; updArea(); });
  f('#qaType').addEventListener('change', () => { f('#qaName').placeholder = ROOM_TYPES[f('#qaType').value].label; });
  f('#qaAdd').addEventListener('click', () => {
    const w = num(f('#qaW'), 2) || 12, h = num(f('#qaH'), 2) || 12;
    const type = f('#qaType').value;
    const c = centerOfView();
    addItem(makeRoom(snapV(c.x - w / 2, 0.5), snapV(c.y - h / 2, 0.5), w, h, f('#qaName').value.trim() || ROOM_TYPES[type].label, type));
    toast('Room added in the middle of the view');
  });
  f('#snapStep').addEventListener('change', (e) => { prefs.snap = +e.target.value; store.savePrefs(prefs); });
  f('#optGrid').addEventListener('change', (e) => { prefs.grid = e.target.checked; store.savePrefs(prefs); draw(); });
  f('#optGhost').addEventListener('change', (e) => { prefs.ghost = e.target.checked; store.savePrefs(prefs); draw(); });
}

/* ==========================================================
   Floors & objects panel
   ========================================================== */
function renderObjects() {
  const el = panels.objects;
  const list = items();
  const groups = [
    ['Rooms', list.filter((i) => i.kind === 'room')],
    ['Doors & windows', list.filter((i) => i.kind === 'door' || i.kind === 'window')],
    ['Furniture', list.filter((i) => i.kind === 'furniture')],
    ['Walls, labels & dimensions', list.filter((i) => ['wall', 'label', 'dim'].includes(i.kind))],
  ];
  el.innerHTML = `
    <h3>Floors</h3>
    <ul class="floor-list">
      ${plan.floors.map((f, i) => `
        <li>
          <button class="obj-btn ${i === floorIndex ? 'active' : ''}" data-floor="${i}" aria-current="${i === floorIndex}">
            <span>${esc(f.name)}</span><small>${fmtNum(floorCovered(f))} sq ft</small>
          </button>
        </li>`).join('')}
    </ul>
    <label class="field"><span>Rename current floor</span><input id="floorName" type="text" maxlength="30" value="${esc(floor().name)}" /></label>
    <div class="btn-row">
      <button class="btn sm" id="addFloor">➕ Add floor</button>
      <button class="btn sm" id="dupFloor" title="Copy this floor's rooms as a starting point">⧉ Duplicate floor</button>
      <button class="btn sm danger" id="delFloor" ${plan.floors.length < 2 ? 'disabled' : ''}>🗑 Delete floor</button>
    </div>
    <h3 style="margin-top:18px">Objects on ${esc(floor().name)}</h3>
    ${list.length ? groups.filter(([, g]) => g.length).map(([title, g]) => `
      <h4>${title} (${g.length})</h4>
      <ul class="obj-list">
        ${g.map((it) => `<li><button class="obj-btn ${it.id === selectedId ? 'active' : ''}" data-id="${it.id}">
          <span>${esc(itemName(it, FURNITURE))}</span>
          <small>${it.kind === 'room' ? `${fmtFt(it.w)} × ${fmtFt(it.h)}` : it.kind === 'door' || it.kind === 'window' ? fmtFt(it.w) : ''}</small>
        </button></li>`).join('')}
      </ul>`).join('') : '<div class="empty">This floor is empty.<br>Draw rooms with the ⬛ tool or use 📐 Templates.</div>'}
  `;
  el.querySelectorAll('[data-floor]').forEach((b) => b.addEventListener('click', () => switchFloor(+b.dataset.floor)));
  el.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => {
    select(b.dataset.id);
    showTab('props');
  }));
  bind(el.querySelector('#floorName'), (i) => { floor().name = i.value || 'Floor'; renderFloorChips(); });
  el.querySelector('#addFloor').addEventListener('click', () => {
    mutate(() => {
      const names = ['Ground floor', 'First floor', 'Second floor', 'Third floor', 'Roof / Mumty'];
      plan.floors.push(createFloor(names[plan.floors.length] || `Floor ${plan.floors.length + 1}`));
      floorIndex = plan.floors.length - 1;
      selectedId = null;
    });
    toast('New floor added. The floor below shows as a dashed guide.');
  });
  el.querySelector('#dupFloor').addEventListener('click', () => {
    mutate(() => {
      const src = floor();
      const copy = createFloor(`${src.name} copy`, src.items.map((i) => ({ ...clone(i), id: uid() })));
      plan.floors.splice(floorIndex + 1, 0, copy);
      floorIndex += 1;
      selectedId = null;
    });
  });
  el.querySelector('#delFloor').addEventListener('click', () => {
    if (plan.floors.length < 2) return;
    if (!confirm(`Delete "${floor().name}" and everything on it? You can undo this.`)) return;
    mutate(() => {
      plan.floors.splice(floorIndex, 1);
      floorIndex = Math.max(0, floorIndex - 1);
      selectedId = null;
    });
  });
}

function switchFloor(i) {
  if (i === floorIndex) return;
  floorIndex = i;
  selectedId = null;
  hoverId = null;
  renderProps();
  renderObjects();
  renderFloorChips();
  updateStatus();
  draw();
}

function renderFloorChips() {
  const el = $('#floorChips');
  el.innerHTML = plan.floors.map((f, i) =>
    `<button class="chip" role="tab" aria-selected="${i === floorIndex}" data-i="${i}">${esc(f.name)}</button>`).join('') +
    `<button class="chip" id="chipAdd" title="Add floor" aria-label="Add floor">＋</button>`;
  el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => switchFloor(+b.dataset.i)));
  el.querySelector('#chipAdd').addEventListener('click', () => panels.objects.querySelector('#addFloor')?.click());
}

function renderEstimateTab() {
  renderEstimate(panels.estimate, plan, (rates) => mutate(() => { plan.rates = rates; }));
}

/* ==========================================================
   Furniture library
   ========================================================== */
function buildLibrary() {
  const grid = $('#libGrid');
  const byCat = {};
  for (const [key, def] of Object.entries(FURNITURE)) (byCat[def.cat] ||= []).push([key, def]);
  grid.innerHTML = Object.entries(byCat).map(([cat, list]) => `
    <p class="lib-cat" data-cat>${cat}</p>
    ${list.map(([key, def]) => `<button class="lib-item" data-type="${key}" data-label="${def.label.toLowerCase()} ${cat.toLowerCase()}" title="Add ${def.label} (${fmtFt(def.w)} × ${fmtFt(def.h)})">
      <canvas aria-hidden="true"></canvas><span>${def.label}</span></button>`).join('')}`).join('');
  grid.querySelectorAll('.lib-item').forEach((b) => {
    requestAnimationFrame(() => drawFurnitureIcon(b.querySelector('canvas'), b.dataset.type));
    b.addEventListener('click', () => {
      const def = FURNITURE[b.dataset.type];
      const c = centerOfView();
      addItem(makeFurniture(b.dataset.type, c.x, c.y, def.w, def.h, 0));
      setTool('select');
      toast(`${def.label} added: drag it into place`);
      if (window.matchMedia('(max-width: 820px)').matches) openSheet(false);
    });
  });
  $('#libSearch').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    grid.querySelectorAll('.lib-item').forEach((b) => { b.hidden = q && !b.dataset.label.includes(q); });
    grid.querySelectorAll('[data-cat]').forEach((h) => {
      let n = h.nextElementSibling, any = false;
      while (n && !n.matches('[data-cat]')) { if (!n.hidden) any = true; n = n.nextElementSibling; }
      h.hidden = !any;
    });
  });
}

/* ==========================================================
   Status bar
   ========================================================== */
function updateStatus(p) {
  const covered = floorCovered(floor());
  const area = plan.plot.w * plan.plot.h;
  $('#status').innerHTML = `
    ${p ? `<span>📍 ${fmtFt(Math.max(0, p.x))}, ${fmtFt(Math.max(0, p.y))}</span>` : ''}
    <span>Plot ${fmtFt(plan.plot.w)} × ${fmtFt(plan.plot.h)} (${fmtMarla(area, plan.marla)})</span>
    <span>${esc(floor().name)}: ${fmtNum(covered)} sq ft covered</span>`;
}

/* ==========================================================
   Dialogs: new plan, templates, saved plans
   ========================================================== */
const dlgNew = $('#dlgNew');
function openNewDialog() {
  const box = $('#plotPresets');
  box.innerHTML = PLOT_PRESETS.map((p) => `<button type="button" class="preset" data-w="${p.w}" data-h="${p.h}"><b>${p.name}</b><small>${p.w} × ${p.h} ft</small></button>`).join('');
  const W = $('#newW'), H = $('#newH');
  const upd = () => {
    const a = (+W.value || 0) * (+H.value || 0);
    $('#newArea').textContent = `${fmtNum(a)} sq ft · ${fmtMarla(a, 225)} (225 sq ft marla)`;
    box.querySelectorAll('.preset').forEach((b) => b.classList.toggle('active', +b.dataset.w === +W.value && +b.dataset.h === +H.value));
  };
  box.querySelectorAll('.preset').forEach((b) => b.addEventListener('click', () => { W.value = b.dataset.w; H.value = b.dataset.h; upd(); }));
  W.oninput = H.oninput = upd;
  upd();
  dlgNew.showModal();
}
dlgNew.addEventListener('close', () => {
  if (dlgNew.returnValue !== 'ok') return;
  const w = Math.min(300, Math.max(10, +$('#newW').value || 25));
  const h = Math.min(300, Math.max(10, +$('#newH').value || 45));
  const stashed = stashCurrent();
  const rates = plan?.rates;
  const p = createPlan({ name: `${fmtMarla(w * h)} plan`, w, h });
  if (rates) p.rates = { ...rates };
  loadPlan(p);
  toast(stashed ? 'New plan created · previous plan kept in My plans' : 'New plan created');
});

function openTemplates() {
  const grid = $('#tplGrid');
  grid.innerHTML = TEMPLATES.map((t) => `<button type="button" class="tpl-card" data-id="${t.id}"><canvas aria-hidden="true"></canvas><b>${t.name}</b><small>${t.desc}</small></button>`).join('');
  $('#dlgTemplates').showModal();
  grid.querySelectorAll('.tpl-card').forEach((card) => {
    const t = TEMPLATES.find((x) => x.id === card.dataset.id);
    const c = card.querySelector('canvas');
    const w = c.clientWidth || 180, h = c.clientHeight || 170;
    const img = renderToCanvas(t.build(), 0, { maxW: w * 2, maxH: h * 2 });
    c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    c.style.objectFit = 'contain';
    card.addEventListener('click', () => {
      const stashed = stashCurrent();
      loadPlan(t.build());
      $('#dlgTemplates').close();
      toast(`${t.name} loaded${stashed ? ' · previous plan kept in My plans' : ''}`);
    });
  });
}

function openMyPlans() {
  const list = store.listPlans();
  const box = $('#plansList');
  box.innerHTML = list.length ? list.map((p) => {
    const covered = p.floors.reduce((s, f) => s + floorCovered(f), 0);
    return `<div class="plan-row">
      <div class="info"><b>${esc(p.name)}</b><small class="muted">${fmtFt(p.plot.w)} × ${fmtFt(p.plot.h)} · ${p.floors.length} floor${p.floors.length > 1 ? 's' : ''} · ${fmtNum(covered)} sq ft · ${new Date(p.updated).toLocaleString()}</small></div>
      <button type="button" class="btn sm" data-open="${p.id}">Open</button>
      <button type="button" class="btn sm danger" data-del="${p.id}" aria-label="Delete ${esc(p.name)}">🗑</button>
    </div>`;
  }).join('') : '<div class="empty">No saved plans yet. Press 💾 Save to keep the current plan here.</div>';
  box.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
    const p = list.find((x) => x.id === b.dataset.open);
    if (plan.id !== p.id) stashCurrent();
    loadPlan(clone(p));
    $('#dlgPlans').close();
    toast(`Opened “${p.name}”`);
  }));
  box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    const p = list.find((x) => x.id === b.dataset.del);
    if (!confirm(`Delete saved plan “${p.name}”? This cannot be undone.`)) return;
    store.deletePlan(p.id);
    openMyPlans();
  }));
  if (!$('#dlgPlans').open) $('#dlgPlans').showModal();
}

function savePlanNow() {
  plan.name = $('#planName').value.trim() || 'Untitled plan';
  plan.updated = Date.now();
  if (store.savePlan(plan)) toast(`💾 Saved “${plan.name}” to My plans`);
  else toast('⚠️ Could not save: browser storage is full or disabled');
  store.saveCurrent(plan);
}

/* ==========================================================
   Export: PNG, print sheet, JSON
   ========================================================== */
function slug(s) { return (s || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan'; }

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function floorImages(scale) {
  return plan.floors.map((f, i) => renderToCanvas(plan, i, { scale, title: `${plan.name} · ${f.name}` }));
}

function exportPNG() {
  const imgs = floorImages(20);
  const gap = 20;
  const W = Math.max(...imgs.map((c) => c.width));
  const H = imgs.reduce((s, c) => s + c.height, 0) + gap * (imgs.length - 1) + 40;
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const c = out.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
  let y = 0;
  for (const img of imgs) { c.drawImage(img, (W - img.width) / 2, y); y += img.height + gap; }
  c.fillStyle = '#64748b'; c.font = '14px system-ui, sans-serif'; c.textAlign = 'right';
  c.fillText('Made with Naksha · m-taimoor12.github.io/house-plan-designer', W - 14, H - 14);
  out.toBlob((b) => b ? download(b, `${slug(plan.name)}.png`) : toast('Could not create the image'), 'image/png');
}

function exportPrint() {
  const imgs = floorImages(24);
  const area = plan.plot.w * plan.plot.h;
  $('#printSheet').innerHTML = `
    ${imgs.map((img, i) => `
      <section class="${i ? 'page-break' : ''}">
        ${i === 0 ? `<h1>🏠 ${esc(plan.name)}</h1><p class="meta">Plot ${fmtFt(plan.plot.w)} × ${fmtFt(plan.plot.h)} · ${fmtNum(area)} sq ft · ${fmtMarla(area, plan.marla)} · printed ${new Date().toLocaleDateString()}</p>` : ''}
        <img src="${img.toDataURL('image/png')}" alt="${esc(plan.floors[i].name)} plan" />
      </section>`).join('')}
    <section class="page-break">
      <h1>Areas, rooms & estimate</h1>
      ${estimateTablesHTML(plan)}
      <p class="foot">Concept layout made with Naksha. Not a structural drawing; get it checked by an architect and approved by your housing authority before construction. Costs are rough estimates.</p>
    </section>`;
  setTimeout(() => window.print(), 50);
}

function exportJSON() {
  plan.name = $('#planName').value.trim() || plan.name;
  download(new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }), `${slug(plan.name)}.naksha.json`);
}

$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const p = JSON.parse(await file.text());
    if (!store.isValidPlan(p)) throw new Error('bad shape');
    p.id ||= uid();
    p.rates ||= createPlan().rates;
    p.marla ||= 225;
    p.name ||= file.name.replace(/\.json$/i, '');
    stashCurrent();
    loadPlan(p);
    toast(`Imported “${p.name}”`);
  } catch {
    toast('⚠️ That file is not a valid Naksha plan');
  }
});

/* ==========================================================
   Top bar wiring
   ========================================================== */
$('#btnNew').addEventListener('click', openNewDialog);
$('#btnTemplates').addEventListener('click', openTemplates);
$('#btnMyPlans').addEventListener('click', openMyPlans);
$('#btnSave').addEventListener('click', savePlanNow);
$('#btnHelp').addEventListener('click', () => $('#dlgHelp').showModal());
$('#btnUndo').addEventListener('click', undo);
$('#btnRedo').addEventListener('click', redo);
$('#zoomIn').addEventListener('click', () => zoomAt(1.25));
$('#zoomOut').addEventListener('click', () => zoomAt(1 / 1.25));
$('#zoomFit').addEventListener('click', fitView);
document.querySelectorAll('.tool[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));

{
  let before = null;
  const nameInput = $('#planName');
  nameInput.addEventListener('focus', () => { before = snapshot(); });
  nameInput.addEventListener('change', () => {
    plan.name = nameInput.value.trim() || 'Untitled plan';
    nameInput.value = plan.name;
    if (before && snapshot() !== before) pushUndo(before);
    changed({ props: false });
  });
}

const exportBtn = $('#btnExport'), exportMenu = $('#exportMenu');
function toggleMenu(open) {
  exportMenu.hidden = !open;
  exportBtn.setAttribute('aria-expanded', open);
  if (open) exportMenu.querySelector('button').focus();
}
exportBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(exportMenu.hidden); });
document.addEventListener('click', (e) => { if (!exportMenu.hidden && !exportMenu.contains(e.target)) toggleMenu(false); });
exportMenu.addEventListener('keydown', (e) => {
  const btns = [...exportMenu.querySelectorAll('button')];
  const i = btns.indexOf(document.activeElement);
  if (e.key === 'Escape') { toggleMenu(false); exportBtn.focus(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); btns[(i + 1) % btns.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length].focus(); }
});
exportMenu.querySelectorAll('[data-export]').forEach((b) => b.addEventListener('click', () => {
  toggleMenu(false);
  ({ png: exportPNG, print: exportPrint, json: exportJSON, import: () => $('#importFile').click() })[b.dataset.export]();
}));

/* Theme */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#btnTheme').textContent = t === 'dark' ? '☀️' : '🌙';
  $('#btnTheme').setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  draw();
}
$('#btnTheme').addEventListener('click', () => {
  prefs.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  store.savePrefs(prefs);
  applyTheme(prefs.theme);
});

/* ==========================================================
   Boot
   ========================================================== */
function boot() {
  applyTheme(prefs.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const saved = store.loadCurrent();
  plan = store.isValidPlan(saved) ? saved : TEMPLATES[1].build();
  plan.rates ||= createPlan().rates;
  $('#planName').value = plan.name;
  buildLibrary();
  resizeCanvas();
  new ResizeObserver(() => { resizeCanvas(); }).observe(stage);
  fitView();
  setTool('select');
  updateUndoButtons();
  changed({ props: true });
  if (!saved) toast('👋 Welcome! A 5 marla template is loaded. Try 📐 Templates or draw your own.');
}
boot();
