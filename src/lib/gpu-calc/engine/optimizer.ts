import type {
  GpuCalcDataset,
  HardwareMatch,
  SizingInput,
  WhatIfSuggestion,
} from '../types.ts';

type SizeFn = (input: SizingInput, dataset: GpuCalcDataset) => {
  totalVramGib: { value: number };
  bestMatch: HardwareMatch | null;
};

export function buildWhatIfSuggestions(params: {
  input: SizingInput;
  dataset: GpuCalcDataset;
  currentTotalVramGib: number;
  currentBestMatch: HardwareMatch | null;
  sizeFn: SizeFn;
}): WhatIfSuggestion[] {
  const { input, dataset, currentTotalVramGib, currentBestMatch, sizeFn } = params;
  if (!currentBestMatch) return [];

  const currentMonthly = currentBestMatch.cloudOptions[0]?.monthlyUsd ?? null;
  const currentLabel = `${currentBestMatch.gpuCount}x ${currentBestMatch.gpu.name}`;

  const candidates: Array<{
    id: string;
    title: string;
    description: string;
    qualityCaveat?: string;
    patch: Partial<SizingInput>;
  }> = [];

  if (input.kvPrecision !== 'fp8') {
    candidates.push({
      id: 'enable-fp8-kv',
      title: 'Enable FP8 KV Cache',
      description: 'Cuts KV cache memory by 50% with negligible accuracy loss.',
      patch: { kvPrecision: 'fp8' },
    });
  }

  if (input.weightPrecision === 'bf16' || input.weightPrecision === 'fp32') {
    candidates.push({
      id: 'quantize-fp8',
      title: 'Quantize Weights to FP8',
      description: 'Halves weight VRAM and doubles Tensor Core throughput on Hopper/Ada/Blackwell.',
      qualityCaveat: 'Near-lossless (<0.2% perplexity delta on most 8B+ models).',
      patch: { weightPrecision: 'fp8' },
    });
    candidates.push({
      id: 'quantize-int4-awq',
      title: 'Quantize Weights to INT4 (AWQ)',
      description: 'Reduces weight VRAM by ~70% to fit on smaller or fewer GPUs.',
      qualityCaveat: 'May slightly degrade complex reasoning, math, or code generation.',
      patch: { weightPrecision: 'int4_awq' },
    });
  } else if (input.weightPrecision === 'fp8') {
    candidates.push({
      id: 'quantize-int4-awq',
      title: 'Quantize Weights to INT4 (AWQ)',
      description: 'Reduces weight VRAM by ~45% compared to FP8.',
      qualityCaveat: 'May slightly degrade complex reasoning or long-tail factual recall.',
      patch: { weightPrecision: 'int4_awq' },
    });
  }

  if (input.concurrency > 8) {
    const halved = Math.max(4, Math.floor(input.concurrency / 2));
    candidates.push({
      id: 'halve-concurrency',
      title: `Reduce Concurrency to B=${halved}`,
      description: 'Cuts active KV cache footprint in half by capping simultaneous requests.',
      patch: { concurrency: halved },
    });
  }

  const suggestions: WhatIfSuggestion[] = [];

  for (const cand of candidates) {
    const nextResult = sizeFn({ ...input, ...cand.patch }, dataset);
    const nextBest = nextResult.bestMatch;
    if (!nextBest) continue;

    const vramDelta = currentTotalVramGib - nextResult.totalVramGib.value;
    const nextMonthly = nextBest.cloudOptions[0]?.monthlyUsd ?? null;
    const monthlySavingsUsd =
      currentMonthly !== null && nextMonthly !== null ? Math.max(0, currentMonthly - nextMonthly) : 0;

    const tierChanged =
      nextBest.gpu.id !== currentBestMatch.gpu.id || nextBest.gpuCount < currentBestMatch.gpuCount;

    if (vramDelta > 1.0 && (tierChanged || monthlySavingsUsd > 50 || vramDelta / currentTotalVramGib > 0.15)) {
      suggestions.push({
        id: cand.id,
        title: cand.title,
        description: cand.description,
        qualityCaveat: cand.qualityCaveat,
        patch: cand.patch,
        beforeVramGib: currentTotalVramGib,
        afterVramGib: nextResult.totalVramGib.value,
        beforeMinGpuName: currentLabel,
        afterMinGpuName: `${nextBest.gpuCount}x ${nextBest.gpu.name}`,
        monthlySavingsUsd,
      });
    }
  }

  return suggestions
    .sort((a, b) => b.monthlySavingsUsd - a.monthlySavingsUsd || (b.beforeVramGib - b.afterVramGib) - (a.beforeVramGib - a.afterVramGib))
    .slice(0, 3);
}
