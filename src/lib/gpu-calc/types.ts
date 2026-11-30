export type AttentionType = 'mha' | 'gqa' | 'mqa' | 'mla';
export type ModelFamily = 'llama' | 'qwen' | 'mistral' | 'deepseek' | 'gemma' | 'phi' | 'custom';

export type WeightPrecisionId =
  | 'fp32'
  | 'bf16'
  | 'fp8'
  | 'int4_awq'
  | 'nvfp4'
  | 'gguf_q8_0'
  | 'gguf_q5_k_m'
  | 'gguf_q4_k_m';

export type KvPrecisionId = 'bf16' | 'fp8';

export type EngineId = 'vllm' | 'sglang' | 'trtllm' | 'tgi' | 'llamacpp';

export type HardwareCapability = 'none' | 'fp8' | 'fp4';

export type InterconnectType = 'nvlink' | 'nvswitch' | 'xgmi' | 'pcie';

export type FitStatus =
  | 'optimal'
  | 'tight'
  | 'over_provisioned'
  | 'bandwidth_bound'
  | 'compute_bound'
  | 'does_not_fit';

export interface MlaConfig {
  kvLoraRank: number;
  qkRopeHeadDim: number;
}

export interface SlidingWindowConfig {
  windowSize: number;
  globalLayerRatio: number;
}

export interface MoeConfig {
  numExperts: number;
  activeExperts: number;
  denseParamShare: number;
}

export interface ModelPreset {
  id: string;
  name: string;
  family: ModelFamily;
  paramsTotalB: number;
  paramsActiveB: number;
  numLayers: number;
  hiddenSize: number;
  numAttentionHeads: number;
  numKvHeads: number;
  headDim: number;
  vocabSize: number;
  maxPositionEmbeddings: number;
  attentionType: AttentionType;
  mla?: MlaConfig;
  slidingWindow?: SlidingWindowConfig;
  moe?: MoeConfig;
  sourceUrl: string;
  verifiedOn: string;
}

export interface QuantFormat {
  id: WeightPrecisionId;
  label: string;
  bitsPerWeight: number;
  embeddingFp16Ratio: number;
  requiresCapability: HardwareCapability;
  qualityNote: string;
  sourceUrl: string;
  verifiedOn: string;
}

export interface GpuSpec {
  id: string;
  name: string;
  vendor: 'nvidia' | 'amd';
  tier: 'datacenter' | 'workstation' | 'consumer';
  vramGib: number;
  usableVramFraction: number;
  bandwidthGbps: number;
  fp16Tflops: number;
  fp8Tflops: number | null;
  fp4Tflops: number | null;
  interconnect: InterconnectType;
  interconnectBwGbps: number;
  pcieOnlyMultiGpu: boolean;
  tdpWatts: number;
  maxGpusPerVm: number;
  sourceUrl: string;
  verifiedOn: string;
}

export interface EngineProfile {
  id: EngineId;
  name: string;
  pagedKv: boolean;
  blockSize: number;
  fragmentationFactor: number;
  defaultUtilization: number;
  cudaContextGib: number;
  graphCaptureGib: number;
  ncclPerGpuGib: number;
  activationFactor: number;
  supportsPrefixCache: boolean;
  supportsCpuOffload: boolean;
  supportsFp8Kv: boolean;
  sourceUrl: string;
  verifiedOn: string;
}

export interface InterconnectSpec {
  id: InterconnectType;
  name: string;
  tpEfficiencyByCount: Record<string, number>;
  note: string;
  sourceUrl: string;
  verifiedOn: string;
}

export interface CloudInstance {
  id: string;
  provider: string;
  sku: string;
  gpuId: string;
  gpuCount: number;
  vcpus: number;
  ramGib: number;
  nvmeGb: number;
  hourlyUsd: number;
  region: string;
  url: string;
  verifiedOn: string;
}

export interface OnPremSku {
  id: string;
  name: string;
  gpuId: string;
  gpuCount: number;
  capexUsd: number;
  systemPowerKw: number;
  vcpus: number;
  ramGib: number;
  nvmeGb: number;
  sourceUrl: string;
  verifiedOn: string;
}

