import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeWeightsGib } from '../../src/lib/gpu-calc/engine/weights.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';

describe('computeWeightsGib', () => {
  const llama8b = gpuCalcDataset.models.find((m) => m.id === 'llama-3.1-8b')!;
  const bf16 = gpuCalcDataset.quantFormats.find((q) => q.id === 'bf16')!;
  const awq = gpuCalcDataset.quantFormats.find((q) => q.id === 'int4_awq')!;

  it('computes Llama 3.1 8B BF16 weights within expected GiB', () => {
    const res = computeWeightsGib(llama8b, bf16);
    // 8.03e9 * 2 / 1024^3 = 14.957 GiB
    assert.ok(Math.abs(res.value - 14.96) < 0.1, `Expected ~14.96 GiB, got ${res.value}`);
    assert.equal(res.unit, 'GiB');
    assert.ok(res.formulaTex.length > 0 && res.substitutedTex.length > 0);
  });

  it('accounts for FP16 embedding/lm_head ratio in INT4 AWQ', () => {
    const res = computeWeightsGib(llama8b, awq);
    // 8.03e9 with ~13% FP16 embed_tokens+lm_head ≈ 5.61 GiB
    assert.ok(res.value > 5.0 && res.value < 5.9, `Expected ~5.61 GiB, got ${res.value}`);
  });
});
