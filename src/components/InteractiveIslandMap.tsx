import { totals } from '../data/courseIndex';
import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, Shuffle, Volume2 } from 'lucide-react';
import type { TabId } from '../types';
import { useApp } from '../store/AppContext';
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
  initial: TabId;
  onExplore?: () => void;
  onEnterIsland: (tab: TabId) => void;
}

export const InteractiveIslandMap: React.FC<InteractiveIslandMapProps> = ({ initial, onEnterIsland, onExplore }) => {
  const { state } = useApp();

  const masteredHanzi = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  const totalStories = totals.stories + state.aiStories.length;
  const totalMath = totals.math;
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
        desc: '选一个字，听读音、配图，再描一描。',
        speech: '欢迎来到趣味汉字岛！竹林亭子里藏着好多会变魔术的汉字宝宝！',
        progressText: `${masteredHanzi}/${totals.hanzi} 字`,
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
        desc: '看星球、找恐龙，试试磁铁的吸力。',
        speech: '欢迎来到奇幻百科馆！用望远镜看看宇宙行星，还能亲手做科学小实验！',
        progressText: `${(state.learnedEncyclopediaIds || []).length}/${totals.encyclopedia} 词条`,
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
        desc: '选一本绘本，帮故事里的朋友做决定。',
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
        desc: '摆天平、找规律，或来一局数独。',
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
        desc: '喂绒绒吃胡萝卜，给它挑一顶帽子。',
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
        desc: '听英文找图片，或和伙伴玩对话。',
        speech: '欢迎来到快乐英语角！坐上热气球一起玩自然拼读和英语小游戏吧！',
        progressText: `已接触 ${state.learnedEnglishWords.length}/${totals.english} 词`,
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
        desc: state.settings.flatMode ? '翻开图纸，一步步认识搭建顺序。' : '照图搭城堡，或自己设计一件作品。',
        speech: state.settings.flatMode ? '欢迎来到积木工坊岛，翻开图纸一步一步看吧！' : '欢迎来到积木工坊岛！在这里可以 360 度旋转，跟着步骤搭火箭、小黄鸭和童话城堡！',
        progressText: `${(state.completedBlueprints || []).length}/${totals.blueprints} 模型`,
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
      state.settings.flatMode,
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

  const [selectedId, setSelectedId] = useState<TabId>(initial);

  const activeLandmark = landmarks.find((l) => l.id === selectedId) || landmarks[0];

  function position(lm: MapLandmark) {
    const index = landmarks.indexOf(lm);
    return {
      '--pin-x': lm.x + '%', '--pin-y': lm.y + '%',
      '--compact-x': (index===6 ? 50 : [18,50,82][index%3]) + '%',
      '--compact-y': [28,56,84][Math.floor(index/3)] + '%',
    } as React.CSSProperties;
  }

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

  const visited = React.useRef(new Set<TabId>());
  function suggestIsland() {
    visited.current.add(selectedId);
    let pool = landmarks.filter(l=>!visited.current.has(l.id));
    if (!pool.length) {
      visited.current.clear();
      visited.current.add(selectedId);
      pool = landmarks.filter(l=>l.id!==selectedId);
    }
    handlePinClick(pool[Math.floor(Math.random()*pool.length)]);
  }

  const greetIsland = () => {
    playTap();
    speakZh(
      `嗨，${state.settings.childName}！这就是我们的绒耳奇幻岛全景地图！点地图上任意一座小岛，爸爸、宝贝和绒绒就会立刻飞过去探险哦！`
    );
  };

  return (
    <div className="island-map">
      <div className="map-heading">
        <button type="button" onClick={greetIsland}
          className="btn-tactile inline-flex items-center gap-2 px-2 py-2 text-base font-bold">
          <Compass className="w-4 h-4 text-[#248F5F]" />
          点小岛探险
          <Volume2 className="w-4 h-4 text-[#E06D14]" />
        </button>
        {state.settings.flatMode ? <span className="text-sm text-[#176E4A] font-semibold">轻量平面模式</span> : onExplore ? (
          <button className="mode-link"
            onClick={onExplore}>开启 3D 漫游</button>
        ) : <span role="status" className="text-sm">正在准备 3D 场景…</span>}
      </div>
      {/* Interactive Panoramic Map Stage */}
      <div className="map-stage relative w-full aspect-[16/10] sm:aspect-[16/9] select-none overflow-hidden bg-[#CFEAFF]">
        <picture>
          <source media="(max-width: 560px)" srcSet={assetUrl('/images/island-map-800.webp')} />
          <img
            src={assetUrl('/images/island-map-full.webp')}
            fetchPriority="high"
            alt="绒耳奇幻岛全景互动地图"
            className="w-full h-full object-cover block"
            draggable={false}
          />
        </picture>

        {/* Soft subtle vignette at top/bottom for crisp pin contrast */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/8 via-transparent to-black/12" />

        {/* Gliding Father-Son & Rongrong Explorer Avatar Token */}
        <div
          className={`map-avatar pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[128%] transition-all duration-500 ease-out ${activeLandmark.y > 50 ? 'lower-pin' : ''}`}
          style={position(activeLandmark)}
        >
          <div className="relative flex flex-col items-center">
            <div className="w-10 h-10 sm:w-13 sm:h-13 rounded-full overflow-hidden border-[2.5px] border-white shadow-lg ring-2 ring-[#E06D14] bg-[#FFF4E4]">
              <img
                src={assetUrl('/images/family-duo.webp')}
                alt="父子探险团当前位置"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-2.5 h-2.5 -mt-1 rotate-45 bg-white border-r border-b border-[#E06D14]/60 shadow-xs" />
          </div>
        </div>

        {/* Interactive landmark pins */}
        {landmarks.map((lm) => {
          const isSelected = lm.id === selectedId;
          return (
            <button
              key={lm.id}
              type="button"
              onClick={() => handlePinClick(lm)}
              style={position(lm)}
              aria-label={`探索${lm.name}`} aria-pressed={isSelected}
              className={`map-pin absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer transition-transform duration-200 focus:outline-none ${
                isSelected ? 'scale-110 z-20' : 'hover:scale-105'
              }`}
            >
              <div
                className={`pin-face relative flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-full border-2 shadow-md backdrop-blur-xs transition-colors ${
                  isSelected
                    ? 'text-white border-white shadow-lg'
                    : 'bg-[#FFFDF7]/95 text-[#1F2D3A] border-white/95 hover:bg-white'
                }`}
                style={{
                  backgroundColor: isSelected ? '#155e52' : undefined,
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

      <div className="map-dock">
        <div className="map-selection" aria-live="polite" aria-atomic="true">
          <h3>{activeLandmark.name}</h3>
          <span>{activeLandmark.progressText}</span>
          <p>{activeLandmark.desc}</p>
        </div>
        <div className="map-actions">
          <button className="map-suggest" onClick={suggestIsland}><Shuffle size={16}/>帮我选</button>
          <button className="map-enter btn-tactile" onClick={()=>onEnterIsland(activeLandmark.id)}>
            进入{activeLandmark.shortName}<ArrowRight size={17}/>
          </button>
        </div>
      </div>
    </div>
  );
};
