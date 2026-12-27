import React from 'react';

export type StatusTone = 'success' | 'warning' | 'danger' | 'forest' | 'gold' | 'neutral';

const TONE_MAP: Record<StatusTone, string> = {
  success:
    'bg-[#27865A]/12 text-[#27865A] dark:text-[#4ADE80] border-[#27865A]/25',
  warning:
    'bg-[#D69A28]/14 text-[#A47110] dark:text-[#E8C58C] border-[#D69A28]/30',
  danger:
    'bg-[#DC5555]/12 text-[#DC5555] dark:text-[#FCA5A5] border-[#DC5555]/25',
  forest:
    'bg-[#062B23]/10 text-[#062B23] dark:bg-[#133A2F] dark:text-[#E8C58C] border-[#062B23]/20 dark:border-[#1C3D34]',
  gold:
    'bg-[#E8C58C]/28 text-[#6E5326] dark:bg-[#B99A65]/20 dark:text-[#E8C58C] border-[#B99A65]/35',
  neutral:
    'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7] border-[#E8DFD2] dark:border-[#1C3D34]',
};

export interface StatusBadgeProps {
  tone?: StatusTone;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  tone = 'neutral',
  children,
  dot = false,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${TONE_MAP[tone]} ${className}`}
  >
    {dot && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />}
    {children}
  </span>
);
