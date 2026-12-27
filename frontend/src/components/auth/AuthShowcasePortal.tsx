import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { Sun, Moon } from 'lucide-react';
import { ERP_ASSETS } from '../../assets/images';
import { AuthPageView, AuthUser, PendingSignupDraft } from '../../types/auth';
import { LoginPage } from './LoginPage';
import { SignUpPage } from './SignUpPage';
import { CreateAccountPage } from './CreateAccountPage';
import { ForgotPasswordPage } from './ForgotPasswordPage';

import { EffectivePermissionsMap } from '../../types/superAdmin';

interface AuthShowcasePortalProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (
    token: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => void;
}

interface ShowcaseSlide {
  id: string;
  image: string;
  headline: string;
  subtitle: string;
  locationMeta: string;
  scrim: string;
}

const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    id: 'worli-crest',
    image: ERP_ASSETS.worliCrestTower,
    headline: 'Build smarter across India',
    subtitle:
      'Monitor 3D BIM progress, RA billing, and structural milestones in real time.',
    locationMeta: 'Worli Crest Tower · Mumbai · 68% Complete · ₹62.50 Cr',
    scrim:
      'linear-gradient(180deg, rgba(6,22,19,0.52) 0%, rgba(6,22,19,0.18) 42%, rgba(5,16,14,0.88) 100%)',
  },
  {
    id: 'bandra-seafront',
    image: ERP_ASSETS.bandraSeafrontTower,
    headline: 'Live structural & QA/QC sync',
    subtitle:
      'Track curtain-wall installation, slab cycles, and site safety across every floor.',
    locationMeta: 'Bandra Seafront · Mumbai · 78% Complete · ₹48.90 Cr',
    scrim:
      'linear-gradient(180deg, rgba(16,24,36,0.54) 0%, rgba(16,24,36,0.18) 42%, rgba(10,16,26,0.88) 100%)',
  },
  {
    id: 'cyberhub-ncr',
    image: ERP_ASSETS.cyberhubGurugramTower,
    headline: 'Unified commercial command',
    subtitle:
      'Coordinate RERA approvals, BOQ variations, and procurement workflows effortlessly.',
    locationMeta: 'CyberHub Tower B · Gurugram · 65% Complete · ₹54.20 Cr',
    scrim:
      'linear-gradient(180deg, rgba(28,20,12,0.52) 0%, rgba(28,20,12,0.18) 42%, rgba(18,12,7,0.88) 100%)',
  },
  {
    id: 'whitefield-bengaluru',
    image: ERP_ASSETS.whitefieldLakeviewBengaluru,
    headline: 'Real-time site & CRM visibility',
    subtitle:
      'Connect field engineering reports directly with project escrow and handover schedules.',
    locationMeta: 'Whitefield Lakeview · Bengaluru · 52% Complete · ₹39.40 Cr',
    scrim:
      'linear-gradient(180deg, rgba(10,28,24,0.52) 0%, rgba(10,28,24,0.18) 42%, rgba(7,20,17,0.88) 100%)',
  },
  {
    id: 'mumbai-skyline',
    image: ERP_ASSETS.heroMumbaiSkyline,
    headline: 'SAM’S Enterprise Construction ERP',
    subtitle:
      'Six active Indian infrastructure hubs unified inside one intelligent workspace.',
    locationMeta: 'Pan-India Portfolio · 6 Active Sites · ₹227.70 Cr Order Book',
    scrim:
      'linear-gradient(180deg, rgba(18,22,28,0.54) 0%, rgba(18,22,28,0.20) 42%, rgba(9,13,18,0.88) 100%)',
  },
];

const TOP_RIGHT_BUTTON: Record<
  AuthPageView,
  { label: string; target: AuthPageView }
> = {
  login: { label: 'Sign in', target: 'signup' },
  signup: { label: 'Login', target: 'login' },
  'create-account': { label: 'Login', target: 'login' },
  'forgot-password': { label: 'Login', target: 'login' },
};

