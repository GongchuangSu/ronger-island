import { useEffect, useRef, useState } from 'react';
import { cards, labels, type Card } from '../data/practice';
import { useApp } from '../store/AppContext';
import { availableApplications, planFor } from '../utils/learning';
import { speakEn, speakZh, stopSpeaking } from '../utils/speech';
import { playSuccess, playTryAgain } from '../utils/sound';

import { ArrowLeft, Check, Lightbulb, RotateCcw, Volume2 } from 'lucide-react';
import { assetUrl } from '../utils/asset';

const primary = 'practice-action btn-tactile';
const bunny = assetUrl('/images/mascot-bunny.webp');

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

function HanziPrompt({text, answer}: {text:string; answer?:string}) {
  return <>{Array.from(text, (char,i)=>char==='□' ?
    <span key={i} className="hanzi-blank">
      {answer || <span className="sr-only">空格</span>}
    </span> : char)}</>;
}

function Question({id,next,last,onSolved}: {id:string; next:()=>void; last:boolean; onSolved:()=>void}) {
  const {state,recordAnswer,recordHint} = useApp();
  const card = cards.get(id)!;
  const [choices] = useState(()=>shuffle(card.choices));
  const [hinted,setHinted] = useState(false);
  const [caption,setCaption] = useState(false);
  const autoRead = state.settings.readPracticeAloud !== false;
  const continueButton = useRef<HTMLButtonElement>(null);
  const [picked,setPicked] = useState('');
  const solved = picked===card.answer;
  const row = state.learning?.history.find(a=>a.date===state.dailyQuest.date && a.id===id);
  const feedback = !picked ? '' : !solved ? '再想一想，换一个试试！' :
    row?.result==='wrong' ? '订正成功！明天再来试试。' :
    row?.setback ? '这次答对了，明天再巩固一下！' :
    row?.result==='help' ? '在帮助下完成啦！明天自己试试。' :
    row?.review ? '这次自己答对了，复习成功！' : '自己答对啦！';
  useEffect(()=>{
    if (autoRead) read(card);
    return () => stopSpeaking();
  },[card,autoRead]);
  useEffect(()=>{
    if (solved) continueButton.current?.focus();
  },[solved]);

  function pick(value:string) {
    if (solved) return;
    const correct = value===card.answer;
    setPicked(value);
    recordAnswer(id,correct,hinted);
    if (correct) {
      onSolved();
      playSuccess();
      if (autoRead && card.en) speakEn(card.explanation.split(/[^\x00-\x7F]/)[0]);
    } else playTryAgain();
  }
  return <>
    <h2 tabIndex={-1} className="text-xl sm:text-2xl font-bold">{card.prompt}</h2>
    {card.visual && <p className="question-visual whitespace-pre-line break-words">
      {card.subject==='hanzi' && card.visual.includes('□')
        ? <HanziPrompt text={card.visual} answer={solved ? card.answer : undefined}/>
        : card.visual}
    </p>}
    <div className="question-tools">
      <button className="p-3" onClick={()=>read(card)}><Volume2 size={18}/>再听一遍</button>
      {!solved && card.audio && (card.en || !card.visual) && <button className="p-3"
        aria-expanded={caption} onClick={()=>{
          if (!caption) recordHint(id);
          setCaption(!caption);
        }}>{caption ? '收起文字' : '听不清？看文字（算提示）'}</button>}
      {!solved && <button className="p-3" onClick={()=>{recordHint(id);setHinted(true);}}><Lightbulb size={18}/>看提示</button>}
    </div>
    {caption && !solved && <p role="status" className="bg-sky-50 rounded-xl p-3">
      朗读内容 · <strong lang={card.en?'en':'zh-CN'}>{card.audio}</strong>
    </p>}
    {hinted && !solved && <p role="status" className="bg-amber-50 p-3 rounded-xl">{card.hint}</p>}
    <div className={'answer-grid'+(choices.some(value=>Array.from(value).length>4)?' long-options':'')}>
      {choices.map(value=><button key={value} aria-pressed={picked===value} disabled={solved} onClick={()=>pick(value)}
        className="btn-tactile answer-tile" data-result={picked===value ? solved?'correct':'retry':undefined}>
        {value}
        {picked===value && <span aria-hidden="true">{solved?<Check size={16}/>:<RotateCcw size={16}/>}</span>}
      </button>)}
    </div>
    <div role="status" aria-atomic="true" className={'answer-note '+(solved?'positive':'encouraging')}>
      {feedback && <>
        <img alt="绒绒" src={bunny}/>
        <div><strong>{feedback}</strong>{solved && <p>{card.explanation}</p>}</div>
      </>}
    </div>
    {!solved && <button
      className="help-request"
      disabled={state.dailyQuest.assisted?.includes(id)}
      onClick={() => recordHint(id,true)}>
      {state.dailyQuest.assisted?.includes(id) ? '已记录家长帮助' : '家长帮了我'}
    </button>}
    {solved && <button ref={continueButton} className={primary} onClick={next}>{last?'完成练习':'下一题'}</button>}
  </>;
}

