import { GT_ENABLED } from '../lib/googleTranslateEnabled';
import {
  DEFAULT_LANG,
  isSiteLang,
  LANG_QUERY_PARAM,
  type SiteLang,
} from './types';

/** Read `?lang=` from a search string (e.g. `window.location.search`). */
export function langFromSearch(search: string): SiteLang | null {
  try {
    const params = new URLSearchParams(
      search.startsWith('?') ? search : `?${search}`
    );
    const raw = params.get(LANG_QUERY_PARAM)?.trim().toLowerCase();
    return isSiteLang(raw) ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Resolution order:
 * 1. Italian while Traduci is frozen — one language, so the visible text and
 *    `<html lang>` cannot contradict each other
 * 2. once GT_ENABLED is true: `?lang=` (shareable / SEO-friendly without
 *    translating pathnames), then Italian
 *
 * The browser language is never used and no choice is stored.
 */
export function detectSiteLang(search?: string): SiteLang {
  if (!GT_ENABLED) return DEFAULT_LANG;

  const raw =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  return langFromSearch(raw) ?? DEFAULT_LANG;
}

/**
 * Keep `?lang=` in sync when the user picks a non-default language;
 * remove the param when returning to Italian (cleaner URLs).
 * Preserves other query params and SPA path/hash.
 */
export function syncLangQueryParam(lang: SiteLang): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (lang === DEFAULT_LANG) {
      url.searchParams.delete(LANG_QUERY_PARAM);
    } else {
      url.searchParams.set(LANG_QUERY_PARAM, lang);
    }
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) {
      window.history.replaceState(window.history.state, '', next);
    }
  } catch {
    /* ignore */
  }
}
