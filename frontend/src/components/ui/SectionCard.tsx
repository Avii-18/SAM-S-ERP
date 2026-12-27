import React from 'react';

export interface SectionCardProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
}) => (
  <section className={`erp-card p-5 ${className}`}>
    {(title || action) && (
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          {title && (
            <h3 className="font-display text-[15px] sm:text-base font-bold text-[#062B23] dark:text-[#F0ECE3] leading-snug">
              {title}
            </h3>
          )}
          {subtitle && (
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
      </div>
    )}
    <div className={bodyClassName}>{children}</div>
  </section>
);
