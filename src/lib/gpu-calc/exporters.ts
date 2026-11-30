import { generateLaunchCommand } from './commands.ts';
import type { SizingInput, SizingResult } from './types.ts';

export function exportSizingJson(input: SizingInput, result: SizingResult): string {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      input,
      summary: {
        model: result.model.name,
        engine: result.engine.name,
        weightPrecision: result.quant.label,
        kvPrecision: input.kvPrecision,
        effectiveConcurrency: result.effectiveConcurrency,
        weightsGib: Number(result.weightsGib.value.toFixed(2)),
        kvCacheGib: Number(result.kvCacheGib.value.toFixed(2)),
        overheadGib: Number(result.overheadGib.value.toFixed(2)),
        totalVramGib: Number(result.totalVramGib.value.toFixed(2)),
        recommendedTp: result.recommendedTp,
        hostRamGib: result.hostRamGib.value,
        hostVcpus: result.hostVcpus.value,
        hostNvmeGb: result.hostNvmeGb.value,
      },
      bestMatch: result.bestMatch
        ? {
            gpu: result.bestMatch.gpu.name,
            gpuCount: result.bestMatch.gpuCount,
            fitStatus: result.bestMatch.fitStatus,
            estimatedTpsPerUser: Number(result.bestMatch.estimatedTpsPerUser.toFixed(1)),
            estimatedTtftMs: Math.round(result.bestMatch.estimatedTtftMs),
          }
        : null,
      launchCommand: generateLaunchCommand(input, result),
    },
    null,
    2
  );
}

export function exportSizingMarkdown(input: SizingInput, result: SizingResult): string {
  const cmd = generateLaunchCommand(input, result);
  const top = result.bestMatch;
  return [
    `# AI Inference VM Sizing Report: ${result.model.name}`,
    '',
    `- **Engine**: ${result.engine.name}`,
    `- **Weights / KV Precision**: ${result.quant.label} / ${input.kvPrecision.toUpperCase()}`,
    `- **Concurrency (B)**: ${result.effectiveConcurrency}`,
    `- **Context (T_in + T_out / T_max)**: ${input.avgInputTokens} + ${input.avgOutputTokens} / ${input.maxContextLen}`,
    '',
    '## Memory & Host Requirements',
    '',
    `| Metric | Value |`,
    `|---|---|`,
    `| Model Weights | ${result.weightsGib.value.toFixed(2)} GiB |`,
    `| Active KV Cache | ${result.kvCacheGib.value.toFixed(2)} GiB |`,
    `| Runtime Overhead | ${result.overheadGib.value.toFixed(2)} GiB |`,
    `| **Total Required VRAM** | **${result.totalVramGib.value.toFixed(2)} GiB** |`,
    `| Host System RAM | ${result.hostRamGib.value} GiB |`,
    `| Host vCPUs | ${result.hostVcpus.value} |`,
    `| NVMe Storage | ${result.hostNvmeGb.value} GB |`,
    '',
    top
      ? `## Recommended Hardware\n\n- **${top.gpuCount}x ${top.gpu.name}** (${top.fitStatus}, ~${top.estimatedTpsPerUser.toFixed(1)} tok/s/user, ~${Math.round(top.estimatedTtftMs)} ms TTFT)\n`
      : '',
    '## Launch Command',
    '',
    '```bash',
    cmd,
    '```',
  ].join('\n');
}
