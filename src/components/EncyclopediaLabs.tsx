import React, { useState } from 'react';
import { RefreshCw, Sparkles, Volume2 } from 'lucide-react';
import type { InteractiveLabId } from '../data/encyclopediaData';
import { playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh } from '../utils/speech';

/* ============================================================================
 * 1. SOLAR SYSTEM EXPLORER (八大行星交互探索器)
 * ==========================================================================*/
const PLANETS = [
  {
    name: '水星',
    order: 1,
    color: '#A8A29E',
    size: 20,
    fact: '离太阳最近、跑得最快的小个子行星，白天超热、晚上超冷！',
  },
  {
    name: '金星',
    order: 2,
    color: '#F59E0B',
    size: 26,
    fact: '夜空中最亮的一颗星，身上裹着厚厚的金色云层，像大烤箱一样热。',
  },
  {
    name: '地球',
    order: 3,
    color: '#2563EB',
    size: 28,
    fact: '我们美丽的蓝色家园！排第 3 位，有海洋、森林、氧气和可爱的小动物。',
  },
  {
    name: '火星',
    order: 4,
    color: '#DC2626',
    size: 23,
    fact: '红彤彤的“红色星球”，中国“祝融号”火星车曾经在上面留过车轮印！',
  },
  {
    name: '木星',
    order: 5,
    color: '#D97706',
    size: 42,
    fact: '太阳系里最大的大块头！体积比其他七颗行星加起来还要大呢。',
  },
  {
    name: '土星',
    order: 6,
    color: '#EAB308',
    size: 36,
    hasRing: true,
    fact: '戴着最华丽闪亮大光环的漂亮行星，光环由无数亮晶晶的冰块组成！',
  },
  {
    name: '天王星',
    order: 7,
    color: '#38BDF8',
    size: 30,
    fact: '淡蓝色的冰巨星，最调皮的地方是它像滚木桶一样“躺着”绕太阳转！',
  },
  {
    name: '海王星',
    order: 8,
    color: '#1D4ED8',
    size: 29,
    fact: '离太阳最远的深蓝色星球，上面刮着太阳系里最猛烈的超级大风！',
  },
];

const SolarSystemLab: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(2); // Default Earth
  const planet = PLANETS[activeIdx];

  return (
    <div className="rounded-2xl bg-[#101C36] text-white p-4 sm:p-5 space-y-4 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold text-[#FDE68A] flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" />
          交互实验台 · 点一点每颗行星听介绍
        </span>
        <span className="text-xs text-[#93C5FD] font-bold">
          第 {planet.order} 位 · {planet.name}
        </span>
      </div>

      {/* Scrollable Solar Strip */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-3 px-1">
        {/* Glowing Sun */}
        <div className="shrink-0 flex flex-col items-center gap-1 pr-2 border-r border-white/15">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#F59E0B] to-[#EA580C] shadow-[0_0_24px_rgba(251,191,36,0.85)]" />
          <span className="text-[11px] font-bold text-[#FDE68A]">太阳</span>
        </div>

        {PLANETS.map((p, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                playTap();
                setActiveIdx(idx);
                speakZh(`${p.name}，排在第${p.order}位。${p.fact}`);
              }}
              className={`shrink-0 flex flex-col items-center justify-end gap-1.5 px-2.5 py-2 rounded-2xl transition cursor-pointer ${
                active ? 'bg-white/18 ring-2 ring-[#FDE68A]' : 'hover:bg-white/10'
              }`}
            >
              <div className="h-12 flex items-center justify-center relative">
                <div
                  className="rounded-full shadow-inner transition-transform"
                  style={{
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                    transform: active ? 'scale(1.15)' : 'scale(1)',
                  }}
                />
                {p.hasRing && (
                  <div
                    className="absolute w-14 h-3.5 rounded-full border-2 border-[#FDE68A]/85 pointer-events-none"
                    style={{ transform: 'rotate(-18deg)' }}
                  />
                )}
              </div>
              <span className={`text-xs font-extrabold ${active ? 'text-[#FDE68A]' : 'text-white/85'}`}>
                {p.name}
              </span>
            </button>
          );
        })}
      </div>

      <div className="bg-white/10 rounded-xl p-3.5 flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed text-[#EFF6FF]">
          <strong className="text-[#FDE68A]">{planet.name}：</strong>
          {planet.fact}
        </p>
        <button
          type="button"
          onClick={() => speakZh(`${planet.name}。${planet.fact}`)}
          className="shrink-0 p-2 rounded-full bg-white/15 hover:bg-white/25 text-[#FDE68A] cursor-pointer"
          aria-label="朗读行星介绍"
        >
          <Volume2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. MOON PHASE MAGIC SLIDER (月相变化魔术滑块)
 * ==========================================================================*/
