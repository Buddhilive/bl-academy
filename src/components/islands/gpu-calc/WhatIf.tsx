import React from 'react';
import type { SizingInput, WhatIfSuggestion } from '../../../lib/gpu-calc/types.ts';

interface WhatIfProps {
  suggestions: WhatIfSuggestion[];
  onApply: (patch: Partial<SizingInput>) => void;
}

export default function WhatIf({ suggestions, onApply }: WhatIfProps) {
  if (suggestions.length === 0) return null;

  return (
    <section
      aria-labelledby="whatif-heading"
      className="rounded-lg border border-[#E07A5F]/40 bg-[#1E1E1E] p-5 space-y-3"
    >
      <h3 id="whatif-heading" className="text-base font-semibold text-[#E07A5F]">
        What-If Optimization Suggestions
      </h3>
      <div className="space-y-2.5">
        {suggestions.map((s) => (
          <div
            key={s.id}
            className="rounded-md border border-[#78716C]/30 bg-[#121212] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-[#F5F5F4] text-sm">{s.title}</div>
              <p className="text-[#A8A29E]">{s.description}</p>
              <p className="font-mono text-[#F5F5F4]">
                {s.beforeVramGib.toFixed(1)} GiB ({s.beforeMinGpuName}) -&gt; {s.afterVramGib.toFixed(1)} GiB ({s.afterMinGpuName})
                {s.monthlySavingsUsd > 0 ? ` | Save ~$${Math.round(s.monthlySavingsUsd).toLocaleString('en-US')}/mo` : ''}
              </p>
              {s.qualityCaveat && <p className="text-amber-300/90">Note: {s.qualityCaveat}</p>}
            </div>
            <button
              type="button"
              onClick={() => onApply(s.patch)}
              className="shrink-0 px-3.5 py-2 rounded-md bg-[#A7452A] hover:bg-[#93371E] text-white text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
            >
              Apply Change
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
