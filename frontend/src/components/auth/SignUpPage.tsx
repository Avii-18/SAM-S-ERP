import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { AuthPageView, AuthUser, PendingSignupDraft } from '../../types/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { apiFetch } from '../../services/api';

import { EffectivePermissionsMap } from '../../types/superAdmin';

interface SignUpPageProps {
  draft: PendingSignupDraft;
  onUpdateDraft: (draft: PendingSignupDraft) => void;
  onSignupComplete: (nextDraft: PendingSignupDraft) => void;
  onNavigate: (page: AuthPageView) => void;
  onGoogleSuccess?: (
    token: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = ({
  draft,
  onUpdateDraft,
  onSignupComplete,
  onNavigate,
  onGoogleSuccess,
}) => {
  const [email, setEmail] = useState(draft.email);
  const [username, setUsername] = useState(draft.username);
  const [phone, setPhone] = useState(draft.phone);
  const [password, setPassword] = useState(draft.password);
  const [confirmPassword, setConfirmPassword] = useState(draft.password);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid Email ID.');
      return;
    }
    if (cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      setError('Username must be at least 3 characters with no spaces.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          username: cleanUsername,
          password,
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to register credentials.');
        setLoading(false);
        return;
      }

      const nextDraft: PendingSignupDraft = {
        userId: data.user?.id,
        email: cleanEmail,
        username: cleanUsername,
        phone: phone.trim(),
        password,
      };
      onUpdateDraft(nextDraft);
      onSignupComplete(nextDraft);
    } catch {
      setError('Network error while saving sign-up details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col justify-between min-h-[560px]">
      <div className="space-y-4 my-auto">
        <div className="text-center space-y-1.5">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#062B23] dark:text-[#F0ECE3]">
            Sign Up to SAM&apos;S ERP
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9BB1A7]">
            Register your Email ID &amp; Username to create your account
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
            >
              Your Email ID *
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="director@samsindia.in"
              className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="signup-username"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
              >
                Username *
              </label>
              <input
                id="signup-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                placeholder="rajesh.sharma"
                className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>

            <div>
              <label
                htmlFor="signup-phone"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
              >
                Mobile Number
              </label>
              <input
                id="signup-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98201 44510"
                className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="signup-password"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
              >
                Password *
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full h-11 pl-3.5 pr-9 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] dark:text-[#9BB1A7] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1.5"
              >
                Confirm Password *
              </label>
              <input
                id="signup-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full h-11 px-3.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] placeholder:text-[#718078] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 px-4 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#062B23] dark:hover:bg-[#144239] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <span>{loading ? 'Saving Credentials...' : 'Sign Up & Continue'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {onGoogleSuccess && (
          <div className="space-y-3 pt-0.5">
            <div className="relative flex items-center justify-center">
              <div className="w-full border-t border-[#E5E7EB] dark:border-[#1C3D34]" />
              <span className="px-3 bg-white dark:bg-[#0D2620] text-[11px] text-[#718078] dark:text-[#7E968F] whitespace-nowrap">
                Or Sign Up with Google
              </span>
            </div>
            <GoogleSignInButton
              label="Continue with Google"
              onSuccess={(token, user, permissions, redirectTo) => {
                setError(null);
                onGoogleSuccess(token, user, permissions, redirectTo);
              }}
              onError={(msg) => setError(msg)}
            />
          </div>
        )}
      </div>

      {/* Bottom Footer */}
      <div className="pt-6 text-center text-xs text-[#6B7280] dark:text-[#9BB1A7] space-x-2">
        <span>Already have an account?</span>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
        >
          Login
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => onNavigate('create-account')}
          className="font-semibold text-[#062B23] dark:text-[#F0ECE3] hover:underline cursor-pointer"
        >
          Create Account
        </button>
      </div>
    </div>
  );
};
