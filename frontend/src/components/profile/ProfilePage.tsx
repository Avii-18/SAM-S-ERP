import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  HardHat,
  Mail,
  MapPin,
  Moon,
  Pencil,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sun,
  X,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ERP_ASSETS } from '../../assets/images';
import { formatCrores, formatNumberIN } from '../../utils/formatters';
import { apiFetch } from '../../services/api';

export const ProfilePage: React.FC = () => {
  const {
    profile,
    authUser,
    updateProfile,
    setProfileOpen,
    projects,
    activeProject,
    setActiveProjectId,
    navigateTo,
    raBills,
    pos,
    variationOrders,
    ncrs,
    tasks,
    notifications,
    theme,
    toggleTheme,
    updateProjectControlMode,
    resetDemoData,
  } = useERP();

  const [editOpen, setEditOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  const mergedProfile = React.useMemo(
    () => ({
      ...profile,
      name: authUser?.fullName || profile.name,
      role: authUser?.designation || authUser?.role || profile.role,
      email: authUser?.email || profile.email,
      phone: authUser?.phone || profile.phone,
      empCode: authUser?.empCode || profile.empCode,
      reraSignatoryId: authUser?.reraSignatoryId || profile.reraSignatoryId,
      bio: authUser?.bio || profile.bio,
    }),
    [profile, authUser]
  );

  const [formState, setFormState] = useState(mergedProfile);

  useEffect(() => {
    setFormState(mergedProfile);
  }, [mergedProfile]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pwdModalOpen) {
          setPwdModalOpen(false);
        } else if (editOpen) {
          setEditOpen(false);
        } else if (confirmReset) {
          setConfirmReset(false);
        } else {
          setProfileOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editOpen, confirmReset, pwdModalOpen, setProfileOpen]);

  const totalPortfolioCr = projects.reduce((sum, p) => sum + p.baselineBudget, 0);
  const totalCertifiedCr = projects.reduce((sum, p) => sum + p.certifiedWork, 0);
  const totalWorkforce = projects.reduce((sum, p) => sum + p.workforceCount, 0);
  const totalCranes = projects.reduce((sum, p) => sum + p.cranesCount, 0);

  const pendingRABills = raBills.filter((b) => b.status !== 'Certified & Paid').length;
  const openPOs = pos.filter((p) => p.status !== 'Dispatched').length;
  const pendingVOs = variationOrders.filter((v) => v.status !== 'Approved').length;
  const openNCRs = ncrs.filter((n) => n.status !== 'Rectified & Closed').length;
  const pendingTasks = tasks.filter((t) => t.status !== 'Resolved').length;
  const unreadAlerts = notifications.filter((n) => !n.read).length;

  const signatoryRows = [
    {
      instrument: 'RA Bills & Interim Payment Certificates (IPC)',
      threshold: `Up to ₹${profile.signingLimitCr}.00 Cr per Bill`,
      codeRef: 'GCC Cl. 14.6 · Standard RA Form-26',
      pendingCount: pendingRABills,
      actionLabel: 'Inspect RA Bills',
      onJump: () => navigateTo('office', 'office-estimation'),
    },
    {
      instrument: 'GST Purchase Orders & Subcontract Work Orders',
      threshold: 'Up to ₹15.00 Cr per Vendor Award',
      codeRef: 'Sec 16 GST ITC · 194C TDS',
      pendingCount: openPOs,
      actionLabel: 'Open Procurement',
      onJump: () => navigateTo('office', 'office-procurement'),
    },
    {
      instrument: 'MahaRERA Escrow Tranche & GSTR-3B Sign-Off',
      threshold: '70% RERA Designated Account Release',
      codeRef: 'MahaRERA Form-3 · CA + Engg Cert',
      pendingCount: unreadAlerts,
      actionLabel: 'Review Finance & GST',
      onJump: () => navigateTo('office', 'office-finance'),
    },
    {
      instrument: 'Variation Orders & Extra Item Rate Analysis',
      threshold: 'Up to ₹5.00 Cr Structural Scope Change',
      codeRef: 'Standard DAR 2024 + 15% Overhead',
      pendingCount: pendingVOs,
      actionLabel: 'Review Variations',
      onJump: () => navigateTo('office', 'office-estimation'),
    },
    {
      instrument: 'Structural Non-Conformance (NCR) & Cube Release',
      threshold: 'Final Executive Closure Authority',
      codeRef: 'IS 456 / IS 516 Lab Result',
      pendingCount: openNCRs,
      actionLabel: 'Open Site QA/QC',
      onJump: () => navigateTo('site', 'site-qaqc'),
    },
  ];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSavingProfile(true);
    const result = await updateProfile(formState);
    setSavingProfile(false);
    if (!result.ok) {
      setSaveError(result.error || 'Failed to update profile.');
      return;
    }
    setEditOpen(false);
    setSaveSuccess('Profile updated and saved to your account.');
    window.setTimeout(() => setSaveSuccess(null), 4000);
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    const isPrivileged = Boolean(
      authUser?.isSuperAdmin ||
        authUser?.canonicalRole === 'SUPER_ADMIN' ||
        authUser?.canonicalRole === 'ADMIN' ||
        authUser?.roleId === 'ROLE-ADMIN'
    );
    const minLen = isPrivileged ? 8 : 6;
    if (newPassword.length < minLen) {
      setPwdError(`New password must be at least ${minLen} characters.`);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdError('New Password and Confirm Password do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwdError(data.error || 'Failed updating password.');
        return;
      }

      setPwdModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSaveSuccess(data.message || 'Your password has been updated.');
      window.setTimeout(() => setSaveSuccess(null), 5000);
    } catch {
      setPwdError('Network error while updating password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F4EEE4] dark:bg-[#061814] text-[#26352F] dark:text-[#F0ECE3]">
      {/* FULL-SCREEN TOP BAR (3-Zone Contract) */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0D2620]/95 backdrop-blur-sm border-b border-[#E8DFD2] dark:border-[#1C3D34]">
        <div className="max-w-[1440px] mx-auto h-full px-5 lg:px-10 flex items-center justify-between gap-8">
          {/* Zone 1: Back to Workspace + Wordmark */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              onClick={() => setProfileOpen(false)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to ERP</span>
            </button>
            <span className="font-display text-base font-bold tracking-tight text-[#26352F] dark:text-[#F0ECE3] whitespace-nowrap shrink-0 hidden sm:inline">
              Executive Dossier
            </span>
          </div>

          {/* Zone 2: Clean Single-Line Section Anchors */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#718078] dark:text-[#9BB1A7]">
            <a
              href="#profile-overview"
              className="hover:text-[#26352F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#signatory-matrix"
              className="hover:text-[#26352F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Signatory Matrix
            </a>
            <a
              href="#portfolio-sites"
              className="hover:text-[#26352F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sites Under Command
            </a>
            <a
              href="#workspace-preferences"
              className="hover:text-[#26352F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Preferences &amp; Alerts
            </a>
          </nav>

          {/* Zone 3: Theme Toggle + Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle Light or Dark Mode"
              className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] transition-colors"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4 text-[#E8C58C]" />
              )}
            </button>
            <button
              onClick={() => {
                setSaveError(null);
                setFormState(mergedProfile);
                setEditOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5 text-[#E8C58C]" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN FULL-SCREEN CONTENT */}
      <main className="max-w-[1440px] mx-auto px-5 lg:px-10 py-8 lg:py-12 space-y-12">
        {saveSuccess && (
          <div className="px-4 py-3 rounded-xl bg-[#27865A]/15 border border-[#27865A]/40 text-xs font-semibold text-[#062B23] dark:text-[#6EE7B7] flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#27865A]" />
              {saveSuccess}
            </span>
            <button type="button" onClick={() => setSaveSuccess(null)} className="p-0.5 hover:opacity-75">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* 1. ASYMMETRIC SPLIT-SCREEN EXECUTIVE HERO */}
        <section
          id="profile-overview"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          {/* Left Editorial Identity Column */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#B99A65] dark:text-[#E8C58C]">
                <span>{mergedProfile.role}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{mergedProfile.empCode}</span>
                {authUser?.username ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">@{authUser.username}</span>
                  </>
                ) : (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{mergedProfile.dinNumber}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#26352F] dark:text-[#F0ECE3] mt-3 max-w-2xl">
                {mergedProfile.name}
              </h1>

              <p className="text-[15px] text-[#718078] dark:text-[#B9C8C3] mt-4 leading-relaxed max-w-2xl">
                {mergedProfile.bio}
              </p>

              {/* Clean Unboxed Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 mt-8 pt-7 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Official Email</div>
                  <div className="text-sm font-medium mt-1 flex items-center gap-2 text-[#26352F] dark:text-[#F0ECE3]">
                    <Mail className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                    <span className="truncate">{mergedProfile.email}</span>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Direct Line</div>
                  <div className="font-mono text-sm font-medium mt-1 flex items-center gap-2 text-[#26352F] dark:text-[#F0ECE3] tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                    <span>{mergedProfile.phone || 'Not provided'}</span>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Headquarters &amp; Hours</div>
                  <div className="text-sm font-medium mt-1 flex items-center gap-2 text-[#26352F] dark:text-[#F0ECE3]">
                    <MapPin className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                    <span>
                      {mergedProfile.location} · {mergedProfile.officeHours}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">MahaRERA Signatory ID</div>
                  <div className="font-mono text-sm font-medium mt-1 flex items-center gap-2 text-[#27865A] dark:text-[#27865A]">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{mergedProfile.reraSignatoryId}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Hero Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 mt-8 pt-6 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <button
                onClick={() => navigateTo('executive', 'executive-dashboard')}
                className="px-5 py-2.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <span>Return to Executive Dashboard</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#E8C58C]" />
              </button>
              <button
                onClick={() => navigateTo('site', 'site-operations')}
                className="px-5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <HardHat className="w-3.5 h-3.5 text-[#B99A65]" />
                <span>Inspect Active Site: {activeProject.shortName}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPwdError(null);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setShowPwdFields(false);
                  setPwdModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold text-[#062B23] dark:text-[#E8C58C] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Change Password</span>
              </button>
            </div>
          </div>

          {/* Right Architectural Portrait + Active Project Showcase */}
          <div
            className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#1C3D34] text-[#F4EEE4] flex flex-col justify-between min-h-[420px]"
            style={{ background: 'linear-gradient(160deg, #062B23 0%, #0E342D 100%)' }}
          >
            {/* Upper Portrait Area */}
            <div className="p-6 sm:p-8 flex items-center gap-5 border-b border-white/10">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-[#B99A65] shrink-0 bg-[#0B382D]">
                <img
                  src={ERP_ASSETS.avatarRajeshSharma}
                  alt={mergedProfile.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#E8C58C]">SAM&apos;S Solution India ERP</div>
                <div className="font-display text-xl font-bold text-white mt-1 truncate">
                  {mergedProfile.name}
                </div>
                <div className="text-xs text-[#C4D2CB] mt-1">
                  {authUser?.username
                    ? `@${authUser.username} · ${mergedProfile.role}`
                    : `${mergedProfile.tenureYears} Years Tenure · Board Signatory`}
                </div>
                <div className="font-mono text-xs text-[#27865A] mt-2">
                  Approval Cap: ₹{profile.signingLimitCr}.00 Cr / Instrument
                </div>
              </div>
            </div>

            {/* Lower Active Flagship Site Architectural Backdrop */}
            <div className="relative flex-1 min-h-[240px] flex items-end overflow-hidden">
              <img
                key={`profile-hero-${activeProject.id}`}
                src={activeProject.heroImage || activeProject.image}
                alt={activeProject.name}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#062B23] via-[#062B23]/60 to-transparent" />
              <div className="relative z-10 p-6 w-full flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#E8C58C]">
                    Currently Active Site Context
                  </div>
                  <div className="font-display text-lg font-bold text-white mt-0.5 truncate">
                    {activeProject.name}
                  </div>
                  <div className="text-xs text-[#DCE5E2] truncate">
                    {activeProject.city} · {activeProject.type}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-xl font-bold text-white tabular-nums">
                    {activeProject.progress}%
                  </div>
                  <div className="text-[11px] text-[#E8C58C] font-mono tabular-nums">
                    {formatCrores(activeProject.baselineBudget)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. FULL-WIDTH 4-COLUMN AUTHORITY METRIC STRIP */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Portfolio Oversight</div>
            <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-2">
              {formatCrores(totalPortfolioCr)}
            </div>
            <div className="text-xs text-[#27865A] dark:text-[#27865A] mt-1 font-mono tabular-nums">
              {formatCrores(totalCertifiedCr)} Certified Work
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Sites &amp; Site Workforce</div>
            <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-2">
              {projects.length} Sites · {formatNumberIN(totalWorkforce)}
            </div>
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
              {totalCranes} Tower Cranes Active Pan-India
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Financial Signatory Limit</div>
            <div className="font-mono text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums mt-2">
              ₹{profile.signingLimitCr}.00 Cr
            </div>
            <div className="text-xs text-[#B99A65] dark:text-[#E8C58C] mt-1">
              Single RA Bill, IPC &amp; Escrow Authorization
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Executive Action Queue</div>
            <div className="font-mono text-2xl font-bold text-[#D69A28] tabular-nums mt-2">
              {pendingTasks + pendingRABills + openNCRs} Open
            </div>
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 font-mono tabular-nums">
              {pendingTasks} Tasks · {pendingRABills} RA Bills · {openNCRs} NCRs
            </div>
          </div>
        </section>

        {/* 3. STATUTORY & FINANCIAL SIGNATORY MATRIX */}
        <section
          id="signatory-matrix"
          className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl overflow-hidden"
        >
          <div className="px-6 py-5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Statutory &amp; Financial Signatory Matrix
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                Live approval delegations across Indian statutory, commercial, and quality gates
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#27865A] dark:text-[#27865A] font-medium">
              <FileCheck2 className="w-4 h-4" />
              <span>Digital DSC Class-3 Active</span>
            </div>
          </div>

          <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
            {signatoryRows.map((row) => (
              <div
                key={row.instrument}
                className="px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-[#F8F5EF] dark:hover:bg-[#192321] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3]">
                    {row.instrument}
                  </div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5 flex flex-wrap items-center gap-2">
                    <span>{row.threshold}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#B99A65] dark:text-[#E8C58C]">
                      {row.codeRef}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                      {row.pendingCount} Pending
                    </div>
                    <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      Across Portfolio
                    </div>
                  </div>
                  <button
                    onClick={row.onJump}
                    className="px-3.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>{row.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#B99A65]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. PORTFOLIO SITES UNDER COMMAND */}
        <section id="portfolio-sites" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Portfolio Sites Under Executive Command
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                Select any project to switch the global ERP context and open its mission dashboard
              </p>
            </div>
            <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C]">
              {projects.length} Active Sites
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {projects.map((p) => {
              const isCurrent = p.id === activeProject.id;
              return (
                <div
                  key={p.id}
                  className={`bg-white dark:bg-[#0D2620] rounded-2xl overflow-hidden border transition-colors flex flex-col justify-between ${
                    isCurrent
                      ? 'border-[#27865A] dark:border-[#27865A]'
                      : 'border-[#E8DFD2] dark:border-[#1C3D34]'
                  }`}
                >
                  <div>
                    <div className="relative h-40 overflow-hidden bg-[#062B23]">
                      <img
                        src={p.image}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-[#E8C58C]">{p.code}</div>
                          <div className="font-display text-sm font-bold truncate">{p.name}</div>
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums shrink-0">
                          {p.progress}%
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="text-xs text-[#718078] dark:text-[#9BB1A7] flex items-center gap-1.5 truncate">
                        <Building2 className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
                        <span className="truncate">
                          {p.city} · {p.type}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span className="text-[#718078] dark:text-[#9BB1A7]">
                          Budget: <strong className="text-[#26352F] dark:text-[#F0ECE3]">{formatCrores(p.baselineBudget)}</strong>
                        </span>
                        <span className="text-[#27865A] dark:text-[#27865A]">
                          {p.workforceCount} Workforce
                        </span>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-[#F8F5EF] dark:bg-[#133A2F] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#27865A]"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <button
                      onClick={() => {
                        setActiveProjectId(p.id);
                        navigateTo('executive', 'executive-dashboard');
                      }}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                        isCurrent
                          ? 'bg-[#062B23] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3] hover:bg-[#062B23] hover:text-white'
                      }`}
                    >
                      <span>{isCurrent ? 'Active Site · Open Dashboard' : 'Switch & Open Dashboard'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. WORKSPACE PREFERENCES & EXECUTIVE ALERTS */}
        <section
          id="workspace-preferences"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          {/* Preferences Panel */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Workspace &amp; Control Preferences
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                Persisted automatically in your local executive session
              </p>
            </div>

            {/* Theme Selection */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                Interface Appearance
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => theme === 'dark' && toggleTheme()}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    theme === 'light'
                      ? 'border-[#062B23] bg-[#F4EEE4]'
                      : 'border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Sun className="w-4 h-4 text-[#B99A65]" />
                    {theme === 'light' && <CheckCircle2 className="w-4 h-4 text-[#27865A]" />}
                  </div>
                  <div className="text-xs font-semibold mt-2 text-[#26352F] dark:text-[#F0ECE3]">
                    Warm Sandstone
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Light Executive</div>
                </button>

                <button
                  onClick={() => theme === 'light' && toggleTheme()}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    theme === 'dark'
                      ? 'border-[#27865A] bg-[#133A2F]'
                      : 'border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Moon className="w-4 h-4 text-[#E8C58C]" />
                    {theme === 'dark' && <CheckCircle2 className="w-4 h-4 text-[#27865A]" />}
                  </div>
                  <div className="text-xs font-semibold mt-2 text-[#26352F] dark:text-[#F0ECE3]">
                    Midnight Slate
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Dark Control</div>
                </button>
              </div>
            </div>

            {/* Active Project Control Mode */}
            <div className="space-y-2 pt-4 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
              <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                PMO Schedule Mode ({activeProject.shortName})
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                {(['BENCHMARK', 'PRIMAVERA'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => updateProjectControlMode(activeProject.id, mode)}
                    className={`flex-1 py-2 rounded-md text-xs font-semibold transition-colors ${
                      activeProject.controlMode === mode
                        ? 'bg-[#062B23] text-white'
                        : 'text-[#718078] dark:text-[#9BB1A7]'
                    }`}
                  >
                    {mode === 'BENCHMARK' ? 'Benchmark Indian Norms' : 'Primavera P6 Sync'}
                  </button>
                ))}
              </div>
            </div>

            {/* Reset Demo State */}
            <div className="pt-4 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                  Restore Initial Seed State
                </div>
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  Clears local edits and resets all 6 sites
                </div>
              </div>
              <button
                onClick={() => setConfirmReset(true)}
                className="px-3 py-2 rounded-lg border border-[#DC5555]/40 text-[#DC5555] hover:bg-[#DC5555]/10 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Data</span>
              </button>
            </div>
          </div>

          {/* Compliance & Escalation Feed */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                    Recent Regulatory &amp; Site Escalations
                  </h2>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                    MahaRERA, BOCW, IS-516 Cube Labs &amp; GST Compliance Feed
                  </p>
                </div>
                <span className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C] tabular-nums">
                  {unreadAlerts} Unread
                </span>
              </div>

              <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {notifications.slice(0, 5).map((item) => (
                  <div key={item.id} className="py-3.5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            item.severity === 'critical'
                              ? 'text-[#DC5555]'
                              : item.severity === 'warning'
                              ? 'text-[#D69A28]'
                              : 'text-[#27865A]'
                          }`}
                        >
                          {item.category}
                        </span>
                        <span aria-hidden="true" className="text-[#B99A65]">·</span>
                        <span className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                          {item.timestamp}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                        {item.title}
                      </div>
                      <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5 leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] shrink-0">
                      {item.read ? 'Reviewed' : 'Action Req'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* EDIT PROFILE MODAL */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <div>
                <h3 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Update Executive Profile
                </h3>
                {authUser?.username && (
                  <p className="text-[11px] font-mono text-[#B99A65] dark:text-[#E8C58C] mt-0.5">
                    @{authUser.username} · {authUser.empCode} · Access Role: {authUser.role}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-lg text-[#718078] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveError && (
              <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555] dark:text-[#FCA5A5]">
                {saveError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Designation / Title</label>
                <input
                  type="text"
                  required
                  value={formState.role}
                  onChange={(e) => setFormState({ ...formState, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Base Location</label>
                <input
                  type="text"
                  required
                  value={formState.location}
                  onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Official Email</label>
                <input
                  type="email"
                  required
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Direct Mobile</label>
                <input
                  type="text"
                  value={formState.phone}
                  onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">MahaRERA Signatory ID</label>
                <input
                  type="text"
                  value={formState.reraSignatoryId}
                  onChange={(e) => setFormState({ ...formState, reraSignatoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Executive Mandate Bio</label>
              <textarea
                rows={3}
                value={formState.bio}
                onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingProfile}
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRM RESET MODAL */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Reset All ERP Data to Initial Seed?
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] leading-relaxed">
              This will restore all 6 construction sites, RA bills, BOQ logs, site inspections, CRM units, and your executive profile back to the default state.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#DC5555] text-white text-xs font-semibold hover:bg-[#a14d42]"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHANGE PASSWORD MODAL */}
      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleChangeOwnPassword}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD2] dark:border-[#1C3D34]">
              <div>
                <h3 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Change Account Password
                </h3>
                <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                  {authUser?.email || mergedProfile.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="p-1.5 rounded-lg text-[#718078] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwdError && (
              <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/30 text-xs text-[#DC5555] dark:text-[#FCA5A5]">
                {pwdError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1">
                Current Password (leave blank only for Google-only accounts)
              </label>
              <div className="relative">
                <input
                  type={showPwdFields ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full h-10 pl-3 pr-9 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPwdFields((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#718078] cursor-pointer"
                >
                  {showPwdFields ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">New Password</label>
              <input
                type={showPwdFields ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 chars (8+ for Admin)"
                className="w-full h-10 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Confirm New Password</label>
              <input
                type={showPwdFields ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full h-10 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingPassword}
                onClick={() => setPwdModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] disabled:opacity-60 cursor-pointer"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