export interface OnPremAssumptions {
  amortizationYears: number;
  electricityUsdPerKwh: number;
  pue: number;
  monthlyColocationUsd: number;
  utilizationRate: number;
}

export interface CustomModelOverrides {
  name?: string;
  paramsTotalB?: number;
  paramsActiveB?: number;
  numLayers?: number;
  hiddenSize?: number;
  numAttentionHeads?: number;
  numKvHeads?: number;
  headDim?: number;
  vocabSize?: number;
  maxPositionEmbeddings?: number;
  attentionType?: AttentionType;
}

export interface SizingInput {
  modelId: string;
  customModel?: CustomModelOverrides;
  weightPrecision: WeightPrecisionId;
  kvPrecision: KvPrecisionId;
  engineId: EngineId;
  avgInputTokens: number;
  avgOutputTokens: number;
  maxContextLen: number;
  concurrency: number;
  targetRps: number | null;
  prefixCacheHitPct: number;
  gpuUtilization: number;
  maxBatchedTokens: number;
  cpuOffloadPct: number;
  maxTtftMs: number | null;
  minTpsPerUser: number | null;
  preferredGpuId?: string;
  onPrem?: OnPremAssumptions;
}

export interface FormulaTrace {
  value: number;
  unit: string;
  formulaTex: string;
  substitutedTex: string;
  notes: string[];
}

export interface HardwareMatch {
  gpu: GpuSpec;
  gpuCount: number;
  tpSize: number;
  totalVramGib: number;
  usableVramGib: number;
  requiredPerGpuGib: number;
  utilizationPct: number;
  fitStatus: FitStatus;
  estimatedTpsPerUser: number;
  estimatedAggregateTps: number;
  estimatedTtftMs: number;
  bottleneck: 'none' | 'memory_capacity' | 'memory_bandwidth' | 'compute_prefill' | 'interconnect';
  warnings: string[];
  cloudOptions: Array<{
    instance: CloudInstance;
    monthlyUsd: number;
    isStale: boolean;
  }>;
}

export interface WhatIfSuggestion {
  id: string;
  title: string;
  description: string;
  qualityCaveat?: string;
  patch: Partial<SizingInput>;
  beforeVramGib: number;
  afterVramGib: number;
  beforeMinGpuName: string;
  afterMinGpuName: string;
  monthlySavingsUsd: number;
}

export interface OnPremTcoResult {
  sku: OnPremSku;
  monthlyCapexUsd: number;
  monthlyPowerUsd: number;
  monthlyColocationUsd: number;
  effectiveMonthlyUsd: number;
  cloudCompareMonthlyUsd: number | null;
  breakEvenMonths: number | null;
}

export interface SizingResult {
  model: ModelPreset;
  engine: EngineProfile;
  quant: QuantFormat;
  effectiveConcurrency: number;
  weightsGib: FormulaTrace;
  kvPerTokenBytes: FormulaTrace;
  kvCacheGib: FormulaTrace;
  overheadGib: FormulaTrace;
  totalVramGib: FormulaTrace;
  availableKvPoolOnTargetGib: number | null;
  maxFullContextSeqs: number | null;
  recommendedTp: number;
  tpHeadReplicationFactor: number;
  hostRamGib: FormulaTrace;
  hostVcpus: FormulaTrace;
  hostNvmeGb: FormulaTrace;
  interconnectRecommendation: string;
  warnings: string[];
  hardwareMatches: HardwareMatch[];
  bestMatch: HardwareMatch | null;
  whatIfSuggestions: WhatIfSuggestion[];
  onPremTco: OnPremTcoResult[];
  computeTimeMs: number;
}

export interface HelpEntry {
  key: string;
  title: string;
  what: string;
  effect: string;
  typical: string;
  formulaRef: string;
}

export interface GpuCalcDataset {
  models: ModelPreset[];
  gpus: GpuSpec[];
  quantFormats: QuantFormat[];
  engines: EngineProfile[];
  interconnects: InterconnectSpec[];
  cloudInstances: CloudInstance[];
  onPremSkus: OnPremSku[];
}

export interface ValidationIssue {
  field: string;
  message: string;
}
