import { useState, useEffect } from 'react';
import { pwaService } from '../services/pwa.service';
import { toast } from 'sonner';
import i18n from '../i18n';
import {
  trackAppConversion,
  trackAppEvent,
  trackAppFeatureUse,
} from '../analytics/behavioralAnalytics';

export function usePWAStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      trackAppEvent('pwa_offline_event', { action: 'connection_online', synced_count: null });
      toast.success(i18n.t('common:pwa.connectionRestored', 'Connection restored! Syncing offline progress...'));
      const count = await pwaService.flushOfflineQueue();
      if (count > 0) {
        trackAppFeatureUse({ feature_key: 'pwa_offline', action: 'sync_queue' });
        trackAppEvent('pwa_offline_event', { action: 'offline_queue_synced', synced_count: count });
        toast.success(i18n.t('common:pwa.syncedOfflineTasks', { count, defaultValue: 'Successfully synced {{count}} offline task completion(s)!' }));
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      trackAppEvent('pwa_offline_event', { action: 'connection_offline', synced_count: null });
      toast.warning(i18n.t('common:pwa.offlineWarning', 'You are currently offline. Field actions will be queued and synced automatically.'));
    };

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | null> => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult?.outcome === 'accepted') {
        trackAppFeatureUse({ feature_key: 'pwa_offline', action: 'install_accepted' });
        trackAppConversion({ conversion_key: 'pwa_installed' });
        trackAppEvent('pwa_offline_event', { action: 'install_accepted', synced_count: null });
        setIsInstallable(false);
      } else if (choiceResult?.outcome === 'dismissed') {
        trackAppFeatureUse({ feature_key: 'pwa_offline', action: 'install_dismissed' });
        trackAppEvent('pwa_offline_event', { action: 'install_dismissed', synced_count: null });
      }
      setDeferredPrompt(null);
      return choiceResult?.outcome || null;
    }
    return null;
  };

  return {
    isOnline,
    isInstallable,
    promptInstall,
  };
}
