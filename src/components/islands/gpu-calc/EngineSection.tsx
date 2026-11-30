import React from 'react';
import type { EngineId, EngineProfile, SizingInput } from '../../../lib/gpu-calc/types.ts';
import Field from './Field.tsx';

interface EngineSectionProps {
  input: SizingInput;
  engines: EngineProfile[];
  onChange: (patch: Partial<SizingInput>) => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[#78716C]/50 bg-[#121212] px-3 py-2 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]';

export default function EngineSection({ input, engines, onChange }: EngineSectionProps) {
  const activeEngine = engines.find((e) => e.id === input.engineId) ?? engines[0];

  return (
    <fieldset className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-4 space-y-4">
      <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#E07A5F]">
        4. Inference Engine & Runtime
      </legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field
          fieldKey="engineId"
          label="Inference Engine"
          htmlFor="gpu-calc-engine"
          hint={
            activeEngine.pagedKv
              ? `Paged KV (${activeEngine.blockSize}-tok blocks, ~${Math.round((activeEngine.fragmentationFactor - 1) * 100)}% waste)`
              : 'Static KV slot allocation (T_max * B)'
          }
        >
          <select
            id="gpu-calc-engine"
            value={input.engineId}
            onChange={(e) => {
              const nextId = e.target.value as EngineId;
              const nextEngine = engines.find((eng) => eng.id === nextId);
              onChange({
                engineId: nextId,
                gpuUtilization: nextEngine?.defaultUtilization ?? input.gpuUtilization,
                cpuOffloadPct: nextEngine?.supportsCpuOffload ? input.cpuOffloadPct : 0,
              });
            }}
            className={INPUT_CLASS}
          >
            {engines.map((eng) => (
              <option key={eng.id} value={eng.id}>
                {eng.name}
              </option>
            ))}
          </select>
        </Field>

        <Field fieldKey="gpuUtilization" label="GPU Utilization Cap (U)" htmlFor="gpu-calc-util">
          <input
            id="gpu-calc-util"
            type="number"
            min={0.5}
            max={0.98}
            step={0.01}
            value={input.gpuUtilization}
            onChange={(e) => onChange({ gpuUtilization: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="maxBatchedTokens" label="Max Batched Tokens" htmlFor="gpu-calc-batched">
          <input
            id="gpu-calc-batched"
            type="number"
            min={256}
            max={65536}
            step={512}
            value={input.maxBatchedTokens}
            onChange={(e) => onChange({ maxBatchedTokens: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        {activeEngine.supportsCpuOffload && (
          <Field
            fieldKey="cpuOffloadPct"
            label={`CPU Layer Offload: ${input.cpuOffloadPct}%`}
            htmlFor="gpu-calc-offload"
          >
            <input
              id="gpu-calc-offload"
              type="number"
              min={0}
              max={100}
              step={10}
              value={input.cpuOffloadPct}
              onChange={(e) => onChange({ cpuOffloadPct: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>
        )}
      </div>
    </fieldset>
  );
}
