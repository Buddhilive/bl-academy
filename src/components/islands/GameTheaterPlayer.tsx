import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  buildGameIframeSrc,
  COURSE_STYLE_PACKS,
  parseGameMessage,
  type AcademyTheme,
} from '../../lib/game-protocol';
import {
  getProgress,
  recordGameRun,
  subscribeProgressUpdates,
  type GameRunRecord,
} from '../../lib/storage';

export interface GameTheaterLessonNav {
  id: string;
  title: string;
  order: number;
  href: string;
  playable: boolean;
}

export interface GameTheaterPlayerProps {
  lessonSlug: string;
  track: string;
  courseStepCode: string;
  courseTitle: string;
  courseHref: string;
  lessonTitle: string;
  lessonDescription: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  xp: number;
  colabUrl: string;
  game?: {
    title: string;
    pitch?: string;
    path: string;
    cover?: string;
    genre?: string;
    stylePack?: string;
    estimatedMinutes?: number;
    status: 'playable' | 'coming-soon';
    controls?: string[];
  };
  prevUrl: string | null;
  nextUrl: string | null;
  nextTitle?: string | null;
  trackLessons: GameTheaterLessonNav[];
}

function resolveDocumentTheme(): AcademyTheme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export const GameTheaterPlayer: React.FC<GameTheaterPlayerProps> = ({
  lessonSlug,
  track,
  courseStepCode,
  courseTitle,
  courseHref,
  lessonTitle,
  lessonDescription,
  difficulty,
  xp,
  colabUrl,
  game,
  prevUrl,
  nextUrl,
  nextTitle,
  trackLessons,
}) => {
  const isPlayable = Boolean(game && game.status === 'playable' && game.path);
  const styleMeta = COURSE_STYLE_PACKS[track] ?? COURSE_STYLE_PACKS.python;

  const [theme, setTheme] = useState<AcademyTheme>('dark');
  const [reloadKey, setReloadKey] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [bestStars, setBestStars] = useState<0 | 1 | 2 | 3>(0);
  const [bestScore, setBestScore] = useState<number>(0);
  const [recentRuns, setRecentRuns] = useState<GameRunRecord[]>([]);
  const [victoryModal, setVictoryModal] = useState<{
    score: number;
    stars: 1 | 2 | 3;
    durationMs: number;
    xpAwarded: number;
    summary?: string;
  } | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const runStartRef = useRef<number>(Date.now());

  const loadProgress = useCallback(async () => {
    const rec = await getProgress(lessonSlug);
    setCompleted(Boolean(rec?.completed));
    setBestStars(rec?.best_stars ?? 0);
    setBestScore(rec?.best_score ?? 0);
    setRecentRuns(rec?.recent_runs ?? []);
  }, [lessonSlug]);

  useEffect(() => {
    setTheme(resolveDocumentTheme());
    void loadProgress();
    const unsub = subscribeProgressUpdates(() => {
      void loadProgress();
    });

    const observer = new MutationObserver(() => {
      const next = resolveDocumentTheme();
      setTheme(next);
      iframeRef.current?.contentWindow?.postMessage({ type: 'bl:theme', theme: next }, '*');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      unsub();
      observer.disconnect();
    };
  }, [loadProgress]);

  // Fallback auto-reveal if a game loads without emitting ga:ready
  useEffect(() => {
    if (!isPlayable) return;
    setIsReady(false);
    runStartRef.current = Date.now();
    const timer = window.setTimeout(() => setIsReady(true), 1200);
    return () => window.clearTimeout(timer);
  }, [isPlayable, reloadKey]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const msg = parseGameMessage(event.data);
      if (!msg) return;

      if (msg.type === 'ga:ready') {
        setIsReady(true);
        iframeRef.current?.contentWindow?.postMessage({ type: 'bl:theme', theme }, '*');
        return;
      }

      if (msg.type === 'ga:win') {
        const durationMs = msg.durationMs ?? Math.max(0, Date.now() - runStartRef.current);
        const stars = msg.stars ?? 3;
        const score = msg.score ?? 100;

        const { record, xpAwarded } = await recordGameRun(
          lessonSlug,
          { outcome: 'win', score, stars, durationMs },
          xp
        );

        setCompleted(true);
        setBestStars(record?.best_stars ?? stars);
        setBestScore(record?.best_score ?? score);
        setRecentRuns(record?.recent_runs ?? []);
        setVictoryModal({
          score,
          stars,
          durationMs,
          xpAwarded,
          summary: msg.summary,
        });

        try {
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
          }
        } catch {
          // Ignore confetti errors in headless/restricted environments
        }
        return;
      }

      if (msg.type === 'ga:loss') {
        const durationMs = msg.durationMs ?? Math.max(0, Date.now() - runStartRef.current);
        const { record } = await recordGameRun(
          lessonSlug,
          { outcome: 'loss', score: msg.score ?? 0, stars: 0, durationMs },
          xp
        );
        setRecentRuns(record?.recent_runs ?? []);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [lessonSlug, xp, theme]);

  const handleToggleTheme = useCallback(() => {
    const next: AcademyTheme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      window.localStorage.setItem('theme', next);
    } catch {
      // ignore
    }
    setTheme(next);
    iframeRef.current?.contentWindow?.postMessage({ type: 'bl:theme', theme: next }, '*');
  }, [theme]);

  const handleRestart = useCallback(() => {
    setVictoryModal(null);
    runStartRef.current = Date.now();
    setReloadKey((k) => k + 1);
  }, []);

  const handleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.();
    }
  }, []);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const iframeSrc =
    isPlayable && game ? buildGameIframeSrc(game.path, theme, reducedMotion) : '';

  return (
    <div className="flex flex-col min-h-[100dvh] bg-neutral-950 text-neutral-100">
      {/* Compact 56px Theater HUD */}
      <header className="h-14 shrink-0 sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 border-b border-neutral-800 bg-neutral-950/95 backdrop-blur">
        <div className="flex items-center gap-2 min-w-0">
          <a
            href={courseHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-200 hover:border-[#E07A5F] hover:text-white transition-colors shrink-0"
            title={`Back to Course ${courseStepCode}: ${courseTitle}`}
          >
            <span aria-hidden="true">←</span>
            <span className="hidden sm:inline">Course {courseStepCode}</span>
          </a>

          <button
            type="button"
            onClick={() => setIsDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold text-neutral-100 hover:bg-neutral-900 border border-transparent hover:border-neutral-800 transition-colors min-w-0"
            aria-expanded={isDrawerOpen}
          >
            <span className="truncate max-w-[160px] sm:max-w-[320px]">
              {game?.title || lessonTitle}
            </span>
            <span className="text-neutral-400 text-[10px]" aria-hidden="true">▼</span>
          </button>

          {completed && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-700/50 shrink-0">
              {'★'.repeat(bestStars || 1)} Mastered
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center px-2 py-1 rounded text-[11px] font-mono bg-neutral-900 border border-neutral-800 text-[#E07A5F]">
            +{xp} XP
          </span>

          {isPlayable && (
            <>
              <button
                type="button"
                onClick={handleRestart}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-200 hover:border-neutral-600 transition-colors"
                title="Restart Game"
              >
                ↻ <span className="hidden sm:inline">Restart</span>
              </button>
              <button
                type="button"
                onClick={handleFullscreen}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-md text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-200 hover:border-neutral-600 transition-colors"
                title="Toggle Fullscreen"
              >
                ⛶
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleTheme}
            className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-200 hover:border-neutral-600 transition-colors"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            aria-label="Toggle Light and Dark Theme"
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>

          <a
            href={colabUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#A7452A] hover:bg-[#93371E] text-white transition-colors"
            title="Open Full Text Explainer, Math & Python Lab in Google Colab"
          >
            <span>Colab</span>
            <span className="hidden md:inline">Deep Dive</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      {/* Slide-out Course Level Switcher Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setIsDrawerOpen(false)}
          />
          <aside className="relative z-50 w-80 max-w-[85vw] bg-neutral-950 border-r border-neutral-800 flex flex-col h-full">
            <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#E07A5F]">
                  Course {courseStepCode}
                </p>
                <h2 className="text-sm font-semibold text-white">{courseTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="px-2 py-1 text-neutral-400 hover:text-white"
                aria-label="Close level list"
              >
                ✕
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 space-y-1">
              {trackLessons.map((item) => {
                const active = item.id === lessonSlug;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs transition-colors ${
                      active
                        ? 'bg-[#A7452A]/25 border border-[#E07A5F]/50 text-white font-semibold'
                        : 'text-neutral-300 hover:bg-neutral-900 border border-transparent'
                    }`}
                  >
                    <span className="truncate">
                      {String(item.order).padStart(2, '0')}. {item.title}
                    </span>
                    <span
                      className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded font-mono ${
                        item.playable
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                          : 'bg-neutral-900 text-neutral-500 border border-neutral-800'
                      }`}
                    >
                      {item.playable ? 'PLAY' : 'SOON'}
                    </span>
                  </a>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Full-Bleed Theater Stage */}
      <main
        ref={stageRef}
        id="main-content"
        className="relative flex-1 w-full bg-neutral-950 flex flex-col"
        style={{ minHeight: 'calc(100dvh - 56px)' }}
      >
        {isPlayable ? (
          <>
            {!isReady && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-neutral-950 text-neutral-300 gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-[#E07A5F] border-t-transparent animate-spin" />
                <p className="text-sm font-mono">Loading {game?.title || lessonTitle}…</p>
              </div>
            )}

            <iframe
              key={reloadKey}
              ref={iframeRef}
              src={iframeSrc}
              title={game?.title || lessonTitle}
              sandbox="allow-scripts allow-same-origin"
              className="w-full flex-1 border-0 block"
              style={{ minHeight: 'calc(100dvh - 56px)' }}
            />

            {/* Victory Overlay */}
            {victoryModal && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Level Complete"
                className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
              >
                <div className="w-full max-w-md rounded-2xl border border-neutral-700 bg-neutral-900 p-6 shadow-2xl text-center">
                  <p className="text-xs font-mono uppercase tracking-widest text-[#E07A5F]">
                    Concept Mastered
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-white">
                    {game?.title || lessonTitle}
                  </h2>

                  <div className="my-4 text-3xl tracking-widest text-amber-400" aria-label={`${victoryModal.stars} out of 3 stars`}>
                    {'★'.repeat(victoryModal.stars)}
                    <span className="text-neutral-700">{'★'.repeat(3 - victoryModal.stars)}</span>
                  </div>

                  {victoryModal.summary && (
                    <p className="text-sm text-neutral-300 mb-4">{victoryModal.summary}</p>
                  )}

                  <div className="grid grid-cols-3 gap-2 mb-5 text-xs">
                    <div className="rounded-lg bg-neutral-950 border border-neutral-800 p-2.5">
                      <div className="text-neutral-400">Score</div>
                      <div className="text-base font-bold text-white font-mono">
                        {victoryModal.score}
                      </div>
                    </div>
                    <div className="rounded-lg bg-neutral-950 border border-neutral-800 p-2.5">
                      <div className="text-neutral-400">Time</div>
                      <div className="text-base font-bold text-white font-mono">
                        {formatDuration(victoryModal.durationMs)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-neutral-950 border border-neutral-800 p-2.5">
                      <div className="text-neutral-400">XP</div>
                      <div className="text-base font-bold text-emerald-400 font-mono">
                        {victoryModal.xpAwarded > 0 ? `+${victoryModal.xpAwarded}` : 'Earned'}
                      </div>
                    </div>
                  </div>

                  {recentRuns.length > 0 && (
                    <div className="mb-5 text-left">
                      <p className="text-[11px] font-mono uppercase text-neutral-400 mb-1.5">
                        Last {recentRuns.length} Run{recentRuns.length > 1 ? 's' : ''} (Best: {bestScore})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {recentRuns.map((run, idx) => (
                          <span
                            key={`${run.timestamp}-${idx}`}
                            className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                              run.outcome === 'win'
                                ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                                : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                            }`}
                          >
                            {run.outcome === 'win' ? `★${run.stars}` : '✗'} {run.score}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    {nextUrl && (
                      <a
                        href={nextUrl}
                        className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm bg-[#A7452A] hover:bg-[#93371E] text-white transition-colors"
                      >
                        Next Game{nextTitle ? `: ${nextTitle}` : ''} →
                      </a>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="py-2 px-3 rounded-lg text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-100 transition-colors"
                      >
                        ↻ Play Again
                      </button>
                      <a
                        href={colabUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-3 rounded-lg text-xs font-semibold border border-neutral-700 hover:border-[#E07A5F] text-neutral-200 transition-colors"
                      >
                        Colab Deep Dive ↗
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          /* Clean Coming-Soon Arcade Stage for Unconverted Lessons */
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-xl w-full rounded-2xl border border-neutral-800 bg-neutral-900/80 p-8 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono border mb-4 uppercase tracking-wider text-neutral-200 border-neutral-700 bg-neutral-950">
                <span>Interactive Game In Production</span>
                <span>•</span>
                <span>{styleMeta.label}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-white mb-3">
                {lessonTitle}
              </h1>
              <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-6">
                {lessonDescription}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono text-neutral-400 mb-6">
                <span className="px-2.5 py-1 rounded bg-neutral-950 border border-neutral-800">
                  Difficulty: {difficulty}
                </span>
                <span className="px-2.5 py-1 rounded bg-neutral-950 border border-neutral-800">
                  Reward: +{xp} XP
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <a
                  href={colabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-5 py-3 rounded-lg font-semibold text-sm bg-[#A7452A] hover:bg-[#93371E] text-white transition-colors"
                >
                  Open Full Explainer & Lab in Google Colab ↗
                </a>
                <a
                  href={courseHref}
                  className="w-full sm:w-auto px-5 py-3 rounded-lg font-semibold text-sm bg-neutral-800 hover:bg-neutral-700 text-neutral-100 transition-colors"
                >
                  Browse Playable Games
                </a>
              </div>

              <div className="mt-6 pt-5 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                {prevUrl ? (
                  <a href={prevUrl} className="hover:text-[#E07A5F] transition-colors">
                    ← Previous Lesson
                  </a>
                ) : (
                  <span />
                )}
                {nextUrl ? (
                  <a href={nextUrl} className="hover:text-[#E07A5F] transition-colors">
                    Next Lesson →
                  </a>
                ) : (
                  <span />
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default GameTheaterPlayer;
