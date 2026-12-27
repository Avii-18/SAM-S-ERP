import React from 'react';

interface BaseFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
}

export type InputFieldProps = BaseFieldProps & React.InputHTMLAttributes<HTMLInputElement>;
export type SelectFieldProps = BaseFieldProps & React.SelectHTMLAttributes<HTMLSelectElement>;
export type TextareaFieldProps = BaseFieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const InputField: React.FC<InputFieldProps> = ({
  label,
  required,
  error,
  hint,
  className = '',
  id,
  ...rest
}) => {
  const fieldId = id || `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className={className}>
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-1.5"
      >
        {label}
        {required && <span className="text-[#DC5555] ml-0.5">*</span>}
      </label>
      <input
        id={fieldId}
        required={required}
        className={`erp-input w-full ${error ? 'border-[#DC5555] focus:border-[#DC5555]' : ''}`}
        {...rest}
      />
      {error && <p className="text-[11px] text-[#DC5555] mt-1">{error}</p>}
      {!error && hint && <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">{hint}</p>}
    </div>
  );
};

export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  required,
  error,
  hint,
  className = '',
  id,
  children,
  ...rest
}) => {
  const fieldId = id || `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className={className}>
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-1.5"
      >
        {label}
        {required && <span className="text-[#DC5555] ml-0.5">*</span>}
      </label>
      <select
        id={fieldId}
        required={required}
        className={`erp-input w-full ${error ? 'border-[#DC5555] focus:border-[#DC5555]' : ''}`}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="text-[11px] text-[#DC5555] mt-1">{error}</p>}
      {!error && hint && <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">{hint}</p>}
    </div>
  );
};

export const TextareaField: React.FC<TextareaFieldProps> = ({
  label,
  required,
  error,
  hint,
  className = '',
  id,
  rows = 3,
  ...rest
}) => {
  const fieldId = id || `textarea-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className={className}>
      <label
        htmlFor={fieldId}
        className="block text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] mb-1.5"
      >
        {label}
        {required && <span className="text-[#DC5555] ml-0.5">*</span>}
      </label>
      <textarea
        id={fieldId}
        required={required}
        rows={rows}
        className={`w-full rounded-xl bg-[#FFFFFF] dark:bg-[#0D2620] border px-3 py-2 text-sm text-[#26352F] dark:text-[#F0ECE3] focus:outline-none focus:border-[#062B23] dark:focus:border-[#B99A65] ${
          error ? 'border-[#DC5555]' : 'border-[#E8DFD2] dark:border-[#1C3D34]'
        }`}
        {...rest}
      />
      {error && <p className="text-[11px] text-[#DC5555] mt-1">{error}</p>}
      {!error && hint && <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-1">{hint}</p>}
    </div>
  );
};
