import {
  DEFAULT_BANDWIDTH_EFFICIENCY,
  DEFAULT_PREFILL_MFU,
  DEFAULT_SCHEDULER_OVERHEAD_MS,
  GIB,
} from '../constants.ts';
import type {
  EngineProfile,
  GpuSpec,
  InterconnectSpec,
  ModelPreset,
  QuantFormat,
  SizingInput,
} from '../types.ts';

export interface ThroughputEstimate {
  tpsPerUser: number;
  aggregateTps: number;
  ttftMs: number;
  bottleneck: 'none' | 'memory_bandwidth' | 'compute_prefill' | 'interconnect';
  warnings: string[];
}

export function estimateThroughput(params: {
  model: ModelPreset;
  quant: QuantFormat;
  engine: EngineProfile;
  gpu: GpuSpec;
  gpuCount: number;
  tpSize: number;
  interconnects: InterconnectSpec[];
  weightsGib: number;
  kvPerTokenBytes: number;
  effectiveConcurrency: number;
  input: SizingInput;
}): ThroughputEstimate {
  const {
    model,
    quant,
    engine,
    gpu,
    gpuCount,
    tpSize,
    interconnects,
    weightsGib,
    kvPerTokenBytes,
    effectiveConcurrency,
    input,
  } = params;

  const warnings: string[] = [];
  const ic = interconnects.find((i) => i.id === gpu.interconnect);
  const tpEff = ic?.tpEfficiencyByCount[String(tpSize)] ?? (tpSize > 1 ? 0.78 : 1.0);

  // Capability checks: A100 lacks native FP8; pre-Blackwell lacks FP4
  let effectiveTflops = gpu.fp16Tflops;
  if (quant.id === 'fp8') {
    if (gpu.fp8Tflops !== null) {
      effectiveTflops = gpu.fp8Tflops;
    } else {
      warnings.push(`${gpu.name} lacks native FP8 Tensor Cores; compute stays at FP16 TFLOPS.`);
    }
  } else if (quant.id === 'nvfp4') {
    if (gpu.fp4Tflops !== null) {
      effectiveTflops = gpu.fp4Tflops;
    } else {
      warnings.push(`${gpu.name} lacks native FP4 Tensor Cores; falling back to lower compute efficiency.`);
    }
  }

  // MoE weight bytes read per decode step: dense share + expert coverage across batch B
  const bytesPerParam = quant.bitsPerWeight / 8;
  let activeReadBytes = model.paramsActiveB * 1e9 * bytesPerParam;
  if (model.moe) {
    const denseBytes = model.paramsTotalB * model.moe.denseParamShare * 1e9 * bytesPerParam;
    const expertPoolBytes = model.paramsTotalB * (1 - model.moe.denseParamShare) * 1e9 * bytesPerParam;
    const coverage = 1 - Math.pow(1 - model.moe.activeExperts / model.moe.numExperts, effectiveConcurrency);
    activeReadBytes = denseBytes + expertPoolBytes * coverage;
  }

  const avgSeqTokens = Math.min(input.maxContextLen, input.avgInputTokens + input.avgOutputTokens * 0.5);
  const kvReadPerStepBytes = effectiveConcurrency * avgSeqTokens * kvPerTokenBytes;

  // Bandwidth bound (bytes/s)
  let effectiveBwBytesPerSec = gpuCount * gpu.bandwidthGbps * 1e9 * DEFAULT_BANDWIDTH_EFFICIENCY * tpEff;
  if (engine.supportsCpuOffload && input.cpuOffloadPct > 0) {
    // System RAM DDR5 bottleneck (~80 GB/s) dominates offloaded layers
    effectiveBwBytesPerSec = Math.min(effectiveBwBytesPerSec, 80e9);
    warnings.push('CPU offload active: decode speed is bounded by host System RAM bandwidth (~80 GB/s).');
  }

  const stepTimeSec = (activeReadBytes + kvReadPerStepBytes) / Math.max(1e6, effectiveBwBytesPerSec);
  const tpsPerUser = 1 / Math.max(1e-4, stepTimeSec);
  const aggregateTps = tpsPerUser * effectiveConcurrency;

  // Prefill TTFT: prefix-cached tokens are skipped
  const prefixRatio = engine.supportsPrefixCache ? input.prefixCacheHitPct / 100 : 0;
  const newPromptTokens = Math.max(1, input.avgInputTokens * (1 - prefixRatio));
  const linearFlops = 2 * model.paramsActiveB * 1e9 * newPromptTokens;
  const attnFlops = 4 * model.numLayers * model.hiddenSize * newPromptTokens * (input.avgInputTokens / 2);
  const totalPrefillFlops = linearFlops + attnFlops;
  const achievedFlopsPerSec = gpuCount * effectiveTflops * 1e12 * DEFAULT_PREFILL_MFU * tpEff;
  const ttftMs = DEFAULT_SCHEDULER_OVERHEAD_MS + (totalPrefillFlops / Math.max(1e9, achievedFlopsPerSec)) * 1000;

  let bottleneck: ThroughputEstimate['bottleneck'] = 'none';
  if (input.minTpsPerUser !== null && tpsPerUser < input.minTpsPerUser) {
    bottleneck = gpu.pcieOnlyMultiGpu && tpSize >= 2 ? 'interconnect' : 'memory_bandwidth';
    warnings.push(`Estimated ${tpsPerUser.toFixed(1)} tok/s/user is below ${input.minTpsPerUser} tok/s SLA.`);
  } else if (input.maxTtftMs !== null && ttftMs > input.maxTtftMs) {
    bottleneck = 'compute_prefill';
    warnings.push(`Estimated TTFT ${Math.round(ttftMs)} ms exceeds ${input.maxTtftMs} ms SLA.`);
  }

  // Suppress unused variable lint if weightsGib is passed for future scaling
  void weightsGib;
  void GIB;

  return {
    tpsPerUser,
    aggregateTps,
    ttftMs,
    bottleneck,
    warnings,
  };
}
