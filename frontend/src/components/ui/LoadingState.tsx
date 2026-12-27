import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Loading enterprise data...',
}) => (
  <div className="py-12 px-4 flex flex-col items-center justify-center gap-2.5 text-center">
    <div className="w-10 h-10 rounded-xl bg-[#062B23]/8 dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-center text-[#062B23] dark:text-[#E8C58C]">
      <Loader2 className="w-5 h-5 animate-spin" />
    </div>
    <p className="text-xs font-medium text-[#718078] dark:text-[#9BB1A7]">{label}</p>
  </div>
);
