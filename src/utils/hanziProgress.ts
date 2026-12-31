import type { HanziItem, HanziProgress } from '../types';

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
  const { reviewMissed, ...rest } = previous;
  const reviewStage = firstTry && !reviewMissed ? Math.min(stage + 1, intervals.length - 1) : 0;
  return {
    ...rest,
    reviewStage,
    practiceCount: count + 1,
    lastPracticedAt: now,
    nextReviewAt: now + intervals[reviewStage] * day,
  };
}

export function markReviewMiss(previous: HanziProgress, now: number): HanziProgress {
  if (!previous.mastered || previous.nextReviewAt > now || previous.reviewMissed) return previous;
  return {...previous,reviewMissed:true};
}

export const reviewBatchSize = 6;

export function hanziSchedule(items: HanziItem[], progress: Record<string,HanziProgress>, now: number) {
  const mastered = items.filter(item=>progress[item.char]?.mastered);
  const time = (item:HanziItem)=>progress[item.char].nextReviewAt ?? 0;
  const due = mastered.filter(item=>time(item)<=now).sort((a,b)=>
    Number(!!progress[b.char].reviewMissed)-Number(!!progress[a.char].reviewMissed) || time(a)-time(b));
  const upcoming = mastered.filter(item=>time(item)>now).sort((a,b)=>time(a)-time(b));
  return {mastered,due,upcoming};
}
