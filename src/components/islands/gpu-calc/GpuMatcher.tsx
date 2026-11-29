import React, { useMemo, useState } from 'react';
import type { FitStatus, HardwareMatch } from '../../../lib/gpu-calc/types.ts';

interface GpuMatcherProps {
  matches: HardwareMatch[];
}

const FIT_BADGE: Record<FitStatus, { label: string; symbol: string; cls: string }> = {
  optimal: {
    label: 'Optimal Fit',
    symbol: '[OK]',
    cls: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300',
  },
  tight: {
    label: 'Tight Fit',
    symbol: '[!]',
    cls: 'border-amber-500/40 bg-amber-950/40 text-amber-300',
  },
  over_provisioned: {
    label: 'Over-Provisioned',
    symbol: '[+]',
    cls: 'border-sky-500/40 bg-sky-950/40 text-sky-300',
  },
  bandwidth_bound: {
    label: 'Bandwidth Bound',
    symbol: '[BW]',
    cls: 'border-orange-500/40 bg-orange-950/40 text-orange-300',
  },
  compute_bound: {
    label: 'Compute Bound',
    symbol: '[FLOP]',
    cls: 'border-orange-500/40 bg-orange-950/40 text-orange-300',
  },
  does_not_fit: {
    label: 'Does Not Fit',
    symbol: '[X]',
    cls: 'border-red-500/40 bg-red-950/40 text-red-300',
  },
};

export default function GpuMatcher({ matches }: GpuMatcherProps) {
  const [tierFilter, setTierFilter] = useState<'all' | 'datacenter' | 'workstation' | 'consumer'>('all');
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const byTier = tierFilter === 'all' ? matches : matches.filter((m) => m.gpu.tier === tierFilter);
    return showAll ? byTier : byTier.slice(0, 8);
  }, [matches, tierFilter, showAll]);

  return (
    <section
      aria-labelledby="matcher-heading"
      className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="matcher-heading" className="text-base font-semibold text-[#F5F5F4]">
            GPU &amp; Cloud Instance Matcher
          </h3>
          <p className="text-xs text-[#A8A29E]">
            Ranked by fit status and lowest on-demand cloud monthly cost (730 hrs/mo snapshot).
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {(['all', 'datacenter', 'workstation', 'consumer'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`px-2.5 py-1.5 rounded border capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] ${
                tierFilter === tier
                  ? 'border-[#E07A5F] bg-[#A7452A]/20 text-[#F5F5F4]'
                  : 'border-[#78716C]/40 text-[#A8A29E] hover:text-[#F5F5F4]'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {filtered.map((m) => {
          const badge = FIT_BADGE[m.fitStatus];
          const topCloud = m.cloudOptions[0];
          return (
            <div
              key={m.gpu.id}
              className="rounded-md border border-[#78716C]/30 bg-[#121212] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-sm font-semibold text-[#F5F5F4]">
                    {m.gpuCount}x {m.gpu.name}
                  </span>
                  <span className={`px-2 py-0.5 rounded border text-[11px] font-mono ${badge.cls}`}>
                    {badge.symbol} {badge.label}
                  </span>
                </div>
                <div className="text-xs font-mono text-[#A8A29E]">
                  {m.totalVramGib} GiB ({Math.min(999, m.utilizationPct).toFixed(0)}% used)
                </div>
              </div>

              {m.fitStatus !== 'does_not_fit' && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A8A29E]">
                  <div className="font-mono">
                    ~{m.estimatedTpsPerUser.toFixed(1)} tok/s/user | ~{Math.round(m.estimatedTtftMs)} ms TTFT
                  </div>
                  {topCloud ? (
                    <div className="font-mono text-[#F5F5F4]">
                      From{' '}
                      <a
                        href={topCloud.instance.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#E07A5F] underline hover:text-[#F5F5F4]"
                      >
                        {topCloud.instance.provider} {topCloud.instance.sku}
                      </a>{' '}
                      (${topCloud.instance.hourlyUsd.toFixed(2)}/hr, ${Math.round(topCloud.monthlyUsd).toLocaleString('en-US')}/mo, {topCloud.instance.region}, as of {topCloud.instance.verifiedOn})
                    </div>
                  ) : (
                    <span className="font-mono">On-prem / self-hosted SKU</span>
                  )}
                </div>
              )}

              {m.warnings.length > 0 && (
                <p className="text-xs text-amber-300/90">{m.warnings[0]}</p>
              )}
            </div>
          );
        })}
      </div>

      {matches.length > 8 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="text-xs font-mono text-[#E07A5F] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] rounded py-1"
        >
          {showAll ? 'Show top 8 matches' : `Show all ${matches.length} GPU profiles`}
        </button>
      )}
    </section>
  );
}
