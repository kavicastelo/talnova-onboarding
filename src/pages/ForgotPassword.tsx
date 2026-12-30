import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, Send } from 'lucide-react';
import { Button } from '../components/Button';
import { authService } from '../services/auth.service';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../api/client';
import {
  trackAppCtaClick,
  trackAppEvent,
  trackAppFormOutcome,
} from '../analytics/behavioralAnalytics';

export function ForgotPassword() {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error(t('forgotPassword.subtitle'));
      return;
    }
    setLoading(true);
    trackAppCtaClick({ cta_id: 'request_password_reset', cta_location: 'forgot_password' });
    try {
      await authService.forgotPassword(email);
      trackAppFormOutcome({ form_id: 'app_forgot_password', outcome: 'completed' });
      trackAppEvent('auth_session_event', {
        action: 'forgot_password_requested',
        role: null,
        provider: 'local',
      });
      setSent(true);
    } catch (err: any) {
      trackAppFormOutcome({ form_id: 'app_forgot_password', outcome: 'failed' });
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.08),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.05),transparent_40%)]" />

      <div
        data-ba-section="forgot-password-card"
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
            {t('forgotPassword.title')}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
            {t('forgotPassword.subtitle')}
          </p>
        </div>

        {sent ? (
          <div className="space-y-6 text-center">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <p className="font-semibold text-emerald-900">{t('forgotPassword.successTitle')}</p>
              <p className="mt-1">{t('forgotPassword.successMessage')}</p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('forgotPassword.backToLogin')}
            </Link>
          </div>
        ) : (
          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                {t('forgotPassword.emailLabel')}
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
                  placeholder={t('forgotPassword.emailPlaceholder', 'name@company.com')}
                  className="block w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none transition-all hover:border-slate-300 focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="flex gap-4">
              <Link
                to="/login"
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-xs"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('forgotPassword.backToLogin')}
              </Link>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-white hover:bg-indigo-700 shadow-sm"
              >
                {loading ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    {t('forgotPassword.submit')}
                    <Send className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
