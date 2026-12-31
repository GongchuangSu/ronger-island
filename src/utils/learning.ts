import { cardSubjects } from '../data/courseIndex.ts';
import { applicationId, subjects, themeId, themes, type Level, type Subject } from '../data/themes.ts';
import type { PersistedState } from '../types';

interface Attempt {
  date: string;
  id: string;
  result: 'right' | 'wrong' | 'help';
  solved: boolean;
  review: boolean;
  assisted?: boolean;
  // A later miss must not overwrite first-attempt accuracy or extend a streak.
  setback?: boolean;
  // Set only when the base question was answered independently before this one.
  paired?: boolean;
}
export interface LearningLog {
  history: Attempt[];
  pending: Record<string, string>;
}
const day = (date:string) => Date.parse(date + 'T00:00:00Z') / 86400000;
// Stored dates are sortable ISO calendar keys. Parse only the window boundary.
const daysBefore = (date: string, offset: number) =>
  new Date((day(date) - offset) * 86400000).toISOString().slice(0, 10);
const validDate = (date:string) => typeof date==='string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
  Number.isFinite(day(date)) && new Date(day(date)*86400000).toISOString().startsWith(date);

export function validLog(log: LearningLog) {
  if (!log || !Array.isArray(log.history) || log.history.length > cardSubjects.size*30 ||
      !log.pending || typeof log.pending !== 'object' || Array.isArray(log.pending)) return false;
  const seen = new Set<string>();
  const independent = new Set<string>();
  const valid = Object.entries(log.pending).every(([id,date])=>cardSubjects.has(id) && validDate(date)) &&
    log.history.every(a=>{
      if (!a || !cardSubjects.has(a.id) || !validDate(a.date) || seen.has(a.date+a.id)) return false;
      seen.add(a.date+a.id);
      if (a.result==='right') independent.add(a.date+a.id);
      return (a.paired === undefined || (a.paired === true && a.id.startsWith('apply:') && !a.review)) &&
        (a.setback === undefined || typeof a.setback === 'boolean') &&
        (a.assisted === undefined || typeof a.assisted === 'boolean') && ['right','wrong','help'].includes(a.result) && typeof a.review==='boolean' &&
        typeof a.solved==='boolean' && (a.solved || a.result==='wrong');
    });
  return valid && log.history.every(a=>!a.paired ||
    independent.has(a.date+a.id.replace(/^apply:/,'theme:')));
}

export function attempt(log: LearningLog | undefined, date:string, id:string, correct:boolean, hinted:boolean, assisted=false): LearningLog {
  if (!cardSubjects.has(id)) throw new Error('未知练习');
  const first = daysBefore(date, 29);
  const history = (log?.history ?? []).filter(a=>a.date>=first && a.date<=date);
  const index = history.findIndex(a=>a.date===date && a.id===id);
  const pending = {...log?.pending};
  if (index >= 0) {
    if (assisted) history[index] = {...history[index], assisted:true};
    if (correct) history[index] = {...history[index], solved:true};
    if (!correct || hinted || assisted) {
      pending[id] = date;
      if (history[index].result === 'right') history[index] = {...history[index], setback:true};
    }
  } else {
    const review = !!pending[id] && pending[id]<date;
    const result = !correct ? 'wrong' : hinted || assisted ? 'help' : 'right';
    const row: Attempt = {id,date,result,review,solved:correct,assisted};
    if (id.startsWith('apply:') && !review) {
      const base = id.replace(/^apply:/,'theme:');
      if (availableApplications(log,date,[base]).includes(id)) row.paired = true;
    }
    history.push(row);
    if (result!=='right') pending[id] = date;
    else if (review) delete pending[id];
  }
  return {history,pending};
}

const needsPractice = (row: Attempt) => row.result !== 'right' || !!row.setback || !!row.assisted;

function reviewQueue(log: LearningLog | undefined, date: string) {
  const dates = log?.pending ?? {};
  // Oldest first to prevent starvation. Break ties by recent difficulty.
  const misses = new Map<string, number>();
  const first = daysBefore(date, 29);
  for (const row of log?.history ?? []) {
    if (row.date >= first && row.date <= date && needsPractice(row) && dates[row.id]) {
      misses.set(row.id, (misses.get(row.id) ?? 0) + 1);
    }
  }
  const pending = Object.keys(dates).sort((a, b) =>
    dates[a].localeCompare(dates[b]) || (misses.get(b) ?? 0) - (misses.get(a) ?? 0));
  return {pending, due: pending.filter(id => dates[id] < date)};
}

