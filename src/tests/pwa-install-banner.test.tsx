import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { JSDOM } from 'jsdom';
import { PWAInstallBanner, PWA_STORAGE_KEYS } from '../components/PWAInstallBanner';
import { RoleProvider } from '../context/RoleContext';

// Mock Sonner toast
vi.mock('sonner', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock react-i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback?: string) => fallback || _key,
  }),
  initReactI18next: {
    type: '3rdParty',
    init: vi.fn(),
  },
}));

describe('Custom PWA Install App Banner Pop-up', () => {
  let dom: JSDOM;
  let container: HTMLDivElement;
  let root: any;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
      url: 'http://localhost/',
      pretendToBeVisual: true,
    });

    globalThis.window = dom.window as any;
    globalThis.document = dom.window.document as any;
    globalThis.Node = dom.window.Node as any;
    globalThis.Element = dom.window.Element as any;
    globalThis.HTMLElement = dom.window.HTMLElement as any;
    globalThis.HTMLButtonElement = dom.window.HTMLButtonElement as any;
    globalThis.localStorage = dom.window.localStorage as any;

    localStorage.clear();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    if (container && document.body.contains(container)) {
      document.body.removeChild(container);
    }
    vi.useRealTimers();
  });

  it('remains hidden immediately upon initialization before the 10-second timer', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={10000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();

    // Advance 5 seconds — still not visible
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();
  });

  it('pops up after 10 seconds with Install, Remind me later, and Never show again options', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={10000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    // Advance full 10 seconds
    act(() => {
      vi.advanceTimersByTime(10000);
    });

    // Pop-up card should now be visible
    const popup = container.querySelector('[data-testid="pwa-install-popup-card"]');
    expect(popup).not.toBeNull();

    // Verify presence of buttons
    expect(container.querySelector('[data-testid="pwa-install-confirm-btn"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="pwa-remind-later-btn"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="pwa-never-show-btn"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="pwa-install-close-btn"]')).not.toBeNull();
  });

  it('closes popup and sets 24h snooze in localStorage when clicking "Remind me later"', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={1000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    const remindBtn = container.querySelector('[data-testid="pwa-remind-later-btn"]') as HTMLButtonElement;
    expect(remindBtn).not.toBeNull();

    act(() => {
      remindBtn.click();
    });

    // Popup should disappear
    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();

    // localStorage should contain snooze timestamp in the future
    const snoozeTime = Number(localStorage.getItem(PWA_STORAGE_KEYS.REMIND_LATER));
    expect(snoozeTime).toBeGreaterThan(Date.now());
  });

  it('closes popup and sets permanent flag in localStorage when clicking "Never show again"', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={1000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    const neverBtn = container.querySelector('[data-testid="pwa-never-show-btn"]') as HTMLButtonElement;
    expect(neverBtn).not.toBeNull();

    act(() => {
      neverBtn.click();
    });

    // Popup should disappear
    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();

    // localStorage should contain permanent 'true' flag
    expect(localStorage.getItem(PWA_STORAGE_KEYS.NEVER_SHOW)).toBe('true');
  });

  it('does NOT display popup if "Never show again" was previously selected', () => {
    localStorage.setItem(PWA_STORAGE_KEYS.NEVER_SHOW, 'true');

    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={1000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();
  });

  it('does NOT display popup if active "Remind me later" snooze timestamp exists', () => {
    // Snooze 24 hours into the future
    localStorage.setItem(PWA_STORAGE_KEYS.REMIND_LATER, String(Date.now() + 86400000));

    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={1000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();
  });

  it('closes popup when X button is clicked', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <RoleProvider>
            <PWAInstallBanner delayMs={1000} />
          </RoleProvider>
        </MemoryRouter>
      );
    });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    const closeBtn = container.querySelector('[data-testid="pwa-install-close-btn"]') as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();

    act(() => {
      closeBtn.click();
    });

    expect(container.querySelector('[data-testid="pwa-install-popup-card"]')).toBeNull();
  });
});
