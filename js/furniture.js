/* ==========================================================
   furniture.js – vector furniture symbols drawn on canvas.
   Each draw(ctx, w, h, px) works in local FEET coordinates,
   centred on (0,0). `px` = size of one screen pixel in feet,
   so strokes stay crisp at any zoom.
   ========================================================== */

const INK = '#334155';
const PAPER = '#ffffff';

/* Small drawing helpers */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}
function box(ctx, x, y, w, h, px, r = 0, fill = PAPER) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.4 * px; ctx.strokeStyle = INK; ctx.stroke();
}
function line(ctx, x1, y1, x2, y2, px, wdt = 1) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.lineWidth = wdt * px; ctx.strokeStyle = INK; ctx.stroke();
}
function circle(ctx, x, y, r, px, fill = PAPER) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.2 * px; ctx.strokeStyle = INK; ctx.stroke();
}
function ellipse(ctx, x, y, rx, ry, px, fill = PAPER) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.2 * px; ctx.strokeStyle = INK; ctx.stroke();
}

/* ---------- Symbol definitions (sizes in feet) ---------- */
export const FURNITURE = {
  /* Bedroom */
  bedDouble: {
    label: 'Double bed', cat: 'Bedroom', w: 6, h: 6.5,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.2);
      box(ctx, -w / 2 + 0.4, -h / 2 + 0.35, w / 2 - 0.6, 1.1, px, 0.3, '#f1f5f9');
      box(ctx, 0.2, -h / 2 + 0.35, w / 2 - 0.6, 1.1, px, 0.3, '#f1f5f9');
      box(ctx, -w / 2, -h / 2 + 2, w, h - 2, px, 0.15, '#e2e8f0');
      line(ctx, -w / 2, -h / 2 + 2.6, w / 2, -h / 2 + 2.6, px);
    },
  },
  bedSingle: {
    label: 'Single bed', cat: 'Bedroom', w: 3.5, h: 6.5,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.2);
      box(ctx, -w / 2 + 0.4, -h / 2 + 0.35, w - 0.8, 1.1, px, 0.3, '#f1f5f9');
      box(ctx, -w / 2, -h / 2 + 2, w, h - 2, px, 0.15, '#e2e8f0');
    },
  },
  charpai: {
    label: 'Charpai', cat: 'Bedroom', w: 3.5, h: 6.5,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.1, '#fde68a');
      ctx.save(); rr(ctx, -w / 2 + 0.3, -h / 2 + 0.3, w - 0.6, h - 0.6, 0); ctx.clip();
      for (let d = -h; d < h; d += 0.45) { line(ctx, -w / 2 + d, -h / 2, -w / 2 + d + h, h / 2, px, 0.7); line(ctx, w / 2 - d, -h / 2, w / 2 - d - h, h / 2, px, 0.7); }
      ctx.restore();
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => circle(ctx, sx * (w / 2 - 0.15), sy * (h / 2 - 0.15), 0.25, px, '#b45309'));
    },
  },
  wardrobe: {
    label: 'Wardrobe', cat: 'Bedroom', w: 6, h: 2,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px);
      for (let i = 1; i < 3; i++) line(ctx, -w / 2 + (w / 3) * i, -h / 2, -w / 2 + (w / 3) * i, h / 2, px);
      line(ctx, -w / 2, h / 2, w / 2, -h / 2, px, 0.6);
    },
  },
  sideTable: {
    label: 'Side table', cat: 'Bedroom', w: 1.5, h: 1.5,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.1); circle(ctx, 0, 0, w * 0.25, px, '#fef9c3'); },
  },
  dresser: {
    label: 'Dressing table', cat: 'Bedroom', w: 4, h: 1.5,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px); ellipse(ctx, 0, -h / 2 + 0.25, w * 0.3, 0.18, px, '#e0f2fe'); },
  },
  cot: {
    label: 'Baby cot', cat: 'Bedroom', w: 2.5, h: 4.5,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.15);
      for (let y = -h / 2 + 0.4; y < h / 2; y += 0.4) line(ctx, -w / 2, y, -w / 2 + 0.2, y, px), line(ctx, w / 2, y, w / 2 - 0.2, y, px);
    },
  },

  /* Living */
  sofa3: {
    label: '3-seat sofa', cat: 'Living', w: 7, h: 3,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.4, '#e2e8f0');
      box(ctx, -w / 2 + 0.6, -h / 2 + 0.8, w - 1.2, h - 0.8, px, 0.2);
      for (let i = 1; i < 3; i++) line(ctx, -w / 2 + 0.6 + ((w - 1.2) / 3) * i, -h / 2 + 0.8, -w / 2 + 0.6 + ((w - 1.2) / 3) * i, h / 2, px);
    },
  },
  sofa1: {
    label: 'Armchair', cat: 'Living', w: 3, h: 3,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.4, '#e2e8f0');
      box(ctx, -w / 2 + 0.5, -h / 2 + 0.8, w - 1, h - 0.8, px, 0.2);
    },
  },
  floorSeating: {
    label: 'Floor seating (gaddi)', cat: 'Living', w: 6, h: 6,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.3, '#fecaca');
      box(ctx, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, px, 0.2, '#fee2e2');
      for (let i = -1; i <= 1; i++) ellipse(ctx, i * (w / 3.2), -h / 2 + 0.35, 0.7, 0.3, px, '#fca5a5');
    },
  },
  coffeeTable: {
    label: 'Coffee table', cat: 'Living', w: 4, h: 2,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.3, '#fef3c7'); },
  },
  tvUnit: {
    label: 'TV unit', cat: 'Living', w: 6, h: 1.5,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px); box(ctx, -w * 0.3, -h / 2 + 0.15, w * 0.6, 0.25, px, 0, '#1e293b'); },
  },
  bookshelf: {
    label: 'Bookshelf', cat: 'Living', w: 4, h: 1.2,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px); for (let x = -w / 2 + 0.3; x < w / 2; x += 0.35) line(ctx, x, -h / 2 + 0.15, x, h / 2 - 0.15, px, 0.6); },
  },
  plant: {
    label: 'Plant', cat: 'Living', w: 1.6, h: 1.6,
    draw(ctx, w, h, px) {
      const r = w / 2;
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        ellipse(ctx, Math.cos(ang) * r * 0.45, Math.sin(ang) * r * 0.45, r * 0.42, r * 0.42, px, '#86efac');
      }
      circle(ctx, 0, 0, r * 0.3, px, '#22c55e');
    },
  },
  prayerMat: {
    label: 'Prayer mat', cat: 'Living', w: 2.2, h: 4,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.05, '#bbf7d0');
      ctx.beginPath(); ctx.moveTo(-w / 2 + 0.35, -h / 2 + 1.3); ctx.lineTo(-w / 2 + 0.35, -h / 2 + 0.9);
      ctx.quadraticCurveTo(0, -h / 2 + 0.1, w / 2 - 0.35, -h / 2 + 0.9); ctx.lineTo(w / 2 - 0.35, -h / 2 + 1.3);
      ctx.lineWidth = px; ctx.strokeStyle = INK; ctx.stroke();
      line(ctx, -w / 2 + 0.2, h / 2 - 0.3, w / 2 - 0.2, h / 2 - 0.3, px, 0.6);
    },
  },
  desk: {
    label: 'Study desk', cat: 'Living', w: 4, h: 2,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px); box(ctx, -0.6, -h / 2 + 0.2, 1.2, 0.5, px, 0.05, '#cbd5e1'); circle(ctx, 0, h / 2 + 0.7, 0.75, px, '#e2e8f0'); },
  },

  /* Dining & kitchen */
  dining6: {
    label: 'Dining table (6)', cat: 'Kitchen & dining', w: 6, h: 3.5,
    draw(ctx, w, h, px) {
      const tw = w - 1.6, th = h - 1.6;
      [-1, 0, 1].forEach((i) => { box(ctx, i * tw / 3 - 0.5, -h / 2, 1, 0.9, px, 0.15); box(ctx, i * tw / 3 - 0.5, h / 2 - 0.9, 1, 0.9, px, 0.15); });
      box(ctx, -tw / 2, -th / 2, tw, th, px, 0.2, '#fef3c7');
    },
  },
  dining4: {
    label: 'Dining table (4)', cat: 'Kitchen & dining', w: 4.5, h: 4.5,
    draw(ctx, w, h, px) {
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([sx, sy]) => box(ctx, sx * (w / 2 - 0.45) - 0.5, sy * (h / 2 - 0.45) - 0.5, 1, 1, px, 0.15));
      circle(ctx, 0, 0, w * 0.3, px, '#fef3c7');
    },
  },
  counter: {
    label: 'Kitchen counter', cat: 'Kitchen & dining', w: 8, h: 2,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0, '#f1f5f9'); line(ctx, -w / 2, h / 2 - 0.25, w / 2, h / 2 - 0.25, px, 0.6); },
  },
  stove: {
    label: 'Stove / hob', cat: 'Kitchen & dining', w: 2.5, h: 2,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0.1, '#e2e8f0');
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { circle(ctx, sx * w * 0.22, sy * h * 0.22, 0.32, px); circle(ctx, sx * w * 0.22, sy * h * 0.22, 0.14, px, '#94a3b8'); });
    },
  },
  kitchenSink: {
    label: 'Kitchen sink', cat: 'Kitchen & dining', w: 3, h: 2,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.1, '#e2e8f0'); box(ctx, -w / 2 + 0.25, -h / 2 + 0.3, w / 2 - 0.4, h - 0.6, px, 0.2); box(ctx, 0.15, -h / 2 + 0.3, w / 2 - 0.4, h - 0.6, px, 0.2); },
  },
  fridge: {
    label: 'Fridge', cat: 'Kitchen & dining', w: 2.5, h: 2.5,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.1, '#f8fafc'); line(ctx, -w / 2, h / 2 - 0.3, w / 2, h / 2 - 0.3, px); ctx.fillStyle = INK; ctx.font = `${0.7}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('REF', 0, -0.1); },
  },
  washer: {
    label: 'Washing machine', cat: 'Kitchen & dining', w: 2.2, h: 2.2,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.1, '#f8fafc'); circle(ctx, 0, 0.1, w * 0.32, px, '#e0f2fe'); },
  },

  /* Bath */
  toilet: {
    label: 'Commode (WC)', cat: 'Bathroom', w: 1.6, h: 2.4,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, 0.6, px, 0.1); ellipse(ctx, 0, 0.35, w * 0.38, h * 0.32, px); },
  },
  squatToilet: {
    label: 'Indian WC', cat: 'Bathroom', w: 2, h: 2.6,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.1, '#f8fafc'); ellipse(ctx, 0, 0, w * 0.22, h * 0.32, px, '#e2e8f0'); box(ctx, -w / 2 + 0.15, h / 2 - 0.7, 0.45, 0.6, px, 0.05); box(ctx, w / 2 - 0.6, h / 2 - 0.7, 0.45, 0.6, px, 0.05); },
  },
  basin: {
    label: 'Wash basin', cat: 'Bathroom', w: 2, h: 1.5,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.1); ellipse(ctx, 0, 0.1, w * 0.32, h * 0.3, px, '#e0f2fe'); },
  },
  shower: {
    label: 'Shower', cat: 'Bathroom', w: 3, h: 3,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0, '#f0f9ff'); line(ctx, -w / 2, -h / 2, w / 2, h / 2, px, 0.6); line(ctx, w / 2, -h / 2, -w / 2, h / 2, px, 0.6); circle(ctx, 0, 0, 0.2, px, '#94a3b8'); },
  },
  bathtub: {
    label: 'Bathtub', cat: 'Bathroom', w: 5, h: 2.5,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0.2); rr(ctx, -w / 2 + 0.25, -h / 2 + 0.25, w - 0.5, h - 0.5, 0.8); ctx.fillStyle = '#e0f2fe'; ctx.fill(); ctx.lineWidth = px; ctx.strokeStyle = INK; ctx.stroke(); },
  },
  geyser: {
    label: 'Geyser', cat: 'Bathroom', w: 1.8, h: 1.8,
    draw(ctx, w, h, px) { circle(ctx, 0, 0, w / 2, px, '#fee2e2'); ctx.fillStyle = INK; ctx.font = `0.6px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GY', 0, 0); },
  },

  /* Outdoor & structure */
  car: {
    label: 'Car', cat: 'Outdoor & structure', w: 6, h: 14,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2 + 0.2, -h / 2, w - 0.4, h, px, 1.2, '#f1f5f9');
      box(ctx, -w / 2 + 0.7, -h / 2 + 3.2, w - 1.4, 2, px, 0.4, '#bfdbfe');
      box(ctx, -w / 2 + 0.7, h / 2 - 3.6, w - 1.4, 1.5, px, 0.4, '#bfdbfe');
      box(ctx, -w / 2 + 0.7, -h / 2 + 5.4, w - 1.4, h - 9.3, px, 0.3, '#e2e8f0');
    },
  },
  motorbike: {
    label: 'Motorbike', cat: 'Outdoor & structure', w: 2.2, h: 6.5,
    draw(ctx, w, h, px) {
      ellipse(ctx, 0, -h / 2 + 1, 0.35, 0.9, px, '#334155'); ellipse(ctx, 0, h / 2 - 1, 0.35, 0.9, px, '#334155');
      box(ctx, -0.45, -h / 2 + 1.6, 0.9, h - 3.2, px, 0.3, '#fecaca'); line(ctx, -w / 2, -h / 2 + 1.7, w / 2, -h / 2 + 1.7, px, 2);
    },
  },
  tree: {
    label: 'Tree', cat: 'Outdoor & structure', w: 6, h: 6,
    draw(ctx, w, h, px) {
      ctx.beginPath();
      for (let a = 0; a <= 16; a++) {
        const ang = (a / 16) * Math.PI * 2, r = (w / 2) * (a % 2 ? 0.82 : 1);
        a ? ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r) : ctx.moveTo(r, 0);
      }
      ctx.closePath(); ctx.fillStyle = '#bbf7d0'; ctx.fill(); ctx.lineWidth = 1.2 * px; ctx.strokeStyle = '#15803d'; ctx.stroke();
      circle(ctx, 0, 0, 0.35, px, '#a16207');
    },
  },
  stairsUp: {
    label: 'Stairs (up)', cat: 'Outdoor & structure', w: 4, h: 12,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 2, w, h, px, 0, '#f8fafc');
      const n = Math.max(3, Math.round(h / 0.85));
      for (let i = 1; i < n; i++) line(ctx, -w / 2, -h / 2 + (h / n) * i, w / 2, -h / 2 + (h / n) * i, px, 0.8);
      line(ctx, 0, h / 2 - 0.4, 0, -h / 2 + 0.6, px, 1.4);
      ctx.beginPath(); ctx.moveTo(-0.4, -h / 2 + 1.2); ctx.lineTo(0, -h / 2 + 0.5); ctx.lineTo(0.4, -h / 2 + 1.2);
      ctx.lineWidth = 1.4 * px; ctx.stroke();
      ctx.fillStyle = INK; ctx.font = `0.7px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('UP', 0.9, h / 2 - 0.8);
    },
  },
  column: {
    label: 'Column / pillar', cat: 'Outdoor & structure', w: 1, h: 1,
    draw(ctx, w, h, px) { box(ctx, -w / 2, -h / 2, w, h, px, 0, '#64748b'); },
  },
  waterTank: {
    label: 'Water tank', cat: 'Outdoor & structure', w: 4, h: 4,
    draw(ctx, w, h, px) { circle(ctx, 0, 0, w / 2, px, '#dbeafe'); circle(ctx, 0, 0, w / 5, px, '#bfdbfe'); },
  },
  gate: {
    label: 'Main gate', cat: 'Outdoor & structure', w: 12, h: 1,
    draw(ctx, w, h, px) {
      box(ctx, -w / 2, -h / 4, w, h / 2, px, 0, '#cbd5e1');
      for (let x = -w / 2 + 0.6; x < w / 2; x += 0.6) line(ctx, x, -h / 4, x, h / 4, px, 0.6);
      line(ctx, 0, -h / 2, 0, h / 2, px, 2);
    },
  },
};

/** Draw a single furniture item (with rotation) in plan space. */
export function drawFurniture(ctx, it, px) {
  const def = FURNITURE[it.type];
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.rotate((it.rot * Math.PI) / 180);
  if (def) def.draw(ctx, it.w, it.h, px);
  else { ctx.strokeStyle = INK; ctx.lineWidth = px; ctx.strokeRect(-it.w / 2, -it.h / 2, it.w, it.h); }
  ctx.restore();
}

/** Render a small preview icon for the library panel. */
export function drawFurnitureIcon(canvas, type) {
  const def = FURNITURE[type];
  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.clientWidth || 64, ch = canvas.clientHeight || 52;
  canvas.width = cw * dpr; canvas.height = ch * dpr;
  const ctx = canvas.getContext('2d');
  const s = Math.min((cw - 8) / def.w, (ch - 8) / def.h);
  ctx.setTransform(dpr * s, 0, 0, dpr * s, (dpr * cw) / 2, (dpr * ch) / 2);
  def.draw(ctx, def.w, def.h, 1 / s);
}
