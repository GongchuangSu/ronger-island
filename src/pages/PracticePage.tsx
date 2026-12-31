import { useEffect, useState } from 'react';
import { cards, labels, type Card } from '../data/practice';
import { useApp } from '../store/AppContext';
import { planFor } from '../utils/learning';
import { speakEn, speakZh, stopSpeaking } from '../utils/speech';
import { playSuccess, playTryAgain } from '../utils/sound';

const primary = 'btn-tactile bg-[#18774F] text-white font-bold px-6 py-3 rounded-full';

function shuffle(items:string[]) {
  const choices = [...items];
  for (let i=choices.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [choices[i],choices[j]] = [choices[j],choices[i]];
  }
  return choices;
}

function read(card: Card) {
  if (card.audio && card.en) speakEn(card.audio);
  else speakZh(card.audio || card.prompt);
}

function Question({id,next,last}: {id:string; next:()=>void; last:boolean}) {
  const {state,recordAnswer,recordHint} = useApp();
  const card = cards.get(id)!;
  const [choices] = useState(()=>shuffle(card.choices));
  const [hinted,setHinted] = useState(false);
  const [picked,setPicked] = useState('');
  const solved = picked===card.answer;
  useEffect(()=>{
    read(card);
    return () => stopSpeaking();
  },[card]);

  function pick(value:string) {
    if (solved) return;
    const correct = value===card.answer;
    setPicked(value);
    recordAnswer(id,correct,hinted);
    if (correct) {
      playSuccess();
      if (card.en) speakEn(card.explanation.split(/[^\x00-\x7F]/)[0]);
    } else playTryAgain();
  }
  return <>
    <h2 className="text-xl sm:text-2xl font-bold">{card.prompt}</h2>
    {card.visual && <p className="text-2xl my-5 whitespace-pre-line break-words">{card.visual}</p>}
    <div className="flex justify-center gap-3 text-[#146545] font-bold">
      <button className="p-3" onClick={()=>read(card)}>🔊 再听一遍</button>
      {!solved && <button className="p-3" onClick={()=>{recordHint(id);setHinted(true);}}>💡 看提示</button>}
    </div>
    {hinted && !solved && <p className="bg-amber-50 p-3 rounded-xl">{card.hint}</p>}
    <div className="flex flex-wrap justify-center gap-3 my-5">
      {choices.map(value=><button key={value} disabled={solved} onClick={()=>pick(value)}
        className={'btn-tactile min-w-20 min-h-16 px-4 py-3 rounded-2xl text-xl font-bold border-2 '+
          (picked!==value?'border-[#B8D3E7] bg-sky-50':solved?'bg-green-100 border-green-700':'bg-orange-100 border-orange-500')}>
        {value}
      </button>)}
    </div>
    {!solved && <button
      className="rounded-xl p-3 text-[#526475] font-bold bg-slate-50 mb-3"
      disabled={state.dailyQuest.assisted?.includes(id)}
      onClick={() => recordHint(id,true)}>
      {state.dailyQuest.assisted?.includes(id) ? '已记录家长帮助' : '家长帮了我'}
    </button>}
    <p role="status"  className="mb-4">{solved?'答对啦！'+card.explanation:picked?'再想一想，也可以看看提示。':''}</p>
    {solved && <button className={primary} onClick={next}>{last?'完成练习':'下一题'}</button>}
  </>;
}

export default function PracticePage() {
  const {state, practiceIds, setActiveTab, claimDailyChest} = useApp();
  const [index,setIndex] = useState(0);
  const id = practiceIds[index];
  const {theme,steps} = planFor(state);
  const today = new Map(state.learning?.history.filter(a=>a.date===state.dailyQuest.date).map(a=>[a.id,a]));
  const answered = practiceIds.map(key=>today.get(key));
  const independent = answered.filter(row=>row?.result==='right').length;
  const pending = practiceIds.filter(key=>state.learning?.pending[key]).length;
  const themed = practiceIds.some(key=>key.startsWith('theme:'+theme.id+':'));
  return <div className="max-w-2xl mx-auto px-4 py-8 pb-32 text-[#1F2D3A]">
    <div className="flex items-center justify-between mb-5">
      <button className="p-3 font-bold" onClick={()=>setActiveTab('home')}>← 返回首页</button>
      {id && <span>{labels[cards.get(id)!.subject]} · {index+1} / {practiceIds.length}</span>}
    </div>
    <section className="bg-white rounded-[2rem] border border-[#E6DFD1] shadow-sm p-6 sm:p-10 text-center">
      {id ? <Question key={id} id={id} last={index===practiceIds.length-1}
        next={()=>{setIndex(index+1);window.scrollTo(0,0);}}/> :
        <>
          <h2 className="text-2xl font-bold">🌟 这轮练习完成啦！</h2>
          <p className="mt-5">这些题今天第一次就自己答对了 {independent} 道。</p>
          <p className="my-3">{pending ? '还有 '+pending+' 道题，明天再自己试一次吧！' : '试着把解题方法讲给家人听吧！'}</p>
          {themed && <p className="my-5">亲子挑战 · {theme.activity}</p>}
          {steps.every(s=>s.done) && !state.dailyQuest.chestClaimed &&
            <button className={primary} onClick={claimDailyChest}>打开今日大宝箱 (+10 星)</button>}
          {state.dailyQuest.chestClaimed && <p>今日大宝箱已领取！</p>}
        </>}
    </section>
  </div>;
}
