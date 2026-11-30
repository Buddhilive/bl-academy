import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sizeInferenceVm } from '../../src/lib/gpu-calc/engine/index.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';
import type { SizingInput } from '../../src/lib/gpu-calc/types.ts';

interface MeasuredFixture {
  id: string;
  description: string;
  input: Partial<SizingInput>;
  expected: {
    weightsGib?: number;
    kvPerTokenBytes?: number;
    kvCacheGib?: number;
    totalVramGib: number;
  };
  tolerancePct: number;
  source: string;
}

const fixtures: MeasuredFixture[] = JSON.parse(
  fs.readFileSync(path.resolve('tests/gpu-calc/fixtures/measured.json'), 'utf-8')
);

describe('Accuracy benchmark against measured fixtures (±10%)', () => {
  it('contains at least 12 benchmark fixtures', () => {
    assert.ok(fixtures.length >= 12, `Expected >= 12 fixtures, got ${fixtures.length}`);
  });

  for (const fx of fixtures) {
    it(`matches ${fx.id} within ±${fx.tolerancePct}%`, () => {
      const result = sizeInferenceVm({ ...DEFAULT_SIZING_INPUT, ...fx.input }, gpuCalcDataset);
      if (fx.expected.weightsGib !== undefined) {
        const wErr = Math.abs(result.weightsGib.value - fx.expected.weightsGib) / fx.expected.weightsGib * 100;
        assert.ok(wErr <= fx.tolerancePct, `${fx.id} weights ${result.weightsGib.value.toFixed(2)} vs ${fx.expected.weightsGib} (${wErr.toFixed(1)}%)`);
      }
      if (fx.expected.kvPerTokenBytes !== undefined) {
        assert.equal(result.kvPerTokenBytes.value, fx.expected.kvPerTokenBytes);
      }
      const totalErr = Math.abs(result.totalVramGib.value - fx.expected.totalVramGib) / fx.expected.totalVramGib * 100;
      assert.ok(
        totalErr <= fx.tolerancePct,
        `${fx.id} totalVram ${result.totalVramGib.value.toFixed(2)} vs ${fx.expected.totalVramGib} (${totalErr.toFixed(1)}%)`
      );
    });
  }
});
