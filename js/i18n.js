// Kkuk speaks your language. Screens follow the language you pick; prompts to your AI stay in
// English (every AI reads it best) and ask it to answer in your language. Cards stay in English
// so everyone at the conference can read them.
//
// Strings are keyed by their English text: t('Make my card'). Placeholders look like {n}.
// Translations live in locales/<code>.json; anything missing falls back to English.

export const UI_LANGS = [
  ['en', 'English'], ['ko', '한국어'], ['ja', '日本語'], ['zh', '中文'], ['es', 'Español'], ['fr', 'Français'],
  ['de', 'Deutsch'], ['pt', 'Português'], ['it', 'Italiano'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['tr', 'Türkçe'],
  ['ar', 'العربية'], ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'],
  ['ru', 'Русский'], ['uk', 'Українська'], ['sv', 'Svenska'], ['fi', 'Suomi'], ['he', 'עברית'], ['el', 'Ελληνικά'],
];
const RTL = new Set(['ar', 'he']);
const KEY = 'kkuk-chi:ui-lang';

let code = 'en';
let dict = {};

export const lang = () => code;
export const langName = (c = code) => (UI_LANGS.find(([k]) => k === c) || UI_LANGS[0])[1];
export const codeFor = (name) => (UI_LANGS.find(([, n]) => n === name) || [])[0];
/** BCP 47 tag for Intl formatting. */
export const locale = () => (code === 'en' ? 'en-GB' : code === 'zh' ? 'zh-CN' : code);

/** The language to start in: the one picked before, else the phone's, else English. */
export function initialLang() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && UI_LANGS.some(([k]) => k === saved)) return saved;
  } catch {
    /* no storage */
  }
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const k = String(l).toLowerCase().split('-')[0];
    if (UI_LANGS.some(([c]) => c === k)) return k;
  }
  return 'en';
}

export async function setLang(next, { remember = true } = {}) {
  const c = UI_LANGS.some(([k]) => k === next) ? next : 'en';
  let d = {};
  if (c !== 'en') {
    try {
      const r = await fetch(`./locales/${c}.json`);
      if (r.ok) d = await r.json();
    } catch {
      /* offline and not cached: English */
    }
  }
  code = c;
  dict = d;
  document.documentElement.lang = c;
  document.documentElement.dir = RTL.has(c) ? 'rtl' : 'ltr';
  if (remember)
    try {
      localStorage.setItem(KEY, c);
    } catch {
      /* fine */
    }
}

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s);

/** Translate. Values in vars are inserted as they are: escape them first if they are user text. */
export function t(s, vars) {
  let v = dict[s];
  if (v && typeof v === 'object') v = v.other;
  return fill(typeof v === 'string' && v ? v : s, vars);
}

/** Translate with a count: tn(3, '{n} session', '{n} sessions'). The key is the plural English form. */
export function tn(n, one, other, vars) {
  const v = dict[other];
  let form;
  if (v && typeof v === 'object') form = v[new Intl.PluralRules(locale()).select(n)] || v.other;
  else if (typeof v === 'string' && v) form = v;
  else form = n === 1 ? one : other;
  return fill(form, { n, ...vars });
}