export default function PracticePage() {
  const {state, practiceIds, setActiveTab, startPractice, claimDailyChest} = useApp();
  const [index,setIndex] = useState(0);
  const [finished,setFinished] = useState(0);
  const id = practiceIds[index];
  const panel = useRef<HTMLElement>(null);
  useEffect(()=>{
    panel.current?.querySelector('h2')?.focus({preventScroll:true});
  },[id]);
  const {theme,steps} = planFor(state);
  const remaining = steps.filter(step=>!step.done).map(step=>step.id);
  const today = new Map(state.learning?.history.filter(a=>a.date===state.dailyQuest.date).map(a=>[a.id,a]));
  const answered = practiceIds.map(key=>today.get(key));
  const independent = answered.filter(row=>row?.result==='right').length;
  const pending = practiceIds.filter(key=>state.learning?.pending[key]).length;
  const extras = availableApplications(state.learning,state.dailyQuest.date,practiceIds).slice(0,3);
  const themed = practiceIds.some(key=>key.startsWith('theme:'+theme.id+':'));
  return <div className="practice-world"><div className="max-w-2xl mx-auto">
    <div className="flex items-center justify-between mb-5">
      <button className="p-3 font-bold" onClick={()=>setActiveTab('home')}><ArrowLeft className="inline mr-1" size={18}/>返回首页</button>
      {id && <span>{id.startsWith('apply:') && '换个场景 · '}{labels[cards.get(id)!.subject]} · {index+1} / {practiceIds.length}</span>}
    </div>
    <div className="round-track" role="progressbar" aria-label="本轮已完成" aria-valuemin={0}
      aria-valuemax={practiceIds.length} aria-valuenow={finished}>
      <div style={{width: (finished/practiceIds.length*100)+'%'}}/>
    </div>
    <section ref={panel} className="practice-panel text-center">
      {id ? <Question key={id} id={id} onSolved={()=>setFinished(index+1)} last={index===practiceIds.length-1}
        next={()=>{setIndex(index+1);window.scrollTo(0,0);}}/> :
        <>
          <img src={bunny} className="finish-bunny" alt="绒绒"/>
          <h2 tabIndex={-1} className="text-2xl font-bold">🌟 这轮练习完成啦！</h2>
          <p className="round-score">今天首次独立答对 <strong>{independent} / {practiceIds.length}</strong> 道</p>
          <p className="my-3">{pending ? '还有 '+pending+' 道题，明天再自己试一次吧！' : '试着把解题方法讲给家人听吧！'}</p>
          {themed && <p className="my-5">亲子挑战 · {theme.activity}</p>}
          {remaining.length===0 && !state.dailyQuest.chestClaimed &&
            <button className={primary} onClick={claimDailyChest}>打开今日大宝箱 (+10 星)</button>}
          {state.dailyQuest.chestClaimed && <p>今日大宝箱已领取！</p>}
          {themed && remaining.length>0 && <button className={primary}
            onClick={()=>startPractice(remaining)}>继续剩下的 {remaining.length} 站</button>}
          {extras.length>0 && <div className="mt-5 bg-sky-50 p-4 rounded-2xl">
            <p>想把刚才的本领用在新地方吗？今天也可以练到这里。</p>
            <button className="more-scenes" onClick={()=>startPractice(extras)}>换个场景试试（{extras.length} 题）</button>
          </div>}
          <button className="mt-4 p-3 font-bold text-[#175B45]" onClick={()=>setActiveTab('home')}>结束练习，回首页</button>
        </>}
    </section>
  </div></div>;
}
