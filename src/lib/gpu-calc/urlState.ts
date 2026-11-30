import { DEFAULT_SIZING_INPUT } from './constants.ts';
import type { EngineId, KvPrecisionId, SizingInput, WeightPrecisionId } from './types.ts';

export function encodeSizingUrlParams(input: SizingInput): string {
  const params = new URLSearchParams();
  if (input.modelId !== DEFAULT_SIZING_INPUT.modelId) params.set('m', input.modelId);
  if (input.weightPrecision !== DEFAULT_SIZING_INPUT.weightPrecision) params.set('wp', input.weightPrecision);
  if (input.kvPrecision !== DEFAULT_SIZING_INPUT.kvPrecision) params.set('kp', input.kvPrecision);
  if (input.engineId !== DEFAULT_SIZING_INPUT.engineId) params.set('eng', input.engineId);
  if (input.avgInputTokens !== DEFAULT_SIZING_INPUT.avgInputTokens) params.set('tin', String(input.avgInputTokens));
  if (input.avgOutputTokens !== DEFAULT_SIZING_INPUT.avgOutputTokens) params.set('tout', String(input.avgOutputTokens));
  if (input.maxContextLen !== DEFAULT_SIZING_INPUT.maxContextLen) params.set('tmax', String(input.maxContextLen));
  if (input.concurrency !== DEFAULT_SIZING_INPUT.concurrency) params.set('b', String(input.concurrency));
  if (input.targetRps !== null) params.set('rps', String(input.targetRps));
  if (input.prefixCacheHitPct !== DEFAULT_SIZING_INPUT.prefixCacheHitPct) params.set('pc', String(input.prefixCacheHitPct));
  if (input.gpuUtilization !== DEFAULT_SIZING_INPUT.gpuUtilization) params.set('u', String(input.gpuUtilization));
  if (input.cpuOffloadPct !== 0) params.set('off', String(input.cpuOffloadPct));
  if (input.maxTtftMs !== DEFAULT_SIZING_INPUT.maxTtftMs && input.maxTtftMs !== null) params.set('ttft', String(input.maxTtftMs));
  if (input.minTpsPerUser !== DEFAULT_SIZING_INPUT.minTpsPerUser && input.minTpsPerUser !== null) params.set('tps', String(input.minTpsPerUser));
  if (input.modelId === 'custom' && input.customModel) {
    params.set('custom', JSON.stringify(input.customModel));
  }
  return params.toString();
}

export function decodeSizingUrlParams(search: string): SizingInput {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const num = (key: string, fallback: number): number => {
    const raw = params.get(key);
    if (raw === null || raw === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const optNum = (key: string, fallback: number | null): number | null => {
    const raw = params.get(key);
    if (raw === null || raw === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  let customModel = DEFAULT_SIZING_INPUT.customModel;
  const rawCustom = params.get('custom');
  if (rawCustom) {
    try {
      const parsed = JSON.parse(rawCustom);
      if (parsed && typeof parsed === 'object') customModel = parsed;
    } catch {
      // Ignore malformed custom JSON
    }
  }

  return {
    ...DEFAULT_SIZING_INPUT,
    modelId: params.get('m') || DEFAULT_SIZING_INPUT.modelId,
    customModel,
    weightPrecision: (params.get('wp') as WeightPrecisionId) || DEFAULT_SIZING_INPUT.weightPrecision,
    kvPrecision: (params.get('kp') as KvPrecisionId) || DEFAULT_SIZING_INPUT.kvPrecision,
    engineId: (params.get('eng') as EngineId) || DEFAULT_SIZING_INPUT.engineId,
    avgInputTokens: num('tin', DEFAULT_SIZING_INPUT.avgInputTokens),
    avgOutputTokens: num('tout', DEFAULT_SIZING_INPUT.avgOutputTokens),
    maxContextLen: num('tmax', DEFAULT_SIZING_INPUT.maxContextLen),
    concurrency: num('b', DEFAULT_SIZING_INPUT.concurrency),
    targetRps: optNum('rps', DEFAULT_SIZING_INPUT.targetRps),
    prefixCacheHitPct: num('pc', DEFAULT_SIZING_INPUT.prefixCacheHitPct),
    gpuUtilization: num('u', DEFAULT_SIZING_INPUT.gpuUtilization),
    cpuOffloadPct: num('off', 0),
    maxTtftMs: optNum('ttft', DEFAULT_SIZING_INPUT.maxTtftMs),
    minTpsPerUser: optNum('tps', DEFAULT_SIZING_INPUT.minTpsPerUser),
  };
}
