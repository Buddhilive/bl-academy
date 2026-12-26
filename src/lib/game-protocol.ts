/**
 * BuddhiAI Academy <-> Game-Anything postMessage bridge protocol and course style metadata.
 */

export type AcademyTheme = 'dark' | 'light';

export type HostToGameMessage =
  | { type: 'bl:theme'; theme: AcademyTheme }
  | { type: 'bl:pause' }
  | { type: 'bl:resume' }
  | { type: 'bl:restart' };

export type GameToHostMessage =
  | { type: 'ga:ready'; buildId?: string; version?: string }
  | {
      type: 'ga:state';
      status: 'title' | 'playing' | 'paused' | 'won' | 'lost';
      level?: number;
      score?: number;
    }
  | {
      type: 'ga:win';
      score?: number;
      maxScore?: number;
      stars?: 1 | 2 | 3;
      durationMs?: number;
      summary?: string;
    }
  | {
      type: 'ga:loss';
      score?: number;
      durationMs?: number;
      reason?: string;
    };

export interface CourseStyleMeta {
  packId: string;
  label: string;
  motif: string;
  accentHex: string;
  badgeClass: string;
}

export const COURSE_STYLE_PACKS: Record<string, CourseStyleMeta> = {
  python: {
    packId: 'terminal-workbench',
    label: 'Terminal Workbench',
    motif: 'Craft grid, brass accents & tactile code tiles',
    accentHex: '#E07A5F',
    badgeClass: 'border-[#E07A5F]/40 bg-[#A7452A]/20 text-[#F2B5A4]',
  },
  'ai-for-beginners': {
    packId: 'vintage-lab-1957',
    label: 'Vintage Lab 1957',
    motif: 'Analog oscilloscopes, patch cables & phosphor glow',
    accentHex: '#F59E0B',
    badgeClass: 'border-amber-500/40 bg-amber-950/40 text-amber-200',
  },
  'data-science-for-beginners': {
    packId: 'editorial-chartroom',
    label: 'Editorial Chartroom',
    motif: 'High-contrast newsroom infographics & ink geometry',
    accentHex: '#38BDF8',
    badgeClass: 'border-sky-500/40 bg-sky-950/40 text-sky-200',
  },
  'ml-for-beginners': {
    packId: 'atelier-workshop',
    label: 'Atelier Workshop',
    motif: 'Isometric routing benches & gradient contour hills',
    accentHex: '#34D399',
    badgeClass: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200',
  },
  'generative-ai-for-beginners': {
    packId: 'prism-studio',
    label: 'Prism Studio',
    motif: 'Latent constellations, token ribbons & attention arcs',
    accentHex: '#C084FC',
    badgeClass: 'border-purple-500/40 bg-purple-950/40 text-purple-200',
  },
  'mcp-for-beginners': {
    packId: 'switchboard-nexus',
    label: 'Switchboard Nexus',
    motif: 'Plug-and-socket circuit boards & JSON-RPC packet trains',
    accentHex: '#2DD4BF',
    badgeClass: 'border-teal-500/40 bg-teal-950/40 text-teal-200',
  },
  'ai-agents-for-beginners': {
    packId: 'mission-control',
    label: 'Mission Control',
    motif: 'Tactical dispatch grids & state-machine telemetry',
    accentHex: '#FB7185',
    badgeClass: 'border-rose-500/40 bg-rose-950/40 text-rose-200',
  },
  'harness-engineering': {
    packId: 'blueprint-foundry',
    label: 'Blueprint Foundry',
    motif: 'Industrial QA test rigs & deterministic replay timelines',
    accentHex: '#60A5FA',
    badgeClass: 'border-blue-500/40 bg-blue-950/40 text-blue-200',
  },
  'edge-ai-for-beginners': {
    packId: 'silicon-micro',
    label: 'Silicon Micro',
    motif: 'PCB traces, quantization bit-meters & thermal budgets',
    accentHex: '#A3E635',
    badgeClass: 'border-lime-500/40 bg-lime-950/40 text-lime-200',
  },
};

export function clampStars(value: unknown, fallback: 1 | 2 | 3 = 3): 1 | 2 | 3 {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  if (rounded <= 1) return 1;
  if (rounded === 2) return 2;
  return 3;
}

export function parseGameMessage(raw: unknown): GameToHostMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const msg = raw as Record<string, unknown>;
  if (typeof msg.type !== 'string') return null;

  switch (msg.type) {
    case 'ga:ready':
      return {
        type: 'ga:ready',
        buildId: typeof msg.buildId === 'string' ? msg.buildId : undefined,
        version: typeof msg.version === 'string' ? msg.version : undefined,
      };
    case 'ga:state': {
      const validStatuses = new Set(['title', 'playing', 'paused', 'won', 'lost']);
      if (typeof msg.status !== 'string' || !validStatuses.has(msg.status)) return null;
      return {
        type: 'ga:state',
        status: msg.status as 'title' | 'playing' | 'paused' | 'won' | 'lost',
        level: typeof msg.level === 'number' ? msg.level : undefined,
        score: typeof msg.score === 'number' ? msg.score : undefined,
      };
    }
    case 'ga:win':
      return {
        type: 'ga:win',
        score: typeof msg.score === 'number' && Number.isFinite(msg.score) ? Math.round(msg.score) : undefined,
        maxScore: typeof msg.maxScore === 'number' && Number.isFinite(msg.maxScore) ? Math.round(msg.maxScore) : undefined,
        stars: clampStars(msg.stars, 3),
        durationMs: typeof msg.durationMs === 'number' && Number.isFinite(msg.durationMs) ? Math.max(0, Math.round(msg.durationMs)) : undefined,
        summary: typeof msg.summary === 'string' ? msg.summary.slice(0, 240) : undefined,
      };
    case 'ga:loss':
      return {
        type: 'ga:loss',
        score: typeof msg.score === 'number' && Number.isFinite(msg.score) ? Math.round(msg.score) : undefined,
        durationMs: typeof msg.durationMs === 'number' && Number.isFinite(msg.durationMs) ? Math.max(0, Math.round(msg.durationMs)) : undefined,
        reason: typeof msg.reason === 'string' ? msg.reason.slice(0, 240) : undefined,
      };
    default:
      return null;
  }
}

export function buildGameIframeSrc(
  path: string,
  theme: AcademyTheme,
  reducedMotion = false
): string {
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}theme=${theme}&reducedMotion=${reducedMotion ? '1' : '0'}`;
}

export function buildColabNotebookUrl(courseFolder: string, slug: string): string {
  const cleanSlug = slug.replace(/^.*\//, '').replace(/\.ipynb$/, '');
  return `https://colab.research.google.com/github/buddhilive/bl-academy/blob/main/notebook/${courseFolder}/${cleanSlug}.ipynb`;
}
