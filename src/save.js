// localStorage persistence. Pure helpers (sanitize/merge) are testable in node.
import { DIFFS } from './config.js';
export const SAVE_KEY = 'cap.save.v1';
export const GHOST_PREFIX = 'cap.ghost.v3.';
// Old ghost formats (v1.0 v1 keys, v1.1 v2 keys) are dropped at boot.
export const OLD_GHOST = /^cap\.ghost\.v[12]\./;
export function purgeOldGhosts(storage = globalThis.localStorage) {
  try {
    const keys = []; for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (OLD_GHOST.test(k)) keys.push(k); }
    for (const k of keys) storage.removeItem(k);
    return keys.length;
  } catch { return 0; }
}
export const LEVEL_COUNT = 5;

export function defaultSave() {
  return { unlocked: 1, diff: 'normal', duo: false, lang: 'fr', muted: false, quality: 'auto', autoTier: 0, levels: {} };
}

export function sanitize(raw) {
  const d = defaultSave();
  if (!raw || typeof raw !== 'object') return d;
  d.unlocked = Math.min(LEVEL_COUNT, Math.max(1, raw.unlocked | 0 || 1));
  if (DIFFS.includes(raw.diff)) d.diff = raw.diff;
  d.duo = !!raw.duo;
  if (raw.lang === 'en' || raw.lang === 'fr') d.lang = raw.lang;
  d.muted = !!raw.muted;
  if (['auto', 'high', 'light'].includes(raw.quality)) d.quality = raw.quality;
  d.autoTier = Math.min(2, Math.max(0, raw.autoTier | 0));
  if (raw.levels && typeof raw.levels === 'object') {
    for (let i = 1; i <= LEVEL_COUNT; i++) {
      const L = raw.levels[i];
      if (!L || typeof L !== 'object') continue;
      const out = { stars: Math.min(3, Math.max(0, L.stars | 0)), best: {} };
      for (const k of DIFFS) {
        const v = L.best && L.best[k];
        if (typeof v === 'number' && isFinite(v) && v > 0) out.best[k] = v;
      }
      d.levels[i] = out;
    }
  }
  return d;
}

/** Record a finished run. Returns {save, newBest}. Never lowers stars or unlocks. */
export function recordRun(save, level, diff, time, stars) {
  const s = sanitize(save);
  const L = s.levels[level] || { stars: 0, best: {} };
  const prev = L.best[diff];
  const newBest = prev == null || time < prev;
  if (newBest) L.best[diff] = time;
  L.stars = Math.max(L.stars, stars);
  s.levels[level] = L;
  s.unlocked = Math.min(LEVEL_COUNT, Math.max(s.unlocked, level + 1));
  return { save: s, newBest, prev };
}

export function loadSave(storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage.getItem(SAVE_KEY) || 'null')); } catch { return defaultSave(); }
}
export function writeSave(save, storage = globalThis.localStorage) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch { return false; }
}
export function loadGhost(level, diff, storage = globalThis.localStorage) {
  try { return storage.getItem(GHOST_PREFIX + level + '.' + diff); } catch { return null; }
}
export function writeGhost(level, diff, data, storage = globalThis.localStorage) {
  try { storage.setItem(GHOST_PREFIX + level + '.' + diff, data); return true; } catch { return false; }
}
