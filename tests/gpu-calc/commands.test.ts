import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateLaunchCommand } from '../../src/lib/gpu-calc/commands.ts';
import { sizeInferenceVm } from '../../src/lib/gpu-calc/engine/index.ts';
import { gpuCalcDataset } from '../../src/lib/gpu-calc/data.ts';
import { DEFAULT_SIZING_INPUT } from '../../src/lib/gpu-calc/constants.ts';

describe('Launch command generation', () => {
  it('generates vllm serve command with TP, max-model-len, utilization, and fp8 kv', () => {
    const input = {
      ...DEFAULT_SIZING_INPUT,
      modelId: 'llama-3.1-70b',
      kvPrecision: 'fp8' as const,
      maxContextLen: 8192,
      gpuUtilization: 0.9,
    };
    const result = sizeInferenceVm(input, gpuCalcDataset);
    const cmd = generateLaunchCommand(input, result);
    assert.ok(cmd.includes('vllm serve llama-3.1-70b'));
    assert.ok(cmd.includes('--max-model-len 8192'));
    assert.ok(cmd.includes('--gpu-memory-utilization 0.90'));
    assert.ok(cmd.includes('--kv-cache-dtype fp8'));
  });

  it('generates llama-server command for llamacpp engine', () => {
    const input = { ...DEFAULT_SIZING_INPUT, engineId: 'llamacpp' as const };
    const result = sizeInferenceVm(input, gpuCalcDataset);
    const cmd = generateLaunchCommand(input, result);
    assert.ok(cmd.includes('llama-server'));
    assert.ok(cmd.includes('--n-gpu-layers'));
  });
});
