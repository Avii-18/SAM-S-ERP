import React, { useState, useEffect } from 'react';
import {
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { AuthPageView } from '../../types/auth';
import { apiFetch } from '../../services/api';
import { firebaseAuth, googleAuthProvider } from '../../lib/firebase';

interface ForgotPasswordPageProps {
  initialEmail?: string;
  onNavigate: (page: AuthPageView) => void;
  onPasswordResetSuccess: (email: string, message: string) => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  initialEmail = '',
  onNavigate,
  onPasswordResetSuccess,
}) => {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState(initialEmail);
  const [deliveryMode, setDeliveryMode] = useState<'email_otp' | 'admin_assist'>('email_otp');
  const [expiresMinutes, setExpiresMinutes] = useState(15);
  const [serverNotice, setServerNotice] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmail && initialEmail.includes('@')) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  const validateEmail = (value: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  };

  const handleRequestReset = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      setError('Please enter a valid registered Email ID.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, portal: 'erp' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not initiate password reset. Please try again.');
        return;
      }

      setEmail(cleanEmail);
      setDeliveryMode(data.deliveryMode === 'admin_assist' ? 'admin_assist' : 'email_otp');
      setExpiresMinutes(Number(data.expiresMinutes || 15));
      setServerNotice(
        data.message ||
          'Check your Email ID inbox for your verification code or verify with Google below.'
      );
      setStep('reset');
    } catch {
      setError('Unable to reach password reset server. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();

    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit verification code sent to your Email ID.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters (8+ for Admin accounts).');
      return;
    }
    if (newPassword !== confirmPassword) {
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
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verification failed. Check your code and try again.');
        return;
      }

      onPasswordResetSuccess(
        cleanEmail,
        data.message || 'Password updated successfully. Sign in with your new password.'
      );
    } catch {
      setError('Unable to reach password reset server. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleVerifyReset = async () => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      setError('Enter your registered Email ID first.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Enter your desired new password (min 6 chars, 8+ for Admin) before verifying.');
      return;
    }
    if (newPassword !== confirmPassword) {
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
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Google email verification failed.');
        return;
      }

      onPasswordResetSuccess(
        cleanEmail,
        data.message || 'Email verified via Google and password updated. You can now sign in.'
      );
    } catch (err: unknown) {
      const firebaseCode = (err as { code?: string })?.code || '';
      if (
        firebaseCode === 'auth/popup-closed-by-user' ||
        firebaseCode === 'auth/cancelled-popup-request'
      ) {
        setError('Google email verification was cancelled.');
      } else if (firebaseCode === 'auth/popup-blocked') {
        setError('Popup window was blocked by your browser. Allow popups and try again.');
      } else {
        setError(
          err instanceof Error ? err.message : 'Unable to complete Google email verification.'
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col justify-between min-h-[560px]">
      <div className="space-y-5 my-auto">
        <div className="text-center space-y-1.5">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#062B23]/8 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-center text-[#062B23] dark:text-[#E8C58C] mb-2">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#062B23] dark:text-[#F0ECE3]">
            Reset Password via Email
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9BB1A7]">
            {step === 'request'
              ? 'Enter your registered Email ID to reset your password or request Admin assistance.'
              : `Recovering access for ${email}`}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
              >
                Registered Email ID
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#718078] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.in"
                  className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C] focus:ring-2 focus:ring-[#062B23]/10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 px-4 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-sm font-semibold flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Sending Verification...' : 'Continue with Email ID'}
            </button>

            <div className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]/60 border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#5B6B63] dark:text-[#9BB1A7] leading-relaxed flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B99A65] shrink-0 mt-0.5" />
              <span>
                You can reset your password via a 6-digit email verification code, instant Google email ownership check, or ask your ERP Admin / Super Admin to reset it from Employee Management.
              </span>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {serverNotice && (
              <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/30 text-xs text-[#26352F] dark:text-[#F0ECE3] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#27865A] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="leading-relaxed">{serverNotice}</p>
                  {deliveryMode === 'email_otp' && (
                    <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      Code expires in {expiresMinutes} minutes.
                    </p>
                  )}
                </div>
              </div>
            )}

            <form
              onSubmit={
                deliveryMode === 'email_otp'
                  ? handleConfirmOtpReset
                  : (e) => {
                      e.preventDefault();
                      handleGoogleVerifyReset();
                    }
              }
              className="space-y-3.5"
            >
              {deliveryMode === 'email_otp' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="forgot-otp"
                      className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7]"
                    >
                      6-Digit Email Verification Code
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRequestReset()}
                      disabled={loading}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Resend</span>
                    </button>
                  </div>
                  <input
                    id="forgot-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit code"
                    className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono tracking-[0.25em] text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="forgot-new-password"
                  className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="forgot-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 chars (8+ for Admin)"
                    className="w-full h-11 pl-3.5 pr-10 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-[#6B7280] dark:text-[#9BB1A7] hover:text-[#062B23] dark:hover:text-white cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="forgot-confirm-password"
                  className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="forgot-confirm-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                />
              </div>

              {deliveryMode === 'email_otp' && (
                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="w-full h-11 px-4 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Updating Password...' : 'Verify Code & Update Password'}
                </button>
              )}

              <button
                type="button"
                onClick={handleGoogleVerifyReset}
                disabled={loading || googleLoading}
                className={`w-full h-11 px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 cursor-pointer ${
                  deliveryMode === 'admin_assist'
                    ? 'bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814]'
                    : 'border border-[#D1D5DB] dark:border-[#1C3D34] bg-white dark:bg-[#182320] hover:bg-[#F9FAFB] dark:hover:bg-[#1F2D29] text-[#111827] dark:text-[#F0ECE3]'
                }`}
              >
                <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0 block" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>
                  {googleLoading
                    ? 'Verifying Google Email...'
                    : 'Verify Email with Google & Update Password'}
                </span>
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setStep('request');
                setError(null);
              }}
              className="w-full text-center text-xs text-[#6B7280] dark:text-[#9BB1A7] hover:text-[#062B23] dark:hover:text-white cursor-pointer"
            >
              Use a different Email ID
            </button>
          </div>
        )}
      </div>

      <div className="pt-6 text-center text-xs text-[#6B7280] dark:text-[#9BB1A7]">
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="inline-flex items-center gap-1.5 font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </button>
      </div>
    </div>
  );
};
