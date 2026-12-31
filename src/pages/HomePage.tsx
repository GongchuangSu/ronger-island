import { lazyCourse } from '../utils/lazyCourse';
import { totals } from '../data/courseIndex';
import { planFor } from '../utils/learning';
import { labels, skillName } from '../data/themes';
import React from 'react';
import {
  ArrowRight,
  Blocks,
  BookOpen,
  Brain,
  CheckCircle2,
  Compass,
  Gift,
  Globe,
  Heart,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { getTodayLifeTask } from '../data/lifeTasksData';
import { playTap } from '../utils/sound';
import { speakZh } from '../utils/speech';
import { assetUrl } from '../utils/asset';
import { SceneBoundary, supports3D } from '../components/SceneBoundary';
import { InteractiveIslandMap } from '../components/InteractiveIslandMap';
import type { TabId } from '../types';

const IslandMap3D = lazyCourse(() => import('../components/IslandMap3D').then(m => ({ default: m.IslandMap3D })));

function IslandMap({ go }: { go: (tab: TabId) => void }) {
  const [mode, setMode] = React.useState<'2d' | '3d' | 'failed'>('2d');
  const open = () => setMode(supports3D() ? '3d' : 'failed');
  const flatMap = <InteractiveIslandMap onEnterIsland={go} onExplore={open} />;
  const fallback = (
    <>
      <p role="status" className="mb-2 text-sm text-center">3D 暂不可用，已切换到平面地图</p>
      {flatMap}
    </>
  );
  if (mode !== '3d') return mode === 'failed' ? fallback : flatMap;
  return (
    <SceneBoundary fallback={fallback} onFailure={() => setMode('failed')}>
      <React.Suspense fallback={<InteractiveIslandMap onEnterIsland={go} />}>
        <IslandMap3D onEnterIsland={go} onExit={failed => setMode(failed ? 'failed' : '2d')} />
      </React.Suspense>
    </SceneBoundary>
  );
}

export const HomePage: React.FC = () => {
  const { state, startPractice, setActiveTab, claimDailyChest, completeTodayLifeTask } = useApp();

  const todayLifeTask = getTodayLifeTask();
  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const lifeTaskDone = (state.completedLifeTaskDates || []).includes(todayStr);

  const masteredHanzi = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  const totalHanzi = totals.hanzi;
  const completedStories = state.completedStories.length;
  const totalStories = totals.stories + state.aiStories.length;
  const learnedEnglish = state.learnedEnglishWords.length;
  const totalMathCount = totals.math;

  const dueReviewCount = Object.values(state.hanziProgress).filter(
    (h) => h.mastered && h.nextReviewAt <= Date.now()
  ).length;

  const quest = state.dailyQuest;
  const plan = planFor(state);
  const questDoneCount =
    (quest.hanziDone ? 1 : 0) + (quest.mathDone ? 1 : 0) + (quest.storyOrEnglishDone ? 1 : 0);
  const allQuestsReady = questDoneCount === 3 && !quest.chestClaimed;

  const go = (tab: TabId) => {
    playTap();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const nextStation = plan.steps.find(step => !step.done);
  function adventureLabel() {
    if (plan.reviews.length) return '先复习 ' + plan.reviews.length + ' 题';
    if (!nextStation) return allQuestsReady ? '领取今日宝箱' : '去萌宠小屋奖励绒绒';
    return questDoneCount ? '继续练习 · ' + labels[nextStation.subject] : '开启今天的岛屿探险';
  }

  const startNextAdventure = () => {
    if (plan.ids.length) startPractice(plan.ids);
    else if (allQuestsReady) handleOpenChest();
    else go('pet');
  };

  const handleOpenChest = () => {
    const ok = claimDailyChest();
    if (ok) {
      speakZh(`哇！太厉害了${state.settings.childName}！你完成了今天的全部奇幻冒险，打开神秘大宝箱，获得 10 颗闪亮小星星！`);
    }
  };

  const greetChild = () => {
    playTap();
    speakZh(
      `嗨，${state.settings.childName}！欢迎来到绒耳奇幻岛，我是小兔子绒绒。今天我们一起认汉字、听故事、还是玩英语小游戏呀？`
    );
  };

  return (
    <div className="pb-24 md:pb-16">
      {/* Full-bleed sunlit picture-book hero bleeding under borderless top bar */}
      <section className="relative -mt-16 pt-24 pb-10 sm:pt-28 sm:pb-14 overflow-hidden bg-gradient-to-b from-[#DCEFFF] via-[#EBF6FF] to-[#FFFDF7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-8">
            <h1 className="text-[1.85rem] sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#1F2D3A] leading-[1.18]">
              <span className="inline-block">和绒绒一起，</span>
              <span className="inline-block">边玩边学上小学</span>
            </h1>
            <p className="mt-4 text-[17px] sm:text-lg text-[#3D5266] max-w-2xl mx-auto text-balance">
              今天一起探索「{plan.theme.word}」！{plan.reviews.length>0 && '先温习，再出发。'}
              {plan.steps.map(s=>skillName(s.subject,s.level,plan.theme.id)).join(' · ')}
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={startNextAdventure}
                className="btn-tactile inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-lg font-extrabold shadow-lg shadow-[#248F5F]/20 cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                <span>
                  {adventureLabel()}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Interactive 3D Floating Fantasy Island Diorama (with 2D fallback) */}
          <IslandMap go={go} />
        </div>
      </section>

      {/* Daily Adventure Quest Path — clear 3-step guided immersion for 5-7 year olds */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 sm:mt-10">
        <div className="bg-white rounded-[2rem] p-5 sm:p-7 border border-[#E6DFD1] shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A]">今日奇幻大冒险</h2>
              <p className="text-sm sm:text-base text-[#526475] mt-0.5">
                跟着主题完成三站，也可以在各岛认写汉字、玩数学、听完故事或答对英语听力题。（今日进度 {questDoneCount} / 3）
              </p>
            </div>

            {allQuestsReady ? (
              <button
                type="button"
                onClick={handleOpenChest}
                className="btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E06D14] hover:bg-[#C45B0B] text-white font-extrabold text-base shadow-md cursor-pointer animate-pop-in"
              >
                <Gift className="w-5 h-5" />
                <span>打开今日大宝箱 (+10 星)</span>
              </button>
            ) : quest.chestClaimed ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#248F5F]">
                <CheckCircle2 className="w-5 h-5" />
                <span>今日大宝箱已领取！明天再来探险</span>
              </span>
            ) : null}
          </div>

          {plan.pending.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <button
                className="rounded-full bg-amber-100 text-amber-950 font-bold px-4 py-3"
                onClick={() => startPractice(plan.pending)}
              >
                错题再练 · {plan.pending.length} 题
              </button>
              <span>今天可订正，隔天独立答对后移出清单。已到期 {plan.due.length} 题。</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {plan.steps.map(({id,subject,level,done},i) => ({
              id, done, emoji: {hanzi:'✏️',math:'🧩',english:'📖'}[subject],
              title: '第 ' + (i+1) + ' 站 · ' + labels[subject],
              desc: skillName(subject,level,plan.theme.id),
            })).map((step) => (
              <button
                key={step.title}
                type="button"
                onClick={() => startPractice([step.id])}
                className={`btn-tactile p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 cursor-pointer ${
                  step.done
                    ? 'bg-[#ECF9F2] border-[#248F5F]'
                    : 'bg-[#FFFDF7] border-[#E6DFD1] hover:border-[#E06D14]'
                }`}
              >
                <span className="text-3xl shrink-0">{step.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-base text-[#1F2D3A] leading-snug">
                    {step.title}
                  </p>
                  <p className="text-sm text-[#526475] truncate">{step.desc}</p>
                </div>
                {step.done ? (
                  <CheckCircle2 className="w-6 h-6 text-[#248F5F] shrink-0" />
                ) : (
                  <ArrowRight className="w-5 h-5 text-[#9AA8B5] shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Off-Screen Real-Life Detective Mission (Healthy screen-to-life transfer) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-5">
        <div className="bg-gradient-to-r from-[#ECF9F2] via-[#FFFDF7] to-[#FFF4E6] rounded-[2rem] p-5 sm:p-6 border border-[#D4E9DC] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="relative w-14 h-14 rounded-2xl bg-white border-2 border-[#F5D3A0] overflow-hidden shrink-0 shadow-xs">
              <img
                src={assetUrl('/images/family-duo.webp')}
                alt="父子生活小侦探"
                className="w-full h-full object-cover"
              />
              <span className="absolute -bottom-0.5 -right-0.5 bg-white/95 rounded-tl-lg px-1 text-sm leading-tight">
                {todayLifeTask.emoji}
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#248F5F] text-white text-xs font-extrabold">
                  🌿 每日生活小侦探 · 离屏任务
                </span>
                <span className="text-xs font-bold text-[#B85408]">{todayLifeTask.category}</span>
              </div>
              <h3 className="mt-1.5 text-lg sm:text-xl font-extrabold text-[#1F2D3A]">
                {todayLifeTask.title}
              </h3>
              <p className="mt-1 text-sm sm:text-[15px] text-[#3D5266] leading-relaxed">
                {todayLifeTask.description}
              </p>
              <p className="mt-1.5 text-xs text-[#526475]">
                💡 家长小贴士：{todayLifeTask.parentTip}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex sm:flex-col items-center gap-2">
            {lifeTaskDone ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#248F5F] text-[#248F5F] text-sm font-extrabold">
                <CheckCircle2 className="w-4 h-4" />
                今日现实任务已完成
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const ok = completeTodayLifeTask();
                  if (ok) {
                    speakZh('太棒啦！你把学到的本领用到了真实生活里，奖励你五颗大星星！');
                  }
                }}
                className="btn-tactile px-5 py-2.5 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white font-extrabold text-sm shadow-sm cursor-pointer whitespace-nowrap"
              >
                我完成啦！（+5 星）
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Seven Adventure Worlds — symmetrical 6-column bento (3 + 2 + 2) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 sm:mt-12">
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold text-[#1F2D3A]">七大启蒙乐园</h2>
          <p className="mt-1 text-[17px] text-[#526475]">
            每个小关卡只需 2 到 4 分钟，学完还能收获小星星喂养小兔子绒绒。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {/* 1. 趣味汉字岛 */}
          <button
            type="button"
            onClick={() => go('hanzi')}
            className="md:col-span-2 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#FFF4E6] border border-[#F3D7B6] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#E06D14] text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#B85408] tabular-nums">
                  已通关 {masteredHanzi} / {totalHanzi} 字
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">趣味汉字岛</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                96 个部编高频字象形趣认、魔法泡泡、米字格笔顺描红与高阶「组词连连看」。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#C45B0B] font-bold text-base">
              <span>去认汉字</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 2. 思维数学岛（奥数 + 数独） */}
          <button
            type="button"
            onClick={() => go('math')}
            className="md:col-span-2 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#FFF2EE] border border-[#F5CBBF] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#D95D39] text-white flex items-center justify-center shadow-xs">
                  <Brain className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#B04120] tabular-nums">
                  数独 {state.completedSudoku} 局 · 思维 {state.solvedMathIds.length}/{totalMathCount}
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">思维数学岛</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                4×4 / 6×6 / 9×9 无限数独（含铅笔笔记）、等量代换、规律数列、鸡兔同笼与巧算闯关。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#B04120] font-bold text-base">
              <span>玩转数独与奥数</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 3. 积木工坊岛（3D 自助搭建 + 步骤拆解 + 动态示例） */}
          <button
            type="button"
            onClick={() => go('blocks')}
            className="md:col-span-2 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#FFF7ED] border border-[#FED7AA] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#EA580C] text-white flex items-center justify-center shadow-xs">
                  <Blocks className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#C2410C] tabular-nums">
                  已搭 {(state.completedBlueprints || []).length} / {totals.blueprints} 款模型
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">积木工坊岛</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                3D 乐高式立体建构！支持 360° 旋转、步骤拆解学搭、动态示例、爆炸透视与自由创造。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#C2410C] font-bold text-base">
              <span>去搭 3D 积木</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 4. 奇幻百科馆（中国百科 & 世界百科） */}
          <button
            type="button"
            onClick={() => go('encyclopedia')}
            className="md:col-span-3 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#EEF4FF] border border-[#C7D8FA] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#2B59C3] text-white flex items-center justify-center shadow-xs">
                  <Compass className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#1E40AF] tabular-nums">
                  {(state.learnedEncyclopediaIds || []).length} / {totals.encyclopedia} 词条
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">奇幻百科馆</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                参考中国与世界百科全书，含八大行星、月相滑块、磁铁实验、大熊猫与恐龙图解。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#1E40AF] font-bold text-base">
              <span>探索大百科</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 5. 互动故事屋 */}
          <button
            type="button"
            onClick={() => go('story')}
            className="md:col-span-3 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#ECF9F2] border border-[#BFE6D0] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#248F5F] text-white flex items-center justify-center shadow-xs">
                  <BookOpen className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#1C754D] tabular-nums">
                  {completedStories} / {totalStories} 本
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">互动故事屋</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                把刚学的汉字放进有声绘本，点字看拼音读音，还能自选剧情分支。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#1C754D] font-bold text-base">
              <span>打开绘本</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 6. 快乐英语角 */}
          <button
            type="button"
            onClick={() => go('english')}
            className="md:col-span-3 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#EBF6FF] border border-[#C3E0FA] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#2B72B8] text-white flex items-center justify-center shadow-xs">
                  <Globe className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#1D5B99] tabular-nums">
                  已接触 {learnedEnglish} / {totals.english} 词
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">快乐英语角</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                26 字母自然拼读、10 大主题 76 词点读，搭配高阶 CVC 拼词工坊与翻牌消消乐。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#1D5B99] font-bold text-base">
              <span>玩转英语</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 7. 萌宠小屋与贴纸册 */}
          <button
            type="button"
            onClick={() => go('pet')}
            className="md:col-span-3 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#F5F1FF] border border-[#D8CCF8] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#7C4DFF] text-white flex items-center justify-center shadow-xs">
                  <Heart className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#5E35B1] tabular-nums">
                  Lv.{state.pet.level} · {state.unlockedStickers.length} 贴纸
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">萌宠小屋</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                用星星给绒绒喂胡萝卜、换小帽太阳镜，点亮荣誉贴纸册。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#5E35B1] font-bold text-base">
              <span>去看绒绒</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
