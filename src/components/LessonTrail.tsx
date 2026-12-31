import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { planFor } from '../utils/learning';
import { cardSubjects } from '../data/courseIndex';
import { skillName, themeId, type Level } from '../data/themes';

const examples: Partial<Record<string, readonly [string,string,string]>> = {
  看图数数: ['● ● ● ●', '从左往右，每个点只数一次。', '1、2、3、4，最后一个数就是总数。'],
  图形配对: ['△　找朋友　□　△', '沿着边走一圈，数数有几条边。', '三角形有三条边，右边的 △ 和它一样。'],
  贴纸加法: ['● ● ●　+　○ ○', '先数实心点，再接着数空心点。', '从 3 往后数两下，4、5。所以 3 + 2 = 5。'],
  找规律: ['● ○ ○　● ○ ○　？', '找出重复出现的一组。', '每组都是一个实心点、两个空心点。下一组从 ● 开始。'],
  倒推数量: ['送出 2 张，又送出 1 张。还剩 4 张，原来有几张？', '从剩下的 4 张开始，先拿回最后送出的 1 张。', '再拿回前面的 2 张。4 + 1 + 2 = 7，原来有 7 张。'],
};

export function LessonTrail({subject}: {subject:'english'|'math'}) {
  const {state,startPractice} = useApp();
  const plan = planFor(state);
  const today = plan.steps.find(s=>s.subject===subject)!;
  const [selected,setSelected] = useState<Level>();
  const [step,setStep] = useState(0);
  const level = selected ?? today.level;
  const skill = (n:Level) => skillName(subject,n,plan.theme.id);
  const review = plan.pending.filter(id=>cardSubjects.get(id)===subject).slice(0,3);
  const example = examples[skill(level)];
  return <section className="lesson-trail" aria-label="分级练习">
    <div className="flex flex-wrap items-center gap-2">
      <strong>{level===today.level ? `推荐 ${level} 岁档` : `已选 ${level} 岁档`}</strong>
      <button className="lesson-action ml-auto" onClick={()=>startPractice([themeId(plan.theme.id,level,subject)])}>练一练 · {skill(level)}</button>
      {!!review.length && <button onClick={()=>startPractice(review)}>{subject==='english'?'错词':'错题'}复习 · {review.length}</button>}
    </div>
    <details>
      <summary>换个难度{example && ' · 看分步示范'}</summary>
      <div className="flex flex-wrap gap-2">
        {([5,6,7] as const).map(n=><button key={n} aria-pressed={level===n} onClick={()=>{setSelected(n);setStep(0)}}>{n} 岁 · {skill(n)}</button>)}
      </div>
      {example && <div className="mt-3" aria-live="polite">
        <p className="text-xl font-bold">{example[0]}</p>
        {example.slice(1,step+1).map(line=><p className="my-2" key={line}>{line}</p>)}
        <button className="mt-2" onClick={()=>setStep((step+1)%3)}>{['想一想','看解法','再看一遍'][step]}</button>
      </div>}
    </details>
  </section>;
}
