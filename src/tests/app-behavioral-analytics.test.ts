import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import {
  ALLOWED_APP_CUSTOM_EVENTS,
  ALLOWED_APP_SECTION_IDS,
  APP_ANALYTICS_CONFIG,
  APP_ANALYTICS_CONSENT_STORAGE_KEY,
  MAX_ANALYTICS_QUEUE_LENGTH,
  _resetAppAnalyticsForTests,
  callAnalytics,
  getAppConsentState,
  initAppAnalytics,
  isDemoRoutePath,
  isPrivacySignalActive,
  resolveAppSectionId,
  sanitizeAnalyticsUrl,
  setAppAnalyticsConsent,
  trackAppCtaClick,
  trackAppEvent,
  trackAppFeatureUse,
  trackAppFormOutcome,
  trackAppPageView,
} from '../analytics/behavioralAnalytics';

const rootDir = path.resolve(__dirname, '../../');
const rootIndexHtmlPath = path.join(rootDir, 'index.html');
const appConfigJsonPath = path.join(rootDir, 'talnova-onboard-app-config-v1.json');

function createStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('Behavioral Analytics SDK v0.1.0 Integration — Talnova Onboard App', () => {
  let originalWindow: any;
  let originalDocument: any;
  let originalNavigator: any;
  let originalLocalStorage: any;
  let mockStorage: ReturnType<typeof createStorageMock>;

  function setDomUrl(url: string) {
    const dom = new JSDOM('<!doctype html><html><head><title>Talnova App Test</title></head><body></body></html>', {
      url,
    });
    (globalThis as any).window = dom.window;
    (globalThis as any).document = dom.window.document;
    Object.defineProperty(globalThis, 'navigator', {
      value: dom.window.navigator,
      configurable: true,
      writable: true,
    });
  }

  beforeEach(() => {
    originalWindow = (globalThis as any).window;
    originalDocument = (globalThis as any).document;
    originalNavigator = (globalThis as any).navigator;
    originalLocalStorage = (globalThis as any).localStorage;

    mockStorage = createStorageMock();
    setDomUrl('https://app.talnovaonboard.com/login?utm_source=email&token=secret123&inviteToken=inv999#frag');

    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true,
    });

    _resetAppAnalyticsForTests();
  });

  afterEach(() => {
    _resetAppAnalyticsForTests();
    (globalThis as any).window = originalWindow;
    (globalThis as any).document = originalDocument;
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
    vi.restoreAllMocks();
  });

  // =========================================================================
  // 1. Root index.html Script Tag & CSP Directives Verification
  // =========================================================================
  describe('1. index.html SDK Script & CSP Configuration', () => {
    it('loads exactly one async SDK v0.1.0 script with exact app project key and attributes (no data-consent)', () => {
      const html = fs.readFileSync(rootIndexHtmlPath, 'utf8');
      const dom = new JSDOM(html);
      const doc = dom.window.document;

      const sdkScripts = Array.from(doc.querySelectorAll('script[src*="analytics.min.js"]'));
      expect(sdkScripts).toHaveLength(1);

      const script = sdkScripts[0];
      expect(script.hasAttribute('async')).toBe(true);
      expect(script.getAttribute('src')).toBe(APP_ANALYTICS_CONFIG.cdnUrl);
      expect(script.getAttribute('data-project-key')).toBe(
        'pk_d6f607028832b42129015d8416d619f855f0f1c4af21067a'
      );
      expect(script.getAttribute('data-endpoint')).toBe(APP_ANALYTICS_CONFIG.endpoint);
      expect(script.getAttribute('data-schema-version')).toBe('2');
      expect(script.getAttribute('data-spa-navigation')).toBe('true');
      expect(script.getAttribute('data-attribution')).toBe('true');
      expect(script.getAttribute('data-scroll-depth')).toBe('true');
      expect(script.getAttribute('data-section-visibility')).toBe('true');
      expect(script.hasAttribute('data-consent')).toBe(false);
    });

    it('enforces CSP allowing cdn.analytics.talnova.io and api.analytics.talnova.io', () => {
      const html = fs.readFileSync(rootIndexHtmlPath, 'utf8');
      const dom = new JSDOM(html);
      const cspMeta = dom.window.document.querySelector('meta[http-equiv="Content-Security-Policy"]');
      expect(cspMeta).toBeTruthy();

      const csp = cspMeta?.getAttribute('content') || '';
      expect(csp).toContain("script-src 'self' 'unsafe-inline' https://cdn.analytics.talnova.io");
      expect(csp).toContain("connect-src 'self' https://api.analytics.talnova.io");
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("object-src 'none'");
    });
  });

  // =========================================================================
  // 2. Agreement-Based Initialization (No Cookie Banner) & Opt-Out
  // =========================================================================
  describe('2. Agreement-Based Initialization & Opt-Out', () => {
    it('grants analytics on init without a banner and emits sanitized page view once', () => {
      const state = initAppAnalytics();
      expect(state).toBe('granted');
      expect(getAppConsentState()).toBe('granted');

      trackAppCtaClick({ cta_id: 'sign_in', cta_location: 'login_card' });
      trackAppFormOutcome({ form_id: 'app_login', outcome: 'completed' });
      trackAppEvent('auth_session_event', {
        action: 'login_succeeded',
        role: 'admin',
        provider: 'local',
      });

      const queue = window.BehavioralAnalyticsQueue || [];
      expect(queue[0]).toEqual(['setConsent', 'granted']);
      expect(queue[1]).toEqual([
        'page',
        {
          url: 'https://app.talnovaonboard.com/login?utm_source=email',
          title: 'Talnova App Test',
        },
        { skipIfSameUrl: true },
      ]);
      expect(queue[2]).toEqual(['trackCtaClick', { cta_id: 'sign_in', cta_location: 'login_card' }]);
      expect(queue[3]).toEqual(['trackFormOutcome', { form_id: 'app_login', outcome: 'completed' }]);
      expect(queue[4]).toEqual([
        'track',
        'auth_session_event',
        { action: 'login_succeeded', role: 'admin', provider: 'local' },
      ]);
    });

    it('respects stored opt-out (denied) and blocks all events', () => {
      mockStorage.setItem(APP_ANALYTICS_CONSENT_STORAGE_KEY, 'denied');
      const state = initAppAnalytics();
      expect(state).toBe('denied');

      trackAppPageView();
      trackAppFeatureUse({ feature_key: 'journey_builder', action: 'create' });
      trackAppEvent('journey_lifecycle_event', { action: 'journey_created', count: null });

      expect(window.BehavioralAnalyticsQueue).toEqual([['setConsent', 'denied']]);
    });

    it('blocks further events immediately after runtime opt-out via setAppAnalyticsConsent("denied")', () => {
      initAppAnalytics();
      const countAfterInit = window.BehavioralAnalyticsQueue?.length || 0;
      expect(countAfterInit).toBe(2);

      setAppAnalyticsConsent('denied');
      expect(getAppConsentState()).toBe('denied');
      expect(mockStorage.getItem(APP_ANALYTICS_CONSENT_STORAGE_KEY)).toBe('denied');

      trackAppCtaClick({ cta_id: 'create_workspace', cta_location: 'register_workspace' });
      trackAppEvent('workspace_onboarding_signup', { action: 'workspace_created', role: 'owner' });

      const queue = window.BehavioralAnalyticsQueue || [];
      expect(queue).toHaveLength(countAfterInit + 1);
      expect(queue[queue.length - 1]).toEqual(['setConsent', 'denied']);
    });

    it('skips initialization and emission on /demo/* routes', () => {
      setDomUrl('https://app.talnovaonboard.com/demo/login');
      expect(isDemoRoutePath('/demo')).toBe(true);
      expect(isDemoRoutePath('/demo/journeys')).toBe(true);
      expect(isDemoRoutePath('/journeys')).toBe(false);

      const state = initAppAnalytics();
      expect(state).toBe('unknown');

      trackAppPageView();
      trackAppEvent('auth_session_event', { action: 'login_succeeded', role: 'employee', provider: 'local' });

      expect(window.BehavioralAnalyticsQueue).toBeUndefined();
    });
  });

  // =========================================================================
  // 3. Browser DNT & GPC Respect
  // =========================================================================
  describe('3. Browser DNT & GPC Signal Handling', () => {
    const cases: Array<{ label: string; apply: () => void; verify: () => void }> = [
      {
        label: 'navigator.doNotTrack = "1"',
        apply: () => Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true }),
        verify: () => expect(navigator.doNotTrack).toBe('1'),
      },
      {
        label: 'navigator.doNotTrack = "yes"',
        apply: () => Object.defineProperty(navigator, 'doNotTrack', { value: 'yes', configurable: true }),
        verify: () => expect(navigator.doNotTrack).toBe('yes'),
      },
      {
        label: 'window.doNotTrack = "1"',
        apply: () => {
          window.doNotTrack = '1';
        },
        verify: () => expect(window.doNotTrack).toBe('1'),
      },
      {
        label: 'navigator.msDoNotTrack = "1"',
        apply: () => Object.defineProperty(navigator, 'msDoNotTrack', { value: '1', configurable: true }),
        verify: () => expect((navigator as any).msDoNotTrack).toBe('1'),
      },
      {
        label: 'navigator.globalPrivacyControl = true',
        apply: () => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true }),
        verify: () => expect((navigator as any).globalPrivacyControl).toBe(true),
      },
    ];

    for (const tc of cases) {
      it(`keeps SDK denied and never overrides ${tc.label}`, () => {
        tc.apply();
        expect(isPrivacySignalActive()).toBe(true);

        const state = initAppAnalytics();
        expect(state).toBe('denied');

        setAppAnalyticsConsent('granted');
        trackAppPageView();
        trackAppEvent('auth_session_event', { action: 'login_succeeded', role: 'owner', provider: 'local' });

        const queue = window.BehavioralAnalyticsQueue || [];
        expect(queue.every((e) => e[0] === 'setConsent' && e[1] === 'denied')).toBe(true);
        tc.verify();
      });
    }
  });

  // =========================================================================
  // 4. Async Queue Cap & Direct SDK Dispatch
  // =========================================================================
  describe('4. Async Queue & Direct SDK Dispatch', () => {
    it('caps pre-load queue at 100 entries', () => {
      for (let i = 0; i < MAX_ANALYTICS_QUEUE_LENGTH + 20; i++) {
        callAnalytics('track', 'task_workflow_event', { action: 'task_created', status: null });
      }
      expect(window.BehavioralAnalyticsQueue?.length).toBe(MAX_ANALYTICS_QUEUE_LENGTH);
    });

    it('dispatches directly to window.BehavioralAnalytics when loaded', () => {
      const trackSpy = vi.fn();
      window.BehavioralAnalytics = { track: trackSpy };
      callAnalytics('track', 'course_learning_event', { action: 'lesson_completed', passed: null });
      expect(trackSpy).toHaveBeenCalledTimes(1);
      expect(window.BehavioralAnalyticsQueue).toBeUndefined();
    });
  });

  // =========================================================================
  // 5. URL Sanitization & Custom Event Allowlist
  // =========================================================================
  describe('5. URL Sanitization & Event Allowlist', () => {
    it('strips sensitive query params & hash fragments while keeping UTMs', () => {
      const cleaned = sanitizeAnalyticsUrl(
        'https://app.talnovaonboard.com/register?inviteToken=secret&resetToken=rst&email=a@b.com&state=xyz&utm_campaign=launch&utm_medium=social#token=123'
      );
      expect(cleaned).toBe(
        'https://app.talnovaonboard.com/register?utm_campaign=launch&utm_medium=social'
      );
    });

    it('rejects unconfigured custom event names', () => {
      initAppAnalytics();
      const countBefore = window.BehavioralAnalyticsQueue?.length || 0;
      trackAppEvent('not_a_configured_event' as any, {} as any);
      expect(window.BehavioralAnalyticsQueue?.length).toBe(countBefore);
    });
  });

  // =========================================================================
  // 6. Section Visibility Mapping & Source Coverage
  // =========================================================================
  describe('6. Section Visibility (data-ba-section) Mapping & Source Coverage', () => {
    it('maps main-app routes cleanly and returns undefined for /demo/* routes', () => {
      const expectations: Array<[string, string | undefined]> = [
        ['/', 'dashboard-overview'],
        ['/admin', 'dashboard-overview'],
        ['/employee', 'employee-onboarding-roadmap'],
        ['/manager', 'manager-team-operations'],
        ['/journeys', 'journeys-workspace'],
        ['/journeys/abc', 'journeys-workspace'],
        ['/ai-course-builder', 'ai-course-builder'],
        ['/tasks', 'tasks-checklist-workspace'],
        ['/tasks/it-ops', 'it-hardware-queue'],
        ['/workflows', 'workflows-rules-workspace'],
        ['/directory', 'employee-directory-workspace'],
        ['/profile', 'employee-directory-workspace'],
        ['/office-map', 'office-floor-map'],
        ['/buddy', 'buddy-mentorship-workspace'],
        ['/calendar', 'calendar-integration-workspace'],
        ['/kb', 'knowledge-base-workspace'],
        ['/knowledge-base/123', 'knowledge-base-workspace'],
        ['/documents/doc-1/sign', 'documents-esign-workspace'],
        ['/certificates', 'certificates-workspace'],
        ['/milestones', 'milestones-reviews-workspace'],
        ['/leaderboard', 'gamified-leaderboard'],
        ['/analytics', 'analytics-insights-dashboard'],
        ['/ai-assistant', 'ai-assistant-workspace'],
        ['/hr-ops', 'hr-operations-workspace'],
        ['/hr-ops/exceptions', 'hr-exceptions-workbench'],
        ['/kiosks/compliance', 'kiosk-fleet-workspace'],
        ['/settings', 'workspace-settings-panel'],
        ['/settings/sso', 'sso-identity-settings'],
        ['/settings/integrations', 'hris-integrations-workspace'],
        ['/super-admin', 'super-admin-console'],
        ['/super-admin/finance/invoices', 'super-admin-finance-console'],
        ['/super-admin/sales/leads', 'super-admin-sales-console'],
        ['/super-admin/observability/api', 'super-admin-observability-console'],
        ['/demo', undefined],
        ['/demo/journeys', undefined],
        ['/unknown-route', undefined],
      ];

      for (const [routePath, expected] of expectations) {
        expect(resolveAppSectionId(routePath), `Route "${routePath}"`).toBe(expected);
      }
    });

    it('keeps src/ JSX data-ba-section literals and resolveAppSectionId() in parity with ALLOWED_APP_SECTION_IDS', () => {
      const srcDir = path.join(rootDir, 'src');
      const tsxFiles: string[] = [];

      function walk(dir: string) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === 'tests') continue;
            walk(full);
          } else if (entry.name.endsWith('.tsx')) {
            tsxFiles.push(full);
          }
        }
      }
      walk(srcDir);

      const jsxLiterals = new Set<string>();
      const attrRegex = /data-ba-section="([^"]+)"/g;
      for (const filePath of tsxFiles) {
        const content = fs.readFileSync(filePath, 'utf8');
        let match: RegExpExecArray | null;
        while ((match = attrRegex.exec(content)) !== null) {
          jsxLiterals.add(match[1]);
        }
      }

      const allowlist = new Set<string>(ALLOWED_APP_SECTION_IDS);
      for (const literal of jsxLiterals) {
        expect(allowlist.has(literal), `Unexpected data-ba-section="${literal}"`).toBe(true);
      }

      const sampleRoutes = [
        '/',
        '/employee',
        '/manager',
        '/journeys',
        '/ai-course-builder',
        '/tasks',
        '/tasks/it-ops',
        '/workflows',
        '/directory',
        '/office-map',
        '/buddy',
        '/calendar',
        '/kb',
        '/documents',
        '/certificates',
        '/milestones',
        '/leaderboard',
        '/analytics',
        '/ai-assistant',
        '/hr-ops',
        '/hr-ops/exceptions',
        '/kiosks',
        '/settings',
        '/settings/sso',
        '/settings/integrations',
        '/super-admin',
        '/super-admin/finance',
        '/super-admin/sales',
        '/super-admin/observability',
      ];
      const resolvedIds = new Set(
        sampleRoutes.map((p) => resolveAppSectionId(p)).filter(Boolean) as string[]
      );

      for (const sectionId of ALLOWED_APP_SECTION_IDS) {
        expect(
          jsxLiterals.has(sectionId) || resolvedIds.has(sectionId),
          `Section ID "${sectionId}" is unused in JSX and resolveAppSectionId()`
        ).toBe(true);
      }
    });
  });

  // =========================================================================
  // 7. Exported Config JSON Parity Verification
  // =========================================================================
  describe('7. talnova-onboard-app-config-v1.json Parity', () => {
    it('matches format v1, schema v2, allowed origins, all 39 section IDs, and all 19 custom events', () => {
      expect(fs.existsSync(appConfigJsonPath)).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(appConfigJsonPath, 'utf8'));

      expect(parsed.format).toBe('behavioral-analytics.project-config');
      expect(parsed.format_version).toBe(1);
      expect(parsed.metadata?.source_project_name).toBe('Talnova Onboard App');
      expect(parsed.config?.timezone).toBe('UTC');
      expect(parsed.config?.allowed_origins).toEqual([
        'https://talnovaonboard.com',
        'https://app.talnovaonboard.com',
      ]);

      const settings = parsed.config?.settings;
      expect(settings?.schema_version).toBe(2);
      expect(settings?.event_capture?.page_views?.enabled).toBe(true);
      expect(settings?.event_capture?.spa_navigation?.enabled).toBe(true);
      expect(settings?.event_capture?.attribution?.enabled).toBe(true);
      expect(settings?.event_capture?.engagement?.scroll_depth?.enabled).toBe(true);
      expect(settings?.event_capture?.engagement?.scroll_depth?.thresholds).toEqual([25, 50, 75, 90, 100]);
      expect(settings?.event_capture?.engagement?.section_visibility?.enabled).toBe(true);
      expect(settings?.event_capture?.engagement?.section_visibility?.allowed_section_ids).toEqual([
        ...ALLOWED_APP_SECTION_IDS,
      ]);
      expect(ALLOWED_APP_SECTION_IDS).toHaveLength(39);

      expect(settings?.event_capture?.explicit_events).toEqual({
        cta_click: true,
        feature_use: true,
        form_outcome: true,
        signup: true,
        activation: true,
        conversion: true,
      });

      const configuredNames = (settings?.event_capture?.custom_events || []).map((e: any) => e.name);
      expect(configuredNames).toEqual([...ALLOWED_APP_CUSTOM_EVENTS]);
      expect(ALLOWED_APP_CUSTOM_EVENTS).toHaveLength(19);

      const validTypes = new Set(['string', 'number', 'boolean']);
      for (const evt of settings.event_capture.custom_events) {
        expect(evt.properties && typeof evt.properties === 'object').toBe(true);
        for (const propDef of Object.values<any>(evt.properties)) {
          expect(validTypes.has(propDef.type)).toBe(true);
          if (propDef.enum !== undefined) {
            expect(Array.isArray(propDef.enum)).toBe(true);
            expect(propDef.enum.length).toBeGreaterThan(0);
          }
          if (propDef.nullable !== undefined) {
            expect(typeof propDef.nullable).toBe('boolean');
          }
        }
      }
    });
  });
});
