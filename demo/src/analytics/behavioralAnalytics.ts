import { getConsentState } from './consentManager';

export type AnalyticsConsentState = 'unknown' | 'granted' | 'denied';

export interface BehavioralAnalyticsInstance {
  setConsent?: (state: AnalyticsConsentState) => void;
  page?: (payload?: { url?: string; title?: string }, options?: { skipIfSameUrl?: boolean }) => void;
  track?: (eventName: string, properties?: Record<string, unknown>) => void;
  trackCtaClick?: (props: CtaClickProps) => void;
  trackFeatureUse?: (props: FeatureUseProps) => void;
  trackFormOutcome?: (props: FormOutcomeProps) => void;
  trackSignup?: (props: SignupProps) => void;
  trackActivation?: (props: ActivationProps) => void;
  trackConversion?: (props: ConversionProps) => void;
  [method: string]: ((...args: unknown[]) => unknown) | undefined;
}

declare global {
  interface Window {
    BehavioralAnalytics?: BehavioralAnalyticsInstance;
    BehavioralAnalyticsQueue?: unknown[][];
    doNotTrack?: string;
    talnovaDemoConsentManager?: {
      getState: () => AnalyticsConsentState;
      setConsent: (state: 'granted' | 'denied') => AnalyticsConsentState;
      onChange: (listener: (state: AnalyticsConsentState) => void) => () => void;
      openPreferences: () => void;
    };
  }
}

export const ANALYTICS_CONFIG = {
  projectName: 'Talnova Onboard Demo',
  projectSlug: 'talnova-onboard-demo',
  timezone: 'UTC',
  sdkVersion: 'v0.1.0',
  cdnUrl: 'https://cdn.analytics.talnova.io/cdn/v0.1.0/analytics.min.js',
  endpoint: 'https://api.analytics.talnova.io/collect/v1/events',
  projectKey: 'pk_d38f9b450c185506b2bb8b4f9b64eda4143e67928791b07b',
  schemaVersion: 2,
  allowedOrigins: [
    'https://demo.talnovaonboard.com',
    'https://talnovaonboard.com',
  ] as const,
} as const;

export const MAX_ANALYTICS_QUEUE_LENGTH = 100;

export const ALLOWLISTED_UTM_PARAMETERS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

const SENSITIVE_QUERY_PARAMETERS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'invite_token',
  'reset_token',
  'code',
  'email',
  'password',
  'secret',
  'key',
  'session_id',
  'phone',
  'auth',
]);

export const ALLOWED_DEMO_CUSTOM_EVENTS = [
  'demo_persona_selected',
  'demo_persona_switched',
  'demo_login_completed',
  'demo_login_failed',
  'demo_invite_redeemed',
  'demo_reset_triggered',
  'demo_session_ended',
  'demo_restricted_feature_viewed',
  'demo_nav_item_clicked',
  'demo_email_sink_action',
] as const;

export type DemoCustomEventName = (typeof ALLOWED_DEMO_CUSTOM_EVENTS)[number];

export const ALLOWED_DEMO_SECTION_IDS = [
  'demo-login-card',
  'demo-persona-selector',
  'demo-invite-redemption',
  'dashboard-overview',
  'demo-checklist-tasks',
  'demo-required-documents',
  'demo-email-sink',
  'demo-restricted-modal',
  'demo-access-denied',
  'demo-not-found',
  'journeys-workspace',
  'ai-course-builder',
  'tasks-checklist-workspace',
  'it-hardware-queue',
  'workflows-rules-workspace',
  'employee-directory-workspace',
  'office-floor-map',
  'buddy-mentorship-workspace',
  'calendar-integration-workspace',
  'knowledge-base-workspace',
  'documents-esign-workspace',
  'certificates-workspace',
  'milestones-reviews-workspace',
  'gamified-leaderboard',
  'analytics-insights-dashboard',
  'ai-assistant-workspace',
  'hr-operations-workspace',
  'kiosk-fleet-workspace',
  'settings-integrations-workspace',
  'super-admin-console',
] as const;

export type DemoSectionId = (typeof ALLOWED_DEMO_SECTION_IDS)[number];

/**
 * Resolves the canonical data-ba-section ID for a given demo route pathname.
 * Returns undefined for self-tagged routes (inbox, 403, unmatched 404) so
 * components can declare their own section attribute without nesting duplicates.
 */
