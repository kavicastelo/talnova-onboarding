import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { getMobilePlatformInfo, triggerHaptic } from '../utils/mobileBridge';

describe('Branding, PWA Readiness & Mobile Apps Suite', () => {
  const rootDir = path.resolve(__dirname, '../../');

  // =========================================================================
  // 1. Branding Assets Integrity
  // =========================================================================
  describe('1. Brand Assets & Favicons Integrity', () => {
    it('verifies that Talnova full and icon logos exist in public/assets/logos/', () => {
      const fullLogoPath = path.join(rootDir, 'public/assets/logos/talnova-full.png');
      const iconLogoPath = path.join(rootDir, 'public/assets/logos/talnova-icon.png');

      expect(fs.existsSync(fullLogoPath)).toBe(true);
      expect(fs.statSync(fullLogoPath).size).toBeGreaterThan(1000);

      expect(fs.existsSync(iconLogoPath)).toBe(true);
      expect(fs.statSync(iconLogoPath).size).toBeGreaterThan(1000);
    });

    it('verifies that root favicons, apple touch icon, and PWA icons exist', () => {
      const faviconPath = path.join(rootDir, 'public/favicon.ico');
      const appleTouchPath = path.join(rootDir, 'public/apple-touch-icon.png');
      const pwa192Path = path.join(rootDir, 'public/pwa-192x192.png');
      const pwa512Path = path.join(rootDir, 'public/pwa-512x512.png');

      expect(fs.existsSync(faviconPath)).toBe(true);
      expect(fs.existsSync(appleTouchPath)).toBe(true);
      expect(fs.existsSync(pwa192Path)).toBe(true);
      expect(fs.existsSync(pwa512Path)).toBe(true);
    });
  });

  // =========================================================================
  // 2. PWA Web App Manifest Standards
  // =========================================================================
  describe('2. PWA Web App Manifest Verification', () => {
    const manifestPath = path.join(rootDir, 'public/manifest.json');

    it('contains a valid, compliant PWA manifest.json', () => {
      expect(fs.existsSync(manifestPath)).toBe(true);
      const content = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

      expect(content.name).toContain('Talnova');
      expect(content.short_name).toBe('Talnova');
      expect(content.display).toBe('standalone');
      expect(content.start_url).toBe('/');
      expect(content.theme_color).toBe('#4f46e5');

      // Verify icons
      expect(Array.isArray(content.icons)).toBe(true);
      expect(content.icons.length).toBeGreaterThanOrEqual(2);
      const hasMaskable = content.icons.some((i: any) => i.purpose?.includes('maskable'));
      expect(hasMaskable).toBe(true);

      // Verify shortcuts for end users (employee, manager)
      expect(Array.isArray(content.shortcuts)).toBe(true);
      const shortcutUrls = content.shortcuts.map((s: any) => s.url);
      expect(shortcutUrls).toContain('/employee');
      expect(shortcutUrls).toContain('/manager');
    });
  });

  // =========================================================================
  // 3. HTML Document PWA & Favicon Integration
  // =========================================================================
  describe('3. HTML Document Integration', () => {
    const indexPath = path.join(rootDir, 'index.html');

    it('contains links to modern favicons, manifest, and apple-mobile-web-app directives', () => {
      const html = fs.readFileSync(indexPath, 'utf8');

      expect(html).toContain('rel="manifest" href="/manifest.json"');
      expect(html).toContain('apple-touch-icon');
      expect(html).toContain('apple-mobile-web-app-capable');
      expect(html).toContain('apple-mobile-web-app-title');
      expect(html).toContain('Talnova');
      expect(html).toContain('viewport-fit=cover');
    });
  });

  // =========================================================================
  // 4. Mobile Platform Bridge Utilities
  // =========================================================================
  describe('4. Mobile Platform Bridge Utilities', () => {
    it('correctly evaluates platform detection without throwing in node/jsdom environment', () => {
      const info = getMobilePlatformInfo();
      expect(info).toHaveProperty('isMobile');
      expect(info).toHaveProperty('isIOS');
      expect(info).toHaveProperty('isAndroid');
      expect(info).toHaveProperty('isStandalone');
      expect(info).toHaveProperty('isCapacitor');
    });

    it('triggers haptic feedback gracefully when available or silent fallback', () => {
      expect(() => triggerHaptic('light')).not.toThrow();
      expect(() => triggerHaptic('success')).not.toThrow();
      expect(() => triggerHaptic('warning')).not.toThrow();
    });
  });

  // =========================================================================
  // 5. Capacitor Native App Configuration
  // =========================================================================
  describe('5. Native Mobile Packaging Configuration', () => {
    it('verifies capacitor.config.ts and capacitor.config.json exist with enterprise App ID', () => {
      const capTsPath = path.join(rootDir, 'capacitor.config.ts');
      const capJsonPath = path.join(rootDir, 'capacitor.config.json');

      expect(fs.existsSync(capTsPath)).toBe(true);
      expect(fs.existsSync(capJsonPath)).toBe(true);

      const capJson = JSON.parse(fs.readFileSync(capJsonPath, 'utf8'));
      expect(capJson.appId).toBe('com.talnova.onboarding');
      expect(capJson.appName).toBe('Talnova Onboarding');
      expect(capJson.webDir).toBe('dist');
    });
  });
});
