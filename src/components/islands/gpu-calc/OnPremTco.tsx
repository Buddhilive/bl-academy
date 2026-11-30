import React from 'react';
import { DEFAULT_ONPREM_ASSUMPTIONS } from '../../../lib/gpu-calc/constants.ts';
import type { OnPremAssumptions, OnPremTcoResult, SizingInput } from '../../../lib/gpu-calc/types.ts';
import Field from './Field.tsx';

interface OnPremTcoProps {
  input: SizingInput;
  tcoResults: OnPremTcoResult[];
  onChange: (patch: Partial<SizingInput>) => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[#78716C]/50 bg-[#121212] px-2.5 py-1.5 text-xs text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]';

export default function OnPremTco({ input, tcoResults, onChange }: OnPremTcoProps) {
  const assumptions = input.onPrem ?? DEFAULT_ONPREM_ASSUMPTIONS;

  const updateAssumptions = (patch: Partial<OnPremAssumptions>) => {
    onChange({
      onPrem: {
        ...assumptions,
        ...patch,
      },
    });
  };

  return (
    <section
      aria-labelledby="onprem-heading"
      className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-5 space-y-4"
    >
      <div>
        <h3 id="onprem-heading" className="text-base font-semibold text-[#F5F5F4]">
          On-Premises TCO &amp; Cloud Break-Even
        </h3>
        <p className="text-xs text-[#A8A29E]">
          Compare amortized server hardware, power (PUE-adjusted), and colocation against cloud on-demand pricing.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Field fieldKey="amortizationYears" label="Amortize (yrs)" htmlFor="onprem-years">
          <input
            id="onprem-years"
            type="number"
            min={1}
            max={10}
            value={assumptions.amortizationYears}
            onChange={(e) => updateAssumptions({ amortizationYears: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="electricityUsdPerKwh" label="Power ($/kWh)" htmlFor="onprem-kwh">
          <input
            id="onprem-kwh"
            type="number"
            min={0.01}
            max={1}
            step={0.01}
            value={assumptions.electricityUsdPerKwh}
            onChange={(e) => updateAssumptions({ electricityUsdPerKwh: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="pue" label="PUE" htmlFor="onprem-pue">
          <input
            id="onprem-pue"
            type="number"
            min={1}
            max={2.5}
            step={0.05}
            value={assumptions.pue}
            onChange={(e) => updateAssumptions({ pue: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="monthlyColocationUsd" label="Colo ($/mo)" htmlFor="onprem-colo">
          <input
            id="onprem-colo"
            type="number"
            min={0}
            max={20000}
            step={50}
            value={assumptions.monthlyColocationUsd}
            onChange={(e) => updateAssumptions({ monthlyColocationUsd: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>

        <Field fieldKey="utilizationRate" label="Utilization" htmlFor="onprem-util">
          <input
            id="onprem-util"
            type="number"
            min={0.1}
            max={1}
            step={0.05}
            value={assumptions.utilizationRate}
            onChange={(e) => updateAssumptions({ utilizationRate: Number(e.target.value) })}
            className={INPUT_CLASS}
          />
        </Field>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs font-mono">
          <thead>
            <tr className="border-b border-[#78716C]/40 text-[#A8A29E]">
              <th className="py-2 pr-3">Server SKU</th>
              <th className="py-2 pr-3">CapEx</th>
              <th className="py-2 pr-3">Eff. $/mo</th>
              <th className="py-2 pr-3">Cloud $/mo</th>
              <th className="py-2">Break-Even</th>
            </tr>
          </thead>
          <tbody>
            {tcoResults.map((row) => (
              <tr key={row.sku.id} className="border-b border-[#78716C]/20 text-[#F5F5F4]">
                <td className="py-2 pr-3 font-sans">{row.sku.name}</td>
                <td className="py-2 pr-3">${row.sku.capexUsd.toLocaleString('en-US')}</td>
                <td className="py-2 pr-3 text-[#E07A5F]">${Math.round(row.effectiveMonthlyUsd).toLocaleString('en-US')}</td>
                <td className="py-2 pr-3">
                  {row.cloudCompareMonthlyUsd !== null
                    ? `$${Math.round(row.cloudCompareMonthlyUsd).toLocaleString('en-US')}`
                    : 'N/A'}
                </td>
                <td className="py-2">
                  {row.breakEvenMonths !== null ? `${row.breakEvenMonths.toFixed(1)} mo` : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
