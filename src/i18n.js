import en from './strings/en.js';
import fr from './strings/fr.js';
const TABLES = { en, fr };
let lang = 'fr';
export function setLang(l) { lang = TABLES[l] ? l : 'fr'; document.documentElement.lang = lang === 'fr' ? 'fr-CA' : 'en'; }
export function getLang() { return lang; }
export function t(key, vars) {
  let s = TABLES[lang][key] ?? TABLES.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, String(vars[k]));
  return s;
}
export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '–';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  const txt = `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
  return lang === 'fr' ? txt.replace('.', ',') : txt;
}
export function fmtNum(n) { return lang === 'fr' ? String(n).replace('.', ',') : String(n); }
