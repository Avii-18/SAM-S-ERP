import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import splashArchitectureImg from '../../assets/images/erp_splash_architecture.jpg';

export interface StartupLoaderProps {
  visible: boolean;
  progress: number;
  statusLabel: string;
}

function describeLogoArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(rad(endAngle));
  const y1 = cy + radius * Math.sin(rad(endAngle));
  const x2 = cx + radius * Math.cos(rad(startAngle));
  const y2 = cy + radius * Math.sin(rad(startAngle));
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const BRAND_LOGO_ARCS: Array<{
  r: number;
  start: number;
  end: number;
  width: number;
  opacity: number;
}> = [
  { r: 27, start: 195, end: 238, width: 2.0, opacity: 0.95 },
  { r: 27, start: 250, end: 294, width: 2.0, opacity: 1 },
  { r: 27, start: 306, end: 350, width: 2.0, opacity: 0.95 },
  { r: 27, start: 4, end: 36, width: 1.7, opacity: 0.6 },
  { r: 27, start: 152, end: 183, width: 1.7, opacity: 0.6 },
  { r: 22.5, start: 162, end: 215, width: 2.0, opacity: 0.85 },
  { r: 22.5, start: 228, end: 302, width: 2.1, opacity: 1 },
  { r: 22.5, start: 316, end: 374, width: 2.0, opacity: 0.85 },
  { r: 18, start: 148, end: 204, width: 1.9, opacity: 0.78 },
  { r: 18, start: 218, end: 278, width: 2.1, opacity: 1 },
  { r: 18, start: 292, end: 356, width: 1.9, opacity: 0.9 },
  { r: 13.5, start: 170, end: 252, width: 2.0, opacity: 0.95 },
  { r: 13.5, start: 268, end: 344, width: 2.0, opacity: 0.9 },
  { r: 9, start: 188, end: 325, width: 1.9, opacity: 0.95 },
  { r: 5, start: 205, end: 315, width: 1.8, opacity: 0.85 },
];

const EASE_ARCHITECTURAL = [0.16, 1, 0.3, 1] as const;

