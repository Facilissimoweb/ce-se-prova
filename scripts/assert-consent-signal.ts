/**
 * Consent banner signal — the banner marks `<body>`, the floating controls
 * read the marker through one shared hook, and no global CSS reaches into
 * another component's DOM.
 * Run: npx tsx scripts/assert-consent-signal.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONSENT_BANNER_BODY_ATTR } from '../src/hooks/useConsentBannerOpen.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

let failed = 0;
function assert(cond: boolean, label: string) {
  if (!cond) {
    console.error('FAIL:', label);
    failed += 1;
  } else {
    console.log('PASS:', label);
  }
}

function read(relPath: string): string {
  return readFileSync(path.join(root, relPath), 'utf8');
}

assert(
  CONSENT_BANNER_BODY_ATTR === 'data-ti-consent-banner',
  'hook exports the body marker attribute'
);

const hook = read('src/hooks/useConsentBannerOpen.ts');
assert(
  hook.includes('useSyncExternalStore'),
  'hook reads the marker with useSyncExternalStore'
);
assert(
  /attributeFilter:\s*\[\s*CONSENT_BANNER_BODY_ATTR\s*\]/.test(hook),
  'one observer watches only the marker attribute'
);

const banner = read('src/components/PrivacyCookiesWidget.tsx');
assert(
  /body\.setAttribute\(\s*CONSENT_BANNER_BODY_ATTR/.test(banner),
  'consent banner sets the marker on <body>'
);
assert(
  /body\.removeAttribute\(\s*CONSENT_BANNER_BODY_ATTR/.test(banner),
  'consent banner clears the marker when it closes'
);
assert(
  /const showBanner =/.test(banner) && /\{showBanner && \(/.test(banner),
  'banner copy and marker share one showBanner flag'
);

const readers: [string, string][] = [
  ['src/components/ChatFab.tsx', 'Nina FAB'],
  ['src/components/LeftToolsMenu.tsx', 'Strumenti FAB'],
  ['src/components/BackToTopFab.tsx', 'Torna su FAB'],
  ['src/components/AccessibilityFab.tsx', 'visualizzazione facilitata FAB'],
  ['src/components/StickyContactBar.tsx', 'contact dock'],
  ['src/components/BookSessionFab.tsx', 'mobile Prenota FAB'],
];

for (const [file, label] of readers) {
  const src = read(file);
  assert(
    src.includes('useConsentBannerOpen') && src.includes('consentBannerOpen'),
    `${label} reads the consent marker`
  );
}

const css = read('src/index.css');
assert(
  !css.includes('data-consent-banner') && !css.includes(':has([data-ti-consent'),
  'no global CSS rule reaches other components by id'
);

if (failed > 0) {
  console.error(`\n${failed} consent-signal assert(s) failed.`);
  process.exit(1);
}

console.log('\nAll consent-signal asserts passed.');
