import React from 'react';
import { ArrowRight, BookOpen, Brain, Globe, Heart, Sparkles, Volume2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { BUILTIN_STORIES } from '../data/storyData';
import { ENGLISH_WORDS } from '../data/englishData';
import { BALANCE_PROBLEMS, LOGIC_PROBLEMS, PATTERN_PROBLEMS } from '../data/mathData';
import { playTap } from '../utils/sound';
import { speakZh } from '../utils/speech';
import type { TabId } from '../types';

export const HomePage: React.FC = () => {
  const { state, setActiveTab } = useApp();

  const masteredHanzi = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  const totalHanzi = HANZI_LIST.length;
  const completedStories = state.completedStories.length;
  const totalStories = BUILTIN_STORIES.length + state.aiStories.length;
  const learnedEnglish = state.learnedEnglishWords.length;
  const totalMathCount =
    BALANCE_PROBLEMS.length + PATTERN_PROBLEMS.length + LOGIC_PROBLEMS.length;

  const dueReviewCount = Object.values(state.hanziProgress).filter(
    (h) => h.mastered && h.nextReviewAt <= Date.now()
  ).length;

  const go = (tab: TabId) => {
    playTap();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#1F2D3A] leading-[1.12] text-balance">
              和绒绒一起，边玩边学上小学
            </h1>
            <p className="mt-4 text-[17px] sm:text-lg text-[#3D5266] max-w-2xl mx-auto text-balance">
              认汉字、听互动绘本、玩自然拼读与奥数数独，每天十几分钟，快乐点亮幼小衔接新本领。
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => go('hanzi')}
                className="btn-tactile inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-lg font-extrabold shadow-lg shadow-[#248F5F]/20 cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                <span>开启今天的岛屿探险</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Wide illustrated island stage */}
          <div className="relative rounded-[2rem] overflow-hidden shadow-xl border border-white/80 bg-[#EBF6FF]">
            <img
              src="/images/island-hero.jpg"
              alt="绒耳奇幻岛全景地图"
              className="w-full aspect-[16/9] max-h-[460px] object-cover block"
            />
            {/* Interactive Mascot Greeting Dock along bottom horizon */}
            <div className="sm:absolute sm:bottom-5 sm:left-5 sm:right-5 bg-[#FFFDF7]/95 backdrop-blur-md sm:rounded-2xl p-4 sm:p-5 border-t sm:border border-[#E6DFD1] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 text-left">
                <button
                  type="button"
                  onClick={greetChild}
                  className="btn-tactile w-14 h-14 rounded-2xl overflow-hidden border-2 border-[#F5D3A0] bg-[#FFF4E4] shrink-0 cursor-pointer"
                  aria-label="听绒绒打招呼"
                >
                  <img
                    src="/images/mascot-bunny.jpg"
                    alt="小兔子绒绒"
                    className="w-full h-full object-cover"
                  />
                </button>
                <div>
                  <p className="text-[17px] font-extrabold text-[#1F2D3A]">
                    嗨，{state.settings.childName}！今天想先去哪座小岛？
                  </p>
                  <p className="text-sm text-[#526475]">
                    {dueReviewCount > 0
                      ? `汉字岛有 ${dueReviewCount} 个字宝宝在等你复习哦`
                      : `已认识 ${masteredHanzi} 个汉字，读完 ${completedStories} 本故事，解锁 ${learnedEnglish} 个英语词`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={greetChild}
                className="btn-tactile shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFF4E4] hover:bg-[#FDE8C8] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>听绒绒说话</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Five Adventure Worlds — balanced 6-column bento (2 wide top + 3 clean bottom) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 sm:mt-12">
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold text-[#1F2D3A]">五大启蒙乐园</h2>
          <p className="mt-1 text-[17px] text-[#526475]">
            每个小关卡只需 2 到 4 分钟，学完还能收获小星星喂养小兔子绒绒。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {/* 1. 趣味汉字岛 */}
          <button
            type="button"
            onClick={() => go('hanzi')}
            className="md:col-span-3 btn-tactile group text-left rounded-[1.75rem] p-6 sm:p-7 bg-[#FFF4E6] border border-[#F3D7B6] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#E06D14] text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#B85408] tabular-nums">
                  已学会 {masteredHanzi} / {totalHanzi} 字
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">趣味汉字岛</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                象形口诀趣认、听音找泡泡、配对连线与米字格笔顺描红，轻松衔接小学语文。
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
            className="md:col-span-3 btn-tactile group text-left rounded-[1.75rem] p-6 sm:p-7 bg-[#FFF2EE] border border-[#F5CBBF] cursor-pointer flex flex-col justify-between min-h-[210px]"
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
                4×4 / 6×6 萌趣数独、魔法天平等量代换、规律小火车与排队移多补少奥数思维。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#B04120] font-bold text-base">
              <span>玩转数独与奥数</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 3. 互动故事屋 */}
          <button
            type="button"
            onClick={() => go('story')}
            className="md:col-span-2 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#ECF9F2] border border-[#BFE6D0] cursor-pointer flex flex-col justify-between min-h-[210px]"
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

          {/* 4. 快乐英语角 */}
          <button
            type="button"
            onClick={() => go('english')}
            className="md:col-span-2 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#EBF6FF] border border-[#C3E0FA] cursor-pointer flex flex-col justify-between min-h-[210px]"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="w-12 h-12 rounded-2xl bg-[#2B72B8] text-white flex items-center justify-center shadow-xs">
                  <Globe className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#1D5B99] tabular-nums">
                  {learnedEnglish} / {ENGLISH_WORDS.length} 词
                </span>
              </div>
              <h3 className="mt-5 text-2xl font-extrabold text-[#1F2D3A]">快乐英语角</h3>
              <p className="mt-2 text-[17px] text-[#4A5B6B]">
                26 字母自然拼读、主题单词点读，搭配听音寻宝与翻牌消消乐。
              </p>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-[#1D5B99] font-bold text-base">
              <span>玩转英语</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* 5. 萌宠小屋与贴纸册 */}
          <button
            type="button"
            onClick={() => go('pet')}
            className="md:col-span-2 btn-tactile group text-left rounded-[1.75rem] p-6 bg-[#F5F1FF] border border-[#D8CCF8] cursor-pointer flex flex-col justify-between min-h-[210px]"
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
