import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  Sun,
  Moon,
  UserCheck,
  CheckCircle2,
  Mail,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { AuthUser } from '../../types/auth';
import { navigateToPath } from '../../utils/navigation';
import { SamsBrandLogo } from '../auth/SamsBrandLogo';
import { apiFetch } from '../../services/api';
import { firebaseAuth, googleAuthProvider } from '../../lib/firebase';
import { EffectivePermissionsMap } from '../../types/superAdmin';

interface SuperAdminAuthScreenProps {
  initialized: boolean;
  requiresSetupCode: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (
    token: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => void;
}

const DEPARTMENTS = [
  'IT & Administration',
  'Executive & PMO',
  'Engineering & Technical',
  'Site Operations',
  'Finance & Accounts',
  'Estimation & Commercial',
  'Procurement & Supply Chain',
  'Quality & Safety (QA/HSE)',
  'Real Estate CRM',
];

export const SuperAdminAuthScreen: React.FC<SuperAdminAuthScreenProps> = ({
  initialized,
  requiresSetupCode,
  theme,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Initial Bootstrap Form (only when initialized === false)
  const [setupForm, setSetupForm] = useState({
    fullName: '',
    employeeId: 'SAMS-SA-001',
    username: '',
    email: '',
    phone: '',
    department: 'IT & Administration',
    designation: 'Chief Super Administrator',
    password: '',
    confirmPassword: '',
    setupCode: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSuccessNotice, setResetSuccessNotice] = useState<string | null>(null);

  // Super Admin Forgot Password State
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotDeliveryMode, setForgotDeliveryMode] = useState<'email_otp' | 'admin_assist'>('email_otp');
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginId.trim() || !password) {
      setError('Enter your Super Admin Email / Username and Password.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/super-admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Super Admin authentication failed.');
        return;
      }
      onAuthenticated(
        data.token,
        data.user as AuthUser,
        data.permissions as EffectivePermissionsMap | undefined,
        data.redirectTo as string | undefined
      );
    } catch {
      setError('Unable to reach Super Admin authentication endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (setupForm.fullName.trim().length < 2) {
      setError('Full Name is required.');
      return;
    }
    if (!setupForm.username.trim() || /\s/.test(setupForm.username.trim())) {
      setError('Username must be at least 3 characters with no spaces.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(setupForm.email.trim())) {
      setError('Enter a valid Official Email address.');
      return;
    }
    if (setupForm.password.length < 8) {
      setError('Super Admin password must be at least 8 characters.');
      return;
    }
    if (setupForm.password !== setupForm.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/super-admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(setupForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to initialize Super Admin account.');
        return;
      }
      onAuthenticated(data.token, data.user as AuthUser);
    } catch {
      setError('Network error while initializing Super Admin portal.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminForgotRequest = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid Super Admin Email ID.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, portal: 'super_admin' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to initiate Super Admin password reset.');
        return;
      }

      setForgotEmail(cleanEmail);
      setForgotDeliveryMode(data.deliveryMode === 'admin_assist' ? 'admin_assist' : 'email_otp');
      setForgotNotice(
        data.message ||
          'Check your Email ID inbox for your verification code or verify with Google below.'
      );
      setForgotStep('reset');
    } catch {
      setError('Network error while initiating Super Admin password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminForgotConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanEmail = forgotEmail.trim().toLowerCase();
    const cleanCode = forgotCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit verification code sent to your Email ID.');
      return;
    }
    if (forgotNewPassword.length < 8) {
      setError('Super Admin password must be at least 8 characters.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          newPassword: forgotNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to verify code and reset Super Admin password.');
        return;
      }
      setLoginId(cleanEmail);
      setPassword('');
      setForgotMode(false);
      setForgotStep('request');
      setForgotCode('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setResetSuccessNotice(data.message || 'Super Admin password updated. Sign in now.');
    } catch {
      setError('Network error while updating Super Admin password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminGoogleReset = async () => {
    setError(null);
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter your registered Super Admin Email ID first.');
      return;
    }
    if (forgotNewPassword.length < 8) {
      setError('Super Admin new password must be at least 8 characters before verifying.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }

    setGoogleLoading(true);
    try {
      const credential = await signInWithPopup(firebaseAuth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();

      const res = await apiFetch('/api/auth/forgot-password/verify-google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          idToken,
          newPassword: forgotNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Google email verification failed.');
        return;
      }

      setLoginId(cleanEmail);
      setPassword('');
      setForgotMode(false);
      setForgotStep('request');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setResetSuccessNotice(
        data.message || 'Email verified via Google and Super Admin password updated.'
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google verification was cancelled.');
      } else if (code === 'auth/popup-blocked') {
        setError('Popup window was blocked by your browser. Allow popups and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to complete Google verification.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F4EEE4] dark:bg-[#061814] text-[#26352F] dark:text-[#F0ECE3] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 px-6 border-b border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-[152px] shrink-0">
            <SamsBrandLogo compact />
          </div>
          <span className="hidden sm:inline text-xs text-[#718078] dark:text-[#9BB1A7]">
            / Super Admin Governance Portal
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle Light or Dark Theme"
            className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-[#E8C58C]" />}
          </button>

          <button
            type="button"
            onClick={() => navigateToPath('/')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#133A2F] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Regular ERP</span>
          </button>
        </div>
      </header>

      {/* Main Auth Grid */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] shadow-xl">
          {/* Left Security Column */}
          <div
            className="lg:col-span-5 p-7 sm:p-8 text-[#F0ECE3] flex flex-col justify-between"
            style={{
              background: 'linear-gradient(165deg, #062B23 0%, #061A16 65%, #04110E 100%)',
            }}
          >
            <div className="space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#0B382D] border border-[#B99A65]/50 flex items-center justify-center text-[#E8C58C]">
                <ShieldCheck className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-[#E8C58C]">
                  Isolated Administrative Control Plane
                </div>
                <h1 className="font-display text-2xl font-bold text-white leading-tight">
                  SAMS Construction ERP Super Admin
                </h1>
                <p className="text-xs text-[#C4D2CB] leading-relaxed">
                  Centralized identity governance, 15-module RBAC matrix, user activity monitoring, and immutable audit trails across all Indian construction sites.
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 space-y-3 text-xs text-[#C4D2CB]">
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#E8C58C] shrink-0 mt-0.5" />
                <span>
                  Strictly isolated from standard employee, site manager, and project manager sessions.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-[#E8C58C] shrink-0 mt-0.5" />
                <span>
                  {initialized
                    ? 'Root Super Admin initialized. Additional admin accounts may only be provisioned inside the authenticated portal.'
                    : 'First-run initialization open: create the primary Super Admin account to lock public bootstrap permanently.'}
                </span>
              </div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-6 sm:p-8">
            {error && (
              <div
                role="alert"
                className="mb-5 p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {resetSuccessNotice && !forgotMode && (
              <div className="mb-5 p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/35 text-xs text-[#26352F] dark:text-[#F0ECE3] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#27865A] shrink-0 mt-0.5" />
                <span>{resetSuccessNotice}</span>
              </div>
            )}

            {initialized ? (
              forgotMode ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-2">
                        <KeyRound className="w-5 h-5 text-[#B99A65]" />
                        <span>Reset Super Admin Password</span>
                      </h2>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                        {forgotStep === 'request'
                          ? 'Verify your Super Admin Email ID to reset your credentials.'
                          : `Resetting credentials for ${forgotEmail}`}
                      </p>
                    </div>
                  </div>

                  {forgotStep === 'request' ? (
                    <form onSubmit={handleSuperAdminForgotRequest} className="space-y-4">
                      <div>
                        <label
                          htmlFor="sa-forgot-email"
                          className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1.5"
                        >
                          Registered Super Admin Email ID
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#718078] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="sa-forgot-email"
                            type="email"
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            placeholder="superadmin@samserp.in"
                            className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-11 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {loading ? 'Sending Verification...' : 'Continue with Email ID'}
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={
                        forgotDeliveryMode === 'email_otp'
                          ? handleSuperAdminForgotConfirm
                          : (e) => {
                              e.preventDefault();
                              handleSuperAdminGoogleReset();
                            }
                      }
                      className="space-y-3.5"
                    >
                      {forgotNotice && (
                        <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#26352F] dark:text-[#F0ECE3] flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#27865A] shrink-0 mt-0.5" />
                          <span>{forgotNotice}</span>
                        </div>
                      )}

                      {forgotDeliveryMode === 'email_otp' && (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="sa-forgot-otp"
                              className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7]"
                            >
                              6-Digit Verification Code
                            </label>
                            <button
                              type="button"
                              onClick={() => handleSuperAdminForgotRequest()}
                              disabled={loading}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Resend</span>
                            </button>
                          </div>
                          <input
                            id="sa-forgot-otp"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={forgotCode}
                            onChange={(e) =>
                              setForgotCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="6-digit code"
                            className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono tracking-[0.25em] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                          />
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="sa-forgot-new-password"
                          className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1.5"
                        >
                          New Password (min 8 chars)
                        </label>
                        <div className="relative">
                          <input
                            id="sa-forgot-new-password"
                            type={showForgotPassword ? 'text' : 'password'}
                            value={forgotNewPassword}
                            onChange={(e) => setForgotNewPassword(e.target.value)}
                            placeholder="At least 8 characters"
                            className="w-full h-11 pl-3.5 pr-10 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotPassword((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#718078] dark:text-[#9BB1A7] cursor-pointer"
                          >
                            {showForgotPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="sa-forgot-confirm-password"
                          className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1.5"
                        >
                          Confirm New Password
                        </label>
                        <input
                          id="sa-forgot-confirm-password"
                          type={showForgotPassword ? 'text' : 'password'}
                          value={forgotConfirmPassword}
                          onChange={(e) => setForgotConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                        />
                      </div>

                      {forgotDeliveryMode === 'email_otp' && (
                        <button
                          type="submit"
                          disabled={loading || googleLoading}
                          className="w-full h-11 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? 'Updating Password...' : 'Verify Code & Update Password'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleSuperAdminGoogleReset}
                        disabled={loading || googleLoading}
                        className={`w-full h-11 px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer ${
                          forgotDeliveryMode === 'admin_assist'
                            ? 'bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814]'
                            : 'border border-[#D1D5DB] dark:border-[#1C3D34] bg-white dark:bg-[#182320] hover:bg-[#F9FAFB] dark:hover:bg-[#1F2D29] text-[#111827] dark:text-[#F0ECE3]'
                        }`}
                      >
                        <span>
                          {googleLoading
                            ? 'Verifying Google Email...'
                            : 'Verify Email with Google & Update Password'}
                        </span>
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      setForgotStep('request');
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer pt-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Super Admin Sign In</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      Super Admin Sign In
                    </h2>
                    <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                      Authenticate with an authorized Super Admin credential to manage ERP governance.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="sa-login-id"
                      className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1.5"
                    >
                      Super Admin Email, Username, or Employee ID
                    </label>
                    <input
                      id="sa-login-id"
                      type="text"
                      autoComplete="username"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="superadmin@samserp.in, username, or SAMS-SA-001"
                      className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="sa-login-password"
                        className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setResetSuccessNotice(null);
                          setForgotEmail(loginId.includes('@') ? loginId.trim() : '');
                          setForgotStep('request');
                          setForgotMode(true);
                        }}
                        className="text-xs font-medium text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="sa-login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter Super Admin password"
                        className="w-full h-11 pl-3.5 pr-10 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Verifying Super Admin Authority...' : 'Enter Super Admin Portal'}
                  </button>

                  <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] pt-2 leading-relaxed">
                    Note: Regular ERP accounts (Project Managers, Site Managers, Engineers, Employees) will be blocked with an access denial audit entry if used here.
                  </p>
                </form>
              )
            ) : (
              <form onSubmit={handleBootstrapSubmit} className="space-y-3.5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Initialize Root Super Admin Account
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                    No Super Admin exists yet. Configure the primary root administrator; subsequent admin accounts can only be created inside this portal.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={setupForm.fullName}
                      onChange={(e) => setSetupForm({ ...setupForm, fullName: e.target.value })}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Employee ID *
                    </label>
                    <input
                      type="text"
                      value={setupForm.employeeId}
                      onChange={(e) => setSetupForm({ ...setupForm, employeeId: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Username *
                    </label>
                    <input
                      type="text"
                      value={setupForm.username}
                      onChange={(e) => setSetupForm({ ...setupForm, username: e.target.value })}
                      placeholder="superadmin"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Official Email *
                    </label>
                    <input
                      type="email"
                      value={setupForm.email}
                      onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                      placeholder="admin@samssolution.in"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={setupForm.phone}
                      onChange={(e) => setSetupForm({ ...setupForm, phone: e.target.value })}
                      placeholder="+91 98200 00001"
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Department
                    </label>
                    <select
                      value={setupForm.department}
                      onChange={(e) => setSetupForm({ ...setupForm, department: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Designation
                    </label>
                    <input
                      type="text"
                      value={setupForm.designation}
                      onChange={(e) => setSetupForm({ ...setupForm, designation: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Password (min 8 chars) *
                    </label>
                    <input
                      type="password"
                      value={setupForm.password}
                      onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      value={setupForm.confirmPassword}
                      onChange={(e) =>
                        setSetupForm({ ...setupForm, confirmPassword: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                  </div>
                  {requiresSetupCode && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                        Server Setup Authorization Code *
                      </label>
                      <input
                        type="password"
                        value={setupForm.setupCode}
                        onChange={(e) => setSetupForm({ ...setupForm, setupCode: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Provisioning Root Super Admin...' : 'Create Super Admin & Enter Portal'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
