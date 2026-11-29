# Data Model: GPU / VM Sizing Calculator

**Feature**: `021-gpu-vm-sizing` | **Date**: 2026-11-29

## Core Entities

### 1. `ModelPreset` (`src/data/gpu-calc/models.json`)
- `id`: string (slug)
- `name`: string
- `family`: `"llama" | "qwen" | "mistral" | "deepseek" | "gemma" | "phi" | "custom"`
- `paramsTotalB`: number (`P_total` in billions)
- `paramsActiveB`: number (`P_active` in billions; equals `paramsTotalB` for dense models)
- `numLayers`: number (`L`)
- `hiddenSize`: number (`H`)
- `numAttentionHeads`: number (`N_h`)
- `numKvHeads`: number (`N_kv`)
- `headDim`: number (`D_head`, explicit)
- `vocabSize`: number (`V`)
- `maxPositionEmbeddings`: number (`T_model_max`)
- `attentionType`: `"mha" | "gqa" | "mqa" | "mla"`
- `mla`: optional `{ kvLoraRank: number; qkRopeHeadDim: number }`
- `slidingWindow`: optional `{ windowSize: number; globalLayerRatio: number }`
- `moe`: optional `{ numExperts: number; activeExperts: number; denseParamShare: number }`
- `sourceUrl`: string
- `verifiedOn`: YYYY-MM-DD

### 2. `QuantFormat` (`src/data/gpu-calc/quant-formats.json`)
- `id`: `"fp32" | "bf16" | "fp8" | "int4_awq" | "nvfp4" | "gguf_q8_0" | "gguf_q5_k_m" | "gguf_q4_k_m"`
- `label`: string
- `bitsPerWeight`: number (effective bpw including group scales)
- `embeddingFp16Ratio`: number (fraction of params kept in FP16, e.g. `embed_tokens` + `lm_head`)
- `requiresCapability`: `"none" | "fp8" | "fp4"`
- `qualityNote`: string

### 3. `GpuSpec` (`src/data/gpu-calc/gpus.json`)
- `id`: string
- `name`: string
- `vendor`: `"nvidia" | "amd"`
- `tier`: `"datacenter" | "workstation" | "consumer"`
- `vramGib`: number
- `usableVramFraction`: number (e.g. `0.95`)
- `bandwidthGbps`: number
- `fp16Tflops`: number (dense)
- `fp8Tflops`: number | null (dense, null if unsupported)
- `fp4Tflops`: number | null (dense, null if unsupported)
- `interconnect`: `"nvlink" | "nvswitch" | "xgmi" | "pcie"`
- `interconnectBwGbps`: number
- `pcieOnlyMultiGpu`: boolean
- `tdpWatts`: number
- `maxGpusPerVm`: number
- `sourceUrl`: string
- `verifiedOn`: YYYY-MM-DD

### 4. `EngineProfile` (`src/data/gpu-calc/engines.json`)
- `id`: `"vllm" | "sglang" | "trtllm" | "tgi" | "llamacpp"`
- `name`: string
- `pagedKv`: boolean
- `blockSize`: number
- `fragmentationFactor`: number
- `defaultUtilization`: number
- `cudaContextGib`: number
- `graphCaptureGib`: number
- `ncclPerGpuGib`: number
- `activationFactor`: number
- `supportsPrefixCache`: boolean
- `supportsCpuOffload`: boolean
- `supportsFp8Kv`: boolean

### 5. `CloudInstance` & `OnPremSku`
- `CloudInstance`: `id`, `provider`, `sku`, `gpuId`, `gpuCount`, `vcpus`, `ramGib`, `nvmeGb`, `hourlyUsd`, `region`, `url`, `verifiedOn`.
- `OnPremSku`: `id`, `name`, `gpuId`, `gpuCount`, `capexUsd`, `systemPowerKw`, `vcpus`, `ramGib`, `nvmeGb`, `sourceUrl`, `verifiedOn`.
