import { DEFAULT_SIZING_INPUT } from './constants.ts';
import { getLatestVerifiedDate, gpuCalcDataset } from './data.ts';
import { sizeInferenceVm } from './engine/index.ts';
import type { WeightPrecisionId } from './types.ts';

export interface PrecomputedRow {
  modelId: string;
  modelName: string;
  precisionLabel: string;
  weightsGib: string;
  kvPerTokenKib: string;
  totalVramGib: string;
  recommendedGpu: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export function buildPrecomputedTable(): PrecomputedRow[] {
  const targets: Array<{ modelId: string; wp: WeightPrecisionId; label: string; b: number }> = [
    { modelId: 'llama-3.1-8b', wp: 'bf16', label: 'BF16', b: 16 },
    { modelId: 'llama-3.1-8b', wp: 'int4_awq', label: 'INT4 AWQ', b: 16 },
    { modelId: 'qwen-2.5-32b', wp: 'bf16', label: 'BF16', b: 8 },
    { modelId: 'qwen-2.5-32b', wp: 'fp8', label: 'FP8', b: 16 },
    { modelId: 'llama-3.1-70b', wp: 'bf16', label: 'BF16', b: 16 },
    { modelId: 'llama-3.1-70b', wp: 'fp8', label: 'FP8', b: 16 },
    { modelId: 'llama-3.1-70b', wp: 'int4_awq', label: 'INT4 AWQ', b: 8 },
    { modelId: 'mixtral-8x7b', wp: 'bf16', label: 'BF16', b: 16 },
    { modelId: 'deepseek-v3', wp: 'fp8', label: 'FP8 (MLA)', b: 16 },
    { modelId: 'llama-3.1-405b', wp: 'fp8', label: 'FP8', b: 8 },
  ];

  return targets.map((t) => {
    const res = sizeInferenceVm(
      {
        ...DEFAULT_SIZING_INPUT,
        modelId: t.modelId,
        weightPrecision: t.wp,
        kvPrecision: t.wp === 'fp8' ? 'fp8' : 'bf16',
        concurrency: t.b,
      },
      gpuCalcDataset
    );
    return {
      modelId: t.modelId,
      modelName: res.model.name,
      precisionLabel: `${t.label} (B=${t.b})`,
      weightsGib: res.weightsGib.value.toFixed(1),
      kvPerTokenKib: (res.kvPerTokenBytes.value / 1024).toFixed(1),
      totalVramGib: res.totalVramGib.value.toFixed(1),
      recommendedGpu: res.bestMatch
        ? `${res.bestMatch.gpuCount}x ${res.bestMatch.gpu.name}`
        : 'Multi-node (>8 GPUs)',
    };
  });
}

export function buildFaqItems(): FaqItem[] {
  const llama70Bf16 = sizeInferenceVm(
    { ...DEFAULT_SIZING_INPUT, modelId: 'llama-3.1-70b', weightPrecision: 'bf16', concurrency: 8 },
    gpuCalcDataset
  );
  const llama70Fp8 = sizeInferenceVm(
    { ...DEFAULT_SIZING_INPUT, modelId: 'llama-3.1-70b', weightPrecision: 'fp8', kvPrecision: 'fp8', concurrency: 8 },
    gpuCalcDataset
  );
  const deepseek = sizeInferenceVm(
    { ...DEFAULT_SIZING_INPUT, modelId: 'deepseek-v3', weightPrecision: 'fp8', kvPrecision: 'bf16', concurrency: 16 },
    gpuCalcDataset
  );

  return [
    {
      question: 'How much VRAM does Llama 3.1 70B need for inference?',
      answer: `In BF16 with 8 concurrent 2k-token sequences on vLLM, Llama 3.1 70B requires ${llama70Bf16.weightsGib.value.toFixed(1)} GiB for model weights alone and ${llama70Bf16.totalVramGib.value.toFixed(1)} GiB total VRAM including KV cache, runtime overhead, and utilization headroom (${llama70Bf16.bestMatch ? `${llama70Bf16.bestMatch.gpuCount}x ${llama70Bf16.bestMatch.gpu.name}` : '4x 80 GB GPUs'}). Quantizing both weights and KV cache to FP8 drops total VRAM to ${llama70Fp8.totalVramGib.value.toFixed(1)} GiB.`,
    },
    {
      question: 'What does --gpu-memory-utilization actually control in vLLM?',
      answer: 'In vLLM and SGLang, --gpu-memory-utilization (default 0.90) caps the entire PyTorch allocation pool: model weights, startup activation peak, CUDA graph buffers, and the PagedAttention KV cache pool. Driver CUDA context and NCCL communication buffers sit outside this cap.',
    },
    {
      question: 'Why does the KV cache formula use explicit head_dim instead of hidden_size / num_heads?',
      answer: 'Several modern architectures decouple head_dim from H / N_h. For example, Gemma 2 9B has hidden_size = 3584 and 16 attention heads (which would imply 224), but explicitly sets head_dim = 256. Using H / N_h underestimates KV cache memory by 12.5% on those models.',
    },
    {
      question: 'How does DeepSeek-V3 Multi-Head Latent Attention (MLA) reduce KV cache size?',
      answer: `MLA caches a compressed low-rank latent vector (kv_lora_rank = 512) and a decoupled RoPE key vector (qk_rope_head_dim = 64) instead of full K and V heads. Across 61 layers in BF16, DeepSeek-V3 stores ${(deepseek.kvPerTokenBytes.value / 1024).toFixed(1)} KiB per token, which is over 4x smaller than Llama 3.1 70B despite having 671B total parameters.`,
    },
    {
      question: 'How does prefix caching affect VRAM and Time to First Token (TTFT)?',
      answer: 'With automatic prefix caching enabled in vLLM or SGLang, shared prompt prefixes (system prompts or RAG context) are stored once in physical KV blocks rather than duplicated per concurrent request, and their prefill compute is skipped, lowering TTFT proportionally to the cache hit rate.',
    },
    {
      question: 'When should I choose NVLink / NVSwitch over PCIe for multi-GPU inference?',
      answer: 'Use NVLink, NVSwitch, or AMD xGMI whenever Tensor Parallelism (TP) is 2 or higher on models above 30B parameters. Every transformer layer performs two All-Reduce synchronizations per token; over PCIe Gen4/Gen5, communication overhead can cut decode throughput by 22% to 55%.',
    },
    {
      question: 'Why are A100 GPUs slower than H100 or L40S when running FP8 models?',
      answer: 'NVIDIA Ampere (A100) lacks native FP8 Tensor Cores. Running FP8 or weight-only quantized checkpoints on A100 still saves VRAM and memory bandwidth, but matrix multiplications execute on FP16 Tensor Cores without the 2x FP8 compute speedup available on Hopper, Ada Lovelace, or Blackwell.',
    },
    {
      question: 'When does on-premises GPU hardware beat cloud on-demand pricing?',
      answer: 'For steady 24/7 inference workloads above 60% utilization, an amortized 3-year on-prem 8x H100 node or 2x L40S server typically breaks even against hyperscaler on-demand pricing in 5 to 12 months, depending on local electricity ($/kWh), facility PUE, and colocation fees.',
    },
  ];
}

export function buildToolJsonLd(canonicalUrl: string) {
  const latestDate = getLatestVerifiedDate();
  const faqs = buildFaqItems();

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: 'AI Inference GPU & VM Sizing Calculator',
        url: canonicalUrl,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any (Web Browser)',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        description:
          'Interactive client-side capacity planner for LLM inference VRAM, GQA/MLA KV cache, Tensor Parallelism, decode TPS, TTFT, cloud GPU pricing, and on-prem TCO.',
        dateModified: latestDate,
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.buddhilive.com/' },
          { '@type': 'ListItem', position: 2, name: 'Tools', item: 'https://academy.buddhilive.com/tools/' },
          { '@type': 'ListItem', position: 3, name: 'GPU Calculator', item: canonicalUrl },
        ],
      },
      {
        '@type': 'HowTo',
        name: 'How to size a GPU Virtual Machine for LLM inference',
        step: [
          { '@type': 'HowToStep', name: 'Select model architecture', text: 'Choose a preset open-weights model or enter custom layer, head, and parameter counts.' },
          { '@type': 'HowToStep', name: 'Set weight and KV precision', text: 'Pick BF16, FP8, INT4 AWQ, or GGUF quantization for weights and BF16 or FP8 for KV cache.' },
          { '@type': 'HowToStep', name: 'Define traffic and context', text: 'Enter average prompt tokens, output length, max context window, concurrency, and prefix cache hit rate.' },
          { '@type': 'HowToStep', name: 'Match GPUs and export launch flags', text: 'Review VRAM breakdown, ranked cloud/on-prem SKUs, and copy the generated vLLM, SGLang, or llama.cpp command.' },
        ],
      },
    ],
  };
}
