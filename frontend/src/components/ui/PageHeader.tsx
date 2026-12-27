import React from 'react';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  icon,
  actions,
  className = '',
}) => (
  <div
    className={`erp-card p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${className}`}
  >
    <div className="flex items-start gap-3.5 min-w-0">
      {icon && (
        <div className="w-11 h-11 rounded-xl bg-[#062B23] text-[#E8C58C] flex items-center justify-center shrink-0 shadow-xs">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#B99A65]">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] tracking-tight leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-[#718078] dark:text-[#9BB1A7] mt-1 leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
    )}
  </div>
);
