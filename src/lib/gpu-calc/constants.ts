import type { OnPremAssumptions, SizingInput } from './types.ts';

export const KIB = 1024;
export const MIB = 1024 ** 2;
export const GIB = 1024 ** 3;

export const HOURS_PER_MONTH = 730;
export const STALE_DATA_DAYS = 90;

export const DEFAULT_BANDWIDTH_EFFICIENCY = 0.7;
export const DEFAULT_PREFILL_MFU = 0.45;
export const DEFAULT_SCHEDULER_OVERHEAD_MS = 12;
export const MIN_ACTIVATION_GIB = 1.0;

export const FIT_THRESHOLDS = {
  tightMinPct: 90,
  optimalMinPct: 55,
} as const;

export const DEFAULT_ONPREM_ASSUMPTIONS: OnPremAssumptions = {
  amortizationYears: 3,
  electricityUsdPerKwh: 0.12,
  pue: 1.3,
  monthlyColocationUsd: 450,
  utilizationRate: 0.7,
};

export const DEFAULT_SIZING_INPUT: SizingInput = {
  modelId: 'llama-3.1-8b',
  weightPrecision: 'bf16',
  kvPrecision: 'bf16',
  engineId: 'vllm',
  avgInputTokens: 1536,
  avgOutputTokens: 512,
  maxContextLen: 8192,
  concurrency: 16,
  targetRps: null,
  prefixCacheHitPct: 20,
  gpuUtilization: 0.9,
  maxBatchedTokens: 4096,
  cpuOffloadPct: 0,
  maxTtftMs: 1500,
  minTpsPerUser: 25,
  onPrem: DEFAULT_ONPREM_ASSUMPTIONS,
};
