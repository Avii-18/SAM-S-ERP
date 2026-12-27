import React, { useId } from 'react';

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

const LOGO_ARCS: Array<{ r: number; start: number; end: number; width: number; opacity: number }> = [
  { r: 27, start: 195, end: 238, width: 2.1, opacity: 0.95 },
  { r: 27, start: 250, end: 294, width: 2.1, opacity: 1 },
  { r: 27, start: 306, end: 350, width: 2.1, opacity: 0.95 },
  { r: 27, start: 4, end: 36, width: 1.9, opacity: 0.65 },
  { r: 27, start: 152, end: 183, width: 1.9, opacity: 0.65 },
  { r: 22.5, start: 162, end: 215, width: 2.1, opacity: 0.85 },
  { r: 22.5, start: 228, end: 302, width: 2.2, opacity: 1 },
  { r: 22.5, start: 316, end: 374, width: 2.1, opacity: 0.85 },
  { r: 18, start: 148, end: 204, width: 2.1, opacity: 0.78 },
  { r: 18, start: 218, end: 278, width: 2.2, opacity: 1 },
  { r: 18, start: 292, end: 356, width: 2.1, opacity: 0.9 },
  { r: 13.5, start: 170, end: 252, width: 2.1, opacity: 0.95 },
  { r: 13.5, start: 268, end: 344, width: 2.1, opacity: 0.9 },
  { r: 9, start: 188, end: 325, width: 2.0, opacity: 0.95 },
  { r: 5, start: 205, end: 315, width: 1.9, opacity: 0.85 },
];

export const SamsBrandLogo: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `samsArcGlow_${uid}`;
  const strokeId = `samsArcStroke_${uid}`;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#1C2120] via-[#131917] to-[#0A110F] border border-[#2C4B42] shadow-sm ${
        compact ? 'rounded-lg px-2.5 py-1' : 'rounded-xl px-3.5 py-2'
      } ${className}`}
    >
      <svg
        viewBox="0 0 248 64"
        className="w-full h-auto block"
        role="img"
        aria-label="SAM'S Solution Integrates & Empowers"
      >
        <defs>
          <radialGradient id={glowId} gradientUnits="userSpaceOnUse" cx="38" cy="32" r="34">
            <stop offset="0%" stopColor="#22C55E" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={strokeId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="55%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        <circle cx="38" cy="32" r="34" fill={`url(#${glowId})`} />

        <g fill="none" stroke={`url(#${strokeId})`} strokeLinecap="round">
          {LOGO_ARCS.map((arc, idx) => (
            <path
              key={idx}
              d={describeLogoArc(38, 32, arc.r, arc.start, arc.end)}
              strokeWidth={arc.width}
              strokeOpacity={arc.opacity}
            />
          ))}
        </g>

        <g transform="translate(51, 35) skewX(-7) translate(-51, -35)">
          <text
            x="51"
            y="35"
            textLength="183"
            lengthAdjust="spacing"
            fill="#FFFFFF"
            stroke="#131917"
            strokeWidth="4.2"
            strokeLinejoin="round"
            style={{ paintOrder: 'stroke' }}
            fontFamily="'Plus Jakarta Sans', 'DM Sans', sans-serif"
            fontSize="16.5"
            fontWeight="800"
            letterSpacing="0.8"
          >
            SAM&apos;S SOLUTION
          </text>
          <text
            x="51"
            y="47.5"
            textLength="181"
            lengthAdjust="spacing"
            fill="#34D399"
            fontFamily="'Plus Jakarta Sans', 'DM Sans', sans-serif"
            fontSize="7.4"
            fontWeight="700"
            letterSpacing="1.6"
          >
            INTEGRATES &amp; EMPOWERS
          </text>
        </g>
      </svg>
    </div>
  );
};
