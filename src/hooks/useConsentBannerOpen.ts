import { useSyncExternalStore } from 'react';

/**
 * Attribute the cookie banner sets on `<body>` while it is on screen.
 * Owned by PrivacyCookiesWidget; the floating controls read it, so no
 * component depends on another component's DOM id.
 */
export const CONSENT_BANNER_BODY_ATTR = 'data-ti-consent-banner';

const listeners = new Set<() => void>();
let observer: MutationObserver | null = null;

function notify(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  if (!observer && typeof document !== 'undefined') {
    observer = new MutationObserver(notify);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: [CONSENT_BANNER_BODY_ATTR],
    });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.body.hasAttribute(CONSENT_BANNER_BODY_ATTR)
  );
}

const getServerSnapshot = () => false;

/** True while the cookie consent banner is visible. */
export function useConsentBannerOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
