import React, { useEffect, useState } from 'react';
import type { SizingResult } from '../../../lib/gpu-calc/types.ts';
import VramBar from './VramBar.tsx';
import FormulaPanel from './FormulaPanel.tsx';

interface ResultsSummaryProps {
  result: SizingResult;
}

export default function ResultsSummary({ result }: ResultsSummaryProps) {
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const topGpu = result.bestMatch
        ? `${result.bestMatch.gpuCount}x ${result.bestMatch.gpu.name}`
        : `${result.recommendedTp} GPU(s)`;
      setLiveAnnouncement(
        `Updated sizing for ${result.model.name}: ${result.totalVramGib.value.toFixed(1)} GiB total VRAM, recommended ${topGpu}.`
      );
    }, 500);
    return () => window.clearTimeout(timer);
  }, [result]);

  const rawUsed = result.weightsGib.value + result.kvCacheGib.value + result.overheadGib.value;
  const headroom = Math.max(0, result.totalVramGib.value - rawUsed);

  return (
    <section
      id="sizing-results"
      aria-labelledby="results-heading"
      className="rounded-lg border border-[#78716C]/50 bg-[#1E1E1E] p-5 space-y-5 min-h-[420px]"
    >
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#78716C]/30 pb-3">
        <div>
          <h2 id="results-heading" className="text-lg font-semibold text-[#F5F5F4]">
            Required VM &amp; VRAM Capacity
          </h2>
          <p className="text-xs text-[#A8A29E]">
            {result.model.name} ({result.quant.label}, {result.engine.name}, B={result.effectiveConcurrency})
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-mono font-bold text-[#E07A5F]">
            {result.totalVramGib.value.toFixed(1)} <span className="text-base font-normal">GiB</span>
          </div>
          <div className="text-xs text-[#A8A29E] font-mono">
            Recommended TP: {result.recommendedTp}x | Computed in {result.computeTimeMs.toFixed(1)} ms
          </div>
        </div>
      </div>

      <VramBar
        weightsGib={result.weightsGib.value}
        kvCacheGib={result.kvCacheGib.value}
        overheadGib={result.overheadGib.value}
        headroomGib={headroom}
        totalGib={result.totalVramGib.value}
      />

      {result.warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-md border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200 space-y-1"
        >
          {result.warnings.map((w, idx) => (
            <div key={idx}>{w}</div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="rounded-md border border-[#78716C]/30 bg-[#121212] p-3">
          <div className="text-xs text-[#A8A29E]">KV / Token</div>
          <div className="text-base font-mono font-semibold text-[#F5F5F4]">
            {(result.kvPerTokenBytes.value / 1024).toFixed(1)} KiB
          </div>
        </div>
        <div className="rounded-md border border-[#78716C]/30 bg-[#121212] p-3">
          <div className="text-xs text-[#A8A29E]">Host System RAM</div>
          <div className="text-base font-mono font-semibold text-[#F5F5F4]">
            {result.hostRamGib.value} GiB
          </div>
        </div>
        <div className="rounded-md border border-[#78716C]/30 bg-[#121212] p-3">
          <div className="text-xs text-[#A8A29E]">Host vCPUs</div>
          <div className="text-base font-mono font-semibold text-[#F5F5F4]">
            {result.hostVcpus.value} vCPUs
          </div>
        </div>
        <div className="rounded-md border border-[#78716C]/30 bg-[#121212] p-3">
          <div className="text-xs text-[#A8A29E]">NVMe Storage</div>
          <div className="text-base font-mono font-semibold text-[#F5F5F4]">
            {result.hostNvmeGb.value} GB
          </div>
        </div>
      </div>

      <p className="text-xs text-[#A8A29E] border-l-2 border-[#E07A5F] pl-3">
        {result.interconnectRecommendation}
      </p>

      <div className="space-y-2">
        <FormulaPanel title="Total VRAM" trace={result.totalVramGib} />
        <FormulaPanel title="Model Weights" trace={result.weightsGib} />
        <FormulaPanel title="KV Cache" trace={result.kvCacheGib} />
        <FormulaPanel title="Host System RAM" trace={result.hostRamGib} />
      </div>
    </section>
  );
}
