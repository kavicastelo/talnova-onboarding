export type AppConsentState = 'unknown' | 'granted' | 'denied';

export interface BehavioralAnalyticsInstance {
  setConsent?: (state: AppConsentState) => void;
  page?: (payload?: { url?: string; title?: string }, options?: { skipIfSameUrl?: boolean }) => void;
  track?: (eventName: string, properties?: Record<string, unknown>) => void;
  trackCtaClick?: (props: AppCtaClickProps) => void;
  trackFeatureUse?: (props: AppFeatureUseProps) => void;
  trackFormOutcome?: (props: AppFormOutcomeProps) => void;
  trackSignup?: (props: AppSignupProps) => void;
  trackActivation?: (props: AppActivationProps) => void;
  trackConversion?: (props: AppConversionProps) => void;
  [method: string]: ((...args: unknown[]) => unknown) | undefined;
}

declare global {
  interface Window {
    BehavioralAnalytics?: BehavioralAnalyticsInstance;
    BehavioralAnalyticsQueue?: unknown[][];
    doNotTrack?: string;
    talnovaAppAnalytics?: {
      getConsentState: () => AppConsentState;
      setConsent: (state: 'granted' | 'denied') => AppConsentState;
      optOut: () => AppConsentState;
    };
  }
}

export const APP_ANALYTICS_CONFIG = {
  projectName: 'Talnova Onboard App',
  projectSlug: 'talnova-onboard-app',
  timezone: 'UTC',
  sdkVersion: 'v0.1.0',
  cdnUrl: 'https://cdn.analytics.talnova.io/cdn/v0.1.0/analytics.min.js',
  endpoint: 'https://api.analytics.talnova.io/collect/v1/events',
  projectKey: 'pk_d6f607028832b42129015d8416d619f855f0f1c4af21067a',
  schemaVersion: 2,
  allowedOrigins: [
    'https://talnovaonboard.com',
    'https://app.talnovaonboard.com',
  ] as const,
} as const;

export const APP_ANALYTICS_CONSENT_STORAGE_KEY = 'talnova_app_analytics_consent';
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
  'invitetoken',
  'invite_token',
  'resettoken',
  'reset_token',
  'access_token',
  'refresh_token',
  'sessiontoken',
  'session_id',
  'code',
  'email',
  'password',
  'secret',
  'key',
  'phone',
  'auth',
  'state',
  'sso_token',
]);

export const ALLOWED_APP_CUSTOM_EVENTS = [
  'auth_session_event',
  'workspace_onboarding_signup',
  'workspace_navigation_event',
  'journey_lifecycle_event',
  'course_learning_event',
  'task_workflow_event',
  'document_signature_event',
  'employee_directory_event',
  'ai_assistant_event',
  'ai_course_builder_event',
  'workflow_automation_event',
  'knowledge_base_event',
  'milestone_review_event',
  'buddy_program_event',
  'calendar_meeting_event',
  'hr_operations_event',
  'workspace_settings_integration_event',
  'super_admin_governance_event',
  'pwa_offline_event',
] as const;

export type AppCustomEventName = (typeof ALLOWED_APP_CUSTOM_EVENTS)[number];

const ALLOWED_APP_CUSTOM_EVENT_SET: ReadonlySet<string> = new Set(ALLOWED_APP_CUSTOM_EVENTS);

export const ALLOWED_APP_SECTION_IDS = [
  'login-card',
  'register-workspace-card',
  'accept-invite-card',
  'forgot-password-card',
  'reset-password-card',
  'public-certificate-viewer',
  'course-player-workspace',
  'kiosk-player-workspace',
  'kiosk-pairing-screen',
  'kiosk-terminal-workspace',
  'dashboard-overview',
  'employee-onboarding-roadmap',
  'manager-team-operations',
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
  'hr-exceptions-workbench',
  'kiosk-fleet-workspace',
  'workspace-settings-panel',
  'sso-identity-settings',
  'hris-integrations-workspace',
  'super-admin-console',
  'super-admin-finance-console',
  'super-admin-sales-console',
  'super-admin-observability-console',
] as const;

export type AppSectionId = (typeof ALLOWED_APP_SECTION_IDS)[number];

export type AppRoleEnum =
  | 'super_admin'
  | 'owner'
  | 'admin'
  | 'hr_admin'
  | 'it_admin'
  | 'manager'
  | 'employee'
  | 'guest';

