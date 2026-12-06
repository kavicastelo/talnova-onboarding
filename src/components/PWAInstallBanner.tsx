import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Download, Smartphone, X, QrCode, Zap, WifiOff, Bell, Sparkles } from 'lucide-react';
import { usePWAStatus } from '../hooks/usePWA';
import { useRole } from '../context/RoleContext';
import { getMobilePlatformInfo } from '../utils/mobileBridge';
import { MobileAppExperienceModal } from './mobile/MobileAppExperienceModal';
import { toast } from 'sonner';

export const PWA_STORAGE_KEYS = {
  NEVER_SHOW: 'talnova_pwa_never_show',
  REMIND_LATER: 'talnova_pwa_remind_later',
};

const SNOOZE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours snooze

interface PWAInstallBannerProps {
  /** Optional delay before showing the popup in milliseconds (default: 10,000ms / 10s) */
  delayMs?: number;
}

export function PWAInstallBanner({ delayMs = 10000 }: PWAInstallBannerProps) {
  const { isInstallable, promptInstall } = usePWAStatus();
  const { role } = useRole();
  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const { t } = useTranslation('common');
  const platform = getMobilePlatformInfo();

  useEffect(() => {
    // 1. Check if already installed standalone or inside Capacitor
    const isStandalone =
      platform.isStandalone ||
      platform.isCapacitor ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches);

    if (isStandalone) {
      return;
    }

    // 2. Check if user opted to never show again
    const neverShow = localStorage.getItem(PWA_STORAGE_KEYS.NEVER_SHOW) === 'true';
    if (neverShow) {
      return;
    }

    // 3. Check if user opted for "remind me later" and snooze period is still active
    const remindLaterTimestamp = localStorage.getItem(PWA_STORAGE_KEYS.REMIND_LATER);
    if (remindLaterTimestamp) {
      const snoozeUntil = Number(remindLaterTimestamp);
      if (!isNaN(snoozeUntil) && Date.now() < snoozeUntil) {
        return;
      }
    }

    // 4. Start 10-second timer to show the custom install banner popup
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [platform.isStandalone, platform.isCapacitor, delayMs]);

  // Don't render if not yet triggered or explicitly dismissed
  if (!isVisible || isDismissed) {
    return null;
  }

  const roleTitle =
    role === 'employee'
      ? t('pwa.banner.employeeTitle', 'Install Talnova Employee App')
      : role === 'manager'
        ? t('pwa.banner.managerTitle', 'Install Talnova Manager Hub')
        : t('pwa.banner.title', 'Install Talnova App');

  const roleBadge =
    role === 'employee'
      ? t('pwa.banner.employeeBadge', 'Employee Edition')
      : role === 'manager'
        ? t('pwa.banner.managerBadge', 'Manager Edition')
        : t('pwa.banner.badge', 'Official App');

  const handleAction = async () => {
    if (isInstallable) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        setIsVisible(false);
        setIsDismissed(true);
      }
    } else {
      setShowModal(true);
    }
  };

  const handleRemindLater = () => {
    try {
      localStorage.setItem(
        PWA_STORAGE_KEYS.REMIND_LATER,
        String(Date.now() + SNOOZE_DURATION_MS)
      );
    } catch (e) {
      console.warn('Unable to persist remind later preference', e);
    }
    setIsVisible(false);
    setIsDismissed(true);
    toast.info(t('pwa.banner.remindLaterToast', 'We will remind you tomorrow!'));
  };

  const handleNeverShow = () => {
    try {
      localStorage.setItem(PWA_STORAGE_KEYS.NEVER_SHOW, 'true');
    } catch (e) {
      console.warn('Unable to persist never show preference', e);
    }
    setIsVisible(false);
    setIsDismissed(true);
    toast.info(t('pwa.banner.neverShowToast', 'App install prompt permanently disabled.'));
  };

  const handleClose = () => {
    setIsVisible(false);
    setIsDismissed(true);
  };

  return (
    <>
      {/* Floating Pop-up Banner Card */}
      <aside
        role="dialog"
        aria-label={roleTitle}
        data-testid="pwa-install-popup-card"
        className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 max-w-md w-[calc(100%-2rem)] sm:w-[420px] rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-5 shadow-2xl shadow-indigo-900/15 animate-in fade-in slide-in-from-bottom-5 duration-300 text-slate-900 overflow-hidden"
      >
        {/* Accent top gradient stripe */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600" />

        {/* Header row: App Icon, Badges & Close X */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 border border-slate-200 p-1.5 shadow-xs">
              <img
                src="/assets/logos/talnova-icon.png"
                alt="Talnova"
                className="h-full w-full object-contain"
              />
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-white">
                <Sparkles className="h-2 w-2 text-white" />
              </span>
            </div>
            <div>
              <div className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200/80 mb-0.5">
                <Smartphone className="h-3 w-3" />
                {roleBadge}
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                {roleTitle}
              </h3>
            </div>
          </div>

          <button
            data-testid="pwa-install-close-btn"
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            aria-label={t('pwa.banner.dismiss', 'Dismiss')}
            title={t('pwa.banner.dismiss', 'Dismiss')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Description */}
        <p className="text-xs text-slate-600 leading-relaxed mb-3.5">
          {t(
            'pwa.banner.descriptionLong',
            'Install the Talnova app on your device for lightning-fast performance, offline training access, and instant team notifications.'
          )}
        </p>

        {/* Feature Highlights Pills */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-100 p-1.5 px-2 text-[11px] font-medium text-slate-700">
            <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span className="truncate">{t('pwa.banner.featureSpeed', 'Fast Launch')}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-100 p-1.5 px-2 text-[11px] font-medium text-slate-700">
            <WifiOff className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
            <span className="truncate">{t('pwa.banner.featureOffline', 'Offline Sync')}</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-100 p-1.5 px-2 text-[11px] font-medium text-slate-700">
            <Bell className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">{t('pwa.banner.featureAlerts', 'Live Alerts')}</span>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="flex items-center gap-2 mb-3">
          <Button
            data-testid="pwa-install-confirm-btn"
            size="sm"
            onClick={handleAction}
            className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-semibold shadow-md shadow-indigo-600/20 py-2 text-xs rounded-xl"
          >
            <Download className="h-3.5 w-3.5" />
            {t('pwa.banner.install', 'Install App Now')}
          </Button>

          <Button
            data-testid="pwa-install-guide-btn"
            variant="outline"
            size="sm"
            onClick={() => setShowModal(true)}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 text-xs px-2.5 py-2 rounded-xl"
            title={t('pwa.banner.guideTitle', 'View Installation Guide & QR Code')}
          >
            <QrCode className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Options: "Remind me later" & "Never show again" */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
          <button
            type="button"
            data-testid="pwa-remind-later-btn"
            onClick={handleRemindLater}
            className="font-medium text-slate-600 hover:text-indigo-600 transition-colors py-1 px-1.5 rounded hover:bg-slate-50 cursor-pointer"
          >
            {t('pwa.banner.remindLater', 'Remind me later')}
          </button>

          <span className="text-slate-300">•</span>

          <button
            type="button"
            data-testid="pwa-never-show-btn"
            onClick={handleNeverShow}
            className="font-medium text-slate-400 hover:text-rose-600 transition-colors py-1 px-1.5 rounded hover:bg-rose-50 cursor-pointer"
          >
            {t('pwa.banner.neverShow', 'Never show again')}
          </button>
        </div>
      </aside>

      {/* Guide Modal */}
      <MobileAppExperienceModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        initialTab="install"
      />
    </>
  );
}

export default PWAInstallBanner;