export function resolveDemoSectionId(pathname: string): DemoSectionId | undefined {
  let normalized = (pathname || '').trim().toLowerCase();
  if (normalized === '/demo') {
    normalized = '';
  } else if (normalized.startsWith('/demo/')) {
    normalized = normalized.slice('/demo/'.length);
  }
  normalized = normalized.replace(/^\/+|\/+$/g, '');

  if (
    normalized === '' ||
    normalized === 'admin' ||
    normalized === 'employee' ||
    normalized === 'manager'
  ) {
    return 'dashboard-overview';
  }
  if (
    normalized === 'journeys' ||
    normalized.startsWith('journeys/') ||
    normalized.startsWith('course/')
  ) {
    return 'journeys-workspace';
  }
  if (normalized === 'ai-course-builder') {
    return 'ai-course-builder';
  }
  if (normalized === 'tasks/it-ops') {
    return 'it-hardware-queue';
  }
  if (normalized === 'tasks' || normalized.startsWith('tasks/')) {
    return 'tasks-checklist-workspace';
  }
  if (normalized === 'workflows' || normalized.startsWith('workflows/')) {
    return 'workflows-rules-workspace';
  }
  if (
    normalized === 'directory' ||
    normalized.startsWith('directory/') ||
    normalized === 'profile'
  ) {
    return 'employee-directory-workspace';
  }
  if (normalized === 'office-map') {
    return 'office-floor-map';
  }
  if (normalized === 'buddy') {
    return 'buddy-mentorship-workspace';
  }
  if (normalized === 'calendar') {
    return 'calendar-integration-workspace';
  }
  if (normalized === 'kb' || normalized.startsWith('kb/')) {
    return 'knowledge-base-workspace';
  }
  if (normalized === 'documents' || normalized.startsWith('documents/')) {
    return 'documents-esign-workspace';
  }
  if (
    normalized === 'certificates' ||
    normalized.startsWith('certificates/') ||
    normalized.startsWith('public/certificate/')
  ) {
    return 'certificates-workspace';
  }
  if (normalized === 'milestones') {
    return 'milestones-reviews-workspace';
  }
  if (normalized === 'leaderboard') {
    return 'gamified-leaderboard';
  }
  if (normalized === 'analytics') {
    return 'analytics-insights-dashboard';
  }
  if (normalized === 'ai-assistant') {
    return 'ai-assistant-workspace';
  }
  if (normalized === 'hr-ops' || normalized.startsWith('hr-ops/')) {
    return 'hr-operations-workspace';
  }
  if (normalized === 'kiosk' || normalized.startsWith('kiosk/')) {
    return 'kiosk-fleet-workspace';
  }
  if (normalized === 'settings' || normalized.startsWith('settings/')) {
    return 'settings-integrations-workspace';
  }
  if (normalized === 'super-admin' || normalized.startsWith('super-admin/')) {
    return 'super-admin-console';
  }

  return undefined;
}

const ALLOWED_DEMO_CUSTOM_EVENT_SET: ReadonlySet<string> = new Set(ALLOWED_DEMO_CUSTOM_EVENTS);

export type DemoPersonaRole = 'employee' | 'admin' | 'manager' | 'sales_rep' | 'custom';
export type DemoTargetRole = 'admin' | 'manager' | 'employee';
export type DemoCompanyTier = 'full_suite' | 'standard';
export type DemoNavSection =
  | 'overview_operations'
  | 'frontline_kiosk'
  | 'people_journeys'
  | 'knowledge_compliance'
  | 'intelligence_management';

export interface DemoCustomEventProperties {
  demo_persona_selected: {
    persona_role: DemoPersonaRole;
    company_tier: DemoCompanyTier;
    source_location: 'demo_login';
  };
  demo_persona_switched: {
    target_role: DemoTargetRole;
    company_tier: DemoCompanyTier;
    outcome: 'succeeded' | 'failed';
  };
  demo_login_completed: {
    persona_role: DemoPersonaRole;
    auth_method: 'preset_persona' | 'manual_credentials';
  };
  demo_login_failed: {
    error_type: 'auth_failed' | 'network_error';
  };
  demo_invite_redeemed: {
    outcome: 'succeeded' | 'expired' | 'invalid' | 'missing_token';
  };
  demo_reset_triggered: {
    outcome: 'confirmed' | 'cancelled' | 'succeeded' | 'failed';
  };
  demo_session_ended: {
    reason: 'user_logout' | 'remote_freeze' | 'remote_terminate';
  };
  demo_restricted_feature_viewed: {
    feature_name: string;
    source_path: string;
  };
  demo_nav_item_clicked: {
    nav_section: DemoNavSection;
    feature_key: string;
    target_path: string;
  };
  demo_email_sink_action: {
    action: 'simulate_notification' | 'refresh_inbox' | 'preview_email';
    outcome: 'succeeded' | 'failed';
  };
}

export interface CtaClickProps {
  cta_id: string;
  cta_location: string;
}

