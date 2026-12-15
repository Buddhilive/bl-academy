import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonGameProps } from '../../types/islands';
import { getProgress, saveProgress } from '../../lib/storage';

const GAME_WON_PREFIX = 'bl_game_won_';

function resolveTheme(): 'dark' | 'light' {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export const LessonGame: React.FC<LessonGameProps> = ({
  lessonSlug,
  title,
  path,
  summary,
  height = 460,
  bonusXp = 20,
  className = '',
}) => {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [mastered, setMastered] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    setTheme(resolveTheme());

    if (typeof window !== 'undefined') {
      try {
        if (window.localStorage.getItem(`${GAME_WON_PREFIX}${lessonSlug}`) === '1') {
          setMastered(true);
        }
      } catch {
        // Ignore storage access errors in restricted contexts
      }
    }

    const observer = new MutationObserver(() => {
      const nextTheme = resolveTheme();
      setTheme(nextTheme);
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'bl:theme', theme: nextTheme },
        '*'
      );
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, [lessonSlug]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: unknown; score?: unknown } | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'ga:win') {
        let alreadyWon = mastered;
        try {
          alreadyWon =
            alreadyWon ||
            window.localStorage.getItem(`${GAME_WON_PREFIX}${lessonSlug}`) === '1';
        } catch {
          // Ignore storage errors
        }

        if (!alreadyWon) {
          try {
            window.localStorage.setItem(`${GAME_WON_PREFIX}${lessonSlug}`, '1');
          } catch {
            // Ignore storage errors
          }
          setMastered(true);
          setStatusMessage(`Concept mastered! +${bonusXp} bonus XP earned.`);

          const existing = await getProgress(lessonSlug);
          await saveProgress(lessonSlug, {
            completed: existing?.completed ?? false,
            xp_earned: (existing?.xp_earned ?? 0) + bonusXp,
          });
        } else {
          setStatusMessage('Round won! Replay anytime to test another strategy.');
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [lessonSlug, bonusXp, mastered]);

  const handleRestart = useCallback(() => {
    setStatusMessage('');
    setReloadKey((k) => k + 1);
  }, []);

  const iframeSrc = `${path}${path.includes('?') ? '&' : '?'}theme=${theme}`;

  return (
    <section
      role="region"
      aria-label={`Interactive Concept Game: ${title}`}
      className={`rounded-lg border border-stone-300 dark:border-stone-700 bg-[#F7F5F0] dark:bg-[#1E1E1E] text-stone-900 dark:text-stone-100 overflow-hidden ${className}`}
      data-testid="lesson-game"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-neutral-900/80">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold tracking-wider uppercase rounded border border-[#A7452A]/40 dark:border-[#E07A5F]/40 text-[#A7452A] dark:text-[#E07A5F]">
              Play to Learn
            </span>
            <h2 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100 truncate m-0">
              {title}
            </h2>
            {mastered && (
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-600/30 dark:border-emerald-500/40">
                Mastered (+{bonusXp} XP)
              </span>
            )}
          </div>
          {summary && (
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1 mb-0">
              {summary}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isExpanded && (
            <button
              type="button"
              onClick={handleRestart}
              className="min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium rounded-md border border-stone-300 dark:border-stone-600 bg-white dark:bg-neutral-800 hover:bg-stone-100 dark:hover:bg-neutral-700 text-stone-800 dark:text-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A7452A] dark:focus-visible:ring-[#E07A5F] transition-colors"
            >
              Restart
            </button>
          )}
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((prev) => !prev)}
            className="min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#A7452A] hover:bg-[#93371E] dark:bg-[#E07A5F] dark:hover:bg-[#E58A73] text-white dark:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A7452A] dark:focus-visible:ring-[#E07A5F] focus-visible:ring-offset-2 transition-colors"
          >
            {isExpanded ? 'Hide Game' : 'Play Game'}
          </button>
        </div>
      </div>

      {/* Live Status Region */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-2 text-xs sm:text-sm font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-b border-emerald-600/20 dark:border-emerald-500/30"
        >
          {statusMessage}
        </div>
      )}

      {/* Fixed-Height Zero-CLS Game Stage */}
      {isExpanded && (
        <div
          className="w-full bg-stone-100 dark:bg-neutral-950"
          style={{ height: `${height}px` }}
        >
          <iframe
            key={reloadKey}
            ref={iframeRef}
            src={iframeSrc}
            title={title}
            sandbox="allow-scripts allow-same-origin"
            loading="lazy"
            className="w-full h-full border-0 block"
          />
        </div>
      )}
    </section>
  );
};

export default LessonGame;
