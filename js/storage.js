/* ==========================================================
   storage.js – localStorage persistence (autosave + saved plans)
   ========================================================== */
const KEY_CURRENT = 'naksha.current';
const KEY_PLANS = 'naksha.plans';
const KEY_PREFS = 'naksha.prefs';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // quota exceeded or storage disabled
  }
}

export const loadCurrent = () => read(KEY_CURRENT, null);
export const saveCurrent = (plan) => write(KEY_CURRENT, plan);

export const loadPrefs = () => read(KEY_PREFS, {});
export const savePrefs = (p) => write(KEY_PREFS, p);

/** Saved plans are stored as { [id]: plan }. */
export function listPlans() {
  const all = read(KEY_PLANS, {});
  return Object.values(all).sort((a, b) => b.updated - a.updated);
}
export function savePlan(plan) {
  const all = read(KEY_PLANS, {});
  all[plan.id] = plan;
  return write(KEY_PLANS, all);
}
export function deletePlan(id) {
  const all = read(KEY_PLANS, {});
  delete all[id];
  write(KEY_PLANS, all);
}

/** Basic shape check for imported JSON. */
export function isValidPlan(p) {
  return p && typeof p === 'object' && p.plot && Array.isArray(p.floors) && p.floors.length > 0 &&
    p.floors.every((f) => Array.isArray(f.items));
}
