import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sizeInferenceVm } from '../../src/lib/gpu-calc/engine/index.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('What-if optimizer', () => {
  it('suggests quantization or FP8 KV savings for Llama 3.1 70B BF16', () => {
    const res = sizeInferenceVm(
      { ...DEFAULT_SIZING_INPUT, modelId: 'llama-3.1-70b', weightPrecision: 'bf16', kvPrecision: 'bf16' },
      gpuCalcDataset
    );
    assert.ok(res.whatIfSuggestions.length > 0, 'Expected at least one optimization suggestion');
    const first = res.whatIfSuggestions[0];
    assert.ok(first.afterVramGib < first.beforeVramGib);
  });
});
