import React, { useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportExecuteResponse } from '../../services/importApi';
import { ImportModal } from './ImportModal';

interface ImportButtonProps {
  entityOptions?: string[];
  defaultEntityKey?: string;
  label?: string;
  moduleTitle?: string;
  rbacModuleKey?: string;
  variant?: 'default' | 'primary' | 'compact';
  className?: string;
  onImportSuccess?: (result: ImportExecuteResponse) => void;
}

export const ImportButton: React.FC<ImportButtonProps> = ({
  entityOptions,
  defaultEntityKey,
  label = 'Import Excel / CSV',
  moduleTitle,
  rbacModuleKey,
  variant = 'default',
  className = '',
  onImportSuccess,
}) => {
  const { hasPermission } = useERP();
  const [open, setOpen] = useState(false);

  if (rbacModuleKey && !hasPermission(rbacModuleKey, 'create')) {
    return null;
  }

  const baseStyles =
    variant === 'primary'
      ? 'bg-[#062B23] text-white border-[#062B23] hover:bg-[#0B382D]'
      : variant === 'compact'
      ? 'bg-white dark:bg-[#0D2620] text-[#26352F] dark:text-[#F0ECE3] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] px-2.5 py-1.5'
      : 'bg-white dark:bg-[#0D2620] text-[#26352F] dark:text-[#F0ECE3] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${baseStyles} ${className}`}
      >
        <UploadCloud className="w-3.5 h-3.5 shrink-0 text-[#27865A]" />
        <span>{label}</span>
      </button>

      <ImportModal
        isOpen={open}
        onClose={() => setOpen(false)}
        entityOptions={entityOptions}
        defaultEntityKey={defaultEntityKey}
        moduleTitle={moduleTitle}
        onImportSuccess={onImportSuccess}
      />
    </>
  );
};
