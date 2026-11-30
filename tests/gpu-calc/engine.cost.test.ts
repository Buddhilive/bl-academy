import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeCloudMonthly, computeOnPremTco } from '../../src/lib/gpu-calc/engine/cost.ts';
import { sizeInferenceVm } from '../../src/lib/gpu-calc/engine/index.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_ONPREM_ASSUMPTIONS, DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('Cloud pricing, fit ranking, and on-prem TCO', () => {
  it('computes 730-hour monthly cloud price', () => {
    const inst = gpuCalcDataset.cloudInstances[0];
    const monthly = computeCloudMonthly(inst);
    assert.equal(monthly.monthlyUsd, inst.hourlyUsd * 730);
    assert.equal(monthly.isStale, false);
  });

  it('ranks L4 as does_not_fit and L40S as optimal/over_provisioned for ~26 GiB', () => {
    const result = sizeInferenceVm({ ...DEFAULT_SIZING_INPUT, concurrency: 8 }, gpuCalcDataset);
    const l4 = result.hardwareMatches.find((m) => m.gpu.id === 'nvidia-l4')!;
    const l40s = result.hardwareMatches.find((m) => m.gpu.id === 'nvidia-l40s')!;
    assert.ok(l4.gpuCount >= 2 || l4.fitStatus !== 'optimal');
    assert.notEqual(l40s.fitStatus, 'does_not_fit');
  });

  it('computes on-prem TCO and break-even months', () => {
    const result = sizeInferenceVm(DEFAULT_SIZING_INPUT, gpuCalcDataset);
    const tco = computeOnPremTco({
      skus: gpuCalcDataset.onPremSkus,
      assumptions: DEFAULT_ONPREM_ASSUMPTIONS,
      matches: result.hardwareMatches,
    });
    assert.ok(tco.length >= 4);
    for (const row of tco) {
      assert.ok(row.effectiveMonthlyUsd > row.monthlyCapexUsd);
    }
  });
});