export interface AppCustomEventProperties {
  auth_session_event: {
    action:
      | 'login_succeeded'
      | 'login_failed'
      | 'sso_domain_discovered'
      | 'sso_initiated'
      | 'first_login_password_changed'
      | 'forgot_password_requested'
      | 'password_reset_completed'
      | 'password_reset_failed'
      | 'session_timeout_warning'
      | 'session_extended'
      | 'logout';
    role: AppRoleEnum | null;
    provider: string | null;
  };
  workspace_onboarding_signup: {
    action:
      | 'invite_verified'
      | 'invite_invalid'
      | 'invite_accepted'
      | 'invite_accept_failed'
      | 'step_advanced'
      | 'workspace_created'
      | 'workspace_creation_failed';
    role: AppRoleEnum | null;
  };
  workspace_navigation_event: {
    action:
      | 'sidebar_nav_clicked'
      | 'role_view_switched'
      | 'command_palette_opened'
      | 'command_palette_selected'
      | 'mobile_apps_modal_opened'
      | 'language_switched'
      | 'notification_clicked'
      | 'notifications_marked_all_read';
    target_role: AppRoleEnum | null;
    locale: string | null;
    target_section: string | null;
  };
  journey_lifecycle_event: {
    action:
      | 'journey_created'
      | 'journey_updated'
      | 'journey_deleted'
      | 'journey_duplicated'
      | 'journey_assigned'
      | 'journey_bulk_assigned'
      | 'journey_smart_assigned'
      | 'certificate_issued';
    count: number | null;
  };
  course_learning_event: {
    action: 'lesson_completed' | 'lesson_reopened' | 'quiz_submitted';
    passed: boolean | null;
  };
  task_workflow_event: {
    action:
      | 'task_created'
      | 'task_status_updated'
      | 'task_comment_added'
      | 'task_deleted'
      | 'hardware_receipt_confirmed';
    status: string | null;
  };
  document_signature_event: {
    action:
      | 'template_created'
      | 'template_updated'
      | 'document_assigned'
      | 'document_signed';
    signature_mode: 'draw' | 'type' | null;
  };
  employee_directory_event: {
    action:
      | 'employee_created'
      | 'employee_updated'
      | 'employee_deleted'
      | 'employees_imported'
      | 'profile_updated'
      | 'password_changed';
    record_count: number | null;
  };
  ai_assistant_event: {
    action: 'message_sent' | 'feedback_submitted';
    rating: 'up' | 'down' | null;
  };
  ai_course_builder_event: {
    action:
      | 'draft_generated'
      | 'module_regenerated'
      | 'saved_to_lms'
      | 'draft_published'
      | 'draft_deleted';
    module_count: number | null;
  };
  workflow_automation_event: {
    action:
      | 'rule_created'
      | 'rule_updated'
      | 'rule_toggled'
      | 'rule_deleted'
      | 'test_run_triggered';
    enabled: boolean | null;
  };
  knowledge_base_event: {
    action:
      | 'article_created'
      | 'article_updated'
      | 'article_deleted'
      | 'article_published'
      | 'article_archived'
      | 'quick_link_created'
      | 'quick_link_deleted';
  };
  milestone_review_event: {
    action:
      | 'template_created'
      | 'template_updated'
      | 'template_deleted'
      | 'milestone_assigned'
      | 'self_checkin_submitted'
      | 'manager_review_submitted';
  };
  buddy_program_event: {
    action:
      | 'buddy_registered'
      | 'buddy_assigned'
      | 'checklist_updated'
      | 'checkin_logged';
    sentiment: 'positive' | 'neutral' | 'challenged' | null;
  };
  calendar_meeting_event: {
    action:
      | 'calendar_connected'
      | 'meeting_created'
      | 'meeting_updated'
      | 'meeting_cancelled'
      | 'milestone_review_scheduled';
    provider: 'google' | 'outlook' | 'ical' | null;
    category: 'manager_1on1' | 'buddy_coffee' | 'orientation' | 'training' | 'custom' | null;
  };
  hr_operations_event: {
    action:
      | 'lifecycle_state_updated'
      | 'handover_completed'
      | 'bulk_action_executed'
      | 'exception_resolved';
    lifecycle_state: 'active' | 'paused' | 'completed' | 'archived' | null;
    bulk_action: 'assign_journey' | 'request_document' | 'send_reminder' | null;
    record_count: number | null;
  };
  workspace_settings_integration_event: {
    action:
      | 'settings_updated'
      | 'department_created'
      | 'department_deleted'
      | 'sso_config_saved'
      | 'integration_created'
      | 'integration_connected'
      | 'integration_synced'
      | 'integration_tested'
      | 'integration_disconnected'
      | 'webhook_secret_rotated'
      | 'dlq_event_retried';
    provider: string | null;
  };
  super_admin_governance_event: {
    action:
      | 'org_created'
      | 'org_updated'
      | 'org_status_toggled'
      | 'org_deleted'
      | 'org_restored'
      | 'feature_flag_updated'
      | 'package_updated'
      | 'invoice_updated'
      | 'platform_settings_updated'
      | 'session_terminated'
      | 'alert_updated'
      | 'report_generated'
      | 'governance_action';
    target_status: string | null;
  };
  pwa_offline_event: {
    action:
      | 'install_accepted'
      | 'install_dismissed'
      | 'connection_offline'
      | 'connection_online'
      | 'offline_queue_synced';
    synced_count: number | null;
  };
}

