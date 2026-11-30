import type { EngineProfile, FormulaTrace, ModelPreset } from '../types.ts';

export interface ParallelismResult {
  tpSize: number;
  kvReplicationFactor: number;
  commBufferFactor: number;
  totalVramTrace: FormulaTrace;
  perGpuVramGib: number;
}

export function getValidTpSizes(model: ModelPreset): number[] {
  const candidates = [1, 2, 4, 8];
  const valid = candidates.filter((tp) => model.numAttentionHeads % tp === 0);
  return valid.length > 0 ? valid : [1];
}

export function computeParallelism(params: {
  model: ModelPreset;
  engine: EngineProfile;
  weightsGib: number;
  kvCacheGib: number;
  overheadInPoolGib: number;
  cudaContextGib?: number;
  ncclPerGpuGib?: number;
  gpuUtilization: number;
  tpSize: number;
}): ParallelismResult {
  const {
    model,
    engine,
    weightsGib,
    kvCacheGib,
    overheadInPoolGib,
    gpuUtilization,
    tpSize,
  } = params;

  const cudaContextGib = params.cudaContextGib ?? engine.cudaContextGib;
  const ncclPerGpuGib = params.ncclPerGpuGib ?? engine.ncclPerGpuGib;
  const kvReplicationFactor = tpSize > model.numKvHeads ? tpSize / model.numKvHeads : 1;
  const commBufferFactor = tpSize > 1 ? 1.06 : 1.0;

  const enginePoolRequired = (weightsGib + kvCacheGib + overheadInPoolGib) / gpuUtilization;
  const outsidePool = (cudaContextGib + (tpSize > 1 ? ncclPerGpuGib : 0)) * tpSize;
  const totalVramGib = enginePoolRequired * commBufferFactor + outsidePool;
  const perGpuVramGib = totalVramGib / tpSize;

  return {
    tpSize,
    kvReplicationFactor,
    commBufferFactor,
    perGpuVramGib,
    totalVramTrace: {
      value: totalVramGib,
      unit: 'GiB',
      formulaTex: String.raw`\text{VRAM}_{\text{total}} = \frac{\text{VRAM}_{W} + \text{VRAM}_{\text{kv}} + \text{Act} + \text{Graph}}{U_{\text{target}}} \cdot (1 + O_{\text{tp}}) + N_{\text{gpu}}(\text{CUDA}_{\text{ctx}} + \text{NCCL})`,
      substitutedTex: String.raw`\frac{${weightsGib.toFixed(2)} + ${kvCacheGib.toFixed(2)} + ${overheadInPoolGib.toFixed(2)}}{${gpuUtilization.toFixed(2)}} \cdot ${commBufferFactor.toFixed(2)} + ${outsidePool.toFixed(2)} = ${totalVramGib.toFixed(2)}\text{ GiB}`,
      notes: [
        `Engine memory pool capped at U = ${Math.round(gpuUtilization * 100)}%; CUDA context sits outside this cap.`,
        ...(tpSize > 1 ? [`Includes 6% Tensor Parallelism communication buffer across ${tpSize} GPUs.`] : []),
      ],
    },
  };
}