export const AuthShowcasePortal: React.FC<AuthShowcasePortalProps> = ({
  theme,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [activePage, setActivePage] = useState<AuthPageView>('login');
  const [slideIndex, setSlideIndex] = useState(0);
  const [draft, setDraft] = useState<PendingSignupDraft>({
    email: '',
    username: '',
    phone: '',
    password: '',
  });
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);
  const [createdIdentity, setCreatedIdentity] = useState<{
    email?: string;
    username?: string;
  }>({});
  const [forgotPrefillEmail, setForgotPrefillEmail] = useState('');

  // Real-time auto-scrolling showcase: starts swiftly after 0.5s, then advances with a ~2s delay
  useEffect(() => {
    let intervalId: number | undefined;
    const initialTimer = window.setTimeout(() => {
      setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
      intervalId = window.setInterval(() => {
        setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
      }, 2000);
    }, 500);

    return () => {
      window.clearTimeout(initialTimer);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, []);

  const handleSignupComplete = (nextDraft: PendingSignupDraft) => {
    setDraft(nextDraft);
    setActivePage('create-account');
  };

  const handleAccountCreated = (user: AuthUser) => {
    setCreatedIdentity({ email: user.email, username: user.username });
    setCreatedNotice(
      `Account created for ${user.fullName}. Enter your Email ID or Username in Login ID below to start your ERP.`
    );
    setActivePage('login');
  };

  const handlePrefillSignup = (partial: Partial<PendingSignupDraft>, targetPage: AuthPageView) => {
    setDraft((prev) => ({
      ...prev,
      email: partial.email ?? prev.email,
      username: partial.username ?? prev.username,
      password: partial.password ?? prev.password,
    }));
    setActivePage(targetPage);
  };

  const handleOpenForgotPassword = (email?: string) => {
    setForgotPrefillEmail(email || '');
    setActivePage('forgot-password');
  };

  const handlePasswordResetSuccess = (email: string, message: string) => {
    setCreatedIdentity({ email });
    setCreatedNotice(message);
    setForgotPrefillEmail('');
    setActivePage('login');
  };

  const currentSlide = SHOWCASE_SLIDES[slideIndex];
  const topRightAction = TOP_RIGHT_BUTTON[activePage];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-white dark:bg-[#101715] text-[#062B23] dark:text-[#F0ECE3]">
        {/* Left Half: Auto-Scrolling Full-Bleed Architectural Showcase */}
        <section className="relative min-h-[300px] lg:min-h-screen overflow-hidden bg-[#091815] flex flex-col justify-between p-6 sm:p-10">
          {/* Smooth 0.5s horizontal scrolling background + theme scrim */}
          <AnimatePresence initial={false} mode="sync">
            <motion.div
              key={currentSlide.id}
              initial={{ x: '100%', opacity: 0.35 }}
              animate={{ x: '0%', opacity: 1 }}
              exit={{ x: '-35%', opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <img
                src={currentSlide.image}
                alt={currentSlide.headline}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0"
                style={{ background: currentSlide.scrim }}
              />
            </motion.div>
          </AnimatePresence>

          {/* Top-Left Clean Brand Lockup */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white text-[#062B23] flex items-center justify-center shadow-sm shrink-0">
              <svg viewBox="0 0 32 32" className="w-5 h-5" aria-hidden="true">
                <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M 16 5 A 11 11 0 1 0 25 22" />
                  <path d="M 16 9 A 7 7 0 1 0 22 19" />
                  <path d="M 16 13 A 3 3 0 1 0 19 16" />
                </g>
              </svg>
            </div>
            <span className="text-base font-bold tracking-tight text-white">
              SAM&apos;S Solution
            </span>
          </div>

          {/* Bottom-Left Scrolling Headline, Live Portfolio Info & Interactive Slide Bars */}
          <div className="relative z-10 space-y-4 max-w-md pt-16 lg:pt-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-2"
              >
                <div className="text-xs font-medium text-[#E8C58C] tabular-nums">
                  {currentSlide.locationMeta}
                </div>
                <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
                  {currentSlide.headline}
                </h2>
                <p className="text-sm text-white/85 leading-relaxed">
                  {currentSlide.subtitle}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Interactive Carousel Indicator Bars */}
            <div className="flex items-center gap-2 pt-1" role="tablist" aria-label="Showcase Slides">
              {SHOWCASE_SLIDES.map((slideItem, idx) => {
                const isSelected = slideIndex === idx;
                return (
                  <button
                    key={slideItem.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={slideItem.headline}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? 'w-7 bg-white'
                        : 'w-2 bg-white/45 hover:bg-white/80'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Half: Crisp Auth Surface with Top-Right Pill CTA & Centered Form */}
        <section className="flex flex-col justify-between bg-white dark:bg-[#0D2620] px-6 sm:px-10 lg:px-14 py-6 sm:py-8">
          {/* Top-Right Corner Bar */}
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle Light or Dark Theme"
              className="w-9 h-9 rounded-full border border-[#E5E7EB] dark:border-[#1C3D34] bg-white dark:bg-[#133A2F] text-[#4B5563] dark:text-[#E8C58C] hover:bg-[#F9FAFB] dark:hover:bg-[#23322E] flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActivePage(topRightAction.target)}
              className="px-6 py-2 rounded-full bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {topRightAction.label}
            </button>
          </div>

          {/* Centered Form Column */}
          <div className="flex-1 flex items-center justify-center py-6">
            <div className="w-full max-w-[410px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePage}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activePage === 'login' && (
                    <LoginPage
                      prefillEmail={createdIdentity.email}
                      prefillUsername={createdIdentity.username}
                      accountCreatedNotice={createdNotice}
                      onNavigate={setActivePage}
                      onForgotPassword={handleOpenForgotPassword}
                      onPrefillSignup={handlePrefillSignup}
                      onLoginSuccess={onAuthenticated}
                    />
                  )}
                  {activePage === 'signup' && (
                    <SignUpPage
                      draft={draft}
                      onUpdateDraft={setDraft}
                      onSignupComplete={handleSignupComplete}
                      onNavigate={setActivePage}
                      onGoogleSuccess={onAuthenticated}
                    />
                  )}
                  {activePage === 'create-account' && (
                    <CreateAccountPage
                      draft={draft}
                      onAccountCreated={handleAccountCreated}
                      onNavigate={setActivePage}
                    />
                  )}
                  {activePage === 'forgot-password' && (
                    <ForgotPasswordPage
                      initialEmail={forgotPrefillEmail}
                      onNavigate={setActivePage}
                      onPasswordResetSuccess={handlePasswordResetSuccess}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
};