function getMoonPhaseInfo(day: number) {
  if (day <= 2 || day >= 29) {
    return { name: '新月（朔月）', desc: '月亮躲在太阳方向，背光面朝向地球，夜空里几乎看不见它。' };
  }
  if (day <= 6) {
    return { name: '蛾眉月', desc: '细细弯弯像小眉毛，傍晚出现在西边天空！' };
  }
  if (day <= 10) {
    return { name: '上弦月', desc: '正好亮起右半边，像半块甜甜的大月饼！' };
  }
  if (day <= 13) {
    return { name: '盈凸月', desc: '月亮越来越胖啦，再过两天就要变圆喽！' };
  }
  if (day <= 17) {
    return { name: '满月（望月）', desc: '农历十五十六，又大又圆最明亮！中秋节赏的就是满月。' };
  }
  if (day <= 21) {
    return { name: '亏凸月', desc: '圆月慢慢瘦了一点点，像被小兔子咬了一口！' };
  }
  if (day <= 25) {
    return { name: '下弦月', desc: '亮起左半边，下半夜才会升上天空哦。' };
  }
  return { name: '残月', desc: '黎明前挂在东边天空的细弯月，很快又会迎来新的一个月！' };
}

const MoonPhaseLab: React.FC = () => {
  const [lunarDay, setLunarDay] = useState(15);
  const info = getMoonPhaseInfo(lunarDay);
  // Compute shadow offset for simple intuitive visual phase
  const normalized = (lunarDay - 1) / 29; // 0..1, 0.5 is full moon
  const shadowOffset = (normalized - 0.5) * 120; // -60..+60

  return (
    <div className="rounded-2xl bg-[#131D3B] text-white p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold text-[#FDE68A]">
          🌙 交互实验台 · 拖动滑块看月相变化
        </span>
        <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-extrabold text-[#FDE68A]">
          农历第 {lunarDay} 天 · {info.name}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* Live SVG Moon */}
        <div className="w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-24 h-24 drop-shadow-[0_0_16px_rgba(253,224,71,0.45)]">
            <defs>
              <clipPath id="moonClip">
                <circle cx="50" cy="50" r="40" />
              </clipPath>
            </defs>
            <circle cx="50" cy="50" r="40" fill="#FDE047" />
            {/* Craters */}
            <circle cx="38" cy="36" r="6" fill="#EAB308" opacity="0.45" />
            <circle cx="62" cy="58" r="8" fill="#EAB308" opacity="0.38" />
            <circle cx="44" cy="65" r="4" fill="#EAB308" opacity="0.4" />
            {/* Dynamic Earth-view shadow mask */}
            {lunarDay !== 15 && lunarDay !== 16 && (
              <circle
                cx={50 + shadowOffset}
                cy="50"
                r="40"
                fill="#131D3B"
                clipPath="url(#moonClip)"
                opacity={lunarDay <= 2 || lunarDay >= 29 ? 0.94 : 0.9}
              />
            )}
          </svg>
        </div>

        <div className="flex-1 w-full space-y-3">
          <input
            type="range"
            min={1}
            max={30}
            value={lunarDay}
            onChange={(e) => setLunarDay(Number(e.target.value))}
            className="w-full accent-[#FDE047] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-[#93C5FD] font-bold">
            <span>初一（新月）</span>
            <span>初八（上弦）</span>
            <span>十五（满月）</span>
            <span>廿三（下弦）</span>
          </div>
          <p className="text-sm text-[#EFF6FF] bg-white/10 rounded-xl p-3 leading-relaxed">
            <strong className="text-[#FDE68A]">{info.name}：</strong>
            {info.desc}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. CYCLE TAP-THROUGH LABS (水循环 / 蝴蝶变身 / 四季节气)
 * ==========================================================================*/
interface CycleStep {
  emoji: string;
  title: string;
  desc: string;
}

const WATER_STEPS: CycleStep[] = [
  { emoji: '☀️', title: '1. 太阳晒热蒸发', desc: '太阳把大海和小河里的水晒暖，变成看不见的水蒸气飞向蓝天！' },
  { emoji: '☁️', title: '2. 遇冷变成白云', desc: '水蒸气飞到高空变凉，抱团凝结成无数小水滴，组成白白胖胖的云朵。' },
  { emoji: '🌧️', title: '3. 降落小雨雪花', desc: '云朵里的小水滴越聚越重，落回地面变成滋润田野的小雨点！' },
  { emoji: '🌊', title: '4. 汇入江河大海', desc: '雨水流进小溪、大河，最后回到辽阔的大海，准备下一次旅行！' },
];

const BUTTERFLY_STEPS: CycleStep[] = [
  { emoji: '🥚', title: '1. 树叶上的小卵', desc: '蝴蝶妈妈把珍珠般的小卵产在嫩树叶背面，保护宝宝平安成长。' },
  { emoji: '🐛', title: '2. 爱吃的毛毛虫', desc: '小卵孵出毛毛虫，每天咔哧咔哧大口啃树叶，攒足能量！' },
  { emoji: '🥥', title: '3. 安静结成小蛹', desc: '毛毛虫倒挂在树枝上结成一个坚固的蛹，在里面悄悄长出翅膀！' },
  { emoji: '🦋', title: '4. 破茧展翅飞翔', desc: '美丽的蝴蝶破茧而出，晾干五彩翅膀，飞向花丛采集花蜜啦！' },
];

const SOLAR_TERM_STEPS: CycleStep[] = [
  { emoji: '🌱', title: '春 · 立春 / 清明', desc: '冰雪融化、春雷惊醒小虫子，正是播种小种子、放风筝的好时节！' },
  { emoji: '☀️', title: '夏 · 立夏 / 夏至', desc: '万物长得最茂盛！夏至是一年中白天最长的一天，西瓜变得甜滋滋。' },
  { emoji: '🌾', title: '秋 · 秋分 / 霜降', desc: '稻田变金黄、树叶飘落，农民伯伯忙着丰收香喷喷的粮食和苹果。' },
  { emoji: '❄️', title: '冬 · 立冬 / 冬至', desc: '北风呼呼吹，小动物准备冬眠。冬至夜晚最长，一家人围在一起吃饺子！' },
];

const CycleInteractiveLab: React.FC<{ title: string; steps: CycleStep[] }> = ({ title, steps }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const current = steps[stepIdx];

  return (
    <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#D4E9DC] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold text-[#1C754D]">
          🔄 交互实验台 · {title}（按顺序点一点）
        </span>
        <button
          type="button"
          onClick={() => {
            playTap();
            const next = (stepIdx + 1) % steps.length;
            setStepIdx(next);
            speakZh(`${steps[next].title}。${steps[next].desc}`);
          }}
          className="px-3 py-1 rounded-full bg-[#248F5F] text-white text-xs font-extrabold cursor-pointer"
        >
          下一步 →
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((s, idx) => {
          const active = idx === stepIdx;
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => {
                playTap();
                setStepIdx(idx);
                speakZh(`${s.title}。${s.desc}`);
              }}
              className={`rounded-2xl p-3 border-2 text-center transition cursor-pointer ${
                active
                  ? 'bg-[#ECF9F2] border-[#248F5F] scale-[1.03] shadow-xs'
                  : 'bg-white border-[#EDE6D6] hover:border-[#248F5F]/50'
              }`}
            >
              <div className="text-3xl">{s.emoji}</div>
              <div className="mt-1 text-xs font-extrabold text-[#1F2D3A]">{s.title}</div>
            </button>
          );
        })}
      </div>

      <div className="bg-[#ECF9F2] rounded-xl p-3.5 flex items-start justify-between gap-2">
        <p className="text-sm font-bold text-[#166534] leading-relaxed">
          {current.emoji} {current.desc}
        </p>
        <button
          type="button"
          onClick={() => speakZh(`${current.title}。${current.desc}`)}
          className="shrink-0 p-1.5 rounded-full bg-white text-[#248F5F] border border-[#BFE6D0] cursor-pointer"
          aria-label="朗读当前步骤"
        >
          <Volume2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. MAGNET POLARITY LAB (小小磁铁实验室：同极相斥 / 异极相吸)
 * ==========================================================================*/
const MagnetLab: React.FC = () => {
  // Left magnet right-face pole & Right magnet left-face pole
  const [leftFlipped, setLeftFlipped] = useState(false); // false: [N | S], true: [S | N]
  const [rightFlipped, setRightFlipped] = useState(false); // false: [N | S], true: [S | N]

  const leftInnerPole = leftFlipped ? 'N' : 'S';
  const rightInnerPole = rightFlipped ? 'S' : 'N';
  const isAttract = leftInnerPole !== rightInnerPole;

  const flipLeft = () => {
    const nextFlipped = !leftFlipped;
    setLeftFlipped(nextFlipped);
    const nextAttract = (nextFlipped ? 'N' : 'S') !== rightInnerPole;
    if (nextAttract) {
      playSuccess();
      speakZh('啪嗒！一红一蓝，异极相吸，紧紧抱在一起啦！');
    } else {
      playTryAgain();
      speakZh('哎呀弹开啦！同极相斥，两个一样的磁极会互相推开！');
    }
  };

  const flipRight = () => {
    const nextFlipped = !rightFlipped;
    setRightFlipped(nextFlipped);
    const nextAttract = leftInnerPole !== (nextFlipped ? 'S' : 'N');
    if (nextAttract) {
      playSuccess();
      speakZh('啪嗒！异极相吸，紧紧吸在一起啦！');
    } else {
      playTryAgain();
      speakZh('哇，弹开啦！同极相斥，两个相同的磁极会互相推开！');
    }
  };

  return (
    <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#F5D6A1] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold text-[#B85408]">
          🧲 交互实验台 · 点按钮翻转磁铁试试看！
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
            isAttract ? 'bg-[#ECF9F2] text-[#1C754D]' : 'bg-[#FEE2E2] text-[#B91C1C]'
          }`}
        >
          {isAttract ? '✨ 异极相吸（紧紧抱住）' : '↔️ 同极相斥（互相推开）'}
        </span>
      </div>

      {/* Animated Bar Magnets Stage */}
      <div className="py-5 px-2 bg-white rounded-2xl border border-[#EDE6D6] flex items-center justify-center overflow-hidden">
        <div
          className={`flex items-center transition-all duration-300 ${
            isAttract ? 'gap-0.5' : 'gap-10 sm:gap-16'
          }`}
        >
          {/* Left Magnet */}
          <div className="flex rounded-xl overflow-hidden shadow-md border-2 border-[#1F2D3A] font-black text-white text-base sm:text-lg">
            <div
              className={`w-14 sm:w-16 h-12 flex items-center justify-center ${
                leftFlipped ? 'bg-[#2563EB]' : 'bg-[#DC2626]'
              }`}
            >
              {leftFlipped ? 'S' : 'N'}
            </div>
            <div
              className={`w-14 sm:w-16 h-12 flex items-center justify-center ${
                leftFlipped ? 'bg-[#DC2626]' : 'bg-[#2563EB]'
              }`}
            >
              {leftFlipped ? 'N' : 'S'}
            </div>
          </div>

          {/* Force badge */}
          <div className="text-xl font-black select-none">
            {isAttract ? '🧲' : '⚡'}
          </div>

          {/* Right Magnet */}
          <div className="flex rounded-xl overflow-hidden shadow-md border-2 border-[#1F2D3A] font-black text-white text-base sm:text-lg">
            <div
              className={`w-14 sm:w-16 h-12 flex items-center justify-center ${
                rightFlipped ? 'bg-[#2563EB]' : 'bg-[#DC2626]'
              }`}
            >
              {rightFlipped ? 'S' : 'N'}
            </div>
            <div
              className={`w-14 sm:w-16 h-12 flex items-center justify-center ${
                rightFlipped ? 'bg-[#DC2626]' : 'bg-[#2563EB]'
              }`}
            >
              {rightFlipped ? 'N' : 'S'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={flipLeft}
          className="btn-tactile inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#FFF4E6] border border-[#F3D7B6] text-[#B85408] font-extrabold text-xs sm:text-sm cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          翻转左边磁铁
        </button>
        <button
          type="button"
          onClick={flipRight}
          className="btn-tactile inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#EBF6FF] border border-[#C3E0FA] text-[#1D5B99] font-extrabold text-xs sm:text-sm cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          翻转右边磁铁
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * Lab Dispatcher
 * ==========================================================================*/
export const EncyclopediaLabRenderer: React.FC<{ labId: InteractiveLabId }> = ({ labId }) => {
  switch (labId) {
    case 'solar-system':
      return <SolarSystemLab />;
    case 'moon-phase':
      return <MoonPhaseLab />;
    case 'water-cycle':
      return <CycleInteractiveLab title="一滴水的奇幻循环" steps={WATER_STEPS} />;
    case 'butterfly-cycle':
      return <CycleInteractiveLab title="蝴蝶的神奇变身" steps={BUTTERFLY_STEPS} />;
    case 'solar-terms':
      return <CycleInteractiveLab title="四季与二十四节气转盘" steps={SOLAR_TERM_STEPS} />;
    case 'magnet-lab':
      return <MagnetLab />;
    default:
      return null;
  }
};
