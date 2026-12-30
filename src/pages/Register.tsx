import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Building2, User, Mail, Lock, ArrowRight, ArrowLeft, ShieldCheck, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '../components/Button';
import { authService } from '../services/auth.service';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { getErrorMessage, setAccessToken } from '../api/client';
import { useRole } from '../context/RoleContext';
import {
  normalizeAppRole,
  trackAppActivation,
  trackAppConversion,
  trackAppCtaClick,
  trackAppEvent,
  trackAppFormOutcome,
  trackAppSignup,
} from '../analytics/behavioralAnalytics';

export function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('token');
  const { setRole, setRoles } = useRole();
  const { t } = useTranslation('auth');

  // -------------------------------------------------------------
  // INVITATION ACCEPTANCE MODE (Triggered when ?token= is present)
  // -------------------------------------------------------------
  const [isVerifying, setIsVerifying] = useState(!!inviteToken);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteData, setInviteData] = useState<{
    email: string;
    firstName?: string;
    lastName?: string;
    fullName?: string;
    organizationName: string;
    organizationSlug?: string;
    organizationLogo?: string;
    role?: string;
  } | null>(null);
  const [invitePassword, setInvitePassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptLoading, setAcceptLoading] = useState(false);

  useEffect(() => {
    if (!inviteToken) return;

    setIsVerifying(true);
    setInviteError(null);
    authService
      .verifyInvitation(inviteToken)
      .then((data) => {
        setInviteData(data);
        trackAppEvent('workspace_onboarding_signup', {
          action: 'invite_verified',
          role: normalizeAppRole(data?.role),
        });
      })
      .catch((err) => {
        trackAppEvent('workspace_onboarding_signup', {
          action: 'invite_invalid',
          role: null,
        });
        setInviteError(getErrorMessage(err) || t('register.invitation.invalidFallback'));
      })
      .finally(() => {
        setIsVerifying(false);
      });
  }, [inviteToken]);

  const handleAcceptInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteToken) return;

    if (invitePassword.length < 8) {
      toast.error(t('register.invitation.toastPasswordMinLength'));
      return;
    }

    if (invitePassword !== confirmPassword) {
      toast.error(t('register.invitation.toastPasswordsDoNotMatch'));
      return;
    }

    setAcceptLoading(true);
    try {
      const data = await authService.acceptInvitation({
        token: inviteToken,
        password: invitePassword,
      });

      if (data?.accessToken) {
        setAccessToken(data.accessToken);
        localStorage.setItem('talnova_last_activity', String(Date.now()));
      }
      const assignedRole = (data?.user?.role || inviteData?.role || 'employee') as any;
      const assignedRoles = (Array.isArray(data?.user?.roles) && data.user.roles.length > 0
        ? data.user.roles
        : [assignedRole]) as any;

      trackAppFormOutcome({ form_id: 'app_accept_invite', outcome: 'completed' });
      trackAppSignup({ method: 'invitation', plan: 'tenant_member' });
      trackAppActivation({ milestone: 'invitation_accepted' });
      trackAppEvent('workspace_onboarding_signup', {
        action: 'invite_accepted',
        role: normalizeAppRole(assignedRole),
      });

      setRole(assignedRole);
      setRoles(assignedRoles);

      toast.success(t('register.invitation.toastActivated'));
      navigate('/');
    } catch (err: any) {
      trackAppFormOutcome({ form_id: 'app_accept_invite', outcome: 'failed' });
      trackAppEvent('workspace_onboarding_signup', {
        action: 'invite_accept_failed',
        role: null,
      });
      toast.error(getErrorMessage(err) || t('register.invitation.toastFailed'));
    } finally {
      setAcceptLoading(false);
    }
  };

  // -------------------------------------------------------------
  // REGULAR WORKSPACE CREATION MODE (When no ?token= is present)
  // -------------------------------------------------------------
  const [step, setStep] = useState(1);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName || !orgSlug) {
      toast.error(t('register.toastOrgAndUrlRequired'));
      return;
    }
    trackAppCtaClick({ cta_id: 'register_next_step', cta_location: 'register_workspace' });
    trackAppEvent('workspace_onboarding_signup', {
      action: 'step_advanced',
      role: 'owner',
    });
    setStep(2);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName || !email || !password) {
      toast.error(t('register.toastAdminDetailsRequired'));
      return;
    }

    if (password.length < 8) {
      toast.error(t('register.toastPasswordMinLength'));
      return;
    }

    setLoading(true);
    trackAppCtaClick({ cta_id: 'create_workspace', cta_location: 'register_workspace' });
    try {
      const data = await authService.register({
        orgName,
        orgSlug,
        supportEmail,
        firstName,
        lastName,
        email,
        password,
      });

      const token = data?.accessToken || data?.token;
      if (token) {
        setAccessToken(token);
        localStorage.setItem('talnova_last_activity', String(Date.now()));
      }
      const userRole = (data?.user?.role || 'owner') as any;
      trackAppFormOutcome({ form_id: 'app_register_workspace', outcome: 'completed' });
      trackAppSignup({ method: 'email', plan: 'workspace' });
      trackAppActivation({ milestone: 'workspace_created' });
      trackAppConversion({ conversion_key: 'workspace_registered' });
      trackAppEvent('workspace_onboarding_signup', {
        action: 'workspace_created',
        role: 'owner',
      });
      setRole(userRole);
      setRoles([userRole]);

      toast.success(t('register.toastWorkspaceCreated'));
      navigate('/');
    } catch (err: any) {
      trackAppFormOutcome({ form_id: 'app_register_workspace', outcome: 'failed' });
      trackAppEvent('workspace_onboarding_signup', {
        action: 'workspace_creation_failed',
        role: 'owner',
      });
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const autoGenerateSlug = (val: string) => {
    setOrgName(val);
    setOrgSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      {/* Background radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.08),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(99,102,241,0.08),transparent_40%)]" />

      {/* Card Container */}
      <div className="relative w-full max-w-lg space-y-8 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/60 text-slate-900">

        {/* ========================================================= */}
        {/* INVITATION ACCEPTANCE VIEW                                */}
        {/* ========================================================= */}
        {inviteToken ? (
          <div data-ba-section="accept-invite-card">
            {isVerifying ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-4 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                <p className="text-sm text-slate-500">{t('register.invitation.verifying')}</p>
              </div>
            ) : inviteError ? (
              <div className="py-6 flex flex-col items-center justify-center space-y-4 text-center">
                <div className="h-14 w-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertCircle className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">{t('register.invitation.invalidTitle')}</h2>
                <p className="text-xs text-slate-600 max-w-sm leading-relaxed">
                  {inviteError}
                </p>
                <div className="pt-2">
                  <Button asChild variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50">
                    <Link to="/login">{t('register.invitation.goToSignIn')}</Link>
                  </Button>
                </div>
              </div>
            ) : inviteData ? (
              <div>
                <div className="flex flex-col items-center justify-center text-center">
                  {inviteData.organizationLogo ? (
                    <img src={inviteData.organizationLogo} alt={inviteData.organizationName} className="h-10 object-contain mb-3" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 border border-slate-200 p-2 shadow-xs mb-3">
                      <img src="/assets/logos/talnova-icon.png" alt="Talnova" className="h-full w-full object-contain" />
                    </div>
                  )}
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 mb-3">
                    <ShieldCheck className="h-3.5 w-3.5" /> {t('register.invitation.badge')}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                    {t('register.invitation.welcome', { name: inviteData.fullName || inviteData.firstName || t('register.invitation.welcomeFallback') })}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-sm">
                    {t('register.invitation.invitedNotice', { org: inviteData.organizationName })}
                  </p>
                </div>

                <form className="mt-8 space-y-4" onSubmit={handleAcceptInvitation}>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.invitation.accountEmail')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Mail className="h-4 w-4" />
                      </span>
                      <input
                        type="email"
                        disabled
                        value={inviteData.email}
                        className="block w-full rounded-lg border border-slate-200 bg-slate-100 py-2.5 pl-10 pr-4 text-sm text-slate-500 cursor-not-allowed outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.invitation.createPassword')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Lock className="h-4 w-4" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={invitePassword}
                        onChange={(e) => setInvitePassword(e.target.value)}
                        placeholder={t('register.invitation.passwordPlaceholder')}
                        className={`block w-full rounded-lg border bg-slate-50/50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:ring-2 ${invitePassword.length > 0 && invitePassword.length < 8
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                            : 'border-slate-200 focus:border-indigo-600 focus:ring-indigo-500/20'
                          }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {invitePassword.length > 0 && invitePassword.length < 8 && (
                      <p className="mt-1 text-xs text-rose-600 font-medium">
                        {t('register.invitation.passwordMinLength')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.invitation.confirmPassword')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Lock className="h-4 w-4" />
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={t('register.invitation.confirmPasswordPlaceholder')}
                        className={`block w-full rounded-lg border bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:ring-2 ${confirmPassword.length > 0 && confirmPassword !== invitePassword
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                            : 'border-slate-200 focus:border-indigo-600 focus:ring-indigo-500/20'
                          }`}
                      />
                    </div>
                    {confirmPassword.length > 0 && confirmPassword !== invitePassword && (
                      <p className="mt-1 text-xs text-rose-600 font-medium">
                        {t('register.invitation.passwordsDoNotMatch')}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={acceptLoading || invitePassword.length < 8 || invitePassword !== confirmPassword}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 py-2.5 text-white hover:from-indigo-700 hover:to-indigo-800 mt-6 font-medium shadow-md shadow-indigo-500/20"
                  >
                    {acceptLoading ? (
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        {t('register.invitation.activateSubmit')}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="text-center mt-6">
                  <p className="text-xs text-slate-500">
                    {t('register.invitation.alreadySet')}{' '}
                    <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                      {t('register.invitation.signInDirectly')}
                    </Link>
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          /* ========================================================= */
          /* NEW WORKSPACE REGISTRATION VIEW                           */
          /* ========================================================= */
          <div data-ba-section="register-workspace-card">
            <div className="flex flex-col items-center justify-center text-center">
              <div className="relative mb-3 flex items-center justify-center">
                <div className="absolute -inset-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-emerald-400 opacity-20 blur-xl pointer-events-none" />
                <img
                  src="/assets/logos/talnova-icon.png"
                  alt="Talnova"
                  className="relative h-12 sm:h-14 object-contain drop-shadow-xs"
                />
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {t('register.title')}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                {t('register.subtitle')}
              </p>
            </div>

            {/* Steps indicator */}
            <div className="flex items-center justify-center gap-2">
              <div className={`h-2 w-12 rounded-full transition-all ${step === 1 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
              <div className={`h-2 w-12 rounded-full transition-all ${step === 2 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
            </div>

            {step === 1 ? (
              <form className="mt-8 space-y-6" onSubmit={handleNextStep}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.orgName')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Building2 className="h-4 w-4" />
                      </span>
                      <input
                        type="text"
                        required
                        value={orgName}
                        onChange={(e) => autoGenerateSlug(e.target.value)}
                        placeholder={t('register.orgNamePlaceholder', 'Acme Corp')}
                        className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.workspaceUrl')}
                    </label>
                    <div className="relative mt-1 flex rounded-lg shadow-2xs">
                      <span className="inline-flex items-center rounded-l-lg border border-r-0 border-slate-200 bg-slate-100 px-3 text-sm text-slate-600">
                        talnova.app/
                      </span>
                      <input
                        type="text"
                        required
                        value={orgSlug}
                        onChange={(e) => setOrgSlug(e.target.value)}
                        placeholder={t('register.workspaceUrlPlaceholder', 'acme-corp')}
                        className="block w-full rounded-r-lg border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.supportEmail')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Mail className="h-4 w-4" />
                      </span>
                      <input
                        type="email"
                        value={supportEmail}
                        onChange={(e) => setSupportEmail(e.target.value)}
                        placeholder={t('register.supportEmailPlaceholder')}
                        className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-600 to-emerald-700 py-2.5 text-white hover:from-emerald-700 hover:to-emerald-800 shadow-md shadow-emerald-600/20"
                >
                  {t('register.continue')}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            ) : (
              <form className="mt-8 space-y-6" onSubmit={handleFormSubmit}>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                        {t('register.firstName')}
                      </label>
                      <div className="relative mt-1">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                          <User className="h-4 w-4" />
                        </span>
                        <input
                          type="text"
                          required
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder={t('register.firstNamePlaceholder')}
                          className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                        {t('register.lastName')}
                      </label>
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder={t('register.lastNamePlaceholder')}
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 px-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.email')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Mail className="h-4 w-4" />
                      </span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t('register.emailPlaceholder')}
                        className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      {t('register.password')}
                    </label>
                    <div className="relative mt-1">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Lock className="h-4 w-4" />
                      </span>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('register.passwordPlaceholder')}
                        className={`block w-full rounded-lg border bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:ring-2 ${password.length > 0 && password.length < 8
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                            : 'border-slate-200 focus:border-indigo-600 focus:ring-indigo-500/20'
                          }`}
                      />
                    </div>
                    {password.length > 0 && password.length < 8 && (
                      <p id="password-hint" className="mt-1 text-xs text-rose-600 font-medium">
                        {t('register.passwordHint')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="flex items-center justify-center gap-2 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    {t('register.back')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 py-2.5 text-white hover:from-indigo-700 hover:to-indigo-800 shadow-md shadow-indigo-600/20"
                  >
                    {loading ? (
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        {t('register.submit')}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}

            <div className="text-center">
              <p className="text-xs text-slate-500">
                {t('register.alreadyHave')}{' '}
                <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
                  {t('register.signIn')}
                </Link>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
