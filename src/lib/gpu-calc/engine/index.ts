import { resolveModel, validateSizingInput } from '../validate.ts';
import type { GpuCalcDataset, SizingInput, SizingResult } from '../types.ts';
import { computeWeightsGib } from './weights.ts';
import { computeKvCacheGib, computeKvPerTokenBytes } from './kvCache.ts';
import { computeOverheadGib } from './overhead.ts';
import { computeParallelism, getValidTpSizes } from './parallelism.ts';
import { computeHostSizing } from './host.ts';
import { rankHardwareMatches } from './fit.ts';
import { computeOnPremTco } from './cost.ts';
import { buildWhatIfSuggestions } from './optimizer.ts';
import { DEFAULT_ONPREM_ASSUMPTIONS } from '../constants.ts';

function sizeCore(rawInput: SizingInput, dataset: GpuCalcDataset, includeWhatIf: boolean): SizingResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const resolvedModel = resolveModel(rawInput, dataset.models);
  const { sanitized: input, issues } = validateSizingInput(rawInput, resolvedModel);

  const engine = dataset.engines.find((e) => e.id === input.engineId) ?? dataset.engines[0];
  const quant = dataset.quantFormats.find((q) => q.id === input.weightPrecision) ?? dataset.quantFormats[1];

  const effectiveOffload = engine.supportsCpuOffload ? input.cpuOffloadPct : 0;

  let effectiveConcurrency = input.concurrency;
  if (input.targetRps !== null && input.targetRps > 0) {
    const estRequestLatencySec = Math.max(0.5, input.avgOutputTokens / 35 + 0.4);
    effectiveConcurrency = Math.max(input.concurrency, Math.ceil(input.targetRps * estRequestLatencySec));
  }

  const weightsTrace = computeWeightsGib(resolvedModel, quant, effectiveOffload);

  const validTps = getValidTpSizes(resolvedModel);
  const kvBaseTrace = computeKvCacheGib(resolvedModel, engine, input, effectiveConcurrency, 1);
  const overheadBase = computeOverheadGib(resolvedModel, engine, input.maxBatchedTokens, 1);
  const approxVram =
    (weightsTrace.value + kvBaseTrace.value + overheadBase.inPoolGib) / input.gpuUtilization +
    overheadBase.outsidePoolGib;
  const recommendedTp = validTps.find((tp) => approxVram / tp <= 76) ?? validTps[validTps.length - 1];

  const kvPerTokenTrace = computeKvPerTokenBytes(resolvedModel, input.kvPrecision, recommendedTp);
  const kvTrace = computeKvCacheGib(resolvedModel, engine, input, effectiveConcurrency, recommendedTp);
  const overhead = computeOverheadGib(resolvedModel, engine, input.maxBatchedTokens, recommendedTp);

  const parallelism = computeParallelism({
    model: resolvedModel,
    engine,
    weightsGib: weightsTrace.value,
    kvCacheGib: kvTrace.value,
    overheadInPoolGib: overhead.inPoolGib,
    cudaContextGib: overhead.cudaContextGib,
    ncclPerGpuGib: engine.ncclPerGpuGib,
    gpuUtilization: input.gpuUtilization,
    tpSize: recommendedTp,
  });

  const hardwareMatches = rankHardwareMatches({
    model: resolvedModel,
    quant,
    engine,
    dataset,
    weightsGib: weightsTrace.value,
    kvCacheGib: kvTrace.value,
    kvPerTokenBytes: kvPerTokenTrace.value,
    overheadInPoolGib: overhead.inPoolGib,
    effectiveConcurrency,
    input,
  });

  const bestMatch = hardwareMatches.find((m) => m.fitStatus !== 'does_not_fit') ?? null;

  let availableKvPoolOnTargetGib: number | null = null;
  let maxFullContextSeqs: number | null = null;
  if (bestMatch) {
    const poolBudget = bestMatch.usableVramGib * input.gpuUtilization - weightsTrace.value - overhead.inPoolGib;
    availableKvPoolOnTargetGib = Math.max(0, poolBudget);
    const bytesPerFullSeq = kvPerTokenTrace.value * input.maxContextLen;
    if (bytesPerFullSeq > 0) {
      maxFullContextSeqs = Math.floor((availableKvPoolOnTargetGib * 1024 ** 3) / bytesPerFullSeq);
    }
  }

  const host = computeHostSizing({
    model: resolvedModel,
    engine,
    weightsGib: weightsTrace.value,
    gpuCount: bestMatch?.gpuCount ?? recommendedTp,
    cpuOffloadPct: effectiveOffload,
    pcieOnly: bestMatch?.gpu.pcieOnlyMultiGpu ?? false,
  });

  const onPremTco = computeOnPremTco({
    skus: dataset.onPremSkus,
    assumptions: input.onPrem ?? DEFAULT_ONPREM_ASSUMPTIONS,
    matches: hardwareMatches,
  });

  const whatIfSuggestions = includeWhatIf
    ? buildWhatIfSuggestions({
        input,
        dataset,
        currentTotalVramGib: parallelism.totalVramTrace.value,
        currentBestMatch: bestMatch,
        sizeFn: (nextInput, ds) => sizeCore(nextInput, ds, false),
      })
    : [];

  const warnings: string[] = issues.map((i) => i.message);
  if (input.kvPrecision === 'fp8' && !engine.supportsFp8Kv) {
    warnings.push(`${engine.name} does not support FP8 KV cache in this profile.`);
  }
  if (input.cpuOffloadPct > 0 && !engine.supportsCpuOffload) {
    warnings.push(`${engine.name} does not support CPU layer offloading; switch to llama.cpp / Ollama.`);
  }
  if (parallelism.kvReplicationFactor > 1) {
    warnings.push(
      `TP=${recommendedTp} exceeds N_kv=${resolvedModel.numKvHeads}, replicating KV heads ${parallelism.kvReplicationFactor}x.`
    );
  }
  if (maxFullContextSeqs !== null && maxFullContextSeqs < 1) {
    warnings.push(
      `Weights fit on ${bestMatch?.gpuCount}x ${bestMatch?.gpu.name}, but remaining KV pool cannot serve a single full ${input.maxContextLen}-token sequence.`
    );
  }

  const computeTimeMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

  return {
    model: resolvedModel,
    engine,
    quant,
    effectiveConcurrency,
    weightsGib: weightsTrace,
    kvPerTokenBytes: kvPerTokenTrace,
    kvCacheGib: kvTrace,
    overheadGib: overhead.trace,
    totalVramGib: parallelism.totalVramTrace,
    availableKvPoolOnTargetGib,
    maxFullContextSeqs,
    recommendedTp,
    tpHeadReplicationFactor: parallelism.kvReplicationFactor,
    hostRamGib: host.ramGib,
    hostVcpus: host.vcpus,
    hostNvmeGb: host.nvmeGb,
    interconnectRecommendation: host.interconnectRecommendation,
    warnings,
    hardwareMatches,
    bestMatch,
    whatIfSuggestions,
    onPremTco,
    computeTimeMs,
  };
}

export function sizeInferenceVm(rawInput: SizingInput, dataset: GpuCalcDataset): SizingResult {
  return sizeCore(rawInput, dataset, true);
}
