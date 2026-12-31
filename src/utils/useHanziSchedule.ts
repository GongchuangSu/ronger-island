import { useEffect, useState } from 'react';
import { HANZI_LIST } from '../data/hanziData';
import type { HanziProgress } from '../types';
import { hanziSchedule } from './hanziProgress';

export function useHanziSchedule(progress: Record<string,HanziProgress>) {
  const [,refresh] = useState(0);
  const schedule = hanziSchedule(HANZI_LIST,progress,Date.now());
  const next = schedule.upcoming[0];
  const deadline = next && progress[next.char].nextReviewAt;
  useEffect(()=>{
    if (!deadline) return;
    const update = ()=>refresh(n=>n+1);
    const timer = window.setTimeout(update,Math.min(2147483647,Math.max(0,deadline-Date.now()+10)));
    document.addEventListener('visibilitychange',update);
    return ()=>{
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',update);
    };
  },[deadline]);
  return schedule;
}

export function reviewTime(time:number) {
  return new Date(time).toLocaleString('zh-CN',{
    month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,
  });
}
