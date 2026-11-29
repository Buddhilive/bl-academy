import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeKvPerTokenBytes, computeKvCacheGib } from '../../src/lib/gpu-calc/engine/kvCache.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('KV cache calculations', () => {
  const llama8b = gpuCalcDataset.models.find((m) => m.id === 'llama-3.1-8b')!;
  const deepseekV3 = gpuCalcDataset.models.find((m) => m.id === 'deepseek-v3')!;
  const gemma2_9b = gpuCalcDataset.models.find((m) => m.id === 'gemma-2-9b')!;
  const vllm = gpuCalcDataset.engines.find((e) => e.id === 'vllm')!;
  const llamacpp = gpuCalcDataset.engines.find((e) => e.id === 'llamacpp')!;

  it('computes exact GQA KV per token for Llama 3.1 8B (131,072 bytes at BF16)', () => {
    const res = computeKvPerTokenBytes(llama8b, 'bf16', 1);
    assert.equal(res.value, 131072);
  });

  it('computes exact MLA KV per token for DeepSeek-V3 (70,272 bytes at BF16)', () => {
    const res = computeKvPerTokenBytes(deepseekV3, 'bf16', 1);
    assert.equal(res.value, 70272);
  });

  it('caps sliding-window local layers in Gemma 2 9B', () => {
    const kvNoPrefix = computeKvCacheGib(gemma2_9b, vllm, {
      ...DEFAULT_SIZING_INPUT,
      modelId: 'gemma-2-9b',
      avgInputTokens: 6144,
      avgOutputTokens: 2048,
      maxContextLen: 8192,
      concurrency: 8,
      prefixCacheHitPct: 0,
    }, 8, 1);
    // Half of layers cap at 4096 instead of 8192, so < un-capped 8192*8*344064/GiB (~21.0 GiB)
    assert.ok(kvNoPrefix.value < 18.0 && kvNoPrefix.value > 13.0, `Got ${kvNoPrefix.value}`);
  });

  it('stores shared prefix once rather than per sequence', () => {
    const base = computeKvCacheGib(llama8b, vllm, {
      ...DEFAULT_SIZING_INPUT,
      avgInputTokens: 2000,
      avgOutputTokens: 500,
      concurrency: 16,
      prefixCacheHitPct: 0,
    }, 16, 1);
    const cached = computeKvCacheGib(llama8b, vllm, {
      ...DEFAULT_SIZING_INPUT,
      avgInputTokens: 2000,
      avgOutputTokens: 500,
      concurrency: 16,
      prefixCacheHitPct: 50,
    }, 16, 1);
    assert.ok(cached.value < base.value * 0.7, `Expected significant prefix savings: ${cached.value} vs ${base.value}`);
  });

  it('reserves full T_max * B for static llama.cpp allocation', () => {
    const paged = computeKvCacheGib(llama8b, vllm, {
      ...DEFAULT_SIZING_INPUT,
      avgInputTokens: 500,
      avgOutputTokens: 200,
      maxContextLen: 8192,
      concurrency: 4,
      prefixCacheHitPct: 0,
    }, 1);
    const staticAlloc = computeKvCacheGib(llama8b, llamacpp, {
      ...DEFAULT_SIZING_INPUT,
      avgInputTokens: 500,
      avgOutputTokens: 200,
      maxContextLen: 8192,
      concurrency: 4,
      prefixCacheHitPct: 0,
    }, 1);
    assert.ok(staticAlloc.value > paged.value * 5, `Expected static alloc >> paged: ${staticAlloc.value} vs ${paged.value}`);
  });
});
