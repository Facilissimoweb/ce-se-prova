import React, { useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { useConsentBannerOpen } from '../hooks/useConsentBannerOpen';
import { resolveGtCriticalLabel } from '../lib/gtCriticalUi';
import { normalizeGoogTransLang } from '../lib/gtLangCodes';
import {
  GT_PAGE_LANG,
  GT_REFRESH_EVENT,
  readGoogTransLang,
} from '../lib/googleTranslateRuntime';

type Props = {
  onBook: () => void;
};

/**
 * ENN-160 — Mobile-only floating «Prenota» CTA.
 * Icon-only shopping bag on the right, clear of left «Strumenti» and the
 * centered contact dock. Same destination as the former top-bar Prenota.
 * Desktop keeps the text button in the nav.
 *
 * ENN-205 — lang follows SPA Traduci (`GT_REFRESH`); do not freeze at mount.
 */
export function BookSessionFab({ onBook }: Props) {
  const [lang, setLang] = useState(GT_PAGE_LANG);
  const consentBannerOpen = useConsentBannerOpen();

  useEffect(() => {
    const sync = () =>
      setLang(normalizeGoogTransLang(readGoogTransLang()));
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener(GT_REFRESH_EVENT, sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener(GT_REFRESH_EVENT, sync);
    };
  }, []);

  const { text: label, useCurated } = resolveGtCriticalLabel(
    lang,
    'bookSession'
  );

  // The consent banner owns the bottom edge while it is on screen.
  if (consentBannerOpen) return null;

  return (
    <button
      type="button"
      id="book-session-fab"
      onClick={onBook}
      aria-label={label}
      title={label}
      className="btn-primary fixed bottom-10 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full md:hidden"
    >
      <ShoppingBag className="h-5 w-5" aria-hidden="true" strokeWidth={2.25} />
      {useCurated ? (
        <span className="sr-only notranslate" translate="no">
          {label}
        </span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </button>
  );
}
