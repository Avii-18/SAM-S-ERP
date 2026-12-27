import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  iconTone?: 'forest' | 'gold' | 'success' | 'warning';
  delta?: string;
  deltaPositive?: boolean;
  subtitle?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

const ICON_BG: Record<NonNullable<KpiCardProps['iconTone']>, string> = {
  forest:
    'bg-[#062B23]/8 text-[#062B23] dark:bg-[#133A2F] dark:text-[#E8C58C] border border-[#062B23]/12 dark:border-[#1C3D34]',
  gold:
    'bg-[#E8C58C]/30 text-[#9A7435] dark:bg-[#B99A65]/20 dark:text-[#E8C58C] border border-[#B99A65]/30',
  success:
    'bg-[#27865A]/12 text-[#27865A] dark:text-[#4ADE80] border border-[#27865A]/20',
  warning:
    'bg-[#D69A28]/14 text-[#B87D14] dark:text-[#E8C58C] border border-[#D69A28]/25',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  icon,
  iconTone = 'forest',
  delta,
  deltaPositive = true,
  subtitle,
  onClick,
  className = '',
}) => {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`erp-card p-4 sm:p-5 text-left transition-all duration-150 ${
        onClick ? 'hover:border-[#B99A65] hover:-translate-y-0.5 cursor-pointer w-full' : ''
      } ${className}`}
    >
      <div className="flex items-center gap-3.5">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${ICON_BG[iconTone]}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#718078] dark:text-[#9BB1A7] truncate">
            {label}
          </div>
          <div className="font-display text-2xl font-bold text-[#26352F] dark:text-[#F0ECE3] tabular-nums leading-tight mt-0.5 truncate">
            {value}
          </div>
          {(delta || subtitle) && (
            <div className="flex items-center gap-2 mt-1 text-xs">
              {delta && (
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                    deltaPositive ? 'text-[#27865A]' : 'text-[#DC5555]'
                  }`}
                >
                  {deltaPositive ? (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  )}
                  {delta}
                </span>
              )}
              {subtitle && (
                <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                  {subtitle}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Wrapper>
  );
};
