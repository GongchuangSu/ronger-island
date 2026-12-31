import type { HanziProgress } from '../types';

const intervals = [1, 3, 7, 14];
const day = 86_400_000;

export function completeLesson(char: string, previous: HanziProgress | undefined, now: number): HanziProgress {
  // Repeating a lesson cannot postpone a scheduled recall test.
  if (previous?.mastered) return previous;
  return {
    char, mastered: true, stars: 3, practiceCount: 1, reviewStage: 0,
    lastPracticedAt: now, nextReviewAt: now + day,
  };
}

export function reviewCharacter(previous: HanziProgress, firstTry: boolean, now: number): HanziProgress {
  if (!previous.mastered || previous.nextReviewAt > now) return previous;
  // Older backups only have practiceCount.
  const count = previous.practiceCount || 1;
  const stage = previous.reviewStage ?? Math.max(0, count - 1);
  const reviewStage = firstTry ? Math.min(stage + 1, intervals.length - 1) : 0;
  return {
    ...previous,
    reviewStage,
    practiceCount: count + 1,
    lastPracticedAt: now,
    nextReviewAt: now + intervals[reviewStage] * day,
  };
}
