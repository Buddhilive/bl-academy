import { sanitizeModelId } from './validate.ts';
import type { SizingInput, SizingResult } from './types.ts';

export function generateLaunchCommand(input: SizingInput, result: SizingResult): string {
  const modelSlug = sanitizeModelId(result.model.id === 'custom' ? result.model.name : result.model.id);
  const tp = result.bestMatch?.tpSize ?? result.recommendedTp;

  switch (input.engineId) {
    case 'vllm': {
      const flags = [
        `vllm serve ${modelSlug}`,
        `--tensor-parallel-size ${tp}`,
        `--max-model-len ${input.maxContextLen}`,
        `--gpu-memory-utilization ${input.gpuUtilization.toFixed(2)}`,
        `--max-num-batched-tokens ${input.maxBatchedTokens}`,
      ];
      if (input.weightPrecision === 'fp8') flags.push('--quantization fp8');
      if (input.weightPrecision === 'int4_awq') flags.push('--quantization awq');
      if (input.kvPrecision === 'fp8') flags.push('--kv-cache-dtype fp8');
      if (input.prefixCacheHitPct > 0) flags.push('--enable-prefix-caching');
      return flags.join(' \\\n  ');
    }
    case 'sglang': {
      const flags = [
        `python3 -m sglang.launch_server`,
        `--model-path ${modelSlug}`,
        `--tp ${tp}`,
        `--context-length ${input.maxContextLen}`,
        `--mem-fraction-static ${input.gpuUtilization.toFixed(2)}`,
      ];
      if (input.kvPrecision === 'fp8') flags.push('--kv-cache-dtype fp8_e4m3');
      return flags.join(' \\\n  ');
    }
    case 'trtllm': {
      const flags = [
        `trtllm-serve ${modelSlug}`,
        `--tp_size ${tp}`,
        `--max_seq_len ${input.maxContextLen}`,
        `--kv_cache_free_gpu_memory_fraction ${input.gpuUtilization.toFixed(2)}`,
      ];
      if (input.kvPrecision === 'fp8') flags.push('--kv_cache_dtype fp8');
      return flags.join(' \\\n  ');
    }
    case 'tgi': {
      const flags = [
        `text-generation-launcher`,
        `--model-id ${modelSlug}`,
        `--num-shard ${tp}`,
        `--max-total-tokens ${input.maxContextLen}`,
        `--max-batch-prefill-tokens ${input.maxBatchedTokens}`,
      ];
      if (input.weightPrecision === 'fp8') flags.push('--quantize fp8');
      return flags.join(' \\\n  ');
    }
    case 'llamacpp': {
      const gpuLayers = Math.round((1 - input.cpuOffloadPct / 100) * result.model.numLayers);
      return [
        `llama-server`,
        `-m ${modelSlug}.gguf`,
        `--ctx-size ${input.maxContextLen}`,
        `--parallel ${result.effectiveConcurrency}`,
        `--n-gpu-layers ${gpuLayers}`,
        ...(input.kvPrecision === 'fp8' ? ['--cache-type-k q8_0 --cache-type-v q8_0'] : []),
      ].join(' \\\n  ');
    }
  }
}
