import type { PersistedState } from '../types';
import { emptyDailyQuest } from '../store/defaults.ts';
import { planFor } from './learning.ts';

// Calendar keys represent local days. UTC arithmetic avoids daylight-saving jumps.
export function familyWeek(state: PersistedState) {
  const today = Date.parse(state.dailyQuest.date);
  const key = (offset: number) => new Date(today + offset * 86400000).toISOString().slice(0,10);
  const rows = state.learning?.history ?? [];
  const days = Array.from({length:7}, (_,i)=>{
    const date = key(i-6);
    const answers = rows.filter(row=>row.date===date);
    return {
      date, answers,
      independent: answers.filter(row=>row.result==='right').length,
      offline: state.completedLifeTaskDates.includes(date),
    };
  });
  const tomorrow = key(1);
  const plan = planFor({...state, dailyQuest:emptyDailyQuest(tomorrow)});
  const stations = new Set(plan.steps.map(step=>step.id));
  const reviews = plan.ids.filter(id=>plan.reviews.includes(id) || plan.weekly.includes(id)).map(id=>({
    id, station:stations.has(id),
    pendingSince:state.learning?.pending[id],
  }));
  return {
    days, tomorrow, plan, reviews,
    active:days.filter(d=>d.answers.length).length,
    independent:days.reduce((total,d)=>total+d.independent,0),
    total:days.reduce((total,d)=>total+d.answers.length,0),
  };
}
