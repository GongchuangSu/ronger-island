import { useState } from 'react';
import { cards, labels, skillName, subjects, themeId, themes, applicationId } from '../data/practice';
import { useApp } from '../store/AppContext';
import { applicationReport, availableApplications, foundationFor, themeFor } from '../utils/learning';

export function CoursePath() {
  const {state,startPractice}=useApp();
  const date=state.dailyQuest.date;
  const [topic,setTopic]=useState(themeFor(date).id);
  const results=applicationReport(state.learning,date);
  const sources=subjects.flatMap(s=>([5,6,7] as const).map(level=>themeId(topic,level,s)));
  const ready=new Set(availableApplications(state.learning,date,sources));
  const dates=new Set(state.learning?.history.filter(a=>a.date===date).map(a=>a.id));
  return <section className="rounded-2xl bg-[#F0F7FF] p-4 space-y-3">
    <h3 className="font-bold text-lg">换个场景，还会用吗？</h3>
    <p className="text-sm">近七天，孩子当天先独立答对主题题，再挑战相同知识点的场景题。只统计实际尝试的场景题，每题每天看第一次回答。隔天订正和原题复测另计。</p>
    {results.map(row=><p key={row.subject}>
      <strong>{labels[row.subject]}</strong> · {row.tested ?
        '场景题独立答对 '+row.independent+'/'+row.tested+'，帮助下答对 '+row.helped+'，首次答错 '+row.wrong :
        '暂无成对练习'}
    </p>)}
    <details>
      <summary className="cursor-pointer font-bold py-3">查看分龄路径，选一道练习</summary>
      <label className="flex items-center gap-3">选择主题
        <select className="bg-white p-3 border rounded-xl" value={topic} onChange={e=>setTopic(e.target.value)}>
          {themes.map(t=><option key={t.id} value={t.id}>{t.word}</option>)}
        </select>
      </label>
      <p className="text-sm mt-3">可从任一档开始，不改变起步年龄。主题题首次独立答对后可选场景题。若需要帮助，可先练基础题，明天再试原题。</p>
      {subjects.map(subject=><div key={subject} className="mt-3">
        <h4 className="font-bold">{labels[subject]}</h4>
        <div className="grid gap-2 sm:grid-cols-3">
          {([5,6,7] as const).map(level=>{
            const id=themeId(topic,level,subject);
            const app=applicationId(id);
            const pending=state.learning?.pending;
            const support=pending?.[id] && foundationFor(id);
            const retry=!pending?.[id] && pending?.[app];
            const action=ready.has(app) || retry ? app : id;
            return <div key={id} className="bg-white rounded-xl p-3">
              <p className="font-bold">{level} 岁档 · {skillName(subject,level,topic)}</p>
              <p className="text-sm my-1">{pending?.[id] ? '主题题待巩固' : pending?.[app] ? '场景题待巩固' :
                dates.has(app) ? '今天已练场景题' : ready.has(app) ? '可以换个场景' : '从主题题开始'}</p>
              <button className="text-[#175B45] font-bold py-3 underline"
                aria-label={labels[subject]+level+'岁档'+(action===id?'练主题题':'练场景题')}
                onClick={()=>startPractice([action])}>{retry?'复习场景题':action===id?'练主题题':'练场景题'}</button>
              {support && <button className="block text-left py-3 text-[#1D5B99] font-bold"
                onClick={()=>startPractice([support])}>先练基础 · {cards.get(support)!.topic}</button>}
            </div>;
          })}
        </div>
      </div>)}
    </details>
  </section>;
}
