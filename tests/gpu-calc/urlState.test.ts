import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decodeSizingUrlParams, encodeSizingUrlParams } from '../../src/lib/gpu-calc/urlState.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('URL state roundtrip', () => {
  it('encodes and decodes modified sizing inputs cleanly', () => {
    const modified = {
      ...DEFAULT_SIZING_INPUT,
      modelId: 'llama-3.1-70b',
      weightPrecision: 'fp8' as const,
      kvPrecision: 'fp8' as const,
      concurrency: 32,
      prefixCacheHitPct: 40,
    };
    const qs = encodeSizingUrlParams(modified);
    const decoded = decodeSizingUrlParams(qs);
    assert.equal(decoded.modelId, 'llama-3.1-70b');
    assert.equal(decoded.weightPrecision, 'fp8');
    assert.equal(decoded.kvPrecision, 'fp8');
    assert.equal(decoded.concurrency, 32);
    assert.equal(decoded.prefixCacheHitPct, 40);
  });

  it('falls back gracefully on malformed custom JSON', () => {
    const decoded = decodeSizingUrlParams('?m=custom&custom=%7Bbad');
    assert.equal(decoded.modelId, 'custom');
    assert.equal(decoded.concurrency, DEFAULT_SIZING_INPUT.concurrency);
  });
});
