import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeParallelism } from '../../src/lib/gpu-calc/engine/parallelism.ts';
import { computeHostSizing } from '../../src/lib/gpu-calc/engine/host.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';

describe('Parallelism and host sizing', () => {
  const llama70b = gpuCalcDataset.models.find((m) => m.id === 'llama-3.1-70b')!;
  const vllm = gpuCalcDataset.engines.find((e) => e.id === 'vllm')!;

  it('replicates KV heads when TP > numKvHeads', () => {
    const tp4 = computeParallelism({
      model: llama70b,
      engine: vllm,
      weightsGib: 131.4,
      kvCacheGib: 40.0,
      overheadInPoolGib: 3.5,
      gpuUtilization: 0.9,
      tpSize: 4,
    });
    const tp16 = computeParallelism({
      model: llama70b,
      engine: vllm,
      weightsGib: 131.4,
      kvCacheGib: 40.0,
      overheadInPoolGib: 3.5,
      gpuUtilization: 0.9,
      tpSize: 16,
    });
    assert.equal(tp4.kvReplicationFactor, 1);
    assert.equal(tp16.kvReplicationFactor, 2);
  });

  it('computes host RAM, vCPU, NVMe, and PCIe >30B warning', () => {
    const host = computeHostSizing({
      model: llama70b,
      engine: vllm,
      weightsGib: 131.4,
      gpuCount: 2,
      cpuOffloadPct: 0,
      pcieOnly: true,
    });
    assert.ok(host.ramGib.value >= 131.4 * 1.25 + 16);
    assert.ok(host.vcpus.value >= 8);
    assert.ok(host.nvmeGb.value >= 131.4 * 2.5 + 50);
    assert.ok(host.interconnectRecommendation.toLowerCase().includes('nvlink'));
  });
});
