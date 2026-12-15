/**
 * Island component props and state contracts for BuddhiAI Academy interactive components.
 */

export interface PythonRunnerProps {
  /**
   * Optional lesson slug for persisting saved code in IndexedDB.
   */
  lessonSlug?: string;

  /**
   * Initial Python code preloaded into the editor.
   */
  initialCode?: string;

  /**
   * Optional expected stdout string.
   * If provided, trimmed stdout will be compared against trimmed expectedOutput,
   * triggering a Pass/Try Again state and celebratory confetti on success.
   */
  expectedOutput?: string;

  /**
   * Optional list of Pyodide/micropip packages to preload (e.g. ['numpy', 'sympy']).
   */
  packages?: string[];

  /**
   * Optional visual label or exercise title (e.g. "Exercise: Fibonacci").
   */
  title?: string;

  /**
   * Minimum editor height in lines or min-height. Defaults to 6.
   */
  minLines?: number;

  /**
   * Additional container CSS classes.
   */
  className?: string;
}

export interface QuizCardProps {
  /**
   * Optional lesson slug for associating quiz state.
   */
  lessonSlug?: string;

  /**
   * The question prompt text (can include inline mathematical notation).
   */
  question: string;

  /**
   * 2 to 6 multiple choice options.
   */
  options: string[];

  /**
   * 0-indexed position of the correct answer.
   */
  correctAnswer: number;

  /**
   * Conceptual explanation revealed once an answer is chosen.
   */
  explanation?: string;

  /**
   * Event callback emitted when an answer is selected.
   */
  onAnswer?: (correct: boolean) => void;

  /**
   * Additional container CSS classes.
   */
  className?: string;
}

export interface LessonFooterProps {
  /**
   * Lesson slug used to persist completion state and XP in IndexedDB.
   */
  lessonSlug?: string;

  /**
   * Experience points reward for completing this lesson (default: 10).
   */
  xp?: number;

  /**
   * Relative or absolute URL to the next lesson in the curriculum.
   */
  nextLessonUrl?: string;

  /**
   * Display title of the next lesson (e.g. "Next: Control Flow & Loops").
   */
  nextLessonTitle?: string;

  /**
   * Optional custom label for the primary completion CTA button.
   */
  nextActionLabel?: string;

  /**
   * Optional callback fired when the completion button is clicked.
   */
  onComplete?: () => void;

  /**
   * Whether the current lesson has already been marked completed.
   */
  isCompleted?: boolean;

  /**
   * Whether the footer should stick to the bottom of the viewport. Defaults to true.
   */
  sticky?: boolean;

  /**
   * Additional container CSS classes.
   */
  className?: string;
}

export type NarrationSegmentKind = 'heading' | 'prose' | 'cue';

export interface NarrationSegment {
  id: string;
  text: string;
  kind: NarrationSegmentKind;
  sectionTitle?: string;
  element?: unknown;
}

export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'unsupported';

export interface ReaderPreferences {
  rate: number;
  voiceURI: string | null;
}

export interface LessonVoiceReaderProps {
  /**
   * CSS selector for the lesson article container. Defaults to 'main article'.
   */
  articleSelector?: string;

  /**
   * Layout variant: compact icon controls for the sticky header, or inline bar.
   */
  variant?: 'header' | 'inline';

  /**
   * Optional additional container CSS classes.
   */
  className?: string;
}

export interface LessonGameProps {
  /**
   * Lesson slug used to persist game completion / bonus XP.
   */
  lessonSlug: string;

  /**
   * Display title for the interactive concept game.
   */
  title: string;

  /**
   * Public path to the static game entry (e.g. "/games/ai-for-beginners/03-the-perceptron/index.html").
   */
  path: string;

  /**
   * Concise one-line explanation of the game mechanic.
   */
  summary?: string;

  /**
   * Fixed iframe height in pixels to prevent Cumulative Layout Shift (default: 460).
   */
  height?: number;

  /**
   * Bonus XP awarded on first win (default: 20).
   */
  bonusXp?: number;

  /**
   * Optional additional container CSS classes.
   */
  className?: string;
}

