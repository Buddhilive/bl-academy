import React, { useMemo, useState } from 'react';
import { generateLaunchCommand } from '../../../lib/gpu-calc/commands.ts';
import { exportSizingJson, exportSizingMarkdown } from '../../../lib/gpu-calc/exporters.ts';
import type { SizingInput, SizingResult } from '../../../lib/gpu-calc/types.ts';

interface ExportPanelProps {
  input: SizingInput;
  result: SizingResult;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ExportPanel({ input, result }: ExportPanelProps) {
  const [statusMsg, setStatusMsg] = useState('');
  const command = useMemo(() => generateLaunchCommand(input, result), [input, result]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatusMsg(`${label} copied to clipboard.`);
    } catch {
      setStatusMsg(`Unable to copy ${label}; select the text manually.`);
    }
  };

  return (
    <section
      aria-labelledby="export-heading"
      className="rounded-lg border border-[#78716C]/40 bg-[#1E1E1E] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="export-heading" className="text-base font-semibold text-[#F5F5F4]">
          Launch Command &amp; Export
        </h3>
        <div role="status" aria-live="polite" className="text-xs font-mono text-[#E07A5F]">
          {statusMsg}
        </div>
      </div>

      <pre className="rounded-md border border-[#78716C]/40 bg-[#121212] p-3.5 text-xs font-mono text-[#F5F5F4] overflow-x-auto leading-relaxed">
        <code>{command}</code>
      </pre>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => copyText(command, 'Launch command')}
          className="px-3.5 py-2 rounded-md bg-[#A7452A] hover:bg-[#93371E] text-white text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
        >
          Copy Launch Command
        </button>
        <button
          type="button"
          onClick={() => copyText(window.location.href, 'Shareable URL')}
          className="px-3.5 py-2 rounded-md border border-[#78716C]/50 text-[#F5F5F4] hover:border-[#E07A5F] text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
        >
          Copy Shareable URL
        </button>
        <button
          type="button"
          onClick={() =>
            downloadFile(
              `${result.model.id}-sizing.json`,
              exportSizingJson(input, result),
              'application/json'
            )
          }
          className="px-3.5 py-2 rounded-md border border-[#78716C]/50 text-[#F5F5F4] hover:border-[#E07A5F] text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
        >
          Download JSON
        </button>
        <button
          type="button"
          onClick={() =>
            downloadFile(
              `${result.model.id}-sizing.md`,
              exportSizingMarkdown(input, result),
              'text/markdown'
            )
          }
          className="px-3.5 py-2 rounded-md border border-[#78716C]/50 text-[#F5F5F4] hover:border-[#E07A5F] text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
        >
          Download Markdown
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-3.5 py-2 rounded-md border border-[#78716C]/50 text-[#F5F5F4] hover:border-[#E07A5F] text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E07A5F]"
        >
          Print / PDF
        </button>
      </div>
    </section>
  );
}
