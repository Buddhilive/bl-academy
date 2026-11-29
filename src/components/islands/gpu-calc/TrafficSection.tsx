import React from 'react';
import type { SizingInput } from '../../../lib/gpu-calc/types.ts';
import Field from './Field.tsx';

interface TrafficSectionProps {
  input: SizingInput;
  onChange: (patch: Partial<SizingInput>) => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[#78716C]/50 bg-[#121212] px-3 py-2 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]';

export default function TrafficSection({ input, onChange }: TrafficSectionProps) {
  return (
    <fieldset className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-4 space-y-4">
      <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#E07A5F]">
        3. Traffic & Context Profile
      </legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field fieldKey="avgInputTokens" label="Avg Input Prompt (tokens)" htmlFor="gpu-calc-tin">
          <input
            id="gpu-calc-tin"
            type="number"
            min={1}
            max={1000000}
            step={128}
            value={input.avgInputTokens}
            onChange={(e) => onChange({ avgInputTokens: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="avgOutputTokens" label="Avg Output Length (tokens)" htmlFor="gpu-calc-tout">
          <input
            id="gpu-calc-tout"
            type="number"
            min={1}
            max={128000}
            step={64}
            value={input.avgOutputTokens}
            onChange={(e) => onChange({ avgOutputTokens: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field
          fieldKey="maxContextLen"
          label="Max Context Window (T_max)"
          htmlFor="gpu-calc-tmax"
          error={
            input.maxContextLen < input.avgInputTokens + input.avgOutputTokens
              ? `Smaller than avg input + output (${input.avgInputTokens + input.avgOutputTokens})`
              : undefined
          }
        >
          <input
            id="gpu-calc-tmax"
            type="number"
            min={128}
            max={2000000}
            step={1024}
            value={input.maxContextLen}
            onChange={(e) => onChange({ maxContextLen: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="targetRps" label="Target RPS (optional)" htmlFor="gpu-calc-rps">
          <input
            id="gpu-calc-rps"
            type="number"
            min={0}
            max={5000}
            step={0.5}
            placeholder="Blank = size by B"
            value={input.targetRps ?? ''}
            onChange={(e) =>
              onChange({ targetRps: e.target.value === '' ? null : Number(e.target.value) })
            }
            className={INPUT_CLASS}
          />
        </Field>
      </div>

      <Field fieldKey="concurrency" label={`Peak Concurrency (B): ${input.concurrency}`} htmlFor="gpu-calc-b-num">
        <div className="flex items-center gap-3">
          <input
            aria-label="Peak Concurrency slider"
            type="range"
            min={1}
            max={256}
            value={Math.min(256, input.concurrency)}
            onChange={(e) => onChange({ concurrency: Number(e.target.value) })}
            className="flex-1 accent-[#E07A5F] cursor-pointer"
          />
          <input
            id="gpu-calc-b-num"
            type="number"
            min={1}
            max={4096}
            value={input.concurrency}
            onChange={(e) => onChange({ concurrency: Number(e.target.value) })}
            className="w-24 rounded-md border border-[#78716C]/50 bg-[#121212] px-2.5 py-1.5 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
          />
        </div>
      </Field>

      <Field
        fieldKey="prefixCacheHitPct"
        label={`Prefix Cache Hit Rate: ${input.prefixCacheHitPct}%`}
        htmlFor="gpu-calc-prefix-num"
      >
        <div className="flex items-center gap-3">
          <input
            aria-label="Prefix Cache Hit Rate slider"
            type="range"
            min={0}
            max={95}
            step={5}
            value={input.prefixCacheHitPct}
            onChange={(e) => onChange({ prefixCacheHitPct: Number(e.target.value) })}
            className="flex-1 accent-[#E07A5F] cursor-pointer"
          />
          <input
            id="gpu-calc-prefix-num"
            type="number"
            min={0}
            max={100}
            value={input.prefixCacheHitPct}
            onChange={(e) => onChange({ prefixCacheHitPct: Number(e.target.value) })}
            className="w-24 rounded-md border border-[#78716C]/50 bg-[#121212] px-2.5 py-1.5 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
          />
        </div>
      </Field>
    </fieldset>
  );
}
