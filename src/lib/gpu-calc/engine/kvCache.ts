import { GIB } from '../constants.ts';
import type { EngineProfile, FormulaTrace, KvPrecisionId, ModelPreset, SizingInput } from '../types.ts';

export function computeKvPerTokenBytes(
  model: ModelPreset,
  kvPrecision: KvPrecisionId,
  tpSize = 1
): FormulaTrace {
  const bytesPerElem = kvPrecision === 'fp8' ? 1 : 2;

  if (model.attentionType === 'mla' && model.mla) {
    const elems = model.numLayers * (model.mla.kvLoraRank + model.mla.qkRopeHeadDim);
    const bytes = elems * bytesPerElem;
    return {
      value: bytes,
      unit: 'Bytes/token',
      formulaTex: String.raw`\text{KV}_{\text{tok}} = L \times (r_{\text{kv}} + d_{\text{rope}}) \times B_{\text{kv}}`,
      substitutedTex: String.raw`${model.numLayers} \times (${model.mla.kvLoraRank} + ${model.mla.qkRopeHeadDim}) \times ${bytesPerElem} = ${bytes.toLocaleString('en-US')}\text{ B}`,
      notes: ['Multi-Head Latent Attention (MLA) caches compressed latent + decoupled RoPE vectors rather than full K/V heads.'],
    };
  }

  const kvHeadsEffective = Math.max(model.numKvHeads, tpSize > model.numKvHeads ? tpSize : model.numKvHeads);
  const bytes = 2 * model.numLayers * kvHeadsEffective * model.headDim * bytesPerElem;

  return {
    value: bytes,
    unit: 'Bytes/token',
    formulaTex: String.raw`\text{KV}_{\text{tok}} = 2 \times L \times N_{\text{kv,eff}} \times D_{\text{head}} \times B_{\text{kv}}`,
    substitutedTex: String.raw`2 \times ${model.numLayers} \times ${kvHeadsEffective} \times ${model.headDim} \times ${bytesPerElem} = ${bytes.toLocaleString('en-US')}\text{ B}`,
    notes: [
      `Uses explicit head_dim = ${model.headDim} (not H / N_h).`,
      ...(kvHeadsEffective > model.numKvHeads ? [`TP=${tpSize} exceeds N_kv=${model.numKvHeads}, replicating KV heads across ranks.`] : []),
    ],
  };
}

export function computeKvCacheGib(
  model: ModelPreset,
  engine: EngineProfile,
  input: SizingInput,
  effectiveConcurrency: number,
  tpSize = 1
): FormulaTrace {
  const kvTok = computeKvPerTokenBytes(model, input.kvPrecision, tpSize).value;
  const prefixRatio = engine.supportsPrefixCache ? input.prefixCacheHitPct / 100 : 0;

  // Sliding-window hybrid attention (e.g., Gemma 2/3) caps local layers at windowSize
  const seqLenTotal = Math.min(input.maxContextLen, input.avgInputTokens + input.avgOutputTokens);
  let effectiveLayerScale = 1.0;
  if (model.slidingWindow && seqLenTotal > model.slidingWindow.windowSize) {
    const g = model.slidingWindow.globalLayerRatio;
    effectiveLayerScale = g + (1 - g) * (model.slidingWindow.windowSize / seqLenTotal);
  }

  if (!engine.pagedKv) {
    // Static slot allocation (llama.cpp / Ollama) reserves T_max * B upfront
    const totalTokensStatic = input.maxContextLen * effectiveConcurrency;
    const kvGib = (kvTok * effectiveLayerScale * totalTokensStatic) / GIB;
    return {
      value: kvGib,
      unit: 'GiB',
      formulaTex: String.raw`\text{VRAM}_{\text{kv}} = \frac{\text{KV}_{\text{tok}} \times T_{\text{max}} \times B \times s_{\text{sw}}}{1024^3}`,
      substitutedTex: String.raw`\frac{${kvTok} \times ${input.maxContextLen} \times ${effectiveConcurrency} \times ${effectiveLayerScale.toFixed(2)}}{1024^3} = ${kvGib.toFixed(2)}\text{ GiB}`,
      notes: ['Static KV allocation reserves the full max context window per parallel slot.'],
    };
  }

  const sharedPrefixTokens = Math.round(input.avgInputTokens * prefixRatio);
  const perSeqTokens = Math.min(
    input.maxContextLen,
    Math.round(input.avgInputTokens * (1 - prefixRatio) + input.avgOutputTokens)
  );
  const blockAlignedPerSeq = Math.ceil(perSeqTokens / engine.blockSize) * engine.blockSize;
  const blockAlignedShared = Math.ceil(sharedPrefixTokens / engine.blockSize) * engine.blockSize;
  const totalPagedTokens = Math.min(
    input.maxContextLen * effectiveConcurrency,
    blockAlignedShared + effectiveConcurrency * blockAlignedPerSeq
  );

  const kvGib = (kvTok * effectiveLayerScale * totalPagedTokens * engine.fragmentationFactor) / GIB;

  return {
    value: kvGib,
    unit: 'GiB',
    formulaTex: String.raw`\text{VRAM}_{\text{kv}} = \frac{\text{KV}_{\text{tok}} \times \left(T_{\text{shared}} + B \cdot T_{\text{unique}}\right) \times F_{\text{frag}} \times s_{\text{sw}}}{1024^3}`,
    substitutedTex: String.raw`\frac{${kvTok} \times (${blockAlignedShared} + ${effectiveConcurrency} \cdot ${blockAlignedPerSeq}) \times ${engine.fragmentationFactor} \times ${effectiveLayerScale.toFixed(2)}}{1024^3} = ${kvGib.toFixed(2)}\text{ GiB}`,
    notes: [
      `PagedAttention (${engine.blockSize}-token blocks, ${Math.round((engine.fragmentationFactor - 1) * 100)}% fragmentation).`,
      ...(prefixRatio > 0 ? [`Shared prefix (${sharedPrefixTokens} tokens) stored once across ${effectiveConcurrency} sequences.`] : []),
      ...(effectiveLayerScale < 1 ? [`Sliding-window hybrid attention scales KV by ${effectiveLayerScale.toFixed(2)}x.`] : []),
    ],
  };
}
