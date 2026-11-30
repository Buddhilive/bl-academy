import React from 'react';
import { HELP_TEXT } from '../../../lib/gpu-calc/helpText.ts';
import InfoTip from './InfoTip.tsx';

interface FieldProps {
  fieldKey: string;
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export default function Field({ fieldKey, label, htmlFor, error, hint, children }: FieldProps) {
  const entry = HELP_TEXT[fieldKey];
  if (!entry) {
    throw new Error(`Missing HELP_TEXT entry for field "${fieldKey}"`);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-[#F5F5F4]">
          {label}
        </label>
        <InfoTip entry={entry} />
      </div>
      {children}
      {hint && !error && <p className="text-xs text-[#A8A29E]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-red-400 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
