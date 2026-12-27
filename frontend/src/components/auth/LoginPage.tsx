import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, AlertCircle, CheckCircle2, ArrowRight, ShieldCheck } from 'lucide-react';
import { AuthPageView, AuthUser, PendingSignupDraft } from '../../types/auth';
import { navigateToPath } from '../../utils/navigation';
import { apiFetch } from '../../services/api';

import { EffectivePermissionsMap } from '../../types/superAdmin';

interface LoginPageProps {
  prefillEmail?: string;
  prefillUsername?: string;
  accountCreatedNotice?: string | null;
  onNavigate: (page: AuthPageView) => void;
  onForgotPassword?: (email?: string) => void;
  onPrefillSignup?: (partial: Partial<PendingSignupDraft>, targetPage: AuthPageView) => void;
  onLoginSuccess: (
    token: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => void;
}

const REMEMBERED_LOGIN_KEY = 'sams_erp_remembered_login_id_v1';

export const LoginPage: React.FC<LoginPageProps> = ({
  prefillEmail,
  prefillUsername,
  accountCreatedNotice,
  onNavigate,
  onForgotPassword,
  onPrefillSignup,
  onLoginSuccess,
}) => {
  const [loginId, setLoginId] = useState(() => {
    if (prefillEmail) return prefillEmail;
    if (prefillUsername) return prefillUsername;
    try {
      return localStorage.getItem(REMEMBERED_LOGIN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [accountMissingError, setAccountMissingError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (prefillEmail) {
      setLoginId(prefillEmail);
    } else if (prefillUsername) {
      setLoginId(prefillUsername);
    }
  }, [prefillEmail, prefillUsername]);

  const trimmedId = loginId.trim();
  const detectedMode = trimmedId.includes('@')
    ? 'Email ID'
    : /^(emp|sams)[-_]/i.test(trimmedId)
      ? 'Employee ID'
      : trimmedId
        ? 'Username / ID'
        : 'Email, Username or Employee ID';

  const handleRegisterCurrentCredentials = (target: AuthPageView) => {
    const cleanId = loginId.trim();
    const isEmail = cleanId.includes('@');
    const derivedUsername = isEmail
      ? cleanId.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '')
      : cleanId.replace(/\s+/g, '');

    if (onPrefillSignup) {
      onPrefillSignup(
        {
          email: isEmail ? cleanId.toLowerCase() : '',
          username: derivedUsername,
          password: password || '',
        },
        target
      );
    } else {
      onNavigate(target);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAccountMissingError(false);

    if (!loginId.trim() || !password) {
      setError('Please enter your Login ID (Email ID, Username, or Employee ID) and Password.');
      return;
    }

    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_LOGIN_KEY, loginId.trim());
      } else {
        localStorage.removeItem(REMEMBERED_LOGIN_KEY);
      }
    } catch {
      // Ignore storage failures
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const data = await res.json();

      if (res.ok) {
        onLoginSuccess(
          data.token,
          data.user as AuthUser,
          data.permissions as EffectivePermissionsMap | undefined,
          data.redirectTo as string | undefined
        );
        return;
      }

      if (data.reason === 'ACCOUNT_NOT_FOUND') {
        setAccountMissingError(true);
      }

      setError(data.error || 'Authentication failed. Check your Login ID and password.');
    } catch {
      setError('Unable to reach authentication server. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col justify-between min-h-[560px]">
      <div className="space-y-5 my-auto">
        {/* Centered Welcome Header matching reference */}
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#062B23] dark:text-[#F0ECE3]">
            Welcome Back to SAM&apos;S!
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9BB1A7]">
            Sign in your account
          </p>
        </div>

        {accountCreatedNotice && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/35 text-xs text-[#26352F] dark:text-[#F0ECE3]">
            <CheckCircle2 className="w-4 h-4 text-[#27865A] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                {accountCreatedNotice}
              </div>
              {(prefillEmail || prefillUsername) && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <span>Fill Login ID:</span>
                  {prefillEmail && (
                    <button
                      type="button"
                      onClick={() => setLoginId(prefillEmail)}
                      className="font-mono underline text-[#062B23] dark:text-[#E8C58C] hover:opacity-80 cursor-pointer"
                    >
                      {prefillEmail}
                    </button>
                  )}
                  {prefillEmail && prefillUsername && <span aria-hidden="true">/</span>}
                  {prefillUsername && (
                    <button
                      type="button"
                      onClick={() => setLoginId(prefillUsername)}
                      className="font-mono underline text-[#062B23] dark:text-[#E8C58C] hover:opacity-80 cursor-pointer"
                    >
                      @{prefillUsername}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] space-y-2"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {accountMissingError && loginId.trim() && (
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <button
                  type="button"
                  onClick={() => handleRegisterCurrentCredentials('create-account')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <span>Create Account with {loginId.trim()}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="erp-login-id"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7]"
              >
                Login ID (Email, Username, or Employee ID)
              </label>
              <span className="text-[11px] font-medium text-[#062B23] dark:text-[#E8C58C]">
                {detectedMode}
              </span>
            </div>
            <input
              id="erp-login-id"
              type="text"
              autoComplete="username"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="name@company.in, username, or EMP-101"
              className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C] focus:ring-2 focus:ring-[#062B23]/10"
            />
          </div>

          <div>
            <label
              htmlFor="erp-login-password"
              className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="erp-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-11 pl-3.5 pr-10 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C] focus:ring-2 focus:ring-[#062B23]/10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-[#6B7280] dark:text-[#9BB1A7] hover:text-[#062B23] dark:hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="inline-flex items-center gap-2 text-[#4B5563] dark:text-[#9BB1A7] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-[#E8DFD2] accent-[#062B23] dark:accent-[#E8C58C]"
              />
              <span>Remember Me</span>
            </label>

            <button
              type="button"
              onClick={() => {
                const emailPrefill = trimmedId.includes('@') ? trimmedId : undefined;
                if (onForgotPassword) {
                  onForgotPassword(emailPrefill);
                } else {
                  onNavigate('forgot-password');
                }
              }}
              className="font-medium text-[#062B23] dark:text-[#E8C58C] hover:underline transition-colors cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 px-4 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#062B23] dark:hover:bg-[#144239] text-white text-sm font-semibold flex items-center justify-center transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {loading ? 'Verifying Account...' : 'Login'}
          </button>
        </form>
      </div>

      {/* Bottom Footer with Create Account & Super Admin Portal link */}
      <div className="pt-6 text-center text-xs text-[#6B7280] dark:text-[#9BB1A7] space-y-2.5">
        <div>
          Don&apos;t have any account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('create-account')}
            className="font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
          >
            Create Account
          </button>
        </div>
        <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#243430]">
          <button
            type="button"
            onClick={() => navigateToPath('/super-admin')}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B99A65] dark:text-[#E8C58C] hover:underline cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Super Admin Portal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
