/**
 * Mobile App Bridge Utility
 * Provides native bridge capabilities for Standalone PWA and Capacitor mobile containers:
 * - Haptic feedback vibration
 * - Platform detection (iOS, Android, PWA Standalone, Desktop)
 * - Safe area insets & mobile status bar theming
 * - Native share API integration
 */

export interface MobilePlatformInfo {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean; // Installed as PWA to home screen
  isCapacitor: boolean;
}

export const getMobilePlatformInfo = (): MobilePlatformInfo => {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      isIOS: false,
      isAndroid: false,
      isStandalone: false,
      isCapacitor: false,
    };
  }

  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(userAgent);
  const isMobile = isIOS || isAndroid || /mobile|tablet/.test(userAgent);
  
  const isStandalone =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    (window.navigator as any).standalone === true ||
    (typeof document !== 'undefined' && document.referrer?.includes('android-app://'));

  const isCapacitor = Boolean((window as any).Capacitor?.isNativePlatform?.());

  return {
    isMobile,
    isIOS,
    isAndroid,
    isStandalone,
    isCapacitor,
  };
};

/**
 * Triggers light haptic feedback on supported mobile devices
 */
export const triggerHaptic = (style: 'light' | 'medium' | 'success' | 'warning' = 'light') => {
  if (typeof window === 'undefined') return;

  // Check Capacitor Haptics plugin if available
  const capacitor = (window as any).Capacitor;
  if (capacitor?.Plugins?.Haptics) {
    try {
      if (style === 'success' || style === 'warning') {
        capacitor.Plugins.Haptics.notification({ type: style === 'success' ? 'SUCCESS' : 'WARNING' });
      } else {
        capacitor.Plugins.Haptics.impact({ style: style.toUpperCase() });
      }
      return;
    } catch {
      // Fallback to web vibration
    }
  }

  // Web Vibration API fallback
  if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
    try {
      switch (style) {
        case 'light':
          navigator.vibrate(12);
          break;
        case 'medium':
          navigator.vibrate(25);
          break;
        case 'success':
          navigator.vibrate([15, 60, 20]);
          break;
        case 'warning':
          navigator.vibrate([30, 80, 40]);
          break;
      }
    } catch {
      // Ignore vibration errors
    }
  }
};

/**
 * Native share handler for mobile devices
 */
export const shareMobileLink = async (title: string, text: string, url: string = window.location.href): Promise<boolean> => {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return true;
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.warn('Mobile share failed:', err);
      }
      return false;
    }
  }
  return false;
};
