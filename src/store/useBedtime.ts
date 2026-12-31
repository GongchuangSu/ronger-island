import { useLayoutEffect, useState } from 'react';
import { isBedtime, nextBedtimeChange } from '../utils/bedtime';
import { setPaused } from '../utils/activity';

export function useBedtime() {
  const [asleep, setAsleep] = useState(() => isBedtime());
  useLayoutEffect(() => {
    let timer: number;
    function check() {
      window.clearTimeout(timer);
      const now = new Date();
      const sleep = isBedtime(now);
      // Notify recording and playback handlers before their views unmount.
      if (sleep) setPaused(true);
      setAsleep(sleep);
      // Re-evaluate local time after timezone or system clock changes as well.
      timer = window.setTimeout(check, Math.min(nextBedtimeChange(now), 60_000));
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
  }, []);
  return asleep;
}
