import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight, KeyRound, CheckCircle2, User } from 'lucide-react';
import { Button } from '../components/Button';
import { useRole } from '../context/RoleContext';
import { applyProfileLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { authService } from '../services/auth.service';
import { ssoService, SSODiscoveryResult } from '../services/sso.service';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { getErrorMessage, clearAccessToken } from '../api/client';
import { secureStorage } from '../utils/secureStorage';
import {
  normalizeAppRole,
  trackAppActivation,
  trackAppCtaClick,
  trackAppEvent,
  trackAppFormOutcome,
} from '../analytics/behavioralAnalytics';

export function Login() {
  const navigate = useNavigate();
  const { syncAuthRoles, refreshFeatures } = useRole();
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Enterprise SSO State (UJ-AUTH-005)
  const [ssoDiscovery, setSsoDiscovery] = useState<SSODiscoveryResult | null>(null);
  const [discoveringSSO, setDiscoveringSSO] = useState(false);
  const [ssoInitiating, setSsoInitiating] = useState(false);

  // First-Login Forced Password Reset State
  const [showFirstLoginModal, setShowFirstLoginModal] = useState(false);
  const [pendingLoginData, setPendingLoginData] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // In-memory credential scrubbing on unmount
  useEffect(() => {
    return () => {
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
    };
  }, []);

  // Automatic Domain Discovery on email change
  useEffect(() => {
    const trimmed = email.trim();
    if (!trimmed.includes('@') || !trimmed.split('@')[1]?.includes('.')) {
      setSsoDiscovery(null);
      return;
    }

    const timer = setTimeout(async () => {
      setDiscoveringSSO(true);
      try {
        const result = await ssoService.discoverDomain(trimmed);
        if (result && (result.ssoEnabled || result.enabled)) {
          setSsoDiscovery(result);
          trackAppEvent('auth_session_event', {
            action: 'sso_domain_discovered',
            role: null,
            provider: result.provider || 'enterprise',
          });
        } else {
          setSsoDiscovery(null);
        }
      } catch {
        setSsoDiscovery(null);
      } finally {
        setDiscoveringSSO(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [email]);

  const handleSSOInitiate = async () => {
    if (!email) {
      toast.error(t('login.ssoEnterEmail'));
      return;
    }
    setSsoInitiating(true);
    try {
      const provider = ssoDiscovery?.provider || 'enterprise';
      trackAppCtaClick({ cta_id: 'sso_sign_in', cta_location: 'login_card' });
      trackAppEvent('auth_session_event', {
        action: 'sso_initiated',
        role: null,
        provider,
      });
      const init = await ssoService.initiateSSO(email);
      const providerName = (ssoDiscovery?.provider || 'Enterprise').toUpperCase();
      toast.success(t('login.ssoRedirecting', { provider: providerName }));
      if (init.authUrl) {
        // In real browser or test flow, redirect or navigate
        setTimeout(() => {
          window.location.href = init.authUrl;
        }, 300);
      }
    } catch (err: any) {
      toast.error(getErrorMessage(err) || t('login.ssoFailed'));
    } finally {
      setSsoInitiating(false);
    }
  };

  const completeLoginTransition = (loginData: any) => {
    const backendRole = loginData.user?.role;
    const backendRoles = loginData.user?.roles || (backendRole ? [backendRole] : []);

    applyProfileLanguage(loginData.user?.preferences?.language);

    let userRole: 'admin' | 'employee' | 'super_admin' | 'manager' | 'hr_admin' | 'it_admin' = 'employee';
    if (backendRole === 'super_admin') {
      userRole = 'super_admin';
    } else if (backendRole === 'owner' || backendRole === 'admin') {
      userRole = 'admin';
    } else if (backendRole === 'manager') {
      userRole = 'manager';
    } else if (backendRole === 'hr_admin') {
      userRole = 'hr_admin';
    } else if (backendRole === 'it_admin') {
      userRole = 'it_admin';
    }

    syncAuthRoles(userRole as any, backendRoles as any);
    refreshFeatures().catch(() => { });
    toast.success(t('login.success'));

    // In-memory credential scrubbing
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPendingLoginData(null);

    if (userRole === 'super_admin') {
      navigate('/super-admin');
    } else if (userRole === 'admin' || userRole === 'hr_admin') {
      navigate('/');
    } else if (userRole === 'it_admin') {
      navigate('/tasks/it-ops');
    } else if (userRole === 'manager') {
      navigate('/manager');
    } else {
      navigate('/employee');
    }
  };

  // Handle session timeout notification from inactivity redirects
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('reason') === 'session_timeout') {
      toast.info(t('sessionTimeout.expiredToast', 'Your session has expired due to inactivity. Please sign in again.'));
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error(t('login.errorEmpty'));
      return;
    }

    setLoading(true);
    trackAppCtaClick({ cta_id: 'sign_in', cta_location: 'login_card' });
    try {
      clearAccessToken();
      secureStorage.removeToken();
      secureStorage.clearRoleCache();
      localStorage.removeItem('user_features');
      localStorage.removeItem('talnova_last_activity');
      const loginData = await authService.login(email, password);

      trackAppFormOutcome({ form_id: 'app_login', outcome: 'completed' });
      trackAppEvent('auth_session_event', {
        action: 'login_succeeded',
        role: normalizeAppRole(loginData.user?.role),
        provider: 'local',
      });
      trackAppActivation({ milestone: 'login_completed' });

      // Check if user is required to change password on first login
      if (loginData.user?.mustChangePassword) {
        setPendingLoginData(loginData);
        setShowFirstLoginModal(true);
        return;
      }

      completeLoginTransition(loginData);
    } catch (err: any) {
      trackAppFormOutcome({ form_id: 'app_login', outcome: 'failed' });
      trackAppEvent('auth_session_event', {
        action: 'login_failed',
        role: null,
        provider: 'local',
      });
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFirstLoginChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || !confirmPassword) {
      toast.error(t('login.errorEmpty'));
      return;
    }

    if (newPassword.length < 8) {
      toast.error(t('register.invitation.passwordMinLength', 'Password must be at least 8 characters.'));
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error(t('register.invitation.passwordsDoNotMatch', 'Passwords do not match.'));
      return;
    }

    if (newPassword === password) {
      toast.error('New password must be different from your current temporary password.');
      return;
    }

    setIsChangingPassword(true);
    try {
      await authService.changePassword({
        currentPassword: password,
        newPassword
      });

      trackAppFormOutcome({ form_id: 'app_first_login_password_change', outcome: 'completed' });
      trackAppEvent('auth_session_event', {
        action: 'first_login_password_changed',
        role: normalizeAppRole(pendingLoginData?.user?.role),
        provider: 'local',
      });

      toast.success(t('resetPassword.toastSuccess', 'Password updated successfully! Welcome aboard.'));

      const updatedLoginData = {
        ...pendingLoginData,
        user: {
          ...pendingLoginData?.user,
          mustChangePassword: false,
        }
      };

      setShowFirstLoginModal(false);
      const toComplete = updatedLoginData;
      setPendingLoginData(null);
      completeLoginTransition(toComplete);
    } catch (err: any) {
      trackAppFormOutcome({ form_id: 'app_first_login_password_change', outcome: 'failed' });
      toast.error(getErrorMessage(err) || 'Failed to update password');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleCancelFirstLogin = async () => {
    await authService.logout().catch(() => undefined);
    setShowFirstLoginModal(false);
    setPendingLoginData(null);
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast.info('Sign-in cancelled. Please change your password to access your workspace.');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.08),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.05),transparent_40%)]" />

      <div
        data-ba-section="login-card"
        className="relative w-full max-w-md space-y-8 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/60"
      >
        <div className="flex flex-col items-center justify-center text-center">
          <div className="relative mb-3 flex items-center justify-center">
            <div className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-emerald-400 opacity-20 blur-xl pointer-events-none" />
            <img
              src="/assets/logos/talnova-icon.png"
              alt="Talnova"
              className="relative h-12 sm:h-14 object-contain drop-shadow-sm"
            />
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {t('login.title')}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
            {t('login.subtitle')}
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4 rounded-md">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {t('login.identifierLabel', { defaultValue: 'Email, Employee ID, or Phone' })}
                </label>
                {discoveringSSO && (
                  <span className="text-[11px] text-indigo-600 animate-pulse">{t('login.checkingSso')}</span>
                )}
              </div>
              <div className="relative mt-1">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  {email.includes('@') ? <Mail className="h-4 w-4" /> : <User className="h-4 w-4" />}
                </span>
                <input
                  id="login-email-input"
                  type="text"
                  required
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('login.identifierPlaceholder', { defaultValue: 'name@company.com, EMP-1049, or +15550199' })}
                  className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* SSO Discovery Banner (UJ-AUTH-005 Happy Path step 5) */}
            {ssoDiscovery && (ssoDiscovery.ssoEnabled || ssoDiscovery.enabled) && (
              <div
                id="sso-discovery-banner"
                className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-4 space-y-3 transition-all duration-300"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-indigo-100 p-2 text-indigo-600 mt-0.5">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-indigo-950 flex items-center gap-1.5">
                      {t('login.ssoAvailable')}
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    </h4>
                    <p className="text-xs text-indigo-800/80 leading-relaxed">
                      {t('login.ssoSubtitle')}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  id="sso-sign-in-button"
                  disabled={ssoInitiating}
                  onClick={handleSSOInitiate}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 font-medium shadow-sm flex items-center justify-center gap-2"
                >
                  {ssoInitiating ? (
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      {t('login.signInSso')}
                    </>
                  )}
                </Button>
                {ssoDiscovery.enforceSSO && (
                  <p className="text-[11px] text-amber-700 text-center font-medium">
                    {t('login.ssoEnforced')}
                  </p>
                )}
              </div>
            )}

            {/* Standard Password Entry (Always visible when SSO is optional or not discovered) */}
            {(!ssoDiscovery || !ssoDiscovery.enforceSSO) && (
              <div id="standard-password-section">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    {t('login.passwordLabel')}
                  </label>
                  <Link to="/forgot-password" className="text-xs font-medium text-indigo-600 hover:text-indigo-700">
                    {t('login.forgotPassword')}
                  </Link>
                </div>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    id="login-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required={!ssoDiscovery?.enforceSSO}
                    autoComplete="current-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('login.passwordPlaceholder')}
                    className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          {(!ssoDiscovery || !ssoDiscovery.enforceSSO) && (
            <Button
              id="standard-login-submit"
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-white hover:bg-indigo-700 shadow-sm"
            >
              {loading ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  {t('login.signIn')}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          )}
        </form>

        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            {t('login.noWorkspace')}{' '}
            <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
              {t('login.createOrg')}
            </Link>
          </p>
          <LanguageSwitcher variant="full" />
        </div>
      </div>

      {/* First-Login Forced Password Reset Dialog */}
      {showFirstLoginModal && (
        <div
          id="first-login-modal-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            id="first-login-modal"
            className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 p-2.5 text-amber-600 border border-amber-200">
                <KeyRound className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {t('login.firstLoginTitle', 'Set Your Permanent Password')}
                </h3>
                <p className="text-xs text-amber-600 font-medium">
                  First-Time Authentication Required
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-6">
              {t('login.firstLoginSubtitle', 'Your account was provisioned with a temporary password. Please set a new secure password before accessing your workspace.')}
            </p>

            <form onSubmit={handleFirstLoginChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  {t('login.newPasswordLabel', 'New Password')}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    id="first-login-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-form-type="other"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  {t('login.confirmPasswordLabel', 'Confirm New Password')}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    id="first-login-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-form-type="other"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5">
                  <div className={`h-1.5 w-1.5 rounded-full ${newPassword.length >= 8 ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  <span className={newPassword.length >= 8 ? 'text-emerald-600 font-medium' : ''}>
                    At least 8 characters long
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className={`h-1.5 w-1.5 rounded-full ${confirmPassword && newPassword === confirmPassword ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  <span className={confirmPassword && newPassword === confirmPassword ? 'text-emerald-600 font-medium' : ''}>
                    Passwords match
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-col-reverse sm:flex-row items-center gap-3 pt-2">
                <Button
                  id="first-login-cancel-btn"
                  type="button"
                  variant="outline"
                  onClick={handleCancelFirstLogin}
                  disabled={isChangingPassword}
                  className="w-full sm:w-auto flex-1 border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  {t('login.cancelSignOutBtn', 'Cancel & Sign Out')}
                </Button>
                <Button
                  id="first-login-submit-btn"
                  type="submit"
                  disabled={isChangingPassword || newPassword.length < 8 || newPassword !== confirmPassword}
                  className="w-full sm:w-auto flex-1 bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
                >
                  {isChangingPassword ? (
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent mx-auto" />
                  ) : (
                    t('login.updatePasswordBtn', 'Update Password & Continue')
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