function summarize(log: LearningLog | undefined, date: string, previous: boolean) {
  const first = daysBefore(date, previous ? 7 : 6);
  const days = new Set<string>();
  let reviews = 0, passed = 0;
  const stats = subjects.map(subject => ({
    subject, total: 0, right: 0, help: 0, corrected: 0, wrong: 0, ratio: 1,
  }));
  const groups = new Map(stats.map(row => [row.subject, row]));
  for (const row of log?.history ?? []) {
    if (row.date < first || (previous ? row.date >= date : row.date > date)) continue;
    // Optional extensions must not change the baseline for tomorrow's level.
    if (previous && row.id.startsWith('apply:')) continue;
    days.add(row.date);
    if (row.review) {
      reviews++;
      if (row.result === 'right') passed++;
    }
    const group = groups.get(cardSubjects.get(row.id)!)!;
    group.total++;
    group[row.result]++;
    if (row.result === 'wrong' && row.solved) group.corrected++;
  }
  for (const row of stats) if (row.total) row.ratio = row.right / row.total;
  return {days: days.size, reviews, passed, stats};
}

export function report(log: LearningLog | undefined, date:string, previous=false) {
  return {...summarize(log, date, previous), ...reviewQueue(log, date)};
}

export function themeFor(date:string) {
  return themes[day(date)%themes.length];
}

export const flags = {hanzi:'hanziDone',math:'mathDone',english:'storyOrEnglishDone'} as const;
export function dailySteps({settings,learning,dailyQuest:q}: PersistedState) {
  const age = settings.age ?? 6;
  const theme = themeFor(q.date);
  const stats = summarize(learning,q.date,true).stats;
  if (settings.adaptive!==false) stats.sort((a,b)=>a.ratio-b.ratio);
  return stats.map(({subject,ratio,total})=>{
    const offset = settings.adaptive===false || total<4 ? 0 : ratio<0.6 ? -1 : ratio>=0.9 ? 1 : 0;
    const level = Math.max(5,Math.min(7,age+offset)) as Level;
    return {subject,level,id:themeId(theme.id,level,subject),done:q[flags[subject]]};
  });
}

export function planFor(state: PersistedState) {
  const {settings,learning,dailyQuest:q} = state;
  const age = settings.age ?? 6;
  const theme = themeFor(q.date);
  const steps = dailySteps(state);
  const {due,pending} = reviewQueue(learning,q.date);
  const weekAgo = daysBefore(q.date,7);
  const anchors = new Set<string>();
  const today = new Map<string,Attempt>();
  for (const row of learning?.history ?? []) {
    if (row.date === weekAgo && row.result === 'right') anchors.add(row.id);
    if (row.date === q.date) today.set(row.id,row);
  }
  // A regular station can test retention without adding a fourth station.
  const stations = steps.filter(s=>!s.done).map(s=>s.id);
  const weekly = [...anchors].filter(id=>!today.has(id) && !learning?.pending[id]);
  const extra = weekly.filter(id=>!stations.includes(id));
  const reviewedToday = [...today.values()].filter(row =>
    row.review || (anchors.has(row.id) && !steps.some(s=>s.id===row.id))).length;
  const reviews = [...due,...extra].slice(0,Math.max(0,age-4-reviewedToday));
  const ids = [...reviews,...stations];
  return {age,theme,steps,pending,due,weekly,reviews,ids:[...new Set(ids)]};
}

// Derive evidence from the existing log so old saves need no migration.
// Count only uninterrupted independent first attempts on different dates.
export function evidence(log: LearningLog | undefined, date: string) {
  const first = daysBefore(date,29);
  const groups = new Map<string,Attempt[]>();
  for (const row of log?.history ?? []) {
    if (row.date < first || row.date > date) continue;
    const rows = groups.get(row.id) ?? [];
    rows.push(row);
    groups.set(row.id,rows);
  }
  for (const id of Object.keys(log?.pending ?? {})) {
    if (!groups.has(id)) groups.set(id,[]);
  }
  return [...groups].map(([id,rows])=>{
    rows.sort((a,b)=>b.date.localeCompare(a.date));
    const pending = log?.pending[id];
    const last = rows[0];
    let streak = 0;
    if (!pending) {
      for (const row of rows) {
        if (needsPractice(row)) break;
        streak++;
      }
    }
    const status = streak >= 2 ? 'repeated' : streak === 1 ? 'once' : 'pending';
    return {id,subject:cardSubjects.get(id)!,status,streak,last,date:pending ?? last.date,
      misses:rows.filter(needsPractice).length};
  }).sort((a,b)=>b.date.localeCompare(a.date));
}

