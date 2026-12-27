import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { AuthPageView, AuthUser, PendingSignupDraft } from '../../types/auth';
import { apiFetch } from '../../services/api';

interface CreateAccountPageProps {
  draft: PendingSignupDraft;
  onAccountCreated: (user: AuthUser) => void;
  onNavigate: (page: AuthPageView) => void;
}

const ERP_ROLES = [
  'Director — Infrastructure & Real Estate',
  'Project Manager (PMO & 3D Controls)',
  'Senior Site Engineer',
  'Quantity Surveyor & Commercial Head',
  'QA/QC & HSE Compliance Lead',
  'Real Estate CRM & Escrow Head',
];

const CITIES = ['Mumbai', 'Gurugram', 'Bengaluru', 'Pune', 'Delhi NCR', 'Hyderabad'];

export const CreateAccountPage: React.FC<CreateAccountPageProps> = ({
  draft,
  onAccountCreated,
  onNavigate,
}) => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState(draft.username || '');
  const [email, setEmail] = useState(draft.email || '');
  const [password, setPassword] = useState(draft.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState(ERP_ROLES[0]);
  const [organization, setOrganization] = useState("SAM'S Solution India");
  const [city, setCity] = useState(CITIES[0]);
  const [phone, setPhone] = useState(draft.phone || '');
  const [empCode, setEmpCode] = useState(() => `EMP-${Math.floor(101 + Math.random() * 890)}`);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (draft.email) setEmail(draft.email);
    if (draft.username) setUsername(draft.username);
    if (draft.phone) setPhone(draft.phone);
    if (draft.password) setPassword(draft.password);
  }, [draft]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Please enter your Full Name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please provide a valid Email ID.');
      return;
    }
    if (!username.trim() || username.trim().length < 3 || /\s/.test(username.trim())) {
      setError('Username must be at least 3 characters without spaces.');
      return;
    }
    const effectivePassword = password || draft.password || '';
    if (!draft.userId && effectivePassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/create-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: draft.userId,
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim().toLowerCase(),
          password: password || undefined,
          role,
          organization: organization.trim(),
          city,
          phone: phone.trim(),
          empCode: empCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create ERP account.');
        setLoading(false);
        return;
      }
      onAccountCreated(data.user as AuthUser);
    } catch {
      setError('Network error while creating ERP account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col justify-between min-h-[540px]">
      <div className="space-y-4 my-auto">
        <div className="text-center space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#062B23] dark:text-[#F0ECE3]">
            Create Your ERP Account
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9BB1A7]">
            Complete your executive details, then login with Email ID or Username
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

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ca-fullname"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                Full Name *
              </label>
              <input
                id="ca-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Qaboos Ghori"
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>

            <div>
              <label
                htmlFor="ca-empcode"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                Employee / Signatory ID
              </label>
              <input
                id="ca-empcode"
                type="text"
                value={empCode}
                onChange={(e) => setEmpCode(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ca-email"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                Email ID (Login ID) *
              </label>
              <input
                id="ca-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.in"
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>

            <div>
              <label
                htmlFor="ca-username"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                Username (Login ID) *
              </label>
              <input
                id="ca-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                placeholder="username"
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#E8C58C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ca-role"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                ERP Role &amp; Access Level
              </label>
              <select
                id="ca-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23]"
              >
                {ERP_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ca-city"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                Primary HQ / Branch
              </label>
              <select
                id="ca-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23]"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ca-org"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                Organization
              </label>
              <input
                id="ca-org"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3]"
              />
            </div>

            <div>
              <label
                htmlFor="ca-password"
                className="block text-xs font-medium text-[#6B7280] dark:text-[#9BB1A7] mb-1"
              >
                {draft.userId ? 'Update Password (Optional)' : 'Account Password *'}
              </label>
              <div className="relative">
                <input
                  id="ca-password"
                  type={showPassword ? 'text' : 'password'}
                  required={!draft.userId}
                  minLength={draft.userId ? undefined : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={draft.userId ? 'Kept from Sign Up' : 'Min 6 characters'}
                  className="w-full h-10 pl-3 pr-9 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm text-[#062B23] dark:text-[#F0ECE3]"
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
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 px-4 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#062B23] dark:hover:bg-[#144239] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-[#E8C58C]" />
            <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>
      </div>

      {/* Bottom Footer */}
      <div className="pt-6 text-center text-xs text-[#6B7280] dark:text-[#9BB1A7] space-x-2">
        <span>Already have an account?</span>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
        >
          Back to Login
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => onNavigate('signup')}
          className="font-semibold text-[#062B23] dark:text-[#F0ECE3] hover:underline cursor-pointer"
        >
          Sign Up Page
        </button>
      </div>
    </div>
  );
};