export interface FeatureUseProps {
  feature_key: string;
  action: string;
}

export interface FormOutcomeProps {
  form_id: string;
  outcome: 'completed' | 'failed';
}

export interface SignupProps {
  method: string;
  plan?: string;
}

export interface ActivationProps {
  milestone: string;
}

export interface ConversionProps {
  conversion_key: string;
  currency?: string;
  value?: number;
}

/**
 * Checks whether browser Do Not Track (DNT) or Global Privacy Control (GPC) is active.
 * Never mutates or overrides these browser signals.
 */
export function isPrivacySignalActive(): boolean {
  if (typeof window === 'undefined' && typeof navigator === 'undefined') {
    return false;
  }

  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { msDoNotTrack?: string; globalPrivacyControl?: boolean }) : undefined;
    const win = typeof window !== 'undefined' ? window : undefined;

    const dntNav = nav?.doNotTrack;
    if (dntNav === '1' || dntNav === 'yes') {
      return true;
    }

    if (win?.doNotTrack === '1' || win?.doNotTrack === 'yes') {
      return true;
    }

    if (nav?.msDoNotTrack === '1' || nav?.msDoNotTrack === 'yes') {
      return true;
    }

    if (nav?.globalPrivacyControl === true) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Strips sensitive query parameters and URL hash fragments while preserving
 * allowlisted UTM attribution parameters.
 */
export function sanitizeAnalyticsUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://demo.talnovaonboard.com';
    const parsed = new URL(rawUrl, base);

    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_value, key) => {
      if (SENSITIVE_QUERY_PARAMETERS.has(key.toLowerCase())) {
        keysToDelete.push(key);
      }
    });

    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }

    parsed.hash = '';
    return parsed.toString();
  } catch {
    return rawUrl.split('#')[0].split('?')[0];
  }
}

/**
 * Async-safe dispatch to window.BehavioralAnalytics or window.BehavioralAnalyticsQueue
 * (capped at 100 entries prior to SDK load).
 */
export function callAnalytics(method: string, ...args: unknown[]): void {
  if (typeof window === 'undefined') return;

  const sdk = window.BehavioralAnalytics;
  if (sdk && typeof sdk[method] === 'function') {
    sdk[method]!(...args);
    return;
  }

  const queue = (window.BehavioralAnalyticsQueue = window.BehavioralAnalyticsQueue || []);
  if (queue.length === undefined || queue.length < MAX_ANALYTICS_QUEUE_LENGTH) {
    queue.push([method, ...args]);
  }
}

function canEmitEvent(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPrivacySignalActive()) return false;
  return getConsentState() === 'granted';
}

/**
 * Emits a page view strictly after consent is granted and no DNT/GPC signal is active.
 * Note: Do NOT call this from a React Router location listener; the SDK handles SPA
 * navigation automatically via data-spa-navigation="true".
 */
export function trackPageView(url?: string, title?: string): void {
  if (!canEmitEvent()) return;
  const targetUrl = sanitizeAnalyticsUrl(url ?? window.location.href);
  const pageTitle = title ?? (typeof document !== 'undefined' ? document.title : '');
  callAnalytics('page', { url: targetUrl, title: pageTitle }, { skipIfSameUrl: true });
}

export function trackCtaClick(props: CtaClickProps): void {
  if (!canEmitEvent()) return;
  callAnalytics('trackCtaClick', props);
}

export function trackFeatureUse(props: FeatureUseProps): void {
  if (!canEmitEvent()) return;
  callAnalytics('trackFeatureUse', props);
}

export function trackFormOutcome(props: FormOutcomeProps): void {
  if (!canEmitEvent()) return;
  callAnalytics('trackFormOutcome', props);
}

export function trackSignup(props: SignupProps): void {
  if (!canEmitEvent()) return;
  callAnalytics('trackSignup', props);
}

export function trackActivation(props: ActivationProps): void {
  if (!canEmitEvent()) return;
  callAnalytics('trackActivation', props);
}

export function trackConversion(props: ConversionProps): void {
  if (!canEmitEvent()) return;
  callAnalytics('trackConversion', props);
}

/**
 * Emits strictly allowlisted custom events configured in talnova-onboard-demo-config-v1.json.
 * Unconfigured event names are silently rejected.
 */
export function trackDemoEvent<K extends DemoCustomEventName>(
  eventName: K,
  properties: DemoCustomEventProperties[K]
): void {
  if (!canEmitEvent()) return;
  if (!ALLOWED_DEMO_CUSTOM_EVENT_SET.has(eventName)) {
    return;
  }
  callAnalytics('track', eventName, properties);
}
