import React from 'react';

interface VramBarProps {
  weightsGib: number;
  kvCacheGib: number;
  overheadGib: number;
  headroomGib: number;
  totalGib: number;
}

export default function VramBar({
  weightsGib,
  kvCacheGib,
  overheadGib,
  headroomGib,
  totalGib,
}: VramBarProps) {
  const denom = Math.max(0.01, weightsGib + kvCacheGib + overheadGib + headroomGib);
  const wPct = (weightsGib / denom) * 100;
  const kPct = (kvCacheGib / denom) * 100;
  const oPct = (overheadGib / denom) * 100;
  const hPct = Math.max(0, 100 - wPct - kPct - oPct);

  const label = `VRAM allocation: ${weightsGib.toFixed(1)} GiB weights, ${kvCacheGib.toFixed(
    1
  )} GiB KV cache, ${overheadGib.toFixed(1)} GiB runtime overhead, ${headroomGib.toFixed(
    1
  )} GiB utilization headroom; total ${totalGib.toFixed(1)} GiB.`;

  return (
    <div className="space-y-3">
      <svg
        role="img"
        aria-label={label}
        viewBox="0 0 600 38"
        className="w-full h-9 rounded-md overflow-hidden border border-[#78716C]/40 bg-[#121212]"
      >
        <g aria-hidden="true">
          <rect x="0" y="0" width={wPct * 6} height="38" fill="#E07A5F" />
          <rect x={wPct * 6} y="0" width={kPct * 6} height="38" fill="#3B82F6" />
          <rect x={(wPct + kPct) * 6} y="0" width={oPct * 6} height="38" fill="#F59E0B" />
          <rect x={(wPct + kPct + oPct) * 6} y="0" width={hPct * 6} height="38" fill="#2A2A2A" />
        </g>
      </svg>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#E07A5F] shrink-0" aria-hidden="true" />
          <span className="text-[#A8A29E]">Weights:</span>
          <span className="font-mono font-semibold text-[#F5F5F4]">{weightsGib.toFixed(1)} GiB</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#3B82F6] shrink-0" aria-hidden="true" />
          <span className="text-[#A8A29E]">KV Cache:</span>
          <span className="font-mono font-semibold text-[#F5F5F4]">{kvCacheGib.toFixed(1)} GiB</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#F59E0B] shrink-0" aria-hidden="true" />
          <span className="text-[#A8A29E]">Overhead:</span>
          <span className="font-mono font-semibold text-[#F5F5F4]">{overheadGib.toFixed(1)} GiB</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#2A2A2A] border border-[#78716C]/50 shrink-0" aria-hidden="true" />
          <span className="text-[#A8A29E]">Headroom:</span>
          <span className="font-mono font-semibold text-[#F5F5F4]">{headroomGib.toFixed(1)} GiB</span>
        </div>
      </div>

      <details className="text-xs text-[#A8A29E]">
        <summary className="cursor-pointer hover:text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] rounded py-1">
          View VRAM breakdown as table
        </summary>
        <table className="w-full mt-2 border-collapse text-left font-mono">
          <thead>
            <tr className="border-b border-[#78716C]/40 text-[#F5F5F4]">
              <th className="py-1.5 pr-3">Component</th>
              <th className="py-1.5 pr-3">GiB</th>
              <th className="py-1.5">Share</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[#78716C]/20">
              <td className="py-1.5 pr-3">Model Weights</td>
              <td className="py-1.5 pr-3">{weightsGib.toFixed(2)}</td>
              <td className="py-1.5">{wPct.toFixed(1)}%</td>
            </tr>
            <tr className="border-b border-[#78716C]/20">
              <td className="py-1.5 pr-3">Active KV Cache</td>
              <td className="py-1.5 pr-3">{kvCacheGib.toFixed(2)}</td>
              <td className="py-1.5">{kPct.toFixed(1)}%</td>
            </tr>
            <tr className="border-b border-[#78716C]/20">
              <td className="py-1.5 pr-3">Activations, Graphs &amp; CUDA</td>
              <td className="py-1.5 pr-3">{overheadGib.toFixed(2)}</td>
              <td className="py-1.5">{oPct.toFixed(1)}%</td>
            </tr>
            <tr>
              <td className="py-1.5 pr-3">Utilization Headroom</td>
              <td className="py-1.5 pr-3">{headroomGib.toFixed(2)}</td>
              <td className="py-1.5">{hPct.toFixed(1)}%</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>
  );
}
