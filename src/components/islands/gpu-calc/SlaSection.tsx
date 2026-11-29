import React from 'react';
import type { SizingInput } from '../../../lib/gpu-calc/types.ts';
import Field from './Field.tsx';

interface SlaSectionProps {
  input: SizingInput;
  onChange: (patch: Partial<SizingInput>) => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[#78716C]/50 bg-[#121212] px-3 py-2 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]';

export default function SlaSection({ input, onChange }: SlaSectionProps) {
  return (
    <fieldset className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-4 space-y-4">
      <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#E07A5F]">
        5. Performance SLAs (Optional)
      </legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field fieldKey="maxTtftMs" label="Max TTFT (ms)" htmlFor="gpu-calc-ttft">
          <input
            id="gpu-calc-ttft"
            type="number"
            min={50}
            max={60000}
            step={100}
            placeholder="None"
            value={input.maxTtftMs ?? ''}
            onChange={(e) =>
              onChange({ maxTtftMs: e.target.value === '' ? null : Number(e.target.value) })
            }
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="minTpsPerUser" label="Min Speed (tok/s/user)" htmlFor="gpu-calc-tps">
          <input
            id="gpu-calc-tps"
            type="number"
            min={1}
            max={500}
            step={5}
            placeholder="None"
            value={input.minTpsPerUser ?? ''}
            onChange={(e) =>
              onChange({ minTpsPerUser: e.target.value === '' ? null : Number(e.target.value) })
            }
            className={INPUT_CLASS}
          />
        </Field>
      </div>
    </fieldset>
  );
}
