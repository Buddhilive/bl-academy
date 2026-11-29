import { HOURS_PER_MONTH, STALE_DATA_DAYS } from '../constants.ts';
import type {
  CloudInstance,
  HardwareMatch,
  OnPremAssumptions,
  OnPremSku,
  OnPremTcoResult,
} from '../types.ts';

export function isPriceStale(verifiedOn: string): boolean {
  const ageDays = (Date.now() - Date.parse(verifiedOn)) / (1000 * 60 * 60 * 24);
  return Number.isFinite(ageDays) && ageDays > STALE_DATA_DAYS;
}

export function computeCloudMonthly(instance: CloudInstance) {
  return {
    instance,
    monthlyUsd: instance.hourlyUsd * HOURS_PER_MONTH,
    isStale: isPriceStale(instance.verifiedOn),
  };
}

export function computeOnPremTco(params: {
  skus: OnPremSku[];
  assumptions: OnPremAssumptions;
  matches: HardwareMatch[];
}): OnPremTcoResult[] {
  const { skus, assumptions, matches } = params;

  return skus.map((sku) => {
    const monthlyCapexUsd = sku.capexUsd / (assumptions.amortizationYears * 12);
    const monthlyPowerUsd =
      sku.systemPowerKw * assumptions.pue * assumptions.electricityUsdPerKwh * HOURS_PER_MONTH;
    const monthlyColocationUsd = assumptions.monthlyColocationUsd;
    const rawMonthly = monthlyCapexUsd + monthlyPowerUsd + monthlyColocationUsd;
    const effectiveMonthlyUsd = rawMonthly / Math.max(0.1, assumptions.utilizationRate);

    const matchingCloud = matches
      .find((m) => m.gpu.id === sku.gpuId && m.gpuCount <= sku.gpuCount)
      ?.cloudOptions[0];
    const cloudCompareMonthlyUsd = matchingCloud ? matchingCloud.monthlyUsd : null;

    let breakEvenMonths: number | null = null;
    if (cloudCompareMonthlyUsd !== null) {
      const monthlyOpex = monthlyPowerUsd + monthlyColocationUsd;
      const netSavings = cloudCompareMonthlyUsd - monthlyOpex;
      if (netSavings > 0) {
        breakEvenMonths = sku.capexUsd / netSavings;
      }
    }

    return {
      sku,
      monthlyCapexUsd,
      monthlyPowerUsd,
      monthlyColocationUsd,
      effectiveMonthlyUsd,
      cloudCompareMonthlyUsd,
      breakEvenMonths,
    };
  });
}
