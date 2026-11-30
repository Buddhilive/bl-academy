import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HTTP_URL_RE = /^https?:\/\/.+/;

describe('GPU calculator datasets', () => {
  it('loads non-empty models, gpus, quantFormats, engines, and interconnects', () => {
    assert.ok(gpuCalcDataset.models.length >= 20, 'Expected at least 20 model presets');
    assert.ok(gpuCalcDataset.gpus.length >= 15, 'Expected at least 15 GPU specs');
    assert.ok(gpuCalcDataset.quantFormats.length >= 6, 'Expected at least 6 quant formats');
    assert.ok(gpuCalcDataset.engines.length >= 5, 'Expected at least 5 engine profiles');
    assert.ok(gpuCalcDataset.interconnects.length >= 4, 'Expected at least 4 interconnects');
  });

  it('validates every ModelPreset has valid dimensions, sourceUrl, and verifiedOn', () => {
    for (const m of gpuCalcDataset.models) {
      assert.ok(m.id.length > 0);
      assert.ok(m.paramsTotalB > 0 && m.paramsActiveB > 0);
      assert.ok(m.paramsActiveB <= m.paramsTotalB, `${m.id}: active > total`);
      assert.ok(m.numLayers > 0 && m.hiddenSize > 0 && m.numAttentionHeads > 0);
      assert.ok(m.numKvHeads > 0 && m.numKvHeads <= m.numAttentionHeads, `${m.id}: kvHeads > attnHeads`);
      assert.ok(m.headDim > 0);
      assert.match(m.sourceUrl, HTTP_URL_RE, `${m.id}: invalid sourceUrl`);
      assert.match(m.verifiedOn, ISO_DATE_RE, `${m.id}: invalid verifiedOn`);
    }
  });

  it('validates every GpuSpec has dense specs, sourceUrl, and verifiedOn', () => {
    for (const g of gpuCalcDataset.gpus) {
      assert.ok(g.vramGib > 0 && g.bandwidthGbps > 0 && g.fp16Tflops > 0);
      assert.ok(g.usableVramFraction > 0.5 && g.usableVramFraction <= 1);
      assert.match(g.sourceUrl, HTTP_URL_RE, `${g.id}: invalid sourceUrl`);
      assert.match(g.verifiedOn, ISO_DATE_RE, `${g.id}: invalid verifiedOn`);
    }
  });
});
