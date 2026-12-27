import React from 'react';
import { Loader2 } from 'lucide-react';

export type ErpButtonVariant = 'primary' | 'secondary' | 'gold' | 'danger' | 'ghost';
export type ErpButtonSize = 'sm' | 'md' | 'lg';

export interface ErpButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ErpButtonVariant;
  size?: ErpButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ErpButtonVariant, string> = {
  primary:
    'bg-[#062B23] text-white border border-[#062B23] hover:bg-[#0B382D] dark:bg-[#B99A65] dark:text-[#062B23] dark:border-[#B99A65] dark:hover:bg-[#E8C58C] shadow-xs',
  secondary:
    'bg-[#FFFFFF] dark:bg-[#0D2620] text-[#062B23] dark:text-[#F0ECE3] border border-[#E8DFD2] dark:border-[#1C3D34] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] hover:border-[#B99A65]',
  gold:
    'bg-[#F8F5EF] dark:bg-[#133A2F] text-[#062B23] dark:text-[#E8C58C] border border-[#B99A65]/55 hover:bg-[#E8C58C]/25 dark:hover:bg-[#B99A65]/20',
  danger:
    'bg-[#DC5555]/10 text-[#DC5555] dark:text-[#E26969] border border-[#DC5555]/30 hover:bg-[#DC5555]/20',
  ghost:
    'bg-transparent text-[#26352F] dark:text-[#F0ECE3] border border-transparent hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]',
};

const SIZE_CLASSES: Record<ErpButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-xs font-semibold gap-2 rounded-lg',
  lg: 'h-10 px-4 text-sm font-semibold gap-2 rounded-xl',
};

export const ErpButton: React.FC<ErpButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : icon}
      {children}
    </button>
  );
};