export const StartupLoader: React.FC<StartupLoaderProps> = ({
  visible,
  progress,
  statusLabel,
}) => {
  const prefersReduced = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);

  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);
  const paddedPct = String(pct).padStart(3, '0');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="erp-startup-loader"
          role="status"
          aria-live="polite"
          aria-label="Loading SAM'S Solution ERP"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: prefersReduced ? 1 : 1.018,
          }}
          transition={{ duration: prefersReduced ? 0.15 : 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden select-none bg-[#040B09] text-white"
        >
          {/* Full-bleed twilight architectural photography with slow settling drift */}
          {!imgFailed ? (
            <motion.img
              src={splashArchitectureImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              initial={prefersReduced ? { scale: 1, opacity: 0.62 } : { scale: 1.06, opacity: 0.3 }}
              animate={{ scale: 1, opacity: 0.68 }}
              transition={{ duration: prefersReduced ? 0.2 : 2.4, ease: EASE_ARCHITECTURAL }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left"
            />
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 80% 70% at 22% 55%, rgba(16, 94, 68, 0.32) 0%, #040B09 70%)',
              }}
            />
          )}

          {/* Measured directional scrim so gold mullions gleam on the left while type reads crisply */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(105deg, rgba(4, 11, 9, 0.42) 0%, rgba(4, 13, 11, 0.72) 48%, rgba(3, 9, 7, 0.94) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(3, 9, 7, 0.68) 0%, rgba(3, 9, 7, 0) 28%, rgba(3, 9, 7, 0.16) 72%, rgba(3, 9, 7, 0.92) 100%)',
            }}
          />

          {/* Top quiet editorial line */}
          <motion.div
            initial={{ opacity: 0, y: prefersReduced ? 0 : -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15, ease: EASE_ARCHITECTURAL }}
            className="relative z-10 flex items-center justify-between px-8 py-7 sm:px-12 lg:px-16"
          >
            <span className="text-[12px] font-medium tracking-[0.14em] text-[#D7DFDC]/80">
              Construction &amp; Real Estate ERP
            </span>
            <span className="text-[12px] font-medium tracking-[0.08em] text-[#E8C58C]/75">
              Enterprise Edition
            </span>
          </motion.div>

          {/* Focal brand reveal: exact concentric-arc logo lockup + sheared display typography */}
          <div className="relative z-10 flex flex-1 items-center justify-center px-8 sm:px-12 lg:justify-end lg:px-20 xl:px-28">
            <div className="flex flex-col items-center lg:items-start">
              {/* Signature SAM'S concentric arc emblem — drawn stroke by stroke */}
              <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-7">
                <div className="relative h-24 w-24 sm:h-28 sm:w-28 shrink-0">
                  <svg
                    viewBox="0 0 68 68"
                    className="h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="samsSplashGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#34D399" stopOpacity="0.22" />
                        <stop offset="65%" stopColor="#10B981" stopOpacity="0.06" />
                        <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="samsSplashArcStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#E8C58C" />
                        <stop offset="48%" stopColor="#4ADE80" />
                        <stop offset="100%" stopColor="#10B981" />
                      </linearGradient>
                    </defs>

                    <motion.circle
                      cx="34"
                      cy="34"
                      r="33"
                      fill="url(#samsSplashGlow)"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.9, ease: EASE_ARCHITECTURAL }}
                    />

                    <motion.g
                      fill="none"
                      stroke="url(#samsSplashArcStroke)"
                      strokeLinecap="round"
                      initial={prefersReduced ? { rotate: 0 } : { rotate: -18 }}
                      animate={{ rotate: 0 }}
                      transition={{ duration: 1.5, ease: EASE_ARCHITECTURAL }}
                      style={{ transformOrigin: '34px 34px' }}
                    >
                      {BRAND_LOGO_ARCS.map((arc, idx) => (
                        <motion.path
                          key={idx}
                          d={describeLogoArc(34, 34, arc.r, arc.start, arc.end)}
                          strokeWidth={arc.width}
                          strokeOpacity={arc.opacity}
                          initial={
                            prefersReduced
                              ? { pathLength: 1, opacity: arc.opacity }
                              : { pathLength: 0, opacity: 0 }
                          }
                          animate={{ pathLength: 1, opacity: arc.opacity }}
                          transition={{
                            duration: 0.78,
                            delay: prefersReduced ? 0 : 0.08 + idx * 0.032,
                            ease: EASE_ARCHITECTURAL,
                          }}
                        />
                      ))}
                    </motion.g>
                  </svg>
                </div>

                {/* Wordmark lockup */}
                <div className="flex flex-col items-center sm:items-start">
                  <div className="overflow-hidden">
                    <motion.h1
                      initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 32 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.75, delay: 0.25, ease: EASE_ARCHITECTURAL }}
                      className="font-display text-3xl sm:text-[42px] font-bold tracking-[0.04em] leading-[1.06] text-white"
                    >
                      SAM&apos;S SOLUTION
                    </motion.h1>
                  </div>

                  {/* Single brass architectural rule */}
                  <motion.div
                    aria-hidden="true"
                    initial={prefersReduced ? { scaleX: 1 } : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.7, delay: 0.45, ease: EASE_ARCHITECTURAL }}
                    className="my-3 h-px w-full origin-left"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(232,197,140,0.85) 0%, rgba(52,211,153,0.45) 60%, rgba(52,211,153,0) 100%)',
                    }}
                  />

                  <div className="overflow-hidden">
                    <motion.p
                      initial={prefersReduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.65, delay: 0.52, ease: EASE_ARCHITECTURAL }}
                      className="text-[13px] sm:text-sm font-medium tracking-[0.22em] text-[#E8C58C]/90"
                    >
                      Integrates &amp; Empowers
                    </motion.p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom architectural hairline progress bar */}
          <motion.div
            initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.28, ease: EASE_ARCHITECTURAL }}
            className="relative z-10 px-8 pb-9 sm:px-12 lg:px-16"
          >
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <span className="text-[12px] font-medium tracking-[0.04em] text-[#B7C8C1]">
                {statusLabel}
              </span>
              <span className="font-mono text-[13px] font-medium tabular-nums tracking-[0.06em] text-[#E8C58C]">
                {paddedPct}%
              </span>
            </div>
            <div className="relative h-px w-full bg-white/15 overflow-hidden">
              <div
                className="h-full w-full origin-left transition-transform duration-300 ease-out"
                style={{
                  transform: `scaleX(${clamped})`,
                  background:
                    'linear-gradient(90deg, rgba(16, 185, 129, 0.85) 0%, #4ADE80 55%, #E8C58C 100%)',
                }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
