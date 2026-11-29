import React from 'react';
import type { KvPrecisionId, QuantFormat, SizingInput, WeightPrecisionId } from '../../../lib/gpu-calc/types.ts';
import Field from './Field.tsx';

interface PrecisionSectionProps {
  input: SizingInput;
  quantFormats: QuantFormat[];
  onChange: (patch: Partial<SizingInput>) => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[#78716C]/50 bg-[#121212] px-3 py-2 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]';

export default function PrecisionSection({ input, quantFormats, onChange }: PrecisionSectionProps) {
  const activeQuant = quantFormats.find((q) => q.id === input.weightPrecision);

  return (
    <fieldset className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-4 space-y-4">
      <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#E07A5F]">
        2. Precision & Quantization
      </legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field
          fieldKey="weightPrecision"
          label="Weight Precision"
          htmlFor="gpu-calc-weight-prec"
          hint={activeQuant?.qualityNote}
        >
          <select
            id="gpu-calc-weight-prec"
            value={input.weightPrecision}
            onChange={(e) => onChange({ weightPrecision: e.target.value as WeightPrecisionId })}
            className={INPUT_CLASS}
          >
            {quantFormats.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          fieldKey="kvPrecision"
          label="KV Cache Precision"
          htmlFor="gpu-calc-kv-prec"
          hint={input.kvPrecision === 'fp8' ? '1 byte/element (50% KV savings)' : '2 bytes/element (full accuracy)'}
        >
          <select
            id="gpu-calc-kv-prec"
            value={input.kvPrecision}
            onChange={(e) => onChange({ kvPrecision: e.target.value as KvPrecisionId })}
            className={INPUT_CLASS}
          >
            <option value="bf16">BF16 / FP16 (2 bytes)</option>
            <option value="fp8">FP8 / INT8 (1 byte)</option>
          </select>
        </Field>
      </div>
    </fieldset>
  );
}
