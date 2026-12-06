import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Smartphone,
  Download,
  QrCode,
  CheckCircle2,
  Share2,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Sparkles,
  Wifi,
  WifiOff,
  Laptop,
  ArrowRight,
  X
} from 'lucide-react';
import { Button } from '../Button';
import { usePWAStatus } from '../../hooks/usePWA';
import { useRole } from '../../context/RoleContext';
import { useNavigate } from 'react-router-dom';
import { getMobilePlatformInfo, triggerHaptic, shareMobileLink } from '../../utils/mobileBridge';
import { pwaService } from '../../services/pwa.service';
import { toast } from 'sonner';

interface MobileAppExperienceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'apps' | 'install' | 'qrcode';
}

export function MobileAppExperienceModal({
  isOpen,
  onClose,
  initialTab = 'apps'
}: MobileAppExperienceModalProps) {
  const [activeTab, setActiveTab] = useState<'apps' | 'install' | 'qrcode'>(initialTab);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<'employee' | 'manager' | 'it_admin'>('employee');
  const [offlinePendingCount, setOfflinePendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const { role, setRole } = useRole();
  const navigate = useNavigate();
  const { isOnline, isInstallable, promptInstall } = usePWAStatus();
  const platform = getMobilePlatformInfo();

  // Synchronize initial selected role with current active role
  useEffect(() => {
    if (role === 'manager') setSelectedRole('manager');
    else if (role === 'it_admin') setSelectedRole('it_admin');
    else setSelectedRole('employee');
  }, [role]);

  // Generate QR Code for Mobile Device handoff
  useEffect(() => {
    if (isOpen) {
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://talnova.app';
      const targetPath = selectedRole === 'manager' ? '/manager' : selectedRole === 'it_admin' ? '/tasks/it-ops' : '/employee';
      const fullUrl = `${baseUrl}${targetPath}?src=mobile_app_qr`;

      QRCode.toDataURL(fullUrl, {
        width: 260,
        margin: 1.5,
        color: {
          dark: '#1e1b4b',
          light: '#ffffff'
        }
      })
        .then((url) => setQrCodeUrl(url))
        .catch((err) => console.error('Failed to generate QR code', err));

      // Check offline queue count
      const queue = pwaService.getOfflineQueue();
      setOfflinePendingCount(queue.length);
    }
  }, [isOpen, selectedRole]);

  if (!isOpen) return null;

  const handleLaunchRoleApp = (targetRole: 'employee' | 'manager' | 'it_admin') => {
    triggerHaptic('medium');
    setRole(targetRole);
    if (targetRole === 'manager') {
      navigate('/manager');
    } else if (targetRole === 'it_admin') {
      navigate('/tasks/it-ops');
    } else {
      navigate('/employee');
    }
    onClose();
    toast.success(`Switched to Talnova ${targetRole.replace('_', ' ').toUpperCase()} Mobile Mode`);
  };

  const handleInstallClick = async () => {
    triggerHaptic('success');
    if (isInstallable) {
      await promptInstall();
    } else if (platform.isIOS) {
      setActiveTab('install');
    } else {
      toast.info('To install on this device, use your browser menu and select "Install app" or "Add to Home Screen".');
    }
  };

  const handleShareMobileApp = async () => {
    triggerHaptic('light');
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://talnova.app';
    const targetUrl = `${baseUrl}/${selectedRole === 'manager' ? 'manager' : 'employee'}`;
    const shared = await shareMobileLink(
      'Talnova Mobile App',
      'Access your onboarding tasks, team operations, and learning modules anywhere.',
      targetUrl
    );
    if (!shared && navigator.clipboard) {
      navigator.clipboard.writeText(targetUrl);
      toast.success('Mobile App link copied to clipboard!');
    }
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    triggerHaptic('medium');
    try {
      const count = await pwaService.flushOfflineQueue();
      setOfflinePendingCount(0);
      toast.success(count > 0 ? `Synced ${count} offline task(s) to server!` : 'All mobile offline actions are in sync.');
    } catch {
      toast.error('Sync failed. Please check network connectivity.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-2xl bg-card border border-border/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Talnova Brand & Badges */}
        <div className="relative p-5 sm:p-6 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 border-b border-border/40 text-white">
          <button
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="absolute top-4 right-4 p-2 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-white p-1.5 shadow-md flex items-center justify-center">
              <img src="/assets/logos/talnova-icon.png" alt="Talnova" className="h-full w-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold tracking-tight">Talnova Mobile Apps</h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> PWA Ready
                </span>
              </div>
              <p className="text-xs text-indigo-200 mt-0.5">
                Native-grade mobile experience for remote employees, managers & field crews
              </p>
            </div>
          </div>

          {/* Quick status bar */}
          <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {isOnline ? (
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                  <Wifi className="h-3.5 w-3.5" /> Online & Cloud-Synced
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                  <WifiOff className="h-3.5 w-3.5" /> Offline Mode Active
                </span>
              )}
              {offlinePendingCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-semibold">
                  {offlinePendingCount} queued actions
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {offlinePendingCount > 0 && (
                <button
                  onClick={handleManualSync}
                  disabled={isSyncing || !isOnline}
                  className="text-xs text-indigo-200 hover:text-white underline"
                >
                  {isSyncing ? 'Syncing...' : 'Sync Now'}
                </button>
              )}
              <button
                onClick={handleShareMobileApp}
                className="inline-flex items-center gap-1 text-white/80 hover:text-white px-2 py-1 rounded bg-white/10 text-[11px]"
              >
                <Share2 className="h-3 w-3" /> Share App Link
              </button>
            </div>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="flex border-b border-border bg-muted/30 px-4">
          <button
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('apps');
            }}
            className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'apps'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Smartphone className="h-4 w-4" /> End-User Mobile Apps
          </button>
          <button
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('qrcode');
            }}
            className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'qrcode'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <QrCode className="h-4 w-4" /> Scan with Phone
          </button>
          <button
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('install');
            }}
            className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'install'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Download className="h-4 w-4" /> Install as Native App
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* TAB 1: END-USER MOBILE APPS */}
          {activeTab === 'apps' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. EMPLOYEE MOBILE APP CARD */}
                <div
                  className={`relative p-5 rounded-xl border-2 transition-all flex flex-col justify-between ${
                    selectedRole === 'employee'
                      ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 shadow-md'
                      : 'border-border/60 hover:border-border bg-card'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="h-10 w-10 rounded-lg bg-indigo-600/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 flex items-center justify-center font-bold">
                        <GraduationCap className="h-5 w-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                        Employee App
                      </span>
                    </div>

                    <div>
                      <h4 className="text-base font-bold text-foreground">Talnova Employee Pocket</h4>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        Complete onboarding roadmap, mobile courses, checklist tasks, digital documents, and 1-on-1 buddy messaging.
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-1 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>Interactive 30/60/90 day roadmap</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>Offline document viewer & task sign-off</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>Buddy program & peer connections</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-border/40">
                    <Button
                      onClick={() => handleLaunchRoleApp('employee')}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs py-2 shadow-sm"
                    >
                      Launch Employee App <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                    </Button>
                  </div>
                </div>

                {/* 2. MANAGER FIELD APP CARD */}
                <div
                  className={`relative p-5 rounded-xl border-2 transition-all flex flex-col justify-between ${
                    selectedRole === 'manager'
                      ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 shadow-md'
                      : 'border-border/60 hover:border-border bg-card'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="h-10 w-10 rounded-lg bg-emerald-600/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 flex items-center justify-center font-bold">
                        <UserCheck className="h-5 w-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Manager App
                      </span>
                    </div>

                    <div>
                      <h4 className="text-base font-bold text-foreground">Talnova Manager Field Hub</h4>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        Team onboarding overview, 1-tap task approvals, milestone evaluations, and real-time team notifications.
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-1 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>1-Tap quick checklist approval</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>Milestone performance grading</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>Direct phone / email team roster</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-border/40">
                    <Button
                      onClick={() => handleLaunchRoleApp('manager')}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-2 shadow-sm"
                    >
                      Launch Manager App <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* 3. IT OPS & KIOSK CARD */}
              <div className="p-4 rounded-xl border border-border/70 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-500 font-bold shrink-0">
                    <Laptop className="h-5 w-5" />
                  </div>
                  <div>
                    <h5 className="text-sm font-semibold text-foreground">IT Hardware & Kiosk Terminal Apps</h5>
                    <p className="text-xs text-muted-foreground">
                      Field hardware provisioning queue and self-service touchscreen kiosk check-in terminals.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => {
                      triggerHaptic('light');
                      navigate('/tasks/it-ops');
                      onClose();
                    }}
                  >
                    IT Ops Queue
                  </Button>
                  <Button
                    size="sm"
                    className="text-xs bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={() => {
                      triggerHaptic('light');
                      navigate('/kiosk');
                      onClose();
                    }}
                  >
                    Launch Kiosk
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: QR CODE PHONE HANDOFF */}
          {activeTab === 'qrcode' && (
            <div className="flex flex-col items-center justify-center text-center space-y-4 py-2">
              <div className="flex items-center gap-2 p-1 bg-muted rounded-lg text-xs">
                <button
                  onClick={() => setSelectedRole('employee')}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    selectedRole === 'employee' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground'
                  }`}
                >
                  Employee App QR
                </button>
                <button
                  onClick={() => setSelectedRole('manager')}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    selectedRole === 'manager' ? 'bg-background shadow-xs text-foreground font-semibold' : 'text-muted-foreground'
                  }`}
                >
                  Manager App QR
                </button>
              </div>

              <div className="p-4 bg-white rounded-2xl shadow-xl border border-indigo-100 flex flex-col items-center">
                {qrCodeUrl ? (
                  <img src={qrCodeUrl} alt="Scan to open Talnova Mobile" className="h-56 w-56 object-contain" />
                ) : (
                  <div className="h-56 w-56 flex items-center justify-center bg-gray-50 rounded-lg">
                    <span className="text-xs text-gray-400">Generating QR code...</span>
                  </div>
                )}
                <span className="mt-2 text-[11px] font-semibold text-slate-700">
                  Scan with iPhone or Android Camera
                </span>
              </div>

              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Open {selectedRole === 'manager' ? 'Manager Hub' : 'Employee Portal'} on your Smartphone
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Point your phone's camera at the QR code above. It will immediately open the mobile app view. You can then tap "Add to Home Screen" to install it.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: INSTALL INSTRUCTIONS & PWA SETUP */}
          {activeTab === 'install' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                    Standalone Progressive Web App (PWA)
                  </h4>
                  <p className="text-xs text-indigo-800/80 dark:text-indigo-300">
                    Works offline, receives push notifications, and opens full-screen without browser bars.
                  </p>
                </div>
                <Button
                  onClick={handleInstallClick}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shrink-0"
                >
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  {isInstallable ? 'Install Now' : 'Add to Home Screen'}
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* iOS Instructions */}
                <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-md bg-muted flex items-center justify-center font-bold text-xs">
                      
                    </div>
                    <h5 className="text-xs font-bold text-foreground">Apple iOS (iPhone / iPad)</h5>
                  </div>
                  <ol className="text-xs text-muted-foreground space-y-2 list-decimal list-inside leading-relaxed">
                    <li>Open this page in <strong>Safari</strong> on your iPhone</li>
                    <li>Tap the <strong>Share</strong> button (box with upward arrow <Share2 className="h-3 w-3 inline text-primary" />)</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong> (<span className="font-semibold">+</span>)</li>
                    <li>Tap <strong>Add</strong> in the top right corner</li>
                  </ol>
                </div>

                {/* Android Instructions */}
                <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-md bg-muted flex items-center justify-center font-bold text-xs">
                      🤖
                    </div>
                    <h5 className="text-xs font-bold text-foreground">Google Android (Chrome / Edge)</h5>
                  </div>
                  <ol className="text-xs text-muted-foreground space-y-2 list-decimal list-inside leading-relaxed">
                    <li>Open this page in <strong>Chrome</strong></li>
                    <li>Tap the <strong>Install</strong> prompt at the top/bottom banner</li>
                    <li>Or tap the <strong>⋮ (three dots)</strong> menu icon</li>
                    <li>Select <strong>Install app</strong> or <strong>Add to Home Screen</strong></li>
                  </ol>
                </div>
              </div>

              {/* Native Packaging Note */}
              <div className="p-3.5 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground flex items-center justify-between">
                <div>
                  <span className="font-semibold text-foreground">Need Native APK / IPA Packages?</span>
                  <p className="text-[11px] mt-0.5">
                    This project includes complete Capacitor configuration (<code className="text-primary font-mono">capacitor.config.ts</code>) ready for iOS & Android app stores.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-muted/30 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>Encrypted local offline storage & anti-tamper security</span>
          </div>

          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export default MobileAppExperienceModal;
