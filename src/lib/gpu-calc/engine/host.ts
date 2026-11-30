import type { EngineProfile, FormulaTrace, ModelPreset } from '../types.ts';

export interface HostSizingResult {
  ramGib: FormulaTrace;
  vcpus: FormulaTrace;
  nvmeGb: FormulaTrace;
  interconnectRecommendation: string;
}

export function computeHostSizing(params: {
  model: ModelPreset;
  engine: EngineProfile;
  weightsGib: number;
  gpuCount: number;
  cpuOffloadPct: number;
  pcieOnly: boolean;
}): HostSizingResult {
  const { model, engine, weightsGib, gpuCount, cpuOffloadPct, pcieOnly } = params;

  const fullDiskGib = cpuOffloadPct < 100 ? weightsGib / Math.max(0.05, 1 - cpuOffloadPct / 100) : weightsGib;
  const offloadedGib = fullDiskGib * (cpuOffloadPct / 100);
  const ramValue = Math.max(32, Math.ceil(1.25 * fullDiskGib + 16 + offloadedGib * 1.2));

  const vcpusPerGpu = model.paramsTotalB >= 30 ? 8 : 4;
  const vcpusValue = Math.max(8, gpuCount * vcpusPerGpu);

  // Convert GiB to decimal GB roughly (1.074) for NVMe sizing
  const diskGb = fullDiskGib * 1.074;
  const nvmeValue = Math.ceil(diskGb * 2.5 + 50);

  let interconnectRecommendation = 'Single GPU deployment: PCIe Gen4/Gen5 x16 is sufficient.';
  if (gpuCount >= 2) {
    if (pcieOnly && model.paramsTotalB >= 30) {
      interconnectRecommendation =
        'Warning: NVLink / NVSwitch (or AMD xGMI) strongly recommended for TP >= 2 on >30B models. PCIe-only setups suffer 22-55% All-Reduce latency penalties.';
    } else {
      interconnectRecommendation =
        'NVLink / NVSwitch (or AMD xGMI) recommended for multi-GPU Tensor Parallelism to minimize All-Reduce latency.';
    }
  }

  return {
    ramGib: {
      value: ramValue,
      unit: 'GiB',
      formulaTex: String.raw`\text{RAM}_{\text{host}} = \max\left(32,\; 1.25 \cdot W_{\text{disk}} + 16 + 1.2 \cdot W_{\text{offload}}\right)`,
      substitutedTex: String.raw`\max(32,\; 1.25 \cdot ${fullDiskGib.toFixed(1)} + 16 + 1.2 \cdot ${offloadedGib.toFixed(1)}) = ${ramValue}\text{ GiB}`,
      notes: [
        'Heuristic: accounts for safetensors mmap loading, tokenizer workers, and OS headroom.',
        ...(engine.supportsCpuOffload && cpuOffloadPct > 0 ? ['Includes 20% buffer for CPU-offloaded layers.'] : []),
      ],
    },
    vcpus: {
      value: vcpusValue,
      unit: 'vCPUs',
      formulaTex: String.raw`\text{vCPUs} = \max\left(8,\; N_{\text{gpu}} \times ${vcpusPerGpu}\right)`,
      substitutedTex: String.raw`\max(8,\; ${gpuCount} \times ${vcpusPerGpu}) = ${vcpusValue}\text{ vCPUs}`,
      notes: [`${vcpusPerGpu} vCPUs/GPU to prevent HTTP API, tokenization, and async scheduling bottlenecks.`],
    },
    nvmeGb: {
      value: nvmeValue,
      unit: 'GB',
      formulaTex: String.raw`\text{NVMe} = (W_{\text{disk,GB}} \times 2.5) + 50\text{ GB}`,
      substitutedTex: String.raw`(${diskGb.toFixed(1)} \times 2.5) + 50 = ${nvmeValue}\text{ GB}`,
      notes: ['Accounts for Hugging Face hub cache, extracted safetensors, container images, and logs.'],
    },
    interconnectRecommendation,
  };
}
