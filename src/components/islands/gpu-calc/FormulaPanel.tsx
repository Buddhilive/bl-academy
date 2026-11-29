import React, { useMemo } from 'react';
import katex from 'katex';
import type { FormulaTrace } from '../../../lib/gpu-calc/types.ts';

interface FormulaPanelProps {
  title: string;
  trace: FormulaTrace;
}

function renderTex(tex: string): string {
  try {
    return katex.renderToString(tex, {
      displayMode: false,
      throwOnError: false,
      trust: false,
    });
  } catch {
    return tex;
  }
}

export default function FormulaPanel({ title, trace }: FormulaPanelProps) {
  const formulaHtml = useMemo(() => renderTex(trace.formulaTex), [trace.formulaTex]);
  const substitutedHtml = useMemo(() => renderTex(trace.substitutedTex), [trace.substitutedTex]);

  return (
    <details className="rounded border border-[#78716C]/30 bg-[#121212] px-3 py-2 text-xs">
      <summary className="cursor-pointer font-medium text-[#A8A29E] hover:text-[#F5F5F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F] rounded">
        How is {title} calculated?
      </summary>
      <div className="mt-2.5 space-y-2 pt-2 border-t border-[#78716C]/20">
        <div className="overflow-x-auto py-1 text-[#F5F5F4]" dangerouslySetInnerHTML={{ __html: formulaHtml }} />
        <div className="overflow-x-auto py-1 text-[#E07A5F]" dangerouslySetInnerHTML={{ __html: substitutedHtml }} />
        {trace.notes.length > 0 && (
          <ul className="list-disc list-inside text-[#A8A29E] space-y-0.5">
            {trace.notes.map((n, idx) => (
              <li key={idx}>{n}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