// A challenge is optional and is never substituted for an overdue review.
export function availableApplications(log: LearningLog | undefined, date:string, sources:string[]) {
  if (!log || !sources.length) return [];
  const today = new Map(log.history.filter(a=>a.date===date).map(a=>[a.id,a]));
  const weekAgo = daysBefore(date,7);
  const scheduled = new Set(log.history.filter(a=>a.date===weekAgo && a.result==='right').map(a=>a.id));
  const ready: string[] = [];
  for (const id of new Set(sources)) {
    const row = today.get(id);
    if (!id.startsWith('theme:') || !row || needsPractice(row) || log.pending[id]) continue;
    const target = applicationId(id);
    if (cardSubjects.has(target) && !scheduled.has(target) && !today.has(target) && !log.pending[target]) ready.push(target);
  }
  return ready;
}

export function applicationReport(log: LearningLog | undefined, date:string) {
  const first = daysBefore(date,6);
  const rows = log?.history ?? [];
  const bases = new Set(rows.filter(a=>a.result==='right').map(a=>a.date+a.id));
  return subjects.map(subject=>{
    const pairs = rows.filter(a=>a.date>=first && a.date<=date && a.paired &&
      cardSubjects.get(a.id)===subject && bases.has(a.date+a.id.replace(/^apply:/,'theme:')));
    return {subject, tested:pairs.length, independent:pairs.filter(a=>a.result==='right').length,
      helped:pairs.filter(a=>a.result==='help').length, wrong:pairs.filter(a=>a.result==='wrong').length};
  });
}

// Match the same exercise on exact local calendar dates. Missing follow-ups are
// reported separately so skipping a question neither improves nor lowers accuracy.
export function followUps(state: PersistedState) {
  const today = day(state.dailyQuest.date);
  const rows = state.learning?.history ?? [];
  const byDate = new Map(rows.map(a => [day(a.date) + ':' + a.id, a]));
  const inWeek = (n: number) => n <= today && n > today - 7;
  let practicedBetween = 0;
  function measure(interval: number) {
    let eligible = 0, tested = 0, passed = 0;
    for (const a of rows) {
      const due = day(a.date) + interval;
      if (!inWeek(due) || (interval === 1 ? !needsPractice(a) : a.result !== 'right')) continue;
      eligible++;
      const retry = byDate.get(due + ':' + a.id);
      if (!retry) continue;
      if (interval === 7) {
        for (let d = due-6; d < due; d++) {
          if (byDate.has(d + ':' + a.id)) {
            practicedBetween++;
            break;
          }
        }
      }
      tested++;
      if (retry.result === 'right') passed++;
    }
    return { tested, passed, missed: eligible - tested };
  }
  const themed = rows.filter(a => inWeek(day(a.date)) && a.id.startsWith('theme:'));
  return {
    tomorrow: measure(1),
    week: measure(7),
    practicedBetween,
    independent: themed.filter(a => a.result === 'right').length,
    total: themed.length,
    assisted: themed.filter(a => a.assisted).length,
    offline: new Set(state.completedLifeTaskDates.filter(d => inWeek(day(d)))).size,
  };
}

// Offer a scaffold without changing the daily plan or treating a lower level
// as completion of the harder exercise. Reverse counting needs addition first.
export function foundationFor(id:string) {
  const [kind,theme,grade]=id.split(':');
  const subject=cardSubjects.get(id);
  if (kind!=='theme' || !subject || grade==='5') return null;
  const index=themes.findIndex(t=>t.id===theme);
  if (subject==='math' && grade==='7' && index%2===1) {
    return themeId(themes[index-1].id,6,'math');
  }
  return themeId(theme,grade==='7'?6:5,subject);
}