export interface AppCtaClickProps {
  cta_id: string;
  cta_location: string;
}

export interface AppFeatureUseProps {
  feature_key: string;
  action: string;
}

export interface AppFormOutcomeProps {
  form_id: string;
  outcome: 'completed' | 'failed';
}

export interface AppSignupProps {
  method: string;
  plan?: string;
}

export interface AppActivationProps {
  milestone: string;
}

export interface AppConversionProps {
  conversion_key: string;
  currency?: string;
  value?: number;
}

let appConsentState: AppConsentState = 'unknown';
let isAppAnalyticsInitialized = false;

/**
 * Checks whether the current browser route belongs to the isolated /demo app.
 * Prevents main-app analytics from firing inside /demo/* routes.
 */
export function isDemoRoutePath(pathname?: string): boolean {
  const path =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '');
  const normalized = path.trim().toLowerCase();
  return normalized === '/demo' || normalized.startsWith('/demo/');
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
    const nav =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & {
            msDoNotTrack?: string;
            globalPrivacyControl?: boolean;
          })
        : undefined;
    const win = typeof window !== 'undefined' ? window : undefined;

    if (nav?.doNotTrack === '1' || nav?.doNotTrack === 'yes') {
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
    const base =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://app.talnovaonboard.com';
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
 * Resolves the canonical data-ba-section ID for main-app routes inside AppShell.
 * Returns undefined for /demo/* routes or unmatched paths.
 */
export function resolveAppSectionId(pathname: string): AppSectionId | undefined {
  if (isDemoRoutePath(pathname)) {
    return undefined;
  }

  const normalized = (pathname || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');

  if (normalized === '' || normalized === 'admin') {
    return 'dashboard-overview';
  }
  if (normalized === 'employee') {
    return 'employee-onboarding-roadmap';
  }
  if (normalized === 'manager') {
    return 'manager-team-operations';
  }
  if (normalized === 'journeys' || normalized.startsWith('journeys/')) {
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
    normalized === 'profile' ||
    normalized.startsWith('profile/')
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
  if (
    normalized === 'kb' ||
    normalized.startsWith('kb/') ||
    normalized.startsWith('knowledge-base/')
  ) {
    return 'knowledge-base-workspace';
  }
  if (normalized === 'documents' || normalized.startsWith('documents/')) {
    return 'documents-esign-workspace';
  }
  if (normalized === 'certificates' || normalized.startsWith('certificates/')) {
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
  if (normalized === 'hr-ops/exceptions') {
    return 'hr-exceptions-workbench';
  }
  if (normalized === 'hr-ops' || normalized.startsWith('hr-ops/')) {
    return 'hr-operations-workspace';
  }
  if (normalized === 'kiosks' || normalized.startsWith('kiosks/')) {
    return 'kiosk-fleet-workspace';
  }
  if (normalized === 'settings/sso') {
    return 'sso-identity-settings';
  }
  if (normalized === 'settings/integrations') {
    return 'hris-integrations-workspace';
  }
  if (normalized === 'settings' || normalized.startsWith('settings/')) {
    return 'workspace-settings-panel';
  }
  if (normalized === 'super-admin/finance' || normalized.startsWith('super-admin/finance/')) {
    return 'super-admin-finance-console';
  }
  if (normalized === 'super-admin/sales' || normalized.startsWith('super-admin/sales/')) {
    return 'super-admin-sales-console';
  }
  if (
    normalized === 'super-admin/observability' ||
    normalized.startsWith('super-admin/observability/')
  ) {
    return 'super-admin-observability-console';
  }
  if (normalized === 'super-admin' || normalized.startsWith('super-admin/')) {
    return 'super-admin-console';
  }

  return undefined;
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

function readStoredOptOut(): AppConsentState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const stored = localStorage.getItem(APP_ANALYTICS_CONSENT_STORAGE_KEY);
    if (stored === 'granted' || stored === 'denied') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function writeStoredConsent(state: 'granted' | 'denied'): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(APP_ANALYTICS_CONSENT_STORAGE_KEY, state);
  } catch {
    // Ignore storage access errors
  }
}

function syncWindowHandle(): void {
  if (typeof window === 'undefined') return;
  window.talnovaAppAnalytics = {
    getConsentState: getAppConsentState,
    setConsent: setAppAnalyticsConsent,
    optOut: () => setAppAnalyticsConsent('denied'),
  };
}

/**
 * Agreement-based initialization for Talnova Onboard App (no cookie banner;
 * covered by Privacy Policy & Company Agreements).
 * Strictly respects DNT/GPC signals, stored opt-outs, and /demo/* isolation.
 */
export function initAppAnalytics(): AppConsentState {
  syncWindowHandle();

  if (isAppAnalyticsInitialized) {
    return appConsentState;
  }

  if (isDemoRoutePath()) {
    appConsentState = 'unknown';
    return appConsentState;
  }

  isAppAnalyticsInitialized = true;

  if (isPrivacySignalActive()) {
    appConsentState = 'denied';
    callAnalytics('setConsent', 'denied');
    return appConsentState;
  }

  const stored = readStoredOptOut();
  if (stored === 'denied') {
    appConsentState = 'denied';
    callAnalytics('setConsent', 'denied');
    return appConsentState;
  }

  appConsentState = 'granted';
  callAnalytics('setConsent', 'granted');
  trackAppPageView();
  return appConsentState;
}

export function getAppConsentState(): AppConsentState {
  return appConsentState;
}

export function setAppAnalyticsConsent(nextState: 'granted' | 'denied'): AppConsentState {
  isAppAnalyticsInitialized = true;
  writeStoredConsent(nextState);
  syncWindowHandle();

  if (isDemoRoutePath()) {
    appConsentState = 'unknown';
    return appConsentState;
  }

  if (isPrivacySignalActive()) {
    appConsentState = 'denied';
    callAnalytics('setConsent', 'denied');
    return appConsentState;
  }

  appConsentState = nextState;
  callAnalytics('setConsent', nextState);
  if (nextState === 'granted') {
    trackAppPageView();
  }

  return appConsentState;
}

export function _resetAppAnalyticsForTests(): void {
  appConsentState = 'unknown';
  isAppAnalyticsInitialized = false;
  if (typeof window !== 'undefined') {
    delete window.talnovaAppAnalytics;
  }
}

function canEmitAppEvent(): boolean {
  if (typeof window === 'undefined') return false;
  if (isDemoRoutePath()) return false;
  if (isPrivacySignalActive()) return false;
  return appConsentState === 'granted';
}

export function normalizeAppRole(role?: string | null): AppRoleEnum | null {
  if (!role) return null;
  const normalized = role.trim().toLowerCase();
  const validRoles: ReadonlySet<string> = new Set([
    'super_admin',
    'owner',
    'admin',
    'hr_admin',
    'it_admin',
    'manager',
    'employee',
    'guest',
  ]);
  return validRoles.has(normalized) ? (normalized as AppRoleEnum) : null;
}

/**
 * Emits initial page view once after agreement-based initialization.
 * Do NOT attach a React Router location listener calling this; the SDK handles
 * SPA route transitions automatically via data-spa-navigation="true".
 */
export function trackAppPageView(url?: string, title?: string): void {
  if (!canEmitAppEvent()) return;
  const targetUrl = sanitizeAnalyticsUrl(url ?? window.location.href);
  const pageTitle = title ?? (typeof document !== 'undefined' ? document.title : '');
  callAnalytics('page', { url: targetUrl, title: pageTitle }, { skipIfSameUrl: true });
}

export function trackAppCtaClick(props: AppCtaClickProps): void {
  if (!canEmitAppEvent()) return;
  callAnalytics('trackCtaClick', props);
}

export function trackAppFeatureUse(props: AppFeatureUseProps): void {
  if (!canEmitAppEvent()) return;
  callAnalytics('trackFeatureUse', props);
}

export function trackAppFormOutcome(props: AppFormOutcomeProps): void {
  if (!canEmitAppEvent()) return;
  callAnalytics('trackFormOutcome', props);
}

export function trackAppSignup(props: AppSignupProps): void {
  if (!canEmitAppEvent()) return;
  callAnalytics('trackSignup', props);
}

export function trackAppActivation(props: AppActivationProps): void {
  if (!canEmitAppEvent()) return;
  callAnalytics('trackActivation', props);
}

export function trackAppConversion(props: AppConversionProps): void {
  if (!canEmitAppEvent()) return;
  callAnalytics('trackConversion', props);
}

export function trackAppEvent<K extends AppCustomEventName>(
  eventName: K,
  properties: AppCustomEventProperties[K]
): void {
  if (!canEmitAppEvent()) return;
  if (!ALLOWED_APP_CUSTOM_EVENT_SET.has(eventName)) {
    return;
  }
  callAnalytics('track', eventName, properties);
}
