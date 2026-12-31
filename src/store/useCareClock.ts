import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { advanceClock, freshClock, parseClock } from '../utils/careClock';
import { persist, readRaw, scoped } from './storage';
import { todayKey } from './defaults';
import type { AppSettings, PersistedState } from '../types';

const elapsed = () => Math.floor(performance.now());
const key = scoped('ronger_care_clock_v2');
const legacyKey = scoped('ronger_session_seconds');

function loadClock() {
  let raw = null, legacy = null;
  try { raw = readRaw(key); } catch { /* In-memory clock still works. */ }
  try { legacy = sessionStorage.getItem(legacyKey); } catch { /* Optional migration. */ }
  return parseClock(raw,legacy);
}

export function useCareClock(settings: AppSettings, setState: Dispatch<SetStateAction<PersistedState>>, asleep: boolean) {
  const {eyeCareMinutes: limit, restMinutes = 0} = settings;
  const [initial] = useState(loadClock);
  const clock = useRef(initial);
  const last = useRef(elapsed());
  const [restUntil, setRestUntil] = useState(initial.restUntil);
  const unlockEyeCare = useCallback(() => {
    last.current = elapsed();
    clock.current = freshClock();
    persist(key,clock.current);
    setRestUntil(null);
  }, []);

  useEffect(() => {
    if (asleep) return;
    let visible = !document.hidden;
    let lastSave = elapsed();
    last.current = lastSave;
    const save = () => {
      lastSave = elapsed();
      if (persist(key,clock.current)) {
        try { sessionStorage.removeItem(legacyKey); } catch { /* Optional migration. */ }
      }
    };
    function tick(flush = false) {
      const now = elapsed();
      const result = advanceClock(clock.current,visible ? now-last.current : 0,Date.now(),limit,restMinutes);
      last.current = now;
      const changed = result.clock.restUntil !== clock.current.restUntil;
      clock.current = result.clock;
      if (result.minutes) {
        const date = todayKey();
        setState(prev=>({...prev,dailyMinutes:{
          ...prev.dailyMinutes,[date]:(prev.dailyMinutes[date] ?? 0)+result.minutes,
        }}));
      }
      if (changed) setRestUntil(result.clock.restUntil);
      if (changed || flush || result.minutes || (visible && result.clock.restUntil === null && now-lastSave >= 15000)) save();
    }
    function hide() {
      if (visible) tick(true);
      visible = false;
    }
    function resume() {
      if (visible || document.hidden) return;
      clock.current = loadClock();
      setRestUntil(clock.current.restUntil);
      tick();
      visible = true;
    }
    function visibility() { if (document.hidden) hide(); else resume(); }
    function sync(e: StorageEvent) {
      if (e.key !== key) return;
      const incoming = loadClock();
      if (incoming.restUntil === null && clock.current.restUntil === null && visible && incoming.usedMs > 0) return;
      clock.current = incoming;
      last.current = elapsed();
      setRestUntil(incoming.restUntil);
    }
    tick();
    const timer = window.setInterval(()=>{ if (visible) tick(); },1000);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',resume);
    window.addEventListener('storage',sync);
    return () => {
      hide();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',hide);
      window.removeEventListener('pageshow',resume);
      window.removeEventListener('storage',sync);
    };
  },[limit,restMinutes,setState,asleep]);
  return {restUntil, eyeCareLocked: restUntil !== null, unlockEyeCare};
}
