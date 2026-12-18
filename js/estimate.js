/* ==========================================================
   estimate.js – area summary + rough construction cost (PKR)
   Thumb rules are typical per-sq-ft figures used by Pakistani
   contractors for a brick + RCC house. They are only a guide.
   ========================================================== */
import { ROOM_TYPES, floorCovered, fmtNum, fmtPKR, fmtMarla, fmtFt } from './model.js';

export const FINISHING = {
  economy:  { label: 'Economy (B-class)', rate: 1800 },
  standard: { label: 'Standard (A-class)', rate: 2600 },
  premium:  { label: 'Premium / luxury', rate: 4200 },
};

/** Approximate material quantities per sq ft of covered area. */
const MATERIALS = [
  { key: 'bricks', label: 'Bricks', per: 22, unit: 'nos' },
  { key: 'cement', label: 'Cement', per: 0.42, unit: 'bags' },
  { key: 'steel', label: 'Steel (sariya)', per: 3.6, unit: 'kg' },
  { key: 'sand', label: 'Sand (ravi/chenab)', per: 1.8, unit: 'cft' },
  { key: 'crush', label: 'Crush (bajri)', per: 1.2, unit: 'cft' },
];

export function computeEstimate(plan) {
  const perFloor = plan.floors.map((f) => ({ name: f.name, covered: floorCovered(f) }));
  const covered = perFloor.reduce((s, f) => s + f.covered, 0);
  const plotArea = plan.plot.w * plan.plot.h;
  const ground = perFloor[0]?.covered || 0;
  const grey = covered * (plan.rates.grey || 0);
  const finish = covered * (plan.rates.finishingRate || 0);
  return {
    perFloor, covered, plotArea, ground,
    coverage: plotArea ? (ground / plotArea) * 100 : 0,
    grey, finish, total: grey + finish,
    materials: MATERIALS.map((m) => ({ ...m, qty: covered * m.per })),
  };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Draw the Estimate tab. onRates(newRates) is called on edits. */
export function renderEstimate(el, plan, onRates) {
  const e = computeEstimate(plan);
  const rooms = plan.floors.flatMap((f) => f.items.filter((i) => i.kind === 'room').map((r) => ({ ...r, floor: f.name })));

  el.innerHTML = `
    <h3>Area summary</h3>
    <div class="stat-grid">
      <div class="stat"><b>${fmtMarla(e.plotArea, plan.marla)}</b><span>Plot · ${fmtNum(e.plotArea)} sq ft</span></div>
      <div class="stat"><b>${fmtNum(e.covered)} sq ft</b><span>Total covered area</span></div>
      <div class="stat"><b>${fmtNum(e.coverage, 0)}%</b><span>Ground coverage</span></div>
      <div class="stat"><b>${fmtNum(e.plotArea * 0.092903, 1)} m²</b><span>Plot in square metres</span></div>
    </div>
    ${e.coverage > 85 ? `<p class="muted small">ℹ️ Ground coverage is high (${fmtNum(e.coverage)}%). Many housing societies ask for open space at the front and back, so check your society's bylaws.</p>` : ''}

    <h4>Construction cost (rough)</h4>
    <label class="field"><span>Grey structure rate (Rs / sq ft)</span>
      <input type="number" id="rateGrey" min="0" step="50" value="${plan.rates.grey}" /></label>
    <label class="field"><span>Finishing level</span>
      <select id="rateLevel">
        ${Object.entries(FINISHING).map(([k, v]) => `<option value="${k}" ${plan.rates.finishing === k ? 'selected' : ''}>${v.label}</option>`).join('')}
        <option value="custom" ${plan.rates.finishing === 'custom' ? 'selected' : ''}>Custom rate</option>
      </select></label>
    <label class="field"><span>Finishing rate (Rs / sq ft)</span>
      <input type="number" id="rateFinish" min="0" step="50" value="${plan.rates.finishingRate}" /></label>

    <div class="stat-grid">
      <div class="stat"><b>${fmtPKR(e.grey)}</b><span>Grey structure</span></div>
      <div class="stat"><b>${fmtPKR(e.finish)}</b><span>Finishing</span></div>
      <div class="stat big"><b>${fmtPKR(e.total)}</b><span>Estimated total for ${fmtNum(e.covered)} sq ft covered</span></div>
    </div>
    <p class="muted small">Rates change city to city and month to month. Edit them to match current quotes. Land, boundary wall, approvals and furniture are not included.</p>

    <h4>Covered area by floor</h4>
    ${e.perFloor.length ? `<table class="data"><thead><tr><th>Floor</th><th class="num">Sq ft</th><th class="num">Cost</th></tr></thead><tbody>
      ${e.perFloor.map((f) => `<tr><td>${esc(f.name)}</td><td class="num">${fmtNum(f.covered)}</td><td class="num">${fmtPKR(f.covered * (plan.rates.grey + plan.rates.finishingRate))}</td></tr>`).join('')}
    </tbody></table>` : ''}

    <h4>Material estimate</h4>
    <table class="data"><thead><tr><th>Material</th><th class="num">Approx. qty</th></tr></thead><tbody>
      ${e.materials.map((m) => `<tr><td>${m.label}</td><td class="num">${fmtNum(m.qty)} ${m.unit}</td></tr>`).join('')}
    </tbody></table>
    <p class="muted small">Based on common thumb rules per sq ft of covered area (e.g. about 22 bricks and 0.42 bags of cement).</p>

    <h4>Room schedule</h4>
    ${rooms.length ? `<table class="data"><thead><tr><th>Room</th><th>Size</th><th class="num">Sq ft</th></tr></thead><tbody>
      ${rooms.map((r) => `<tr><td>${esc(r.name)}${plan.floors.length > 1 ? `<br><small class="muted">${esc(r.floor)}</small>` : ''}</td><td>${fmtFt(r.w)} × ${fmtFt(r.h)}</td><td class="num">${fmtNum(r.w * r.h)}${ROOM_TYPES[r.type]?.open ? ' <small class="muted">open</small>' : ''}</td></tr>`).join('')}
    </tbody></table>` : `<div class="empty">No rooms yet. Draw a room with the ⬛ Room tool or start from a template.</div>`}
  `;

  const grey = el.querySelector('#rateGrey');
  const level = el.querySelector('#rateLevel');
  const fin = el.querySelector('#rateFinish');
  grey.addEventListener('change', () => onRates({ ...plan.rates, grey: Math.max(0, +grey.value || 0) }));
  level.addEventListener('change', () => {
    const lv = level.value;
    onRates({ ...plan.rates, finishing: lv, finishingRate: FINISHING[lv]?.rate ?? plan.rates.finishingRate });
  });
  fin.addEventListener('change', () => onRates({ ...plan.rates, finishing: 'custom', finishingRate: Math.max(0, +fin.value || 0) }));
}

/** Plain HTML tables for the print sheet. */
export function estimateTablesHTML(plan) {
  const e = computeEstimate(plan);
  const rooms = plan.floors.flatMap((f) => f.items.filter((i) => i.kind === 'room').map((r) => ({ ...r, floor: f.name })));
  return `
    <table><tbody>
      <tr><th>Plot</th><td>${fmtFt(plan.plot.w)} × ${fmtFt(plan.plot.h)} · ${fmtNum(e.plotArea)} sq ft · ${fmtMarla(e.plotArea, plan.marla)}</td></tr>
      <tr><th>Covered area</th><td>${fmtNum(e.covered)} sq ft (${e.perFloor.map((f) => `${esc(f.name)}: ${fmtNum(f.covered)}`).join(', ')})</td></tr>
      <tr><th>Ground coverage</th><td>${fmtNum(e.coverage)}%</td></tr>
      <tr><th>Estimated cost</th><td>${fmtPKR(e.total)} (grey ${fmtPKR(e.grey)} @ Rs ${fmtNum(plan.rates.grey)}/sq ft + finishing ${fmtPKR(e.finish)} @ Rs ${fmtNum(plan.rates.finishingRate)}/sq ft)</td></tr>
    </tbody></table>
    <table><thead><tr><th>Room</th><th>Floor</th><th>Size</th><th>Area (sq ft)</th></tr></thead><tbody>
      ${rooms.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.floor)}</td><td>${fmtFt(r.w)} × ${fmtFt(r.h)}</td><td class="num">${fmtNum(r.w * r.h)}</td></tr>`).join('')}
    </tbody></table>
    <table><thead><tr><th>Material</th><th>Approx. quantity</th></tr></thead><tbody>
      ${e.materials.map((m) => `<tr><td>${m.label}</td><td>${fmtNum(m.qty)} ${m.unit}</td></tr>`).join('')}
    </tbody></table>`;
}

export { esc };
