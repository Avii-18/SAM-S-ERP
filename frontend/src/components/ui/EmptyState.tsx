import React from 'react';
import { FolderOpen } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="py-10 px-4 text-center flex flex-col items-center justify-center gap-2.5">
    <div className="w-11 h-11 rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-center text-[#B99A65]">
      {icon || <FolderOpen className="w-5 h-5" />}
    </div>
    <h4 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
      {title}
    </h4>
    {description && (
      <p className="text-xs text-[#718078] dark:text-[#9BB1A7] max-w-sm leading-relaxed">
        {description}
      </p>
    )}
    {action && <div className="mt-1">{action}</div>}
  </div>
);
