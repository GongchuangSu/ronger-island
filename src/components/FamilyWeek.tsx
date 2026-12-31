import { useMemo, useState } from 'react';
import { CalendarDays, Sunrise } from 'lucide-react';
import { cards, labels, skillName } from '../data/practice';
import { useApp } from '../store/AppContext';
import { familyWeek } from '../utils/familyWeek';
import './FamilyWeek.css';

const stamp = (date:string) => date.slice(5).replace('-', '/');
const daysOfWeek = '日一二三四五六';

export function FamilyWeek() {
  const {state} = useApp();
  const week = useMemo(()=>familyWeek(state),[state.learning,state.dailyQuest,state.settings,state.completedLifeTaskDates]);
  const {days, plan, reviews} = week;
  const [selected, select] = useState(()=>[...days].reverse().find(d=>d.answers.length || d.offline)?.date);
  const day = days.find(d=>d.date===selected) ?? days[6];
  const peak = Math.max(1,...days.map(d=>d.answers.length));
  return <section className="family-week" aria-label="家庭学习回顾">
    <div className="week-history">
      <h2><CalendarDays aria-hidden="true"/>近七天足迹</h2>
      <p>{week.total ? <>答题 <b>{week.active}</b> 天 · 首次独立答对 <b>{week.independent} / {week.total}</b> 题</> :
        '还没有答题记录，可以从首页任选一站。'}</p>
      <div className="week-days" role="group" aria-label="按日期查看答题记录">
        {days.map((d,i)=><button key={d.date} type="button" aria-pressed={d.date===day.date}
          aria-label={d.date+'，答题 '+d.answers.length+' 道，首次独立答对 '+d.independent+' 道'+(d.offline?'，已完成离屏任务':'')}
          onClick={()=>select(d.date)}>
          {i===6?'今天':'周'+daysOfWeek[new Date(d.date).getUTCDay()]}
          <span aria-hidden="true"><i style={{height:(d.answers.length/peak*100)+'%'}}/></span>
          <b>{d.answers.length || '–'}</b>
        </button>)}
      </div>
      <div className="week-detail">
        <p aria-live="polite"><strong>{stamp(day.date)}</strong> · {day.answers.length ?
          '首次独立答对 '+day.independent+' / '+day.answers.length+' 题' : '当天无答题记录'}
          {day.offline && ' · 离屏任务已打卡'}</p>
        {!!day.answers.length && <ul tabIndex={0} aria-label="当日逐题记录">
          {day.answers.map(a=>{
            const card = cards.get(a.id)!;
            const result = a.result==='wrong' ? a.solved?'答错后订正':'答错待订正' :
              a.result==='help'?'提示后答对':a.setback?'独立答对后需巩固':'独立答对';
            return <li key={a.id}><span>{labels[card.subject]} · {card.topic}</span><strong className={a.result==='right' && !a.setback ? undefined : 'needs-review'}>{result}</strong></li>;
          })}
        </ul>}
      </div>
      <small>柱高表示答题数，同题每天只计一次。点日期看详情。</small>
    </div>
    <div className="week-next">
      <h2><Sunrise aria-hidden="true"/>明天怎么练？</h2>
      <p>{stamp(week.tomorrow)} · {plan.theme.word} · 共 {plan.ids.length} 题</p>
      {reviews.length ? <ul>{reviews.map(r=><li key={r.id}>
        <strong>{cards.get(r.id)!.topic}</strong>
        <p>{r.pendingSince ? stamp(r.pendingSince)+' 留下的待巩固题' : '七天前独立答对，再试一次'}
          {r.station && ' · 在主题站完成'}</p>
      </li>)}</ul> : <p className="week-clear">没有安排复测，直接从第一站开始。</p>}
      <ol>{plan.steps.map((s,i)=><li key={s.id}>
        <b>{i+1}</b> {labels[s.subject]} · {skillName(s.subject,s.level,plan.theme.id)}
        <span>{s.level} 岁档</span>
      </li>)}</ol>
      <p>亲子小游戏 · {plan.theme.activity}</p>
      <small>按当前记录预估，今天继续练习或调整设置后会更新。</small>
    </div>
  </section>;
}
