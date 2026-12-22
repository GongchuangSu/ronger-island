import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Volume2, Trophy, Sparkles, Eye, Ear } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { PinyinText } from './PinyinText';
import { speakZh } from '../utils/speech';
import { playCelebration, playTap, playTryAgain, playSuccess } from '../utils/sound';

type FocusSubMode = 'schulte' | 'auditory';
type GridSize = 3 | 4 | 5;
type SchulteContentMode = 'number' | 'hanzi';

interface AuditoryItem {
  id: string;
  emoji: string;
  name: string;
  bg: string;
}

const AUDITORY_ITEMS: AuditoryItem[] = [
  { id: 'apple', emoji: '🍎', name: '红苹果', bg: 'bg-[#FFF1F0] border-[#F8C8C4]' },
  { id: 'book', emoji: '📚', name: '故事书', bg: 'bg-[#EFF6FF] border-[#BFDBFE]' },
  { id: 'pencil', emoji: '✏️', name: '小铅笔', bg: 'bg-[#FEFCE8] border-[#FDE047]' },
  { id: 'milk', emoji: '🥛', name: '热牛奶', bg: 'bg-[#F0FDF4] border-[#BBF7D0]' },
  { id: 'bear', emoji: '🧸', name: '小泰迪', bg: 'bg-[#FFF7ED] border-[#FED7AA]' },
  { id: 'carrot', emoji: '🥕', name: '胡萝卜', bg: 'bg-[#FDF4FF] border-[#E9D5FF]' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const FocusCamp: React.FC = () => {
  const { state, recordSchulteComplete, awardStars } = useApp();
  const [subMode, setSubMode] = useState<FocusSubMode>('schulte');

  // --- Schulte Grid state ---
  const [gridSize, setGridSize] = useState<GridSize>(3);
  const [contentMode, setContentMode] = useState<SchulteContentMode>('number');
  const [seed, setSeed] = useState(0);
  const [nextIndex, setNextIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [wrongCellIdx, setWrongCellIdx] = useState<number | null>(null);

  // Ordered sequence for Schulte
  const orderedSequence = useMemo(() => {
    const total = gridSize * gridSize;
    if (contentMode === 'number') {
      return Array.from({ length: total }, (_, i) => String(i + 1));
    }
    const masteredChars = Object.values(state.hanziProgress)
      .filter((h) => h.mastered)
      .map((h) => h.char);
    const pool = [...masteredChars];
    for (const h of HANZI_LIST) {
      if (!pool.includes(h.char)) pool.push(h.char);
      if (pool.length >= total) break;
    }
    return pool.slice(0, total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridSize, contentMode, seed]);

  const shuffledCells = useMemo(() => {
    return shuffle(orderedSequence);
  }, [orderedSequence]);

  const modeKey = `${contentMode}-${gridSize}x${gridSize}`;
  const bestRecord = state.bestSchulteSec?.[modeKey];

  // Live timer
  useEffect(() => {
    if (!startedAt || finished) return;
    const id = window.setInterval(() => {
      setElapsedSec(Number(((Date.now() - startedAt) / 1000).toFixed(1)));
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, finished]);

  const resetSchulte = (nextSize: GridSize = gridSize, nextContent: SchulteContentMode = contentMode) => {
    setGridSize(nextSize);
    setContentMode(nextContent);
    setSeed((s) => s + 1);
    setNextIndex(0);
    setStartedAt(null);
    setElapsedSec(0);
    setFinished(false);
    setIsNewRecord(false);
    setWrongCellIdx(null);
  };

  const handleSchulteCellTap = (val: string, idx: number) => {
    if (finished) return;
    const expected = orderedSequence[nextIndex];
    if (val === expected) {
      playTap();
      const now = Date.now();
      const start = startedAt ?? now;
      if (!startedAt) setStartedAt(start);

      const upcoming = nextIndex + 1;
      setNextIndex(upcoming);
      setWrongCellIdx(null);

      if (upcoming >= orderedSequence.length) {
        const finalSec = Math.max(0.5, Number(((now - start) / 1000).toFixed(1)));
        setElapsedSec(finalSec);
        setFinished(true);
        const broke = recordSchulteComplete(modeKey, finalSec);
        setIsNewRecord(broke);
        playCelebration();
        speakZh(
          broke
            ? `太专注啦！用时${finalSec}秒，刷新了你的最快纪录！你的眼睛像小雷达一样敏锐！`
            : `太专注啦！用时${finalSec}秒，你一步一步把所有格子都找齐了！`
        );
      }
    } else {
      playTryAgain();
      setWrongCellIdx(idx);
      window.setTimeout(() => setWrongCellIdx(null), 450);
    }
  };

  // --- Auditory Working Memory state ---
  const [stepCount, setStepCount] = useState<2 | 3 | 4>(2);
  const [auditoryTarget, setAuditoryTarget] = useState<AuditoryItem[]>(() =>
    shuffle(AUDITORY_ITEMS).slice(0, 2)
  );
  const [auditoryPicked, setAuditoryPicked] = useState<string[]>([]);
  const [auditoryStatus, setAuditoryStatus] = useState<'ready' | 'playing' | 'won'>('ready');
  const [auditoryWrongId, setAuditoryWrongId] = useState<string | null>(null);
  const [auditoryRoundsWon, setAuditoryRoundsWon] = useState(0);
  const hasSpokenRef = useRef(false);

  const buildInstructionText = (seq: AuditoryItem[]) => {
    if (seq.length === 2) {
      return `请听好指令哦：先点${seq[0].name}，再点${seq[1].name}！`;
    }
    if (seq.length === 3) {
      return `请听好指令哦：第一步点${seq[0].name}，第二步点${seq[1].name}，最后点${seq[2].name}！`;
    }
    return `挑战四步大指令：先点${seq[0].name}，再点${seq[1].name}，接着点${seq[2].name}，最后点${seq[3].name}！`;
  };

  const startAuditoryRound = (nextSteps: 2 | 3 | 4 = stepCount, autoSpeak = true) => {
    const picked = shuffle(AUDITORY_ITEMS).slice(0, nextSteps);
    setStepCount(nextSteps);
    setAuditoryTarget(picked);
    setAuditoryPicked([]);
    setAuditoryStatus('playing');
    setAuditoryWrongId(null);
    if (autoSpeak) {
      speakZh(buildInstructionText(picked));
    }
  };

  useEffect(() => {
    if (subMode === 'auditory' && !hasSpokenRef.current) {
      hasSpokenRef.current = true;
      setAuditoryStatus('playing');
    }
  }, [subMode]);

  const handleAuditoryTap = (item: AuditoryItem) => {
    if (auditoryStatus === 'won') return;
    const expected = auditoryTarget[auditoryPicked.length];
    if (!expected) return;

    if (item.id === expected.id) {
      playSuccess();
      const next = [...auditoryPicked, item.id];
      setAuditoryPicked(next);
      setAuditoryWrongId(null);

      if (next.length >= auditoryTarget.length) {
        setAuditoryStatus('won');
        setAuditoryRoundsWon((n) => n + 1);
        awardStars(3, '认真听完每一步指令，记性真棒！');
        playCelebration();
        speakZh('哇！你把每一步指令都记在脑子里并按顺序完成了，上课一定超级专心！');
      }
    } else {
      playTryAgain();
      setAuditoryWrongId(item.id);
      window.setTimeout(() => setAuditoryWrongId(null), 500);
      speakZh('差一点点！没关系，点上面的喇叭再听一遍绒绒的指令吧。');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#EDE6D6] rounded-2xl p-2 shadow-sm">
        <div className="flex gap-1.5 flex-1">
          <button
            onClick={() => {
              playTap();
              setSubMode('schulte');
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-sm transition ${
              subMode === 'schulte'
                ? 'bg-[#248F5F] text-white shadow-sm'
                : 'text-[#526475] hover:bg-[#FAF6EC]'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>舒尔特方格</span>
          </button>
          <button
            onClick={() => {
              playTap();
              setSubMode('auditory');
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-sm transition ${
              subMode === 'auditory'
                ? 'bg-[#E06D14] text-white shadow-sm'
                : 'text-[#526475] hover:bg-[#FAF6EC]'
            }`}
          >
            <Ear className="w-4 h-4" />
            <span>听指令小管家</span>
          </button>
        </div>
      </div>

      {/* Mode 1: Schulte Grid */}
      {subMode === 'schulte' && (
        <div className="bg-white border border-[#EDE6D6] rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-[#1F2D3A]">
                <PinyinText text="视觉专注力 · 舒尔特方格" />
              </h3>
              <p className="text-xs sm:text-sm text-[#526475] mt-0.5">
                按顺序快速找出每个目标，训练小学课堂阅读扫视力与抗干扰力！
              </p>
            </div>
            <button
              onClick={() => {
                playTap();
                resetSchulte();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF6EC] border border-[#E5DEC9] text-[#1F2D3A] text-xs sm:text-sm font-bold hover:bg-[#F3EBD8]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              换一局
            </button>
          </div>

          {/* Controls: size + content mode */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {([3, 4, 5] as GridSize[]).map((sz) => (
                <button
                  key={sz}
                  onClick={() => {
                    playTap();
                    resetSchulte(sz, contentMode);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold border transition ${
                    gridSize === sz
                      ? 'bg-[#248F5F] text-white border-[#248F5F]'
                      : 'bg-[#FFFDF7] text-[#526475] border-[#E5DEC9]'
                  }`}
                >
                  {sz}×{sz} {sz === 3 ? '启蒙' : sz === 4 ? '进阶' : '高手'}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  playTap();
                  resetSchulte(gridSize, 'number');
                }}
                className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold border transition ${
                  contentMode === 'number'
                    ? 'bg-[#E06D14] text-white border-[#E06D14]'
                    : 'bg-[#FFFDF7] text-[#526475] border-[#E5DEC9]'
                }`}
              >
                123 数字
              </button>
              <button
                onClick={() => {
                  playTap();
                  resetSchulte(gridSize, 'hanzi');
                }}
                className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold border transition ${
                  contentMode === 'hanzi'
                    ? 'bg-[#E06D14] text-white border-[#E06D14]'
                    : 'bg-[#FFFDF7] text-[#526475] border-[#E5DEC9]'
                }`}
              >
                汉字扫视
              </button>
            </div>
          </div>

          {/* Status Bar */}
          <div className="grid grid-cols-3 gap-2 bg-[#FFFDF7] border border-[#EFE7D4] rounded-2xl p-3 text-center">
            <div>
              <div className="text-[11px] font-bold text-[#6E7E8D]">当前要找</div>
              <div className="text-xl sm:text-2xl font-black text-[#E06D14] mt-0.5">
                {finished ? '🎉' : orderedSequence[nextIndex]}
              </div>
            </div>
            <div className="border-x border-[#EFE7D4]">
              <div className="text-[11px] font-bold text-[#6E7E8D]">计时</div>
              <div className="text-xl sm:text-2xl font-black text-[#1F2D3A] mt-0.5 tabular-nums">
                {elapsedSec.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#6E7E8D] flex items-center justify-center gap-1">
                <Trophy className="w-3 h-3 text-[#D97706]" />
                最快纪录
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#248F5F] mt-0.5 tabular-nums">
                {bestRecord ? `${bestRecord.toFixed(1)}s` : '--'}
              </div>
            </div>
          </div>

          {/* Hanzi sequence preview */}
          {contentMode === 'hanzi' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 px-2 bg-[#FAF6EC] rounded-xl border border-[#EDE6D6]">
              <span className="text-[11px] font-bold text-[#526475] shrink-0">寻找顺序：</span>
              {orderedSequence.map((ch, idx) => (
                <span
                  key={`${ch}-${idx}`}
                  className={`inline-flex items-center justify-center min-w-[26px] h-[26px] px-1 rounded-md text-xs font-black shrink-0 ${
                    idx < nextIndex
                      ? 'bg-[#DCFCE7] text-[#15803D] line-through opacity-60'
                      : idx === nextIndex
                      ? 'bg-[#E06D14] text-white scale-110 shadow-sm'
                      : 'bg-white text-[#526475]'
                  }`}
                >
                  {ch}
                </span>
              ))}
            </div>
          )}

          {/* Schulte Board */}
          <div className="max-w-[360px] mx-auto">
            <div
              className="grid gap-2 sm:gap-2.5"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {shuffledCells.map((val, idx) => {
                const targetIdx = orderedSequence.indexOf(val);
                const isDone = targetIdx < nextIndex;
                const isWrong = wrongCellIdx === idx;
                return (
                  <button
                    key={`${val}-${idx}`}
                    onClick={() => handleSchulteCellTap(val, idx)}
                    className={`aspect-square rounded-2xl border-2 font-black transition-all flex items-center justify-center select-none ${
                      gridSize === 5
                        ? 'text-lg sm:text-xl'
                        : gridSize === 4
                        ? 'text-2xl sm:text-3xl'
                        : 'text-3xl sm:text-4xl'
                    } ${
                      isDone
                        ? 'bg-[#E9F8EF] border-[#86EFAC] text-[#248F5F] scale-95 opacity-65'
                        : isWrong
                        ? 'bg-[#FEE2E2] border-[#EF4444] text-[#B91C1C] animate-pulse'
                        : 'bg-[#FFFDF7] border-[#E5DEC9] text-[#1F2D3A] shadow-[0_3px_0_#E5DEC9] active:translate-y-0.5 active:shadow-none hover:border-[#248F5F]'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          </div>

          {finished && (
            <div className="bg-[#E9F8EF] border border-[#A7F3D0] rounded-2xl p-4 text-center space-y-2">
              <div className="text-base sm:text-lg font-black text-[#166534] flex items-center justify-center gap-1.5">
                <Sparkles className="w-5 h-5 text-[#E06D14]" />
                {isNewRecord
                  ? `新纪录！${elapsedSec.toFixed(1)} 秒完成 ${gridSize}×${gridSize} 方格！`
                  : `太专注了！用时 ${elapsedSec.toFixed(1)} 秒全部找齐！`}
              </div>
              <p className="text-xs sm:text-sm text-[#15803D]">
                你一直在认真观察、没有放弃，专注力又变强了一大截！
              </p>
              <button
                onClick={() => resetSchulte()}
                className="mt-1 px-5 py-2 rounded-full bg-[#248F5F] text-white font-bold text-sm shadow-sm hover:bg-[#1E7A50]"
              >
                再来一局挑战
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Auditory Working Memory */}
      {subMode === 'auditory' && (
        <div className="bg-white border border-[#EDE6D6] rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-[#1F2D3A]">
                <PinyinText text="听觉工作记忆 · 听指令小管家" />
              </h3>
              <p className="text-xs sm:text-sm text-[#526475] mt-0.5">
                仔细听绒绒说的话，按顺序点出对应的物品，练就小学课堂“听讲小能手”！
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#FFF4E6] text-[#C2570D] text-xs font-extrabold">
              已完成 {auditoryRoundsWon} 轮
            </span>
          </div>

          {/* Step difficulty */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex gap-1.5">
              {([2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  onClick={() => {
                    playTap();
                    startAuditoryRound(n, true);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold border transition ${
                    stepCount === n
                      ? 'bg-[#E06D14] text-white border-[#E06D14]'
                      : 'bg-[#FFFDF7] text-[#526475] border-[#E5DEC9]'
                  }`}
                >
                  {n} 步指令
                </button>
              ))}
            </div>

            <button
              onClick={() => speakZh(buildInstructionText(auditoryTarget))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#248F5F] text-white font-bold text-sm shadow-sm hover:bg-[#1D7A50]"
            >
              <Volume2 className="w-4 h-4" />
              听绒绒发指令
            </button>
          </div>

          {/* Step progress slots */}
          <div className="flex items-center justify-center gap-2 sm:gap-3 py-2 bg-[#FFFDF7] border border-[#EFE7D4] rounded-2xl">
            {auditoryTarget.map((targetItem, idx) => {
              const pickedId = auditoryPicked[idx];
              const isCurrent = idx === auditoryPicked.length && auditoryStatus !== 'won';
              return (
                <div key={`${targetItem.id}-${idx}`} className="flex items-center gap-2">
                  <div
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 flex flex-col items-center justify-center transition ${
                      pickedId
                        ? 'bg-[#E9F8EF] border-[#4ADE80]'
                        : isCurrent
                        ? 'bg-[#FFF7ED] border-[#E06D14] border-dashed'
                        : 'bg-white border-[#E5DEC9] border-dashed'
                    }`}
                  >
                    {pickedId ? (
                      <>
                        <span className="text-2xl">{targetItem.emoji}</span>
                        <span className="text-[10px] font-bold text-[#166534]">{targetItem.name}</span>
                      </>
                    ) : (
                      <span className="text-xs font-extrabold text-[#94A3B8]">第{idx + 1}步</span>
                    )}
                  </div>
                  {idx < auditoryTarget.length - 1 && (
                    <span className="text-[#CBD5E1] font-black">→</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 6 item cards */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {AUDITORY_ITEMS.map((item) => {
              const alreadyPicked = auditoryPicked.includes(item.id);
              const isWrong = auditoryWrongId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleAuditoryTap(item)}
                  className={`rounded-2xl border-2 p-3 sm:p-4 flex flex-col items-center justify-center gap-1 transition active:scale-95 ${
                    alreadyPicked
                      ? 'bg-[#E9F8EF] border-[#4ADE80] opacity-75'
                      : isWrong
                      ? 'bg-[#FEE2E2] border-[#EF4444] animate-pulse'
                      : `${item.bg} hover:scale-[1.02] shadow-sm`
                  }`}
                >
                  <span className="text-3xl sm:text-4xl">{item.emoji}</span>
                  <span className="text-xs sm:text-sm font-black text-[#1F2D3A]">
                    <PinyinText text={item.name} />
                  </span>
                </button>
              );
            })}
          </div>

          {auditoryStatus === 'won' && (
            <div className="bg-[#E9F8EF] border border-[#A7F3D0] rounded-2xl p-4 text-center space-y-2">
              <div className="text-base sm:text-lg font-black text-[#166534]">
                🎉 太厉害了！{stepCount} 步指令全记住了！
              </div>
              <p className="text-xs sm:text-sm text-[#15803D]">
                先认真听、再按顺序行动，这是小学上课最棒的好习惯！
              </p>
              <button
                onClick={() => startAuditoryRound(stepCount, true)}
                className="px-5 py-2 rounded-full bg-[#E06D14] text-white font-bold text-sm shadow-sm hover:bg-[#C55B0C]"
              >
                挑战下一轮指令
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
