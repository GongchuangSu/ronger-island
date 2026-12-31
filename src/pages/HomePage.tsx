import { profile } from '../store/storage';
import { lazyCourse } from '../utils/lazyCourse';
import { availableApplications, planFor } from '../utils/learning';
import { labels, skillName } from '../data/themes';
import React from 'react';
import { Check, ChevronRight, Footprints, Gift, Leaf, Play, Star, Volume2 } from 'lucide-react';
import './adventure.css';
import { useApp } from '../store/AppContext';
import { getTodayLifeTask } from '../data/lifeTasksData';
import { playTap } from '../utils/sound';
import { speakZh } from '../utils/speech';
import { assetUrl } from '../utils/asset';
import { SceneBoundary, supports3D } from '../components/SceneBoundary';
import { InteractiveIslandMap } from '../components/InteractiveIslandMap';
import type { TabId } from '../types';

const IslandMap3D = lazyCourse(() => import('../components/IslandMap3D').then(m => ({ default: m.IslandMap3D })));

function IslandMap({ go, initial }: { go: (tab: TabId) => void; initial: TabId }) {
  const [mode, setMode] = React.useState<'2d' | '3d' | 'failed'>('2d');
  const open = () => setMode(supports3D() ? '3d' : 'failed');
  const flatMap = <InteractiveIslandMap initial={initial} onEnterIsland={go} onExplore={open} />;
  const fallback = (
    <>
      <p role="status" className="mb-2 text-sm text-center">3D 暂不可用，已切换到平面地图</p>
      {flatMap}
    </>
  );
  if (mode !== '3d') return mode === 'failed' ? fallback : flatMap;
  return (
    <SceneBoundary fallback={fallback} onFailure={() => setMode('failed')}>
      <React.Suspense fallback={<InteractiveIslandMap initial={initial} onEnterIsland={go} />}>
        <IslandMap3D onEnterIsland={go} onExit={failed => setMode(failed ? 'failed' : '2d')} />
      </React.Suspense>
    </SceneBoundary>
  );
}

const destinations: Record<string,string> = {
  sun:'一起看日出', moon:'一起找月亮', fish:'一起找小鱼', rain:'一起听雨声',
  tree:'一起认树木', bird:'一起听鸟鸣', flower:'一起找花朵',
};
const signs = {hanzi:'字', math:'1+2', english:'Aa'};

