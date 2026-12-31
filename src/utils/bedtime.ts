// Local wall time, including the early hours of the following calendar day.
export const sleepHour = 21;
export const wakeHour = 7;
export type BedtimeMinutes = 10 | 30;

export function isBedtime(now = new Date()) {
  return now.getHours() >= sleepHour || now.getHours() < wakeHour;
}

export function nextBedtimeChange(now: Date) {
  const next = new Date(now);
  if (now.getHours() >= sleepHour) next.setDate(next.getDate() + 1);
  next.setHours(isBedtime(now) ? wakeHour : sleepHour, 0, 0, 0);
  return next.getTime() - now.getTime();
}

export function bedtimeDeadline(now: Date, minutes: BedtimeMinutes) {
  if (!isBedtime(now)) return 0;
  return now.getTime() + Math.min(minutes * 60_000, nextBedtimeChange(now));
}
