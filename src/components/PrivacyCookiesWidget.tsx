import React, { useEffect, useState } from 'react';
import { Check, Cookie, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import type { CookieConsentPreferences } from '../types/handoff';
import { siteContent } from '../data/siteContent';
import {
  DEFAULT_COOKIE_PREFS,
  loadSavedCookiePreferences,
  saveCookiePreferences,
} from '../lib/cookieConsent';
import { CopyText } from './CopyText';
import { useLeftToolFabVisible, useLeftToolsMenu } from './LeftToolsMenu';
import { CONSENT_BANNER_BODY_ATTR } from '../hooks/useConsentBannerOpen';
import { TarotEmblemLogo } from './TarotEmblem';

export {
  COOKIE_CONSENT_STORAGE_KEY,
  loadSavedCookiePreferences,
} from '../lib/cookieConsent';

interface PrivacyCookiesWidgetProps {
  showCmsKeys: boolean;
  isModalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
}

export function PrivacyCookiesWidget({
  showCmsKeys,
  isModalOpen,
  onOpenModal,
  onCloseModal,
}: PrivacyCookiesWidgetProps) {
  const [savedPrefs, setSavedPrefs] = useState<CookieConsentPreferences | null>(
    null
  );
  const [draftFunctional, setDraftFunctional] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState(false);
  const [draftMarketing, setDraftMarketing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const fabVisible = useLeftToolFabVisible();
  const { isCompact, setToolsOpen } = useLeftToolsMenu();

  useEffect(() => {
    const existing = loadSavedCookiePreferences();
    setSavedPrefs(existing);
    if (existing) {
      setDraftFunctional(existing.functional);
      setDraftAnalytics(existing.analytics);
      setDraftMarketing(existing.marketing);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (isModalOpen && savedPrefs) {
      setDraftFunctional(savedPrefs.functional);
      setDraftAnalytics(savedPrefs.analytics);
      setDraftMarketing(savedPrefs.marketing);
    } else if (isModalOpen && !savedPrefs) {
      setDraftFunctional(DEFAULT_COOKIE_PREFS.functional);
      setDraftAnalytics(DEFAULT_COOKIE_PREFS.analytics);
      setDraftMarketing(DEFAULT_COOKIE_PREFS.marketing);
    }
  }, [isModalOpen, savedPrefs]);

  const persistPreferences = (
    functional: boolean,
    analytics: boolean,
    marketing: boolean
  ) => {
    const next = saveCookiePreferences({
      functional,
      analytics,
      marketing,
    });
    setSavedPrefs(next);
    setDraftFunctional(functional);
    setDraftAnalytics(analytics);
    setDraftMarketing(marketing);
    onCloseModal();
  };

  /** Banner on screen — the marker every floating control reads. */
  const showBanner = hydrated && !savedPrefs && !isModalOpen;

  useEffect(() => {
    if (!showBanner) return;
    document.body.setAttribute(CONSENT_BANNER_BODY_ATTR, '');
    return () => document.body.removeAttribute(CONSENT_BANNER_BODY_ATTR);
  }, [showBanner]);

  if (!hydrated) return null;

  const showReopenFab = Boolean(savedPrefs) && !isModalOpen;

  return (
    <>
      {showReopenFab && fabVisible && (
        <button
          type="button"
          onClick={() => {
            onOpenModal();
            if (isCompact) setToolsOpen(false);
          }}
          aria-label="Riapri preferenze cookie e privacy"
          title="Preferenze cookie"
          className="fixed bottom-[16.5rem] left-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#D4AF37]/30 bg-[#151311]/92 text-[#D4AF37] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-md transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37]/15 hover:text-[#E6C65C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] md:bottom-[12.5rem] md:left-6"
        >
          <Cookie className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {showBanner && (
        <aside
          aria-label="Avviso Cookie e Privacy"
          className="fixed bottom-3 left-3 right-3 z-40 rounded-xl border border-[#D4AF37]/30 glass-tier-2 p-2.5 md:bottom-4 md:left-4 md:right-auto md:w-[22rem] md:p-3"
        >
          <div className="flex items-start gap-2">
            <Cookie
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[13px] leading-tight text-[#F4F1EA]">
                  <CopyText
                    entry={siteContent.privacy.bannerTitle}
                    showKeys={showCmsKeys}
                  />
                </h2>
                <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.08em] text-[#A39B93]">
                  GDPR
                </span>
              </div>

              <p className="mt-1 hidden text-[11px] leading-snug text-[#A39B93] md:block">
                <CopyText
                  entry={siteContent.privacy.bannerBody}
                  showKeys={showCmsKeys}
                />
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => persistPreferences(true, true, true)}
                  className="btn-primary min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
                >
                  Accetta Tutti
                </button>
                <button
                  type="button"
                  onClick={() => persistPreferences(false, false, false)}
                  className="btn-secondary min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-medium whitespace-nowrap"
                >
                  Solo Necessari
                </button>
                <button
                  type="button"
                  onClick={onOpenModal}
                  aria-label="Preferenze cookie"
                  title="Preferenze cookie"
                  className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1 text-[11px] font-medium text-[#D4AF37] transition-colors hover:text-[#E6C65C]"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span className="hidden sm:inline">Preferenze</span>
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto glass-tier-2 rounded-t-3xl sm:rounded-2xl border border-[#D4AF37]/30 flex flex-col">
            <div className="px-6 py-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <TarotEmblemLogo size={48} className="shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#D4AF37]">
                    Tarot Italia · GDPR
                  </p>
                  <h2
                    id="privacy-modal-title"
                    className="font-display text-lg md:text-xl text-[#F4F1EA]"
                  >
                    <CopyText
                      entry={siteContent.privacy.modalTitle}
                      showKeys={showCmsKeys}
                    />
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Chiudi preferenze privacy e cookie"
                className="w-10 h-10 rounded-lg border border-[#D4AF37]/25 flex items-center justify-center text-[#A39B93] hover:text-[#F4F1EA] hover:border-[#D4AF37] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="gold-divider" aria-hidden="true" />

            <div className="p-6 space-y-6">
              <p className="text-xs md:text-sm leading-relaxed text-[#A39B93]">
                <CopyText
                  entry={siteContent.privacy.modalIntro}
                  showKeys={showCmsKeys}
                />
              </p>

              <div className="rounded-xl bg-[#12100E]/75 border border-[#D4AF37]/15 divide-y divide-[#D4AF37]/15">
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#F4F1EA]">
                      Cookie Tecnici e Sessione
                    </p>
                    <p className="text-xs leading-relaxed text-[#A39B93]">
                      Indispensabili per sicurezza, sessione Firebase Auth e
                      memorizzazione della scelta sui cookie.
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#D4AF37] whitespace-nowrap shrink-0 mt-0.5 inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Sempre attivi
                  </span>
                </div>

                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="toggle-functional-cookies"
                      className="text-sm font-semibold text-[#F4F1EA] block cursor-pointer"
                    >
                      Preferenze Funzionali
                    </label>
                    <p className="text-xs leading-relaxed text-[#A39B93]">
                      Conservano il consulto selezionato e le preferenze di
                      lettura tra una visita e l&apos;altra.
                    </p>
                  </div>
                  <button
                    id="toggle-functional-cookies"
                    type="button"
                    role="switch"
                    aria-checked={draftFunctional}
                    onClick={() => setDraftFunctional((prev) => !prev)}
                    className={`relative w-11 h-6 rounded-full shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                      draftFunctional
                        ? 'bg-[#D4AF37]'
                        : 'bg-[#2C2927] border border-[#A39B93]/35'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full transition-transform duration-150 ${
                        draftFunctional
                          ? 'translate-x-6 bg-[#12100E]'
                          : 'translate-x-1 bg-[#A39B93]'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="toggle-analytics-cookies"
                      className="text-sm font-semibold text-[#F4F1EA] block cursor-pointer"
                    >
                      Statistiche Anonimizzate
                    </label>
                    <p className="text-xs leading-relaxed text-[#A39B93]">
                      Misurazione aggregata delle visite senza profilazione
                      pubblicitaria né tracciamento di terze parti.
                    </p>
                  </div>
                  <button
                    id="toggle-analytics-cookies"
                    type="button"
                    role="switch"
                    aria-checked={draftAnalytics}
                    onClick={() => setDraftAnalytics((prev) => !prev)}
                    className={`relative w-11 h-6 rounded-full shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                      draftAnalytics
                        ? 'bg-[#D4AF37]'
                        : 'bg-[#2C2927] border border-[#A39B93]/35'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full transition-transform duration-150 ${
                        draftAnalytics
                          ? 'translate-x-6 bg-[#12100E]'
                          : 'translate-x-1 bg-[#A39B93]'
                      }`}
                    />
                  </button>
                </div>

                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="toggle-marketing-cookies"
                      className="text-sm font-semibold text-[#F4F1EA] block cursor-pointer"
                    >
                      Marketing e Terze Parti
                    </label>
                    <p className="text-xs leading-relaxed text-[#A39B93]">
                      Script di Google (Traduttore del sito). Non profilano per
                      pubblicità sul sito; caricano risorse di Google solo se
                      attivi.
                    </p>
                  </div>
                  <button
                    id="toggle-marketing-cookies"
                    type="button"
                    role="switch"
                    aria-checked={draftMarketing}
                    onClick={() => setDraftMarketing((prev) => !prev)}
                    className={`relative w-11 h-6 rounded-full shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                      draftMarketing
                        ? 'bg-[#D4AF37]'
                        : 'bg-[#2C2927] border border-[#A39B93]/35'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full transition-transform duration-150 ${
                        draftMarketing
                          ? 'translate-x-6 bg-[#12100E]'
                          : 'translate-x-1 bg-[#A39B93]'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#12100E]/65 border border-[#D4AF37]/15 p-4 flex items-start gap-3">
                <ShieldCheck
                  className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1 text-xs leading-relaxed text-[#A39B93]">
                  <p className="text-[#F4F1EA] font-medium">
                    Informativa Privacy (Reg. UE 2016/679)
                  </p>
                  <p>
                    <CopyText
                      entry={siteContent.privacy.gdprSummary}
                      showKeys={showCmsKeys}
                    />
                  </p>
                  <p>
                    <a
                      href="/privacy"
                      className="text-[#D4AF37] underline decoration-[#D4AF37]/40 underline-offset-2 hover:text-[#E6C65C]"
                    >
                      Leggi l’informativa completa
                    </a>
                    {' · '}
                    <a
                      href="/privacy.html"
                      className="text-[#D4AF37] underline decoration-[#D4AF37]/40 underline-offset-2 hover:text-[#E6C65C]"
                    >
                      Versione HTML statica
                    </a>
                    {' · '}
                    <a
                      href="/termini-di-servizio"
                      className="text-[#D4AF37] underline decoration-[#D4AF37]/40 underline-offset-2 hover:text-[#E6C65C]"
                    >
                      Termini e Condizioni
                    </a>
                  </p>
                </div>
              </div>

              {savedPrefs?.updatedAtIso && (
                <p className="text-[11px] text-[#A39B93] tabular-nums">
                  Ultimo consenso registrato:{' '}
                  {new Date(savedPrefs.updatedAtIso).toLocaleString('it-IT', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => persistPreferences(false, false, false)}
                  className="px-4 py-2.5 min-h-[44px] rounded-lg border border-[#A39B93]/30 hover:border-[#D4AF37] text-xs font-medium text-[#A39B93] hover:text-[#F4F1EA] whitespace-nowrap transition-colors"
                >
                  Solo Necessari
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistPreferences(
                      draftFunctional,
                      draftAnalytics,
                      draftMarketing
                    )
                  }
                  className="btn-secondary px-4 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  Salva Preferenze
                </button>
                <button
                  type="button"
                  onClick={() => persistPreferences(true, true, true)}
                  className="btn-primary px-5 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  Accetta Tutti
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
