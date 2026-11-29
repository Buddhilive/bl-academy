import models from '../../data/gpu-calc/models.json' with { type: 'json' };
import gpus from '../../data/gpu-calc/gpus.json' with { type: 'json' };
import quantFormats from '../../data/gpu-calc/quant-formats.json' with { type: 'json' };
import engines from '../../data/gpu-calc/engines.json' with { type: 'json' };
import interconnects from '../../data/gpu-calc/interconnects.json' with { type: 'json' };
import cloudInstances from '../../data/gpu-calc/cloud-instances.json' with { type: 'json' };
import onPremSkus from '../../data/gpu-calc/onprem.json' with { type: 'json' };
import type {
  CloudInstance,
  EngineProfile,
  GpuCalcDataset,
  GpuSpec,
  InterconnectSpec,
  ModelPreset,
  OnPremSku,
  QuantFormat,
} from './types.ts';

export const gpuCalcDataset: GpuCalcDataset = {
  models: models as ModelPreset[],
  gpus: gpus as GpuSpec[],
  quantFormats: quantFormats as QuantFormat[],
  engines: engines as EngineProfile[],
  interconnects: interconnects as InterconnectSpec[],
  cloudInstances: cloudInstances as CloudInstance[],
  onPremSkus: onPremSkus as OnPremSku[],
};

export function getLatestVerifiedDate(dataset: GpuCalcDataset = gpuCalcDataset): string {
  const dates = [
    ...dataset.models.map((m) => m.verifiedOn),
    ...dataset.gpus.map((g) => g.verifiedOn),
    ...dataset.cloudInstances.map((c) => c.verifiedOn),
    ...dataset.onPremSkus.map((o) => o.verifiedOn),
  ].filter(Boolean);
  return dates.sort().at(-1) ?? '2026-11-29';
}
