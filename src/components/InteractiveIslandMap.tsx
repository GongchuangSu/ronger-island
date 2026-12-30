import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, Sparkles, Volume2 } from 'lucide-react';
import type { TabId } from '../types';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { BUILTIN_STORIES } from '../data/storyData';
import { ENGLISH_WORDS } from '../data/englishData';
import { ENCYCLOPEDIA_ENTRIES } from '../data/encyclopediaData';
import { BRICK_BLUEPRINTS } from '../data/brickBlueprintsData';
import { BALANCE_PROBLEMS, LOGIC_PROBLEMS, PATTERN_PROBLEMS } from '../data/mathData';
import { assetUrl } from '../utils/asset';
import { playTap } from '../utils/sound';
import { speakZh } from '../utils/speech';

interface MapLandmark {
  id: TabId;
  name: string;
  shortName: string;
  emoji: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  accent: string;
  bg: string;
  desc: string;
  speech: string;
  progressText: string;
  isQuestTarget: boolean;
}

interface InteractiveIslandMapProps {
  onEnterIsland: (tab: TabId) => void;
}

export const InteractiveIslandMap: React.FC<InteractiveIslandMapProps> = ({ onEnterIsland }) => {
  const { state } = useApp();

  const masteredHanzi = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  const totalStories = BUILTIN_STORIES.length + state.aiStories.length;
  const totalMath = BALANCE_PROBLEMS.length + PATTERN_PROBLEMS.length + LOGIC_PROBLEMS.length;
  const quest = state.dailyQuest;

  const landmarks: MapLandmark[] = useMemo(
    () => [
      {
        id: 'hanzi',
        name: '趣味汉字岛',
        shortName: '汉字岛',
        emoji: '✏️',
        x: 24,
        y: 35,
        accent: '#E06D14',
        bg: '#FFF4E6',
        desc: '96 个部编高频字象形趣认、魔法泡泡、笔顺描红与组词连连看。',
        speech: '欢迎来到趣味汉字岛！竹林亭子里藏着好多会变魔术的汉字宝宝！',
        progressText: `${masteredHanzi}/${HANZI_LIST.length} 字`,
        isQuestTarget: !quest.hanziDone,
      },
      {
        id: 'encyclopedia',
        name: '奇幻百科馆',
        shortName: '百科馆',
        emoji: '🔭',
        x: 50,
        y: 28,
        accent: '#2B59C3',
        bg: '#EEF4FF',
        desc: '参考中国与世界百科全书，含八大行星、月相滑块、磁铁实验与恐龙大熊猫！',
        speech: '欢迎来到奇幻百科馆！用望远镜看看宇宙行星，还能亲手做科学小实验！',
        progressText: `${(state.learnedEncyclopediaIds || []).length}/${ENCYCLOPEDIA_ENTRIES.length} 词条`,
        isQuestTarget: false,
      },
      {
        id: 'story',
        name: '互动故事屋',
        shortName: '故事屋',
        emoji: '🍄',
        x: 76,
        y: 37,
        accent: '#248F5F',
        bg: '#ECF9F2',
        desc: '爸爸、宝贝和绒绒主演的有声互动绘本，还能在画板创作自己的故事！',
        speech: '欢迎来到蘑菇故事屋！爸爸、宝贝和绒绒一起在绘本里大冒险吧！',
        progressText: `${state.completedStories.length}/${totalStories} 本`,
        isQuestTarget: !quest.storyOrEnglishDone,
      },
      {
        id: 'math',
        name: '思维数学岛',
        shortName: '数学岛',
        emoji: '🧩',
        x: 24,
        y: 70,
        accent: '#D95D39',
        bg: '#FFF2EE',
        desc: '无限数独、魔法天平、规律火车、鸡兔同笼与专注力舒尔特方格训练营！',
        speech: '欢迎来到思维数学岛！坐上规律小火车，挑战无限数独和专注力方格吧！',
        progressText: `${state.completedSudoku} 局 · ${state.solvedMathIds.length}/${totalMath}`,
        isQuestTarget: !quest.mathDone,
      },
      {
        id: 'pet',
        name: '萌宠树屋',
        shortName: '萌宠屋',
        emoji: '🐰',
        x: 51,
        y: 67,
        accent: '#7C4DFF',
        bg: '#F5F1FF',
        desc: '大橡树上小兔子绒绒的树屋，喂胡萝卜、换装扮、看专属探险合影与贴纸册！',
        speech: '欢迎来到绒绒的树屋！用学习赚到的小星星给我喂脆甜胡萝卜吧！',
        progressText: `Lv.${state.pet.level} · ${state.unlockedStickers.length} 贴纸`,
        isQuestTarget: false,
      },
      {
        id: 'english',
        name: '快乐英语角',
        shortName: '英语角',
        emoji: '🎈',
        x: 82,
        y: 70,
        accent: '#2B72B8',
        bg: '#EBF6FF',
        desc: '彩虹热气球港口！26 字母自然拼读、76 个生活词、CVC 拼词与翻牌消消乐。',
        speech: '欢迎来到快乐英语角！坐上热气球一起玩自然拼读和英语小游戏吧！',
        progressText: `${state.learnedEnglishWords.length}/${ENGLISH_WORDS.length} 词`,
        isQuestTarget: false,
      },
      {
        id: 'blocks',
        name: '积木工坊岛',
        shortName: '积木岛',
        emoji: '🧱',
        x: 50,
        y: 86,
        accent: '#EA580C',
        bg: '#FFF7ED',
        desc: '3D 乐高式创意积木工坊！支持 360° 旋转、步骤拆解、动态示例与爆炸透视！',
        speech: '欢迎来到积木工坊岛！在这里可以 360 度旋转，跟着步骤搭火箭、小黄鸭和童话城堡！',
        progressText: `${(state.completedBlueprints || []).length}/${BRICK_BLUEPRINTS.length} 模型`,
        isQuestTarget: false,
      },
    ],
    [
      masteredHanzi,
      quest.hanziDone,
      quest.mathDone,
      quest.storyOrEnglishDone,
      state.completedStories.length,
      state.completedSudoku,
      state.completedBlueprints,
      state.learnedEncyclopediaIds,
      state.learnedEnglishWords.length,
      state.pet.level,
      state.solvedMathIds.length,
      state.unlockedStickers.length,
      totalMath,
      totalStories,
    ]
  );

  // Default selected landmark: first pending daily quest station, or 'hanzi'
  const [selectedId, setSelectedId] = useState<TabId>(() => {
    if (!quest.hanziDone) return 'hanzi';
    if (!quest.mathDone) return 'math';
    if (!quest.storyOrEnglishDone) return 'story';
    return 'encyclopedia';
  });

  const activeLandmark = landmarks.find((l) => l.id === selectedId) || landmarks[0];

  const handlePinClick = (lm: MapLandmark) => {
    playTap();
    if (selectedId === lm.id) {
      // Second tap on the active landmark directly enters it!
      onEnterIsland(lm.id);
      return;
    }
    setSelectedId(lm.id);
    speakZh(lm.speech);
  };

  const greetIsland = () => {
    playTap();
    speakZh(
      `嗨，${state.settings.childName}！这就是我们的绒耳奇幻岛全景地图！点地图上任意一座小岛，爸爸、宝贝和绒绒就会立刻飞过去探险哦！`
    );
  };

  return (
    <div className="rounded-[2rem] overflow-hidden shadow-xl border-2 border-white/90 bg-[#EBF6FF]">
      {/* Interactive Panoramic Map Stage */}
      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] select-none overflow-hidden bg-[#CFEAFF]">
        <img
          src={assetUrl('/images/island-map-full.jpg')}
          alt="绒耳奇幻岛全景互动地图"
          className="w-full h-full object-cover block"
          draggable={false}
        />

        {/* Soft subtle vignette at top/bottom for crisp pin contrast */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/8 via-transparent to-black/12" />

        {/* Top-left floating badge: Full Island Voice Tour */}
        <button
          type="button"
          onClick={greetIsland}
          className="btn-tactile absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#FFFDF7]/92 backdrop-blur-sm border border-[#E6DFD1] text-[#1F2D3A] text-[11px] sm:text-xs font-extrabold shadow-sm cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#248F5F]" />
          <span className="hidden xs:inline">奇幻岛全景图 · </span>
          <span>点小岛探险</span>
          <Volume2 className="w-3.5 h-3.5 text-[#E06D14]" />
        </button>

        {/* Gliding Father-Son & Rongrong Explorer Avatar Token */}
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[128%] transition-all duration-500 ease-out"
          style={{ left: `${activeLandmark.x}%`, top: `${activeLandmark.y}%` }}
        >
          <div className="relative flex flex-col items-center">
            <div className="w-10 h-10 sm:w-13 sm:h-13 rounded-full overflow-hidden border-[2.5px] border-white shadow-lg ring-2 ring-[#E06D14] bg-[#FFF4E4]">
              <img
                src={assetUrl('/images/family-duo.jpg')}
                alt="父子探险团当前位置"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-2.5 h-2.5 -mt-1 rotate-45 bg-white border-r border-b border-[#E06D14]/60 shadow-xs" />
          </div>
        </div>

        {/* 6 Interactive Landmark Pins */}
        {landmarks.map((lm) => {
          const isSelected = lm.id === selectedId;
          return (
            <button
              key={lm.id}
              type="button"
              onClick={() => handlePinClick(lm)}
              style={{ left: `${lm.x}%`, top: `${lm.y}%` }}
              aria-label={`探索${lm.name}`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer transition-transform duration-200 focus:outline-none ${
                isSelected ? 'scale-110 z-20' : 'hover:scale-105'
              }`}
            >
              {/* Daily quest pulse halo */}
              {lm.isQuestTarget && (
                <span
                  className="absolute -inset-1.5 rounded-full animate-ping opacity-35 pointer-events-none"
                  style={{ backgroundColor: lm.accent }}
                />
              )}

              <div
                className={`relative flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-full border-2 shadow-md backdrop-blur-xs transition-colors ${
                  isSelected
                    ? 'text-white border-white shadow-lg'
                    : 'bg-[#FFFDF7]/95 text-[#1F2D3A] border-white/95 hover:bg-white'
                }`}
                style={{
                  backgroundColor: isSelected ? lm.accent : undefined,
                }}
              >
                <span className="text-sm sm:text-lg leading-none">{lm.emoji}</span>
                <span className="text-[11px] sm:text-sm font-black whitespace-nowrap tracking-tight">
                  {lm.shortName}
                </span>
                {lm.isQuestTarget && !isSelected && (
                  <span className="w-2 h-2 rounded-full bg-[#E06D14] shrink-0" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Landmark Action Dock */}
      <div className="bg-[#FFFDF7] p-4 sm:p-5 border-t border-[#E6DFD1] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl shrink-0 border-2 shadow-xs"
            style={{ backgroundColor: activeLandmark.bg, borderColor: activeLandmark.accent }}
          >
            {activeLandmark.emoji}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg sm:text-xl font-black text-[#1F2D3A]">{activeLandmark.name}</h3>
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                style={{ backgroundColor: activeLandmark.bg, color: activeLandmark.accent }}
              >
                {activeLandmark.progressText}
              </span>
              {activeLandmark.isQuestTarget && (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FFF4E6] text-[#C2570D] text-[11px] font-extrabold">
                  <Sparkles className="w-3 h-3" />
                  今日推荐
                </span>
              )}
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#526475] leading-relaxed">
              {activeLandmark.desc}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEnterIsland(activeLandmark.id)}
          className="btn-tactile shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-extrabold text-sm sm:text-base shadow-md cursor-pointer"
          style={{ backgroundColor: activeLandmark.accent }}
        >
          <span>进入{activeLandmark.shortName}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
