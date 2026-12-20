/* The on-screen words of the browser version in English and Japanese (#65).
 * Only words live here: numbers, units and every flight value are still formatted from the C state.
 * The language is chosen from ?lang=, then the browser language, and is never stored. */

/** @typedef {'en' | 'ja'} Lang */
/** @type {readonly Lang[]} */
export const LANGS = ['en', 'ja'];

/**
 * English is the source text and the fallback: a key the Japanese table lacks shows its English.
 * Keys are grouped by the child Issue of #33 that moves that screen's words (docs/i18n.md).
 * @type {Record<Lang, Record<string, string>>}
 */
export const DICT = {
  en: {
    'lang.switch': '日本語',
    'lang.switchLabel': 'Show the page in Japanese',
  },
  ja: {
    'lang.switch': 'English',
    'lang.switchLabel': '英語で表示する',
  },
};

/** @param {string | null | undefined} value */
export const asLang = (value) => (value === 'ja' || value === 'en' ? value : null);

/**
 * The first language: ?lang=ja|en wins, otherwise the browser's first language.
 * @param {string} search location.search
 * @param {readonly string[]} languages navigator.languages
 * @returns {Lang}
 */
export function firstLang(search, languages) {
  const asked = asLang(new URLSearchParams(search).get('lang'));
  if (asked) return asked;
  return String(languages[0] ?? 'en')
    .toLowerCase()
    .startsWith('ja')
    ? 'ja'
    : 'en';
}

/** @type {Lang} */
let current = 'en';
/** @type {Set<(lang: Lang) => void>} */
const listeners = new Set();

export const lang = () => current;

/**
 * The text for a key in the current language, then English, then the key itself (so a missing
 * key is visible instead of blank). {name} is replaced from vars.
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 */
export function t(key, vars = {}) {
  const text = DICT[current][key] ?? DICT.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/**
 * Keys that the English table has and the given language lacks: the untranslated text.
 * @param {Lang} target
 */
export const missing = (target) => Object.keys(DICT.en).filter((key) => !(key in DICT[target]));

/**
 * Writes every [data-i18n] text and [data-i18n-label] aria-label under root.
 * @param {ParentNode} root
 */
export function applyStatic(root) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  }
  for (const el of root.querySelectorAll('[data-i18n-label]')) {
    const key = el.getAttribute('data-i18n-label');
    if (key) el.setAttribute('aria-label', t(key));
  }
}

/** @param {(lang: Lang) => void} listener called after every switch */
export const onLang = (listener) => listeners.add(listener);

/**
 * Switches the page language: html lang, the static words, then the listeners redraw their own.
 * @param {Lang} next
 */
export function setLang(next) {
  current = next;
  document.documentElement.lang = next;
  applyStatic(document);
  for (const listener of listeners) listener(next);
}
