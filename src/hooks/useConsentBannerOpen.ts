import { useEffect, useState } from 'react';

/**
 * Attribute the cookie banner sets on `<body>` while it is on screen.
 * Owned by PrivacyCookiesWidget; every floating control reads it, so no
 * component depends on another component's DOM id.
 */
export const CONSENT_BANNER_BODY_ATTR = 'data-ti-consent-banner';

type Listener = (open: boolean) => void;

const listeners = new Set<Listener>();
let observer: MutationObserver | null = null;

function isConsentBannerOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return document.body.hasAttribute(CONSENT_BANNER_BODY_ATTR);
}

function publish(): void {
  const open = isConsentBannerOpen();
  listeners.forEach((listener) => listener(open));
}

function ensureObserver(): void {
  if (observer || typeof document === 'undefined') return;
  observer = new MutationObserver(publish);
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: [CONSENT_BANNER_BODY_ATTR],
  });
}

/**
 * True while the cookie consent banner is visible.
 * Used by the floating controls to step aside until the visitor chooses.
 */
export function useConsentBannerOpen(): boolean {
  const [open, setOpen] = useState(isConsentBannerOpen);

  useEffect(() => {
    ensureObserver();
    listeners.add(setOpen);
    setOpen(isConsentBannerOpen());
    return () => {
      listeners.delete(setOpen);
    };
  }, []);

  return open;
}
