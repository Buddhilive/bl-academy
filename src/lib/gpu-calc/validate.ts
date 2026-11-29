import { DEFAULT_ONPREM_ASSUMPTIONS, DEFAULT_SIZING_INPUT } from './constants.ts';
import type { ModelPreset, SizingInput, ValidationIssue } from './types.ts';

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeModelId(raw: string): string {
  return raw.replace(/[^A-Za-z0-9._/-]/g, '').slice(0, 80) || 'custom-model';
}

export function resolveModel(input: SizingInput, presets: ModelPreset[]): ModelPreset {
  const base = presets.find((m) => m.id === input.modelId) ?? presets[0];
  if (input.modelId !== 'custom' || !input.customModel) {
    return base;
  }

  const c = input.customModel;
  const numAttentionHeads = Math.max(1, Math.round(clampNumber(c.numAttentionHeads ?? base.numAttentionHeads, 1, 256, base.numAttentionHeads)));
  const hiddenSize = Math.max(64, Math.round(clampNumber(c.hiddenSize ?? base.hiddenSize, 64, 32768, base.hiddenSize)));
  const numKvHeads = Math.max(1, Math.round(clampNumber(c.numKvHeads ?? base.numKvHeads, 1, numAttentionHeads, Math.min(base.numKvHeads, numAttentionHeads))));
  const headDim = Math.max(16, Math.round(clampNumber(c.headDim ?? Math.floor(hiddenSize / numAttentionHeads), 16, 512, base.headDim)));
  const paramsTotalB = clampNumber(c.paramsTotalB ?? base.paramsTotalB, 0.1, 2000, base.paramsTotalB);
  const paramsActiveB = clampNumber(c.paramsActiveB ?? paramsTotalB, 0.1, paramsTotalB, paramsTotalB);

  return {
    ...base,
    id: 'custom',
    name: sanitizeModelId(c.name || 'Custom Model'),
    family: 'custom',
    paramsTotalB,
    paramsActiveB,
    numLayers: Math.max(1, Math.round(clampNumber(c.numLayers ?? base.numLayers, 1, 256, base.numLayers))),
    hiddenSize,
    numAttentionHeads,
    numKvHeads,
    headDim,
    vocabSize: Math.max(1000, Math.round(clampNumber(c.vocabSize ?? base.vocabSize, 1000, 500000, base.vocabSize))),
    maxPositionEmbeddings: Math.max(512, Math.round(clampNumber(c.maxPositionEmbeddings ?? base.maxPositionEmbeddings, 512, 2000000, base.maxPositionEmbeddings))),
    attentionType: c.attentionType ?? base.attentionType,
    mla: undefined,
    slidingWindow: undefined,
    moe: paramsActiveB < paramsTotalB ? { numExperts: 8, activeExperts: 2, denseParamShare: 0.25 } : undefined,
  };
}

export function validateSizingInput(input: SizingInput, model: ModelPreset): {
  sanitized: SizingInput;
  issues: ValidationIssue[];
} {
  const issues: ValidationIssue[] = [];

  if (model.paramsActiveB > model.paramsTotalB) {
    issues.push({ field: 'paramsActiveB', message: 'Active parameters cannot exceed total parameters.' });
  }
  if (model.numKvHeads > model.numAttentionHeads) {
    issues.push({ field: 'numKvHeads', message: 'KV heads cannot exceed attention heads.' });
  }
  if (model.hiddenSize % model.numAttentionHeads !== 0 && input.modelId === 'custom') {
    issues.push({ field: 'hiddenSize', message: 'Hidden size should be divisible by attention heads.' });
  }

  const avgInputTokens = Math.round(clampNumber(input.avgInputTokens, 1, 1_000_000, DEFAULT_SIZING_INPUT.avgInputTokens));
  const avgOutputTokens = Math.round(clampNumber(input.avgOutputTokens, 1, 128_000, DEFAULT_SIZING_INPUT.avgOutputTokens));
  const maxContextLen = Math.round(clampNumber(input.maxContextLen, 128, 2_000_000, DEFAULT_SIZING_INPUT.maxContextLen));

  if (maxContextLen < avgInputTokens + avgOutputTokens) {
    issues.push({
      field: 'maxContextLen',
      message: `Max context (${maxContextLen}) is smaller than avg input + output (${avgInputTokens + avgOutputTokens}).`,
    });
  }

  const sanitized: SizingInput = {
    ...input,
    avgInputTokens,
    avgOutputTokens,
    maxContextLen,
    concurrency: Math.round(clampNumber(input.concurrency, 1, 4096, DEFAULT_SIZING_INPUT.concurrency)),
    targetRps: input.targetRps === null ? null : clampNumber(input.targetRps, 0.05, 5000, 1),
    prefixCacheHitPct: clampNumber(input.prefixCacheHitPct, 0, 100, DEFAULT_SIZING_INPUT.prefixCacheHitPct),
    gpuUtilization: clampNumber(input.gpuUtilization, 0.5, 0.98, DEFAULT_SIZING_INPUT.gpuUtilization),
    maxBatchedTokens: Math.round(clampNumber(input.maxBatchedTokens, 256, 65536, DEFAULT_SIZING_INPUT.maxBatchedTokens)),
    cpuOffloadPct: clampNumber(input.cpuOffloadPct, 0, 100, 0),
    maxTtftMs: input.maxTtftMs === null ? null : clampNumber(input.maxTtftMs, 50, 60000, 1500),
    minTpsPerUser: input.minTpsPerUser === null ? null : clampNumber(input.minTpsPerUser, 1, 500, 25),
    onPrem: {
      amortizationYears: clampNumber(input.onPrem?.amortizationYears ?? DEFAULT_ONPREM_ASSUMPTIONS.amortizationYears, 1, 10, 3),
      electricityUsdPerKwh: clampNumber(input.onPrem?.electricityUsdPerKwh ?? DEFAULT_ONPREM_ASSUMPTIONS.electricityUsdPerKwh, 0.01, 1.0, 0.12),
      pue: clampNumber(input.onPrem?.pue ?? DEFAULT_ONPREM_ASSUMPTIONS.pue, 1.0, 2.5, 1.3),
      monthlyColocationUsd: clampNumber(input.onPrem?.monthlyColocationUsd ?? DEFAULT_ONPREM_ASSUMPTIONS.monthlyColocationUsd, 0, 20000, 450),
      utilizationRate: clampNumber(input.onPrem?.utilizationRate ?? DEFAULT_ONPREM_ASSUMPTIONS.utilizationRate, 0.1, 1.0, 0.7),
    },
  };

  return { sanitized, issues };
}
