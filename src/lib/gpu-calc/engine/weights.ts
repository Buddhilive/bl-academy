import { GIB } from '../constants.ts';
import type { FormulaTrace, ModelPreset, QuantFormat } from '../types.ts';

export function computeWeightsGib(
  model: ModelPreset,
  quant: QuantFormat,
  cpuOffloadPct = 0
): FormulaTrace {
  // When a quantized format keeps embed_tokens + lm_head in FP16, derive exact share from V * H if larger than baseline ratio
  const archEmbedRatio = Math.min(0.18, (2 * model.vocabSize * model.hiddenSize) / (model.paramsTotalB * 1e9));
  const fp16Ratio = quant.embeddingFp16Ratio > 0 ? Math.max(quant.embeddingFp16Ratio, archEmbedRatio) : 0;
  const effectiveBpw =
    quant.bitsPerWeight * (1 - fp16Ratio) + 16 * fp16Ratio;
  const fullWeightsGib = (model.paramsTotalB * 1e9 * (effectiveBpw / 8)) / GIB;
  const gpuShare = Math.max(0, Math.min(1, 1 - cpuOffloadPct / 100));
  const gpuWeightsGib = fullWeightsGib * gpuShare;

  return {
    value: gpuWeightsGib,
    unit: 'GiB',
    formulaTex: String.raw`\text{VRAM}_{\text{weights}} = \frac{P_{\text{total}} \times 10^9 \times (B_{\text{eff}}/8)}{1024^3} \times (1 - R_{\text{offload}})`,
    substitutedTex: String.raw`\frac{${model.paramsTotalB} \times 10^9 \times (${effectiveBpw.toFixed(2)}/8)}{1024^3} \times ${gpuShare.toFixed(2)} = ${gpuWeightsGib.toFixed(2)}\text{ GiB}`,
    notes: [
      `Effective ${effectiveBpw.toFixed(2)} bits/weight (${quant.label}, including ${Math.round(fp16Ratio * 100)}% FP16 embeddings/head).`,
      ...(model.moe ? [`MoE model: all ${model.paramsTotalB}B parameters must reside in memory even though ${model.paramsActiveB}B are active per token.`] : []),
      ...(cpuOffloadPct > 0 ? [`${cpuOffloadPct}% of layers offloaded to host System RAM.`] : []),
    ],
  };
}
