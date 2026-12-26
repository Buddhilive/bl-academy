# Sizing Engine Contract & URL State Map

**Feature**: `021-gpu-vm-sizing` | **Date**: 2026-11-29

## Engine Function Signature

```ts
export function sizeInferenceVm(input: SizingInput, data: GpuCalcDataset): SizingResult
```

- Pure, synchronous, deterministic, zero DOM/React/Node-only imports.
- Target execution time: `< 50 ms` p95 (typical `< 2 ms`).
- Every calculated numeric output includes a `FormulaTrace`:
  - `value`: number
  - `unit`: string
  - `formulaTex`: string (symbolic KaTeX)
  - `substitutedTex`: string (concrete numbers)
  - `notes`: string[]

## URL Query Parameter Map (`urlState.ts`)

| Key | Field | Type / Example |
|---|---|---|
| `m` | `modelId` | `llama-3.1-8b` |
| `wp` | `weightPrecision` | `bf16` |
| `kp` | `kvPrecision` | `bf16` |
| `eng` | `engineId` | `vllm` |
| `tin` | `avgInputTokens` | `1024` |
| `tout` | `avgOutputTokens` | `512` |
| `tmax` | `maxContextLen` | `8192` |
| `b` | `concurrency` | `16` |
| `rps` | `targetRps` | `""` or number |
| `pc` | `prefixCacheHitPct` | `20` |
| `u` | `gpuUtilization` | `0.90` |
| `ttft` | `maxTtftMs` | `1000` |
| `tps` | `minTpsPerUser` | `20` |
| `off` | `cpuOffloadLayersPct` | `0` |
| `custom` | JSON-encoded custom model overrides (only when `modelId === "custom"`) | optional |
