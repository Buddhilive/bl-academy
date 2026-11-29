import { GIB, MIN_ACTIVATION_GIB } from '../constants.ts';
import type { EngineProfile, FormulaTrace, ModelPreset } from '../types.ts';

export interface OverheadBreakdown {
  activationGib: number;
  graphCaptureGib: number;
  cudaContextGib: number;
  ncclGib: number;
  inPoolGib: number;
  outsidePoolGib: number;
  trace: FormulaTrace;
}

export function computeOverheadGib(
  model: ModelPreset,
  engine: EngineProfile,
  maxBatchedTokens: number,
  tpSize = 1
): OverheadBreakdown {
  // vLLM startup profiling allocates peak workspace proportional to max_num_batched_tokens * hidden_size
  const rawActivationGib = (maxBatchedTokens * model.hiddenSize * 4 * engine.activationFactor * 2) / GIB;
  const activationGib = Math.max(MIN_ACTIVATION_GIB, rawActivationGib);
  const graphCaptureGib = engine.graphCaptureGib;
  const cudaContextGib = engine.cudaContextGib;
  const ncclGib = tpSize > 1 ? engine.ncclPerGpuGib * tpSize : 0;

  const inPoolGib = activationGib + graphCaptureGib;
  const outsidePoolGib = cudaContextGib + ncclGib;
  const totalOverhead = inPoolGib + outsidePoolGib;

  return {
    activationGib,
    graphCaptureGib,
    cudaContextGib,
    ncclGib,
    inPoolGib,
    outsidePoolGib,
    trace: {
      value: totalOverhead,
      unit: 'GiB',
      formulaTex: String.raw`\text{VRAM}_{\text{overhead}} = \text{Act}_{\text{peak}} + \text{Graph} + \text{CUDA}_{\text{ctx}} + \text{NCCL}`,
      substitutedTex: String.raw`${activationGib.toFixed(2)} + ${graphCaptureGib.toFixed(2)} + ${cudaContextGib.toFixed(2)} + ${ncclGib.toFixed(2)} = ${totalOverhead.toFixed(2)}\text{ GiB}`,
      notes: [
        'Estimate: activation peak depends on max_num_batched_tokens; CUDA context & NCCL buffers sit outside --gpu-memory-utilization.',
      ],
    },
  };
}
