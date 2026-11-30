import React from 'react';
import type { AttentionType, CustomModelOverrides, ModelPreset, SizingInput } from '../../../lib/gpu-calc/types.ts';
import Field from './Field.tsx';

interface ModelSectionProps {
  input: SizingInput;
  models: ModelPreset[];
  activeModel: ModelPreset;
  onChange: (patch: Partial<SizingInput>) => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[#78716C]/50 bg-[#121212] px-3 py-2 text-sm text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]';

export default function ModelSection({ input, models, activeModel, onChange }: ModelSectionProps) {
  const isCustom = input.modelId === 'custom';

  const updateCustom = (patch: Partial<CustomModelOverrides>) => {
    onChange({
      customModel: {
        ...input.customModel,
        ...patch,
      },
    });
  };

  return (
    <fieldset className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-4 space-y-4">
      <legend className="px-2 text-xs font-mono uppercase tracking-wider text-[#E07A5F]">
        1. Model Architecture
      </legend>

      <Field
        fieldKey="modelId"
        label="Model Preset"
        htmlFor="gpu-calc-model-id"
        hint={`${activeModel.paramsTotalB}B total (${activeModel.paramsActiveB}B active), ${activeModel.numLayers}L, ${activeModel.numKvHeads} KV heads, head_dim ${activeModel.headDim}, ${activeModel.attentionType.toUpperCase()}`}
      >
        <select
          id="gpu-calc-model-id"
          value={input.modelId}
          onChange={(e) => onChange({ modelId: e.target.value })}
          className={INPUT_CLASS}
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>

      {isCustom && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#78716C]/30">
          <Field fieldKey="customName" label="Model Identifier" htmlFor="custom-name">
            <input
              id="custom-name"
              type="text"
              value={input.customModel?.name ?? 'org/custom-llm'}
              onChange={(e) => updateCustom({ name: e.target.value })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="attentionType" label="Attention Type" htmlFor="custom-attn">
            <select
              id="custom-attn"
              value={input.customModel?.attentionType ?? 'gqa'}
              onChange={(e) => updateCustom({ attentionType: e.target.value as AttentionType })}
              className={INPUT_CLASS}
            >
              <option value="gqa">GQA (Grouped-Query)</option>
              <option value="mha">MHA (Multi-Head)</option>
              <option value="mqa">MQA (Multi-Query)</option>
            </select>
          </Field>

          <Field fieldKey="paramsTotalB" label="Total Params (B)" htmlFor="custom-ptotal">
            <input
              id="custom-ptotal"
              type="number"
              min={0.1}
              max={2000}
              step={0.1}
              value={input.customModel?.paramsTotalB ?? activeModel.paramsTotalB}
              onChange={(e) => updateCustom({ paramsTotalB: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="paramsActiveB" label="Active Params (B)" htmlFor="custom-pactive">
            <input
              id="custom-pactive"
              type="number"
              min={0.1}
              max={2000}
              step={0.1}
              value={input.customModel?.paramsActiveB ?? activeModel.paramsActiveB}
              onChange={(e) => updateCustom({ paramsActiveB: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="numLayers" label="Hidden Layers (L)" htmlFor="custom-layers">
            <input
              id="custom-layers"
              type="number"
              min={1}
              max={256}
              value={input.customModel?.numLayers ?? activeModel.numLayers}
              onChange={(e) => updateCustom({ numLayers: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="hiddenSize" label="Hidden Size (H)" htmlFor="custom-hidden">
            <input
              id="custom-hidden"
              type="number"
              min={64}
              max={32768}
              step={64}
              value={input.customModel?.hiddenSize ?? activeModel.hiddenSize}
              onChange={(e) => updateCustom({ hiddenSize: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="numAttentionHeads" label="Attention Heads (N_h)" htmlFor="custom-nh">
            <input
              id="custom-nh"
              type="number"
              min={1}
              max={256}
              value={input.customModel?.numAttentionHeads ?? activeModel.numAttentionHeads}
              onChange={(e) => updateCustom({ numAttentionHeads: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="numKvHeads" label="KV Heads (N_kv)" htmlFor="custom-nkv">
            <input
              id="custom-nkv"
              type="number"
              min={1}
              max={256}
              value={input.customModel?.numKvHeads ?? activeModel.numKvHeads}
              onChange={(e) => updateCustom({ numKvHeads: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="headDim" label="Head Dim (D_head)" htmlFor="custom-dhead">
            <input
              id="custom-dhead"
              type="number"
              min={16}
              max={512}
              step={16}
              value={input.customModel?.headDim ?? activeModel.headDim}
              onChange={(e) => updateCustom({ headDim: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>

          <Field fieldKey="vocabSize" label="Vocab Size (V)" htmlFor="custom-vocab">
            <input
              id="custom-vocab"
              type="number"
              min={1000}
              max={500000}
              value={input.customModel?.vocabSize ?? activeModel.vocabSize}
              onChange={(e) => updateCustom({ vocabSize: Number(e.target.value) })}
              className={INPUT_CLASS}
            />
          </Field>
        </div>
      )}
    </fieldset>
  );
}
