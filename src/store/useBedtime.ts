import { useCallback, useLayoutEffect, useState } from 'react';
import { bedtimeDeadline, isBedtime, nextBedtimeChange, type BedtimeMinutes } from '../utils/bedtime';
import { setPaused } from '../utils/activity';

export function useBedtime() {
  const [asleep, setAsleep] = useState(() => isBedtime());
  // Keep the adult's permission local to this page. Reloading never grants access.
  const [until, setUntil] = useState(0);
  const relock = useCallback(() => setUntil(0), []);
  function unlock(minutes: BedtimeMinutes) {
    if (!document.hidden) setUntil(bedtimeDeadline(new Date(), minutes));
  }
  useLayoutEffect(() => {
    let timer: number;
    function check() {
      window.clearTimeout(timer);
      const now = new Date();
      const night = isBedtime(now);
      const remaining = until - now.getTime();
      const sleep = night && remaining <= 0;
      if (until && (!night || sleep)) setUntil(0);
      // Notify recording and playback handlers before their views unmount.
      if (sleep) setPaused(true);
      setAsleep(sleep);
      // Re-evaluate local time after timezone or system clock changes as well.
      timer = window.setTimeout(check, Math.min(nextBedtimeChange(now), 60_000,
        remaining > 0 ? remaining : Infinity));
    }
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('focus', check);
    };
  }, [until]);
  return { asleep, until, unlock, relock };
}
