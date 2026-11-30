import React, { useEffect, useMemo, useState } from 'react';
import { DEFAULT_SIZING_INPUT } from '../../../lib/gpu-calc/constants.ts';
import { gpuCalcDataset } from '../../../lib/gpu-calc/data.ts';
import { sizeInferenceVm } from '../../../lib/gpu-calc/engine/index.ts';
import { decodeSizingUrlParams, encodeSizingUrlParams } from '../../../lib/gpu-calc/urlState.ts';
import type { SizingInput } from '../../../lib/gpu-calc/types.ts';
import ModelSection from './ModelSection.tsx';
import PrecisionSection from './PrecisionSection.tsx';
import TrafficSection from './TrafficSection.tsx';
import EngineSection from './EngineSection.tsx';
import SlaSection from './SlaSection.tsx';
import ResultsSummary from './ResultsSummary.tsx';
import WhatIf from './WhatIf.tsx';
import GpuMatcher from './GpuMatcher.tsx';
import OnPremTco from './OnPremTco.tsx';
import ExportPanel from './ExportPanel.tsx';

export default function GpuCalculator() {
  const [input, setInput] = useState<SizingInput>(DEFAULT_SIZING_INPUT);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.search) {
      setInput(decodeSizingUrlParams(window.location.search));
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = encodeSizingUrlParams(input);
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [input]);

  const handlePatch = (patch: Partial<SizingInput>) => {
    setInput((prev) => ({ ...prev, ...patch }));
  };

  const result = useMemo(() => sizeInferenceVm(input, gpuCalcDataset), [input]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <ModelSection
            input={input}
            models={gpuCalcDataset.models}
            activeModel={result.model}
            onChange={handlePatch}
          />
          <PrecisionSection
            input={input}
            quantFormats={gpuCalcDataset.quantFormats}
            onChange={handlePatch}
          />
          <TrafficSection input={input} onChange={handlePatch} />
          <EngineSection
            input={input}
            engines={gpuCalcDataset.engines}
            onChange={handlePatch}
          />
          <SlaSection input={input} onChange={handlePatch} />
          <button
            type="button"
            onClick={() => setInput(DEFAULT_SIZING_INPUT)}
            className="w-full py-2.5 px-4 rounded-md border border-[#78716C]/50 text-xs font-mono text-[#A8A29E] hover:text-[#F5F5F4] hover:border-[#E07A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] transition-colors"
          >
            Reset to Llama 3.1 8B Defaults
          </button>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <ResultsSummary result={result} />
          <WhatIf suggestions={result.whatIfSuggestions} onApply={handlePatch} />
          <GpuMatcher matches={result.hardwareMatches} />
          <OnPremTco input={input} tcoResults={result.onPremTco} onChange={handlePatch} />
          <ExportPanel input={input} result={result} />
        </div>
      </div>
    </div>
  );
}
