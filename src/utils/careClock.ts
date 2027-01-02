export interface CareClock {
  usedMs: number;
  // null is active, zero requires a parent, positive values are absolute deadlines.
  restUntil: number | null;
}

export const freshClock = (): CareClock => ({ usedMs: 0, restUntil: null });

export function parseClock(raw: string | null, legacy: string | null): CareClock {
  if (raw === null) {
    const seconds = Number(legacy);
    return {usedMs: Number.isSafeInteger(seconds) && seconds > 0 ? Math.min(seconds,40*60)*1000 : 0, restUntil:null};
  }
  try {
    const v = JSON.parse(raw);
    if (Number.isSafeInteger(v.usedMs) && v.usedMs >= 0 &&
        (v.restUntil === null || (Number.isSafeInteger(v.restUntil) && v.restUntil >= 0))) {
      return {usedMs:v.usedMs, restUntil:v.restUntil};
    }
  } catch { /* Ignore malformed transient timers independently of the save. */ }
  return freshClock();
}

export function advanceClock(clock: CareClock, deltaMs: number, now: number, limitMinutes: number, restMinutes = 0) {
  if (clock.restUntil !== null) {
    const finished = !limitMinutes || (clock.restUntil > 0 && now >= clock.restUntil);
    return {clock: finished ? freshClock() : clock, minutes:0};
  }
  const limit = limitMinutes * 60000;
  const used = clock.usedMs + Math.max(0,deltaMs);
  const billed = limit ? Math.min(limit, used) : used;
  const minutes = Math.max(0, Math.floor(billed/60000) - Math.floor(clock.usedMs/60000));
  const restUntil = limit && used >= limit ? (restMinutes ? now + restMinutes * 60000 : 0) : null;
  return {clock:{usedMs:limit ? billed : billed % 60000,restUntil}, minutes};
}
