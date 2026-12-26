/**
 * Island component props and state contracts for BuddhiAI Academy interactive components.
 */

export interface LessonFooterProps {
  /**
   * Lesson slug used to persist completion state in IndexedDB.
   */
  lessonSlug?: string;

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
