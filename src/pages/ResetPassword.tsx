import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Lock, ArrowLeft, CheckCircle } from 'lucide-react';
import { Button } from '../components/Button';
import { authService } from '../services/auth.service';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../api/client';
import { trackAppEvent, trackAppFormOutcome } from '../analytics/behavioralAnalytics';

export function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { t } = useTranslation('auth');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      toast.error(t('resetPassword.toastTokenMissing'));
      return;
    }

    if (password.length < 8) {
      toast.error(t('resetPassword.toastPasswordMinLength'));
      return;
    }

    if (password !== confirmPassword) {
      toast.error(t('resetPassword.toastPasswordsDoNotMatch'));
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({ token, password });
      trackAppFormOutcome({ form_id: 'app_reset_password', outcome: 'completed' });
      trackAppEvent('auth_session_event', {
        action: 'password_reset_completed',
        role: null,
        provider: 'local',
      });
      setSuccess(true);
      toast.success(t('resetPassword.toastSuccess'));
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err: any) {
      trackAppFormOutcome({ form_id: 'app_reset_password', outcome: 'failed' });
      trackAppEvent('auth_session_event', {
        action: 'password_reset_failed',
        role: null,
        provider: 'local',
      });
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      {/* Background glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.08),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.05),transparent_40%)]" />

      <div
        data-ba-section="reset-password-card"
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
            {t('resetPassword.title')}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
            {t('resetPassword.subtitle')}
          </p>
        </div>

        {success ? (
          <div className="space-y-6 text-center">
            <div className="flex flex-col items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-emerald-800">
              <CheckCircle className="h-10 w-10 mb-2 text-emerald-600" />
              <p className="font-semibold text-base text-emerald-950">{t('resetPassword.successTitle')}</p>
              <p className="mt-1 text-sm text-emerald-800/90">{t('resetPassword.successMessage')}</p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('resetPassword.goToLogin')}
            </Link>
          </div>
        ) : (
          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {t('resetPassword.newPassword')}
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
                    placeholder={t('resetPassword.passwordPlaceholder')}
                    className={`block w-full rounded-lg border bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:bg-white focus:ring-2 ${password.length > 0 && password.length < 8
                        ? 'border-rose-500/50 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-indigo-600 focus:ring-indigo-500/20'
                      }`}
                  />
                </div>
                {password.length > 0 && password.length < 8 && (
                  <p id="password-hint" className="mt-1 text-xs text-rose-500 font-medium">
                    {t('resetPassword.passwordHint')}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {t('resetPassword.confirmPassword')}
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('resetPassword.passwordPlaceholder')}
                    className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <Link
                to="/login"
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-xs"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('resetPassword.cancel')}
              </Link>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-white hover:bg-indigo-700 shadow-sm"
              >
                {loading ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  t('resetPassword.submit')
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
