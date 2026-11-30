import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { estimateThroughput } from '../../src/lib/gpu-calc/engine/throughput.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('Throughput and SLA estimation', () => {
  const llama8b = gpuCalcDataset.models.find((m) => m.id === 'llama-3.1-8b')!;
  const a100 = gpuCalcDataset.gpus.find((g) => g.id === 'nvidia-a100-80gb')!;
  const h100 = gpuCalcDataset.gpus.find((g) => g.id === 'nvidia-h100-sxm')!;
  const fp8 = gpuCalcDataset.quantFormats.find((q) => q.id === 'fp8')!;
  const vllm = gpuCalcDataset.engines.find((e) => e.id === 'vllm')!;

  it('flags A100 lack of native FP8 Tensor Cores', () => {
    const res = estimateThroughput({
      model: llama8b,
      quant: fp8,
      engine: vllm,
      gpu: a100,
      gpuCount: 1,
      tpSize: 1,
      interconnects: gpuCalcDataset.interconnects,
      weightsGib: 8.2,
      kvPerTokenBytes: 131072,
      effectiveConcurrency: 8,
      input: DEFAULT_SIZING_INPUT,
    });
    assert.ok(res.warnings.some((w) => w.includes('lacks native FP8')));
  });

  it('achieves higher prefill speed on H100 FP8 than A100', () => {
    const h100Res = estimateThroughput({
      model: llama8b,
      quant: fp8,
      engine: vllm,
      gpu: h100,
      gpuCount: 1,
      tpSize: 1,
      interconnects: gpuCalcDataset.interconnects,
      weightsGib: 8.2,
      kvPerTokenBytes: 131072,
      effectiveConcurrency: 8,
      input: DEFAULT_SIZING_INPUT,
    });
    const a100Res = estimateThroughput({
      model: llama8b,
      quant: fp8,
      engine: vllm,
      gpu: a100,
      gpuCount: 1,
      tpSize: 1,
      interconnects: gpuCalcDataset.interconnects,
      weightsGib: 8.2,
      kvPerTokenBytes: 131072,
      effectiveConcurrency: 8,
      input: DEFAULT_SIZING_INPUT,
    });
    assert.ok(h100Res.ttftMs < a100Res.ttftMs);
    assert.ok(h100Res.tpsPerUser > a100Res.tpsPerUser);
  });
});
