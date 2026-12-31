import { useLayoutEffect, useRef } from 'react';
import { activityEvent, isPaused } from './activity';

export function useOnPause(callback: () => void) {
  const latest = useRef(callback);
  useLayoutEffect(() => { latest.current = callback; });
  useLayoutEffect(() => {
    function onChange() { if (isPaused()) latest.current(); }
    document.addEventListener(activityEvent, onChange);
    return () => document.removeEventListener(activityEvent, onChange);
  }, []);
}
