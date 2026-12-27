import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AuthUser } from '../../types/auth';
import { apiFetch } from '../../services/api';
import { firebaseAuth, googleAuthProvider } from '../../lib/firebase';
import { EffectivePermissionsMap } from '../../types/superAdmin';

interface GoogleSignInButtonProps {
  label?: string;
  onSuccess: (
    token: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => void;
  onError: (message: string) => void;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  label = 'Continue with Google',
  onSuccess,
  onError,
}) => {
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const credential = await signInWithPopup(firebaseAuth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();

      const res = await apiFetch('/api/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok || !data.user) {
        onError(data.error || 'Google Sign-In verification failed.');
        return;
      }

      onSuccess(
        data.token as string,
        data.user as AuthUser,
        data.permissions as EffectivePermissionsMap | undefined,
        data.redirectTo as string | undefined
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        onError('Google sign-in was cancelled.');
      } else if (code === 'auth/popup-blocked') {
        onError('Popup window was blocked by your browser. Please allow popups and try again.');
      } else {
        onError(
          err instanceof Error
            ? err.message
            : 'Unable to complete Google Sign-In. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleLogin}
      disabled={loading}
      className="w-full h-11 px-4 rounded-lg border border-[#D1D5DB] dark:border-[#1C3D34] bg-white dark:bg-[#182320] hover:bg-[#F9FAFB] dark:hover:bg-[#1F2D29] text-sm font-semibold text-[#111827] dark:text-[#F0ECE3] inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
    >
      <svg
        viewBox="0 0 48 48"
        className="w-4 h-4 shrink-0 block"
        aria-hidden="true"
      >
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
      <span>{loading ? 'Connecting to Google...' : label}</span>
    </button>
  );
};
