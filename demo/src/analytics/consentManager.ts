import {
  type AnalyticsConsentState,
  callAnalytics,
  isPrivacySignalActive,
  trackPageView,
} from './behavioralAnalytics';

export type ConsentState = AnalyticsConsentState;

export const CONSENT_STORAGE_KEY = 'talnova_demo_analytics_consent';

let currentConsentState: ConsentState = 'unknown';
let isInitialized = false;
const consentListeners = new Set<(state: ConsentState) => void>();
const modalListeners = new Set<(open: boolean) => void>();

function readStoredConsent(): ConsentState {
  try {
    if (typeof localStorage === 'undefined') return 'unknown';
    const stored = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored === 'granted' || stored === 'denied') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
  return 'unknown';
}

function writeStoredConsent(state: 'granted' | 'denied'): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CONSENT_STORAGE_KEY, state);
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
}

function notifyConsentListeners(state: ConsentState): void {
  consentListeners.forEach((listener) => {
    try {
      listener(state);
    } catch {
      // Listener errors must never disrupt consent flow
    }
  });
}

function syncWindowHandle(): void {
  if (typeof window === 'undefined') return;
  window.talnovaDemoConsentManager = {
    getState: getConsentState,
    setConsent: setConsentState,
    onChange: subscribeConsent,
    openPreferences: openConsentPreferences,
  };
}

/**
 * Initializes the consent manager once. Consent strictly starts as 'unknown'
 * unless the user explicitly persisted 'granted' or 'denied' in a prior visit.
 * Never reads data-consent attributes and never overrides DNT/GPC signals.
 */
export function initConsentManager(): ConsentState {
  syncWindowHandle();

  if (isInitialized) {
    return currentConsentState;
  }

  isInitialized = true;
  currentConsentState = readStoredConsent();

  if (isPrivacySignalActive()) {
    callAnalytics('setConsent', 'denied');
    notifyConsentListeners(currentConsentState);
    return currentConsentState;
  }

  if (currentConsentState === 'granted') {
    callAnalytics('setConsent', 'granted');
    trackPageView();
  } else if (currentConsentState === 'denied') {
    callAnalytics('setConsent', 'denied');
  }

  notifyConsentListeners(currentConsentState);
  return currentConsentState;
}

export function getConsentState(): ConsentState {
  return currentConsentState;
}

/**
 * Persists and broadcasts an explicit user consent choice ('granted' | 'denied').
 * When DNT or GPC is active, the SDK is always kept denied and no page() event is emitted.
 */
export function setConsentState(nextState: 'granted' | 'denied'): ConsentState {
  currentConsentState = nextState;
  isInitialized = true;
  writeStoredConsent(nextState);
  syncWindowHandle();

  if (isPrivacySignalActive()) {
    callAnalytics('setConsent', 'denied');
    notifyConsentListeners(currentConsentState);
    return currentConsentState;
  }

  callAnalytics('setConsent', nextState);
  if (nextState === 'granted') {
    trackPageView();
  }

  notifyConsentListeners(currentConsentState);
  return currentConsentState;
}

export function subscribeConsent(listener: (state: ConsentState) => void): () => void {
  consentListeners.add(listener);
  return () => {
    consentListeners.delete(listener);
  };
}

export function openConsentPreferences(): void {
  modalListeners.forEach((listener) => {
    try {
      listener(true);
    } catch {
      // Ignore listener errors
    }
  });
}

export function subscribePreferencesModal(listener: (open: boolean) => void): () => void {
  modalListeners.add(listener);
  return () => {
    modalListeners.delete(listener);
  };
}

/**
 * Test isolation helper to reset internal consent manager state.
 */
export function _resetConsentManagerForTests(): void {
  currentConsentState = 'unknown';
  isInitialized = false;
  consentListeners.clear();
  modalListeners.clear();
  if (typeof window !== 'undefined') {
    delete window.talnovaDemoConsentManager;
  }
}
