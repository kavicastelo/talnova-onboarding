import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import {
  ANALYTICS_CONFIG,
  ALLOWED_DEMO_CUSTOM_EVENTS,
  ALLOWED_DEMO_SECTION_IDS,
  MAX_ANALYTICS_QUEUE_LENGTH,
  callAnalytics,
  isPrivacySignalActive,
  resolveDemoSectionId,
  sanitizeAnalyticsUrl,
  trackActivation,
  trackConversion,
  trackCtaClick,
  trackDemoEvent,
  trackFeatureUse,
  trackFormOutcome,
  trackPageView,
} from '../../demo/src/analytics/behavioralAnalytics';
import {
  CONSENT_STORAGE_KEY,
  _resetConsentManagerForTests,
  getConsentState,
  initConsentManager,
  setConsentState,
  subscribeConsent,
} from '../../demo/src/analytics/consentManager';

const rootDir = path.resolve(__dirname, '../../');
const demoIndexHtmlPath = path.join(rootDir, 'demo/index.html');
const rootIndexHtmlPath = path.join(rootDir, 'index.html');
const configJsonPath = path.join(rootDir, 'demo/talnova-onboard-demo-config-v1.json');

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

describe('Behavioral Analytics SDK v0.1.0 Integration — Talnova Onboard Demo', () => {
  let originalWindow: any;
  let originalDocument: any;
  let originalNavigator: any;
  let originalLocalStorage: any;
  let mockStorage: ReturnType<typeof createStorageMock>;

  beforeEach(() => {
    originalWindow = (globalThis as any).window;
    originalDocument = (globalThis as any).document;
    originalNavigator = (globalThis as any).navigator;
    originalLocalStorage = (globalThis as any).localStorage;

    mockStorage = createStorageMock();

    const dom = new JSDOM('<!doctype html><html><head><title>Talnova Demo Test</title></head><body></body></html>', {
      url: 'https://demo.talnovaonboard.com/demo/login?utm_source=partner&token=secret123#frag',
    });

    (globalThis as any).window = dom.window;
    (globalThis as any).document = dom.window.document;
    Object.defineProperty(globalThis, 'navigator', {
      value: dom.window.navigator,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      configurable: true,
      writable: true,
    });

    _resetConsentManagerForTests();
  });

  afterEach(() => {
    _resetConsentManagerForTests();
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
  // 1. HTML Script Tag & CSP Directives Verification
  // =========================================================================
  describe('1. demo/index.html SDK Script & CSP Configuration', () => {
    it('loads exactly one async SDK v0.1.0 script with exact attributes and no data-consent shortcut', () => {
      const html = fs.readFileSync(demoIndexHtmlPath, 'utf8');
      const dom = new JSDOM(html);
      const doc = dom.window.document;

      const sdkScripts = Array.from(doc.querySelectorAll('script[src*="analytics.min.js"]'));
      expect(sdkScripts).toHaveLength(1);

      const script = sdkScripts[0];
      expect(script.hasAttribute('async')).toBe(true);
      expect(script.getAttribute('src')).toBe(ANALYTICS_CONFIG.cdnUrl);
      expect(script.getAttribute('data-project-key')).toBe(ANALYTICS_CONFIG.projectKey);
      expect(script.getAttribute('data-endpoint')).toBe(ANALYTICS_CONFIG.endpoint);
      expect(script.getAttribute('data-schema-version')).toBe('2');
      expect(script.getAttribute('data-spa-navigation')).toBe('true');
      expect(script.getAttribute('data-attribution')).toBe('true');
      expect(script.getAttribute('data-scroll-depth')).toBe('true');
      expect(script.getAttribute('data-section-visibility')).toBe('true');
      expect(script.hasAttribute('data-consent')).toBe(false);
    });

    it('enforces CSP allowing cdn.analytics.talnova.io and api.analytics.talnova.io in demo/index.html', () => {
      const html = fs.readFileSync(demoIndexHtmlPath, 'utf8');
      const dom = new JSDOM(html);
      const cspMeta = dom.window.document.querySelector('meta[http-equiv="Content-Security-Policy"]');
      expect(cspMeta).toBeTruthy();

      const csp = cspMeta?.getAttribute('content') || '';
      expect(csp).toContain("script-src 'self' 'unsafe-inline' https://cdn.analytics.talnova.io");
      expect(csp).toContain("connect-src 'self' https://api.analytics.talnova.io");
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("object-src 'none'");
    });

    it('leaves root index.html untouched without the demo SDK script', () => {
      const rootHtml = fs.readFileSync(rootIndexHtmlPath, 'utf8');
      expect(rootHtml).not.toContain(ANALYTICS_CONFIG.projectKey);
      expect(rootHtml).not.toContain('cdn.analytics.talnova.io/cdn/v0.1.0/analytics.min.js');
    });
  });

  // =========================================================================
  // 2. Async Queue & Direct SDK Dispatch
  // =========================================================================
  describe('2. Async-Safe Queue & Direct Dispatch', () => {
    it('queues calls to window.BehavioralAnalyticsQueue before SDK loads and caps queue at 100', () => {
      for (let i = 0; i < MAX_ANALYTICS_QUEUE_LENGTH + 25; i++) {
        callAnalytics('track', 'demo_nav_item_clicked', { index: i });
      }

      expect(Array.isArray(window.BehavioralAnalyticsQueue)).toBe(true);
      expect(window.BehavioralAnalyticsQueue?.length).toBe(MAX_ANALYTICS_QUEUE_LENGTH);
      expect(window.BehavioralAnalyticsQueue?.[0]).toEqual([
        'track',
        'demo_nav_item_clicked',
        { index: 0 },
      ]);
    });

    it('dispatches directly to window.BehavioralAnalytics methods once SDK is loaded', () => {
      const trackSpy = vi.fn();
      window.BehavioralAnalytics = { track: trackSpy };

      callAnalytics('track', 'demo_login_completed', {
        persona_role: 'employee',
        auth_method: 'preset_persona',
      });

      expect(trackSpy).toHaveBeenCalledTimes(1);
      expect(trackSpy).toHaveBeenCalledWith('demo_login_completed', {
        persona_role: 'employee',
        auth_method: 'preset_persona',
      });
      expect(window.BehavioralAnalyticsQueue).toBeUndefined();
    });
  });

  // =========================================================================
  // 3. Consent Gating Lifecycle (unknown / denied / granted / revoked)
  // =========================================================================
  describe('3. Consent Gating Lifecycle', () => {
    it('starts as unknown and blocks all events prior to explicit consent', () => {
      const state = initConsentManager();
      expect(state).toBe('unknown');
      expect(getConsentState()).toBe('unknown');

      trackPageView();
      trackCtaClick({ cta_id: 'enter_demo', cta_location: 'demo_login' });
      trackFeatureUse({ feature_key: 'email_sink', action: 'simulate' });
      trackFormOutcome({ form_id: 'demo_login', outcome: 'completed' });
      trackActivation({ milestone: 'demo_session_started' });
      trackConversion({ conversion_key: 'demo_extension_requested' });
      trackDemoEvent('demo_persona_selected', {
        persona_role: 'admin',
        company_tier: 'full_suite',
        source_location: 'demo_login',
      });

      expect(window.BehavioralAnalyticsQueue).toBeUndefined();
    });

    it('blocks all events when consent is denied and informs the SDK', () => {
      initConsentManager();
      setConsentState('denied');

      expect(getConsentState()).toBe('denied');
      expect(mockStorage.getItem(CONSENT_STORAGE_KEY)).toBe('denied');

      trackPageView();
      trackCtaClick({ cta_id: 'enter_demo', cta_location: 'demo_login' });
      trackDemoEvent('demo_reset_triggered', { outcome: 'confirmed' });

      expect(window.BehavioralAnalyticsQueue).toEqual([['setConsent', 'denied']]);
    });

    it('grants consent, emits sanitized page view with skipIfSameUrl, and allows configured events', () => {
      const listener = vi.fn();
      const unsubscribe = subscribeConsent(listener);

      initConsentManager();
      setConsentState('granted');

      expect(getConsentState()).toBe('granted');
      expect(listener).toHaveBeenCalledWith('granted');
      expect(mockStorage.getItem(CONSENT_STORAGE_KEY)).toBe('granted');

      trackCtaClick({ cta_id: 'enter_demo', cta_location: 'demo_login' });
      trackDemoEvent('demo_login_completed', {
        persona_role: 'employee',
        auth_method: 'preset_persona',
      });

      const queue = window.BehavioralAnalyticsQueue || [];
      expect(queue[0]).toEqual(['setConsent', 'granted']);
      expect(queue[1]).toEqual([
        'page',
        {
          url: 'https://demo.talnovaonboard.com/demo/login?utm_source=partner',
          title: 'Talnova Demo Test',
        },
        { skipIfSameUrl: true },
      ]);
      expect(queue[2]).toEqual([
        'trackCtaClick',
        { cta_id: 'enter_demo', cta_location: 'demo_login' },
      ]);
      expect(queue[3]).toEqual([
        'track',
        'demo_login_completed',
        { persona_role: 'employee', auth_method: 'preset_persona' },
      ]);

      unsubscribe();
    });

    it('immediately stops emitting events after consent is revoked (granted -> denied)', () => {
      initConsentManager();
      setConsentState('granted');
      const countAfterGrant = window.BehavioralAnalyticsQueue?.length || 0;
      expect(countAfterGrant).toBe(2); // setConsent('granted') + page()

      setConsentState('denied');
      expect(getConsentState()).toBe('denied');

      trackCtaClick({ cta_id: 'exit_demo', cta_location: 'demo_topbar' });
      trackDemoEvent('demo_session_ended', { reason: 'user_logout' });

      const queue = window.BehavioralAnalyticsQueue || [];
      expect(queue).toHaveLength(countAfterGrant + 1);
      expect(queue[queue.length - 1]).toEqual(['setConsent', 'denied']);
    });

    it('restores persisted granted consent cleanly on initConsentManager()', () => {
      mockStorage.setItem(CONSENT_STORAGE_KEY, 'granted');

      const state = initConsentManager();
      expect(state).toBe('granted');

      const queue = window.BehavioralAnalyticsQueue || [];
      expect(queue).toEqual([
        ['setConsent', 'granted'],
        [
          'page',
          {
            url: 'https://demo.talnovaonboard.com/demo/login?utm_source=partner',
            title: 'Talnova Demo Test',
          },
          { skipIfSameUrl: true },
        ],
      ]);
    });
  });

  // =========================================================================
  // 4. Do Not Track (DNT) & Global Privacy Control (GPC) Handling
  // =========================================================================
  describe('4. Browser DNT & GPC Respect', () => {
    const privacySignalCases: Array<{
      label: string;
      apply: () => void;
      assertUnmutated: () => void;
    }> = [
      {
        label: 'navigator.doNotTrack = "1"',
        apply: () => Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true }),
        assertUnmutated: () => expect(navigator.doNotTrack).toBe('1'),
      },
      {
        label: 'navigator.doNotTrack = "yes"',
        apply: () => Object.defineProperty(navigator, 'doNotTrack', { value: 'yes', configurable: true }),
        assertUnmutated: () => expect(navigator.doNotTrack).toBe('yes'),
      },
      {
        label: 'window.doNotTrack = "1"',
        apply: () => {
          window.doNotTrack = '1';
        },
        assertUnmutated: () => expect(window.doNotTrack).toBe('1'),
      },
      {
        label: 'navigator.msDoNotTrack = "1"',
        apply: () => Object.defineProperty(navigator, 'msDoNotTrack', { value: '1', configurable: true }),
        assertUnmutated: () => expect((navigator as any).msDoNotTrack).toBe('1'),
      },
      {
        label: 'navigator.globalPrivacyControl = true',
        apply: () => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true }),
        assertUnmutated: () => expect((navigator as any).globalPrivacyControl).toBe(true),
      },
    ];

    for (const testCase of privacySignalCases) {
      it(`blocks analytics and keeps SDK denied when ${testCase.label}`, () => {
        testCase.apply();
        expect(isPrivacySignalActive()).toBe(true);

        mockStorage.setItem(CONSENT_STORAGE_KEY, 'granted');
        initConsentManager();
        setConsentState('granted');

        trackPageView();
        trackCtaClick({ cta_id: 'enter_demo', cta_location: 'demo_login' });
        trackDemoEvent('demo_login_completed', {
          persona_role: 'admin',
          auth_method: 'preset_persona',
        });

        const queue = window.BehavioralAnalyticsQueue || [];
        expect(queue.every((entry) => entry[0] === 'setConsent' && entry[1] === 'denied')).toBe(true);
        testCase.assertUnmutated();
      });
    }
  });

  // =========================================================================
  // 5. URL Sanitization & Custom Event Allowlist
  // =========================================================================
  describe('5. URL Sanitization & Strict Event Allowlist', () => {
    it('strips sensitive query parameters and hash fragments while retaining UTM parameters', () => {
      const sanitized = sanitizeAnalyticsUrl(
        'https://demo.talnovaonboard.com/demo/invite?token=abc&email=user@example.com&code=999&utm_source=linkedin&utm_campaign=q4#access_token=xyz'
      );

      expect(sanitized).toBe(
        'https://demo.talnovaonboard.com/demo/invite?utm_source=linkedin&utm_campaign=q4'
      );
    });

    it('rejects unconfigured custom event names even after consent is granted', () => {
      initConsentManager();
      setConsentState('granted');
      const countAfterGrant = window.BehavioralAnalyticsQueue?.length || 0;

      trackDemoEvent('unconfigured_random_event' as any, {} as any);

      expect(window.BehavioralAnalyticsQueue?.length).toBe(countAfterGrant);
    });
  });

  // =========================================================================
  // 6. Exported Config JSON Parity Verification
  // =========================================================================
  describe('6. demo/talnova-onboard-demo-config-v1.json Parity', () => {
    it('matches project config format v1, schema v2, allowed origins, and exact custom events allowlist', () => {
      expect(fs.existsSync(configJsonPath)).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(configJsonPath, 'utf8'));

      expect(parsed.format).toBe('behavioral-analytics.project-config');
      expect(parsed.format_version).toBe(1);
      expect(parsed.metadata?.source_project_name).toBe('Talnova Onboard Demo');
      expect(parsed.config?.timezone).toBe('UTC');
      expect(parsed.config?.allowed_origins).toEqual([
        'https://demo.talnovaonboard.com',
        'https://talnovaonboard.com',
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
        ...ALLOWED_DEMO_SECTION_IDS,
      ]);
      expect(ALLOWED_DEMO_SECTION_IDS.length).toBeGreaterThan(0);
      for (const sectionId of ALLOWED_DEMO_SECTION_IDS) {
        expect(sectionId).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      }
      expect(settings?.event_capture?.explicit_events).toEqual({
        cta_click: true,
        feature_use: true,
        form_outcome: true,
        signup: true,
        activation: true,
        conversion: true,
      });

      const configuredNames = (settings?.event_capture?.custom_events || []).map((e: any) => e.name);
      expect(configuredNames).toEqual([...ALLOWED_DEMO_CUSTOM_EVENTS]);

      // Verify only supported schema types are used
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

  // =========================================================================
  // 7. Section Visibility (data-ba-section) Mapping & Source Coverage
  // =========================================================================
  describe('7. Section Visibility (data-ba-section) Mapping & Source Coverage', () => {
    it('resolves subdomain and /demo subpath routes and leaves self-tagged routes undefined', () => {
      const routeExpectations: Array<[string, string | undefined]> = [
        ['/', 'dashboard-overview'],
        ['/demo', 'dashboard-overview'],
        ['/demo/', 'dashboard-overview'],
        ['/admin', 'dashboard-overview'],
        ['/demo/employee', 'dashboard-overview'],
        ['/demo/manager', 'dashboard-overview'],
        ['/journeys', 'journeys-workspace'],
        ['/demo/journeys/123', 'journeys-workspace'],
        ['/demo/course/456', 'journeys-workspace'],
        ['/demo/ai-course-builder', 'ai-course-builder'],
        ['/tasks/it-ops', 'it-hardware-queue'],
        ['/demo/tasks/it-ops', 'it-hardware-queue'],
        ['/tasks', 'tasks-checklist-workspace'],
        ['/demo/tasks', 'tasks-checklist-workspace'],
        ['/demo/workflows', 'workflows-rules-workspace'],
        ['/demo/directory', 'employee-directory-workspace'],
        ['/demo/directory/emp-1', 'employee-directory-workspace'],
        ['/demo/profile', 'employee-directory-workspace'],
        ['/demo/office-map', 'office-floor-map'],
        ['/demo/buddy', 'buddy-mentorship-workspace'],
        ['/demo/calendar', 'calendar-integration-workspace'],
        ['/demo/kb', 'knowledge-base-workspace'],
        ['/demo/kb/article-1', 'knowledge-base-workspace'],
        ['/demo/documents', 'documents-esign-workspace'],
        ['/demo/documents/doc-1/sign', 'documents-esign-workspace'],
        ['/demo/certificates', 'certificates-workspace'],
        ['/demo/certificates/cert-1', 'certificates-workspace'],
        ['/demo/milestones', 'milestones-reviews-workspace'],
        ['/demo/leaderboard', 'gamified-leaderboard'],
        ['/demo/analytics', 'analytics-insights-dashboard'],
        ['/demo/ai-assistant', 'ai-assistant-workspace'],
        ['/demo/hr-ops', 'hr-operations-workspace'],
        ['/demo/hr-ops/exceptions', 'hr-operations-workspace'],
        ['/demo/kiosk/terminal', 'kiosk-fleet-workspace'],
        ['/demo/settings/sso', 'settings-integrations-workspace'],
        ['/super-admin/users', 'super-admin-console'],
        ['/demo/super-admin/organizations/org-1', 'super-admin-console'],
        // Self-tagged routes (must return undefined so no duplicate wrapper is added)
        ['/demo/inbox', undefined],
        ['/inbox', undefined],
        ['/demo/403', undefined],
        ['/403', undefined],
        ['/demo/nonexistent', undefined],
      ];

      for (const [routePath, expectedSection] of routeExpectations) {
        expect(resolveDemoSectionId(routePath), `Route "${routePath}"`).toBe(expectedSection);
      }
    });

    it('keeps demo/src JSX data-ba-section literals in exact parity with ALLOWED_DEMO_SECTION_IDS', () => {
      const demoSrcDir = path.join(rootDir, 'demo/src');
      const tsxFiles: string[] = [];

      function walk(dir: string) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else if (entry.name.endsWith('.tsx')) {
            tsxFiles.push(full);
          }
        }
      }
      walk(demoSrcDir);

      const jsxLiterals = new Set<string>();
      const attrRegex = /data-ba-section="([^"]+)"/g;
      for (const filePath of tsxFiles) {
        const content = fs.readFileSync(filePath, 'utf8');
        let match: RegExpExecArray | null;
        while ((match = attrRegex.exec(content)) !== null) {
          jsxLiterals.add(match[1]);
        }
      }

      const allowlist = new Set<string>(ALLOWED_DEMO_SECTION_IDS);
      for (const literal of jsxLiterals) {
        expect(allowlist.has(literal), `Unexpected data-ba-section="${literal}"`).toBe(true);
      }

      const samplePaths = [
        '/',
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
        '/kiosk',
        '/settings',
        '/super-admin',
      ];
      const resolvedIds = new Set(
        samplePaths.map((p) => resolveDemoSectionId(p)).filter(Boolean) as string[]
      );

      for (const sectionId of ALLOWED_DEMO_SECTION_IDS) {
        expect(
          jsxLiterals.has(sectionId) || resolvedIds.has(sectionId),
          `Section ID "${sectionId}" is not used in JSX or resolveDemoSectionId()`
        ).toBe(true);
      }
    });
  });
});
