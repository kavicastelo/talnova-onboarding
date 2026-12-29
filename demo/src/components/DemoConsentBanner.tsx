import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import {
  type ConsentState,
  initConsentManager,
  setConsentState,
  subscribeConsent,
  subscribePreferencesModal,
} from '../analytics/consentManager';
import { isPrivacySignalActive } from '../analytics/behavioralAnalytics';

export const DemoConsentBanner: React.FC = () => {
  const [consentState, setLocalConsentState] = useState<ConsentState>('unknown');
  const [privacySignalActive, setPrivacySignalActive] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPrivacySignalActive(isPrivacySignalActive());
    const initial = initConsentManager();
    setLocalConsentState(initial);
    setReady(true);

    const unsubscribeConsent = subscribeConsent((nextState) => {
      setLocalConsentState(nextState);
    });
    const unsubscribeModal = subscribePreferencesModal((open) => {
      setPrivacySignalActive(isPrivacySignalActive());
      setPreferencesOpen(open);
    });

    return () => {
      unsubscribeConsent();
      unsubscribeModal();
    };
  }, []);

  if (!ready) {
    return null;
  }

  const handleAccept = () => {
    setConsentState('granted');
    setPreferencesOpen(false);
  };

  const handleDecline = () => {
    setConsentState('denied');
    setPreferencesOpen(false);
  };

  // Explicit preferences dialog (can be opened anytime to inspect or revoke consent)
  if (preferencesOpen) {
    const statusLabel = privacySignalActive
      ? 'Disabled by Browser Privacy Signal (DNT/GPC)'
      : consentState === 'granted'
      ? 'Granted'
      : consentState === 'denied'
      ? 'Declined'
      : 'Not Set';

    const statusBadgeClass = privacySignalActive
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : consentState === 'granted'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : consentState === 'denied'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-slate-700/60 text-slate-300 border-slate-600';

    return (
      <div
        className="fixed inset-0 z-[10001] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-analytics-prefs-title"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 id="demo-analytics-prefs-title" className="text-base font-bold text-white">
                  Analytics &amp; Privacy Preferences
                </h2>
                <p className="text-xs text-slate-400">Talnova Onboard Demo</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreferencesOpen(false)}
              aria-label="Close privacy preferences"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-700/80 bg-slate-800/70 px-3 py-2 text-xs">
            <span className="text-slate-300 font-medium">Current Status</span>
            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass}`}>
              {statusLabel}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-300 mb-4">
            We use first-party behavioral analytics to understand which demo features are explored and improve the evaluation experience. We never collect passwords, authentication tokens, email addresses, form contents, keystrokes, clipboard text, or arbitrary DOM text.
          </p>

          {privacySignalActive ? (
            <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 leading-relaxed">
              Your browser&apos;s Do Not Track (DNT) or Global Privacy Control (GPC) signal is active. Behavioral analytics remains automatically disabled and cannot be overridden here.
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDecline}
              className="rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              {consentState === 'granted' ? 'Revoke / Decline' : 'Decline'}
            </button>
            {!privacySignalActive ? (
              <button
                type="button"
                onClick={handleAccept}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shadow-xs"
              >
                {consentState === 'granted' ? 'Keep Enabled' : 'Accept Analytics'}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // Do not nag when DNT/GPC is active or user already made an explicit choice
  if (privacySignalActive || consentState !== 'unknown') {
    return null;
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-[9998] w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-slate-700 bg-slate-900/95 p-4 text-slate-100 shadow-2xl backdrop-blur-md"
      role="region"
      aria-label="Analytics consent notice"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-white mb-1">
            First-Party Demo Analytics
          </p>
          <p className="text-[11px] leading-relaxed text-slate-300 mb-3">
            May we collect first-party behavioral analytics (page views, navigation, and demo feature usage) to improve the Talnova Demo? No passwords, emails, tokens, or form contents are ever collected. Browser DNT and GPC signals are respected automatically.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAccept}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shadow-xs"
            >
              Accept Analytics
            </button>
            <button
              type="button"
              onClick={handleDecline}
              className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              Decline
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DemoConsentBanner;
