import { FIT_THRESHOLDS } from '../constants.ts';
import type {
  EngineProfile,
  FitStatus,
  GpuCalcDataset,
  HardwareMatch,
  ModelPreset,
  QuantFormat,
  SizingInput,
} from '../types.ts';
import { computeParallelism, getValidTpSizes } from './parallelism.ts';
import { estimateThroughput } from './throughput.ts';
import { computeCloudMonthly } from './cost.ts';

export function rankHardwareMatches(params: {
  model: ModelPreset;
  quant: QuantFormat;
  engine: EngineProfile;
  dataset: GpuCalcDataset;
  weightsGib: number;
  kvCacheGib: number;
  kvPerTokenBytes: number;
  overheadInPoolGib: number;
  effectiveConcurrency: number;
  input: SizingInput;
}): HardwareMatch[] {
  const {
    model,
    quant,
    engine,
    dataset,
    weightsGib,
    kvCacheGib,
    kvPerTokenBytes,
    overheadInPoolGib,
    effectiveConcurrency,
    input,
  } = params;

  const validTps = getValidTpSizes(model);
  const matches: HardwareMatch[] = [];

  for (const gpu of dataset.gpus) {
    const usablePerGpu = gpu.vramGib * gpu.usableVramFraction;
    let chosenMatch: Omit<HardwareMatch, 'cloudOptions'> | null = null;

    for (const tp of validTps) {
      if (tp > gpu.maxGpusPerVm) continue;
      const p = computeParallelism({
        model,
        engine,
        weightsGib,
        kvCacheGib,
        overheadInPoolGib,
        gpuUtilization: input.gpuUtilization,
        tpSize: tp,
      });

      if (p.perGpuVramGib <= usablePerGpu) {
        const utilizationPct = (p.perGpuVramGib / usablePerGpu) * 100;
        const tpResult = estimateThroughput({
          model,
          quant,
          engine,
          gpu,
          gpuCount: tp,
          tpSize: tp,
          interconnects: dataset.interconnects,
          weightsGib,
          kvPerTokenBytes,
          effectiveConcurrency,
          input,
        });

        let fitStatus: FitStatus = 'optimal';
        if (tpResult.bottleneck === 'memory_bandwidth' || tpResult.bottleneck === 'interconnect') {
          fitStatus = 'bandwidth_bound';
        } else if (tpResult.bottleneck === 'compute_prefill') {
          fitStatus = 'compute_bound';
        } else if (utilizationPct >= FIT_THRESHOLDS.tightMinPct) {
          fitStatus = 'tight';
        } else if (utilizationPct < FIT_THRESHOLDS.optimalMinPct) {
          fitStatus = 'over_provisioned';
        }

        const warnings = [...tpResult.warnings];
        if (gpu.pcieOnlyMultiGpu && tp >= 2 && model.paramsTotalB >= 30) {
          warnings.push('PCIe-only multi-GPU: expect All-Reduce latency penalty for >30B models.');
        }

        chosenMatch = {
          gpu,
          gpuCount: tp,
          tpSize: tp,
          totalVramGib: gpu.vramGib * tp,
          usableVramGib: usablePerGpu * tp,
          requiredPerGpuGib: p.perGpuVramGib,
          utilizationPct,
          fitStatus,
          estimatedTpsPerUser: tpResult.tpsPerUser,
          estimatedAggregateTps: tpResult.aggregateTps,
          estimatedTtftMs: tpResult.ttftMs,
          bottleneck: tpResult.bottleneck,
          warnings,
        };
        break;
      }
    }

    if (!chosenMatch) {
      const maxTp = validTps.filter((tp) => tp <= gpu.maxGpusPerVm).at(-1) ?? 1;
      const p = computeParallelism({
        model,
        engine,
        weightsGib,
        kvCacheGib,
        overheadInPoolGib,
        gpuUtilization: input.gpuUtilization,
        tpSize: maxTp,
      });
      chosenMatch = {
        gpu,
        gpuCount: maxTp,
        tpSize: maxTp,
        totalVramGib: gpu.vramGib * maxTp,
        usableVramGib: usablePerGpu * maxTp,
        requiredPerGpuGib: p.perGpuVramGib,
        utilizationPct: (p.perGpuVramGib / usablePerGpu) * 100,
        fitStatus: 'does_not_fit',
        estimatedTpsPerUser: 0,
        estimatedAggregateTps: 0,
        estimatedTtftMs: 0,
        bottleneck: 'memory_capacity',
        warnings: [`Exceeds ${maxTp}x ${gpu.name} capacity by ${(p.totalVramTrace.value - usablePerGpu * maxTp).toFixed(1)} GiB.`],
      };
    }

    const cloudOptions = dataset.cloudInstances
      .filter((c) => c.gpuId === gpu.id && c.gpuCount >= chosenMatch.gpuCount)
      .map((instance) => computeCloudMonthly(instance))
      .sort((a, b) => a.monthlyUsd - b.monthlyUsd);

    matches.push({ ...chosenMatch, cloudOptions });
  }

  const order: Record<FitStatus, number> = {
    optimal: 0,
    tight: 1,
    over_provisioned: 2,
    bandwidth_bound: 3,
    compute_bound: 4,
    does_not_fit: 5,
  };

  return matches.sort((a, b) => {
    const s = order[a.fitStatus] - order[b.fitStatus];
    if (s !== 0) return s;
    const costA = a.cloudOptions[0]?.monthlyUsd ?? Number.MAX_SAFE_INTEGER;
    const costB = b.cloudOptions[0]?.monthlyUsd ?? Number.MAX_SAFE_INTEGER;
    return costA - costB;
  });
}
