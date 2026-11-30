import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sizeInferenceVm } from '../../src/lib/gpu-calc/engine/index.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('Engine property invariants', () => {
  it('is monotonic in concurrency B and sequence length', () => {
    const rLow = sizeInferenceVm({ ...DEFAULT_SIZING_INPUT, concurrency: 4 }, gpuCalcDataset);
    const rHigh = sizeInferenceVm({ ...DEFAULT_SIZING_INPUT, concurrency: 32 }, gpuCalcDataset);
    assert.ok(rHigh.totalVramGib.value > rLow.totalVramGib.value);

    const rShort = sizeInferenceVm({ ...DEFAULT_SIZING_INPUT, avgInputTokens: 512 }, gpuCalcDataset);
    const rLong = sizeInferenceVm({ ...DEFAULT_SIZING_INPUT, avgInputTokens: 4096 }, gpuCalcDataset);
    assert.ok(rLong.totalVramGib.value > rShort.totalVramGib.value);
  });

  it('never emits NaN or Infinity even on extreme inputs', () => {
    const extreme = sizeInferenceVm({
      ...DEFAULT_SIZING_INPUT,
      avgInputTokens: 1_000_000,
      concurrency: 10000,
      prefixCacheHitPct: 100,
    }, gpuCalcDataset);
    assert.ok(Number.isFinite(extreme.totalVramGib.value));
    assert.ok(Number.isFinite(extreme.kvCacheGib.value));
    assert.ok(Number.isFinite(extreme.hostRamGib.value));
  });
});
