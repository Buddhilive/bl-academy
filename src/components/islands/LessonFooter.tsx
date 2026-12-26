import React, { useState, useCallback, useEffect } from 'react';
import type { LessonFooterProps } from '../../types/islands';
import {
  getProgress,
  saveProgress,
  subscribeProgressUpdates,
} from '../../lib/storage';

export const LessonFooter: React.FC<LessonFooterProps> = ({
  lessonSlug,
  nextLessonUrl,
  nextLessonTitle,
  nextActionLabel,
  onComplete,
  isCompleted = false,
  sticky = true,
  className = '',
}) => {
  const [completedState, setCompletedState] = useState<boolean>(isCompleted);
  const [isNavigating, setIsNavigating] = useState<boolean>(false);

  useEffect(() => {
    setCompletedState(isCompleted);
  }, [isCompleted]);

  useEffect(() => {
    if (!lessonSlug) return;
    let active = true;

    const loadStatus = async () => {
      const progress = await getProgress(lessonSlug);
      if (active && progress?.completed) {
        setCompletedState(true);
      }
    };

    loadStatus();
    const unsubscribe = subscribeProgressUpdates(() => {
      loadStatus();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [lessonSlug]);

  const handleAction = useCallback(async () => {
    setCompletedState(true);

    if (lessonSlug) {
      await saveProgress(lessonSlug, {
        completed: true,
      });
    }

    if (onComplete) {
      onComplete();
    }

    if (nextLessonUrl) {
      setIsNavigating(true);
      if (typeof window !== 'undefined') {
        window.location.href = nextLessonUrl;
      }
    }
  }, [lessonSlug, nextLessonUrl, onComplete]);

  return (
    <footer
      role="contentinfo"
      aria-label="Lesson completion and navigation"
      className={`${
        sticky ? 'sticky bottom-0 z-20' : 'relative'
      } border-t border-stone-300 dark:border-stone-800 bg-stone-50/95 dark:bg-neutral-900/95 backdrop-blur-sm shadow-md py-4 px-4 sm:px-6 transition-all ${className}`}
      data-testid="lesson-footer"
    >
      <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Completion Status & Next Lesson Preview */}
        <div className="flex items-center gap-2.5 min-w-0">
          {completedState && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-700/60 bg-emerald-950/40 text-emerald-300 text-xs font-semibold"
            >
              <span aria-hidden="true">✓</span>
              <span>Completed</span>
            </span>
          )}

          {nextLessonTitle && (
            <span className="hidden sm:inline-block text-xs text-stone-500 dark:text-stone-400 font-medium truncate max-w-xs">
              Up next: {nextLessonTitle}
            </span>
          )}
        </div>

        {/* Action Button */}
        <div>
          <button
            type="button"
            onClick={handleAction}
            disabled={isNavigating}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold rounded-lg bg-[#A7452A] hover:bg-[#93371E] dark:bg-[#E07A5F] dark:hover:bg-[#E58A73] text-white dark:text-neutral-950 shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A7452A] dark:focus-visible:ring-[#E07A5F] focus-visible:ring-offset-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isNavigating ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-1 h-4 w-4 text-current"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Loading...</span>
              </>
            ) : completedState ? (
              <>
                <span>{nextLessonUrl ? 'Next Lesson' : 'Completed'}</span>
                {nextLessonUrl && (
                  <svg
                    className="w-4 h-4 fill-current"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </>
            ) : (
              <>
                <span>{nextActionLabel || (nextLessonUrl ? 'Mark Complete & Next' : 'Mark as Complete')}</span>
                <svg
                  className="w-4 h-4 fill-current"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
};

export default LessonFooter;