export const HomePage: React.FC = () => {
  const { state, startPractice, setActiveTab, claimDailyChest, completeTodayLifeTask } = useApp();
  const quest = state.dailyQuest;
  const task = getTodayLifeTask(quest.date);
  const lifeDone = state.completedLifeTaskDates.includes(quest.date);
  const plan = planFor(state);
  const extras = availableApplications(state.learning,quest.date,plan.steps.map(s=>s.id));
  const completed = plan.steps.filter(s=>s.done).length;
  const next = plan.steps.find(s=>!s.done);
  const ready = !next && !quest.chestClaimed;
  const due = plan.reviews.length;
  const action = ready ? '打开今日大宝箱 (+10 星)' : due ? '先复习 '+due+' 题' :
    !next ? '去萌宠小屋奖励绒绒' : completed ? '继续练习 · '+labels[next.subject] : '开启今天的岛屿探险';
  const guide = ready ? '三站都点亮了，快来收星星！' : due ? '先把上次的本领再试一遍吧！' :
    next ? (completed ? '下一站' : '第一站')+'，来玩'+skillName(next.subject,next.level,plan.theme.id)+'吧！' :
    '今天的宝箱已领取，去陪陪绒绒吧！';
  const go = (tab: TabId) => {
    playTap();
    setActiveTab(tab);
  };
  function begin() {
    if (ready) {
      if (claimDailyChest()) speakZh(`哇！太厉害了${state.settings.childName}！你完成了今天的全部奇幻冒险，打开神秘大宝箱，获得 10 颗闪亮小星星！`);
    } else if (plan.ids.length) startPractice(plan.ids);
    else go('pet');
  }

  return <div className="adventure-home">
    {profile!==1 && <p className="mb-2 text-sm text-center font-bold text-[#19543e] break-all">档案 {profile} · {state.settings.childName}</p>}
    <div className="island-spread">
      <section className="journey" aria-label="今日探险">
        <div className="journey-intro">
          <img src={assetUrl('/images/mascot-bunny.webp')} alt="绒绒" className="journey-bunny"/>
          <div>
            <p className="journey-count"><Footprints size={17}/> 今日探险 · 已完成 {completed} / 3 站</p>
            <h1>{ready ? '宝箱等你开' : quest.chestClaimed ? '三站完成啦' : destinations[plan.theme.id]}</h1>
            <p className="journey-line" aria-live="polite">{guide}</p>
          </div>
        </div>
        <button className="journey-start btn-tactile" onClick={begin}>
          {ready ? <Gift/> : <Play size={20} fill="currentColor"/>}
          {action}
        </button>
        <div className="route-tools">
          <h2>我的探险路线</h2>
          <button className="read-route" onClick={()=>speakZh(state.settings.childName+'，'+guide+'你也可以点下面的小站，自己选。')}>
            <Volume2 size={17}/> 听绒绒说
          </button>
        </div>
        <ol className="journey-route">
          {plan.steps.map(({id,subject,level,done},i)=><li key={id}>
            <button className="route-stop" data-subject={subject} aria-current={next?.id===id?'step':undefined}
              aria-label={'第 '+(i+1)+' 站 · '+labels[subject]+' · '+skillName(subject,level,plan.theme.id)+(done?'，已完成，可再练':'')}
              onClick={()=>startPractice([id])}>
              <span className="stop-sign">{signs[subject]}{done && <span className="stop-done"><Check size={14} strokeWidth={4}/></span>}</span>
              <strong>{labels[subject]}</strong>
              <small>{skillName(subject,level,plan.theme.id)}</small>
            </button>
          </li>)}
        </ol>
        <details className="route-help">
          <summary aria-label="怎样点亮小站？"><Gift size={18}/>
            {quest.chestClaimed ? '今日宝箱已领取' : ready ? '点上方按钮领取 10 颗星' : '点亮三站，打开宝箱赢 10 颗星'}
            <ChevronRight size={16}/>
          </summary>
          <p>每站答对一道主题题就能点亮。也可以去岛上认写汉字、玩数学、读完绘本或答对英语听力题。自选挑战不影响宝箱。
          {plan.pending.length>0 && '待巩固的题今天可以订正，隔天独立答对后移出清单。'}</p>
        </details>
        {(extras.length>0 || plan.pending.length>0) && <div className="more-practice">
          {plan.pending.length>0 && <button onClick={()=>startPractice(plan.pending)}>错题再练 · {plan.pending.length} 题</button>}
          {extras.length>0 && <button onClick={()=>startPractice(extras)}>换个场景试试（{extras.length} 题）</button>}
        </div>}
      </section>
      <section aria-label="自由探索" className="free-explore"><IslandMap key={quest.date} go={go} initial={next?.subject ?? 'pet'}/></section>
    </div>
    <section className="life-trip" aria-label="生活小侦探">
      <img src={assetUrl('/images/family-duo.webp')} alt="" />
      <div className="life-text">
        <p className="life-label"><Leaf size={16}/>离屏小任务 · {task.category}</p>
        <h2>{task.title}</h2>
        <p>{task.description}</p>
        <details><summary>给家长的小提示</summary>{task.parentTip}</details>
      </div>
      {lifeDone ? <p className="life-complete" role="status"><Check/> 今日现实任务已完成</p> :
        <button className="life-finish btn-tactile" onClick={()=>{
          if (completeTodayLifeTask()) speakZh('太棒啦！你把学到的本领用到了真实生活里，奖励你五颗大星星！');
        }}><Star size={18} fill="#FFD570"/>我完成啦！（+5 星）</button>}
    </section>
  </div>;
};
