/* ==========================================================
   model.js – plan data structure, room types and unit helpers
   All geometry is stored in FEET. Origin = back-left corner of
   the plot, x grows right, y grows towards the road (front).
   ========================================================== */

export const WALL_T = 0.75; // 9 inch brick wall, in feet

/** Room types: fill colour and whether they count as covered area. */
export const ROOM_TYPES = {
  bedroom:  { label: 'Bedroom',          fill: '#dbeafe' },
  lounge:   { label: 'Lounge / TV',      fill: '#fef3c7' },
  drawing:  { label: 'Drawing room',     fill: '#fde68a' },
  dining:   { label: 'Dining',           fill: '#ffedd5' },
  kitchen:  { label: 'Kitchen',          fill: '#fee2e2' },
  bath:     { label: 'Bathroom',         fill: '#cffafe' },
  dress:    { label: 'Dressing',         fill: '#fae8ff' },
  store:    { label: 'Store',            fill: '#e5e7eb' },
  stairs:   { label: 'Stairs',           fill: '#ede9fe' },
  passage:  { label: 'Passage',          fill: '#f5f5f4' },
  laundry:  { label: 'Laundry',          fill: '#e0f2fe' },
  servant:  { label: 'Servant quarter',  fill: '#f3e8d5' },
  office:   { label: 'Office / study',   fill: '#e0e7ff' },
  shop:     { label: 'Shop',             fill: '#fce7f3' },
  porch:    { label: 'Car porch',        fill: '#e7e5e4' },
  lawn:     { label: 'Lawn',             fill: '#bbf7d0', open: true },
  courtyard:{ label: 'Courtyard / open', fill: '#ecfccb', open: true },
  terrace:  { label: 'Terrace',          fill: '#f1f5f9', open: true },
};

/** Common Pakistani plot sizes (width × depth in feet). */
export const PLOT_PRESETS = [
  { name: '3 Marla',  w: 20, h: 34 },
  { name: '5 Marla',  w: 25, h: 45 },
  { name: '7 Marla',  w: 35, h: 45 },
  { name: '10 Marla', w: 35, h: 65 },
  { name: '1 Kanal',  w: 50, h: 90 },
  { name: '2 Kanal',  w: 75, h: 120 },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

export function createFloor(name = 'Ground floor', items = []) {
  return { id: uid(), name, items };
}

/** A fresh, empty plan. */
export function createPlan({ name = 'Untitled plan', w = 25, h = 45 } = {}) {
  return {
    version: 1,
    id: uid(),
    name,
    plot: { w, h },
    marla: 225,          // sq ft per marla (225 in most housing societies, 272.25 traditional)
    floors: [createFloor('Ground floor')],
    rates: { grey: 3200, finishing: 'standard', finishingRate: 2600 },
    updated: Date.now(),
  };
}

/** Deep clone via JSON (plans are plain data). */
export const clone = (o) => JSON.parse(JSON.stringify(o));

/* ---------- Item factories ---------- */
export const makeRoom = (x, y, w, h, name = 'Room', type = 'bedroom') =>
  ({ id: uid(), kind: 'room', name, type, x, y, w, h });
export const makeWall = (x1, y1, x2, y2, t = WALL_T) =>
  ({ id: uid(), kind: 'wall', x1, y1, x2, y2, t });
export const makeDoor = (x, y, rot = 0, w = 3, flip = false) =>
  ({ id: uid(), kind: 'door', x, y, w, rot, flip });
export const makeWindow = (x, y, rot = 0, w = 4) =>
  ({ id: uid(), kind: 'window', x, y, w, rot });
export const makeFurniture = (type, x, y, w, h, rot = 0) =>
  ({ id: uid(), kind: 'furniture', type, x, y, w, h, rot });
export const makeLabel = (x, y, text = 'Label', size = 14) =>
  ({ id: uid(), kind: 'label', x, y, text, size });
export const makeDim = (x1, y1, x2, y2) =>
  ({ id: uid(), kind: 'dim', x1, y1, x2, y2 });

/* ---------- Units & formatting ---------- */

/** 12.5 -> 12'6"  */
export function fmtFt(v) {
  const neg = v < 0;
  v = Math.abs(v);
  let ft = Math.floor(v + 1e-9);
  let inch = Math.round((v - ft) * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return (neg ? '-' : '') + (inch ? `${ft}'${inch}"` : `${ft}'`);
}

export const fmtNum = (n, d = 0) =>
  Number(n).toLocaleString('en-PK', { maximumFractionDigits: d, minimumFractionDigits: d });

/** Plot area as marla/kanal text. */
export function fmtMarla(sqft, marla = 225) {
  const m = sqft / marla;
  if (m >= 20) {
    const k = m / 20;
    return `${fmtNum(k, k % 1 ? 2 : 0)} kanal`;
  }
  return `${fmtNum(m, m % 1 ? 1 : 0)} marla`;
}

/** PKR in lakh / crore, the way prices are discussed in Pakistan. */
export function fmtPKR(n) {
  if (!isFinite(n)) return '—';
  if (n >= 1e7) return `Rs ${fmtNum(n / 1e7, 2)} crore`;
  if (n >= 1e5) return `Rs ${fmtNum(n / 1e5, 2)} lakh`;
  return `Rs ${fmtNum(n)}`;
}

/** Bounding box of an item in plan coordinates. */
export function itemBounds(it) {
  switch (it.kind) {
    case 'room':
      return { x: it.x, y: it.y, w: it.w, h: it.h };
    case 'furniture': {
      const sw = it.rot % 180 ? it.h : it.w;
      const sh = it.rot % 180 ? it.w : it.h;
      return { x: it.x - sw / 2, y: it.y - sh / 2, w: sw, h: sh };
    }
    case 'door':
    case 'window': {
      const horiz = it.rot % 180 === 0;
      const len = it.w, th = it.kind === 'door' ? it.w : 1;
      return horiz
        ? { x: it.x - len / 2, y: it.y - th, w: len, h: th * 2 }
        : { x: it.x - th, y: it.y - len / 2, w: th * 2, h: len };
    }
    case 'wall':
    case 'dim':
      return {
        x: Math.min(it.x1, it.x2), y: Math.min(it.y1, it.y2),
        w: Math.abs(it.x2 - it.x1), h: Math.abs(it.y2 - it.y1),
      };
    case 'label':
      return { x: it.x - 2, y: it.y - 0.7, w: 4, h: 1.4 };
    default:
      return { x: 0, y: 0, w: 0, h: 0 };
  }
}

/** Covered area of a floor in sq ft (rooms not marked open). */
export function floorCovered(floor) {
  return floor.items
    .filter((it) => it.kind === 'room' && !ROOM_TYPES[it.type]?.open)
    .reduce((s, r) => s + r.w * r.h, 0);
}

/** Short human name for an item (used in lists). */
export function itemName(it, furnitureDefs = {}) {
  switch (it.kind) {
    case 'room': return it.name || ROOM_TYPES[it.type]?.label || 'Room';
    case 'furniture': return furnitureDefs[it.type]?.label || it.type;
    case 'door': return 'Door';
    case 'window': return 'Window';
    case 'wall': return 'Wall';
    case 'label': return `“${it.text}”`;
    case 'dim': return 'Dimension';
    default: return it.kind;
  }
}
