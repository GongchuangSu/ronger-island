import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  Lightbulb,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  ENCYCLOPEDIA_ENTRIES,
  ENCYCLOPEDIA_THEMES,
  type EncyclopediaEntry,
  type EncyclopediaThemeId,
} from '../data/encyclopediaData';
import { EncyclopediaLabRenderer } from '../components/EncyclopediaLabs';
import { PinyinText } from '../components/PinyinText';
import { useApp } from '../store/AppContext';
import { assetUrl } from '../utils/asset';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh, stopSpeaking } from '../utils/speech';

export const EncyclopediaHall: React.FC = () => {
  const { state, recordEncyclopediaLearned } = useApp();
  const [activeThemeId, setActiveThemeId] = useState<EncyclopediaThemeId>('china');
  const [selectedEntry, setSelectedEntry] = useState<EncyclopediaEntry | null>(null);
  const [quizAnsweredIdx, setQuizAnsweredIdx] = useState<number | null>(null);
  const [quizSolved, setQuizSolved] = useState(false);

  const learnedIds = state.learnedEncyclopediaIds || [];
  const activeTheme = useMemo(
    () => ENCYCLOPEDIA_THEMES.find((t) => t.id === activeThemeId) || ENCYCLOPEDIA_THEMES[0],
    [activeThemeId]
  );

  const themeEntries = useMemo(
    () => ENCYCLOPEDIA_ENTRIES.filter((e) => e.themeId === activeThemeId),
    [activeThemeId]
  );

  const openEntry = (entry: EncyclopediaEntry) => {
    playTap();
    stopSpeaking();
    setSelectedEntry(entry);
    setQuizAnsweredIdx(null);
    setQuizSolved(false);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  const closeEntry = () => {
    playTap();
    stopSpeaking();
    setSelectedEntry(null);
  };

  const readEntryAloud = (entry: EncyclopediaEntry) => {
    playTap();
    const script = `${entry.title}。${entry.summary}。${entry.funFacts.join('。')}`;
    speakZh(script);
  };

  const handleQuizPick = (entry: EncyclopediaEntry, idx: number, isCorrect: boolean) => {
    if (quizSolved) return;
    setQuizAnsweredIdx(idx);
    if (isCorrect) {
      setQuizSolved(true);
      playCelebration();
      recordEncyclopediaLearned(entry.id, entry.title);
      speakZh(entry.quiz.explanation);
    } else {
      playTryAgain();
      speakZh('差一点点！再听听上面的百科小秘密，换一个选项试试吧！');
    }
  };

  // --- Detail View ---
  if (selectedEntry) {
    const entryTheme =
      ENCYCLOPEDIA_THEMES.find((t) => t.id === selectedEntry.themeId) || ENCYCLOPEDIA_THEMES[0];
    const alreadyLearned = learnedIds.includes(selectedEntry.id);

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-28 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeEntry}
            className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E6DFD1] text-[#1F2D3A] font-bold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            返回百科馆
          </button>

          <button
            type="button"
            onClick={() => readEntryAloud(selectedEntry)}
            className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#248F5F] text-white font-bold text-sm shadow-xs cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            听绒绒讲百科
          </button>
        </div>

        {/* Hero Card */}
        <div className="bg-white rounded-[2rem] overflow-hidden border border-[#E6DFD1] shadow-sm">
          <div className="relative bg-[#EBF6FF]">
            <img
              src={assetUrl(entryTheme.bannerImage)}
              alt={selectedEntry.title}
              className="w-full aspect-[16/9] max-h-[340px] object-cover block"
            />
            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              <span className="px-3 py-1 rounded-full bg-[#1F2D3A]/85 backdrop-blur-xs text-white text-xs font-extrabold">
                📘 {selectedEntry.sourceRef}
              </span>
              {alreadyLearned && (
                <span className="px-3 py-1 rounded-full bg-[#248F5F] text-white text-xs font-extrabold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  已点亮
                </span>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1F2D3A] flex items-center gap-2">
                <span>{selectedEntry.emoji}</span>
                <span>
                  <PinyinText text={selectedEntry.title} />
                </span>
              </h1>
              <p className="mt-2.5 text-base sm:text-[17px] text-[#334656] leading-relaxed font-semibold">
                <PinyinText text={selectedEntry.summary} />
              </p>
            </div>

            {/* Interactive Science Micro-Lab (when available) */}
            {selectedEntry.interactiveLab && (
              <EncyclopediaLabRenderer labId={selectedEntry.interactiveLab} />
            )}

            {/* Fun Facts List */}
            <div className="space-y-2.5">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1F2D3A] flex items-center gap-1.5">
                <Sparkles className="w-5 h-5 text-[#E06D14]" />
                神奇百科小秘密
              </h2>
              <div className="space-y-2.5">
                {selectedEntry.funFacts.map((fact, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      playTap();
                      speakZh(fact);
                    }}
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#FFFDF7] border border-[#EDE6D6] hover:border-[#248F5F] transition cursor-pointer flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#FFF4E6] text-[#E06D14] font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-sm sm:text-base text-[#1F2D3A] leading-relaxed font-medium flex-1">
                      <PinyinText text={fact} />
                    </p>
                    <Volume2 className="w-4 h-4 text-[#248F5F] shrink-0 mt-1 opacity-75" />
                  </div>
                ))}
              </div>
            </div>

            {/* Parent-Child Discussion Prompt */}
            <div className="rounded-2xl bg-[#FFF4E6] border border-[#F3D7B6] p-4 flex items-start gap-3">
              <img
                src={assetUrl('/images/family-duo.webp')}
                alt="父子亲子互动"
                className="w-12 h-12 rounded-xl object-cover border-2 border-white shrink-0 shadow-xs"
              />
              <div>
                <div className="text-xs font-extrabold text-[#B85408] flex items-center gap-1">
                  <Lightbulb className="w-3.5 h-3.5" />
                  爸爸和宝贝一起玩（延伸小实验）
                </div>
                <p className="mt-1 text-sm font-bold text-[#1F2D3A] leading-relaxed">
                  {selectedEntry.parentPrompt}
                </p>
              </div>
            </div>

            {/* Mini Knowledge Quiz */}
            <div className="rounded-2xl bg-[#ECF9F2] border border-[#BFE6D0] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base sm:text-lg font-black text-[#166534]">
                  🔎 百科小侦探问答（答对 +3 星）
                </h3>
                <button
                  type="button"
                  onClick={() => speakZh(selectedEntry.quiz.question)}
                  className="p-1.5 rounded-full bg-white text-[#248F5F] border border-[#BFE6D0] cursor-pointer"
                  aria-label="朗读问题"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm sm:text-base font-extrabold text-[#1F2D3A]">
                <PinyinText text={selectedEntry.quiz.question} />
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                {selectedEntry.quiz.options.map((opt, idx) => {
                  const picked = quizAnsweredIdx === idx;
                  const showRight = quizSolved && opt.isCorrect;
                  const showWrong = picked && !opt.isCorrect;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => handleQuizPick(selectedEntry, idx, opt.isCorrect)}
                      className={`btn-tactile w-full text-left p-3.5 rounded-2xl border-2 font-bold text-sm sm:text-base flex items-center gap-3 cursor-pointer transition ${
                        showRight
                          ? 'bg-[#248F5F] text-white border-[#248F5F]'
                          : showWrong
                          ? 'bg-[#FEE2E2] text-[#B91C1C] border-[#EF4444]'
                          : 'bg-white text-[#1F2D3A] border-[#D4E9DC] hover:border-[#248F5F]'
                      }`}
                    >
                      <span className="text-2xl shrink-0">{opt.emoji}</span>
                      <span className="flex-1">
                        <PinyinText text={opt.label} />
                      </span>
                      {showRight && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {quizSolved && (
                <div className="p-3.5 rounded-xl bg-white border border-[#86EFAC] text-sm font-extrabold text-[#166534] animate-pop-in">
                  🎉 {selectedEntry.quiz.explanation}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Main Hall View ---
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 pb-28 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1F2D3A] flex items-center gap-2">
            <Compass className="w-7 h-7 text-[#248F5F]" />
            <span>奇幻百科馆</span>
          </h1>
          <p className="mt-1 text-base sm:text-[17px] text-[#526475]">
            精选《中国大百科全书》与《世界百科全书》儿童科普，配图解与交互小实验（已点亮{' '}
            {learnedIds.length} / {ENCYCLOPEDIA_ENTRIES.length} 条）。
          </p>
        </div>
      </div>

      {/* 4 Theme Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {ENCYCLOPEDIA_THEMES.map((theme) => {
          const active = theme.id === activeThemeId;
          const themeDoneCount = ENCYCLOPEDIA_ENTRIES.filter(
            (e) => e.themeId === theme.id && learnedIds.includes(e.id)
          ).length;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                playTap();
                setActiveThemeId(theme.id);
              }}
              className={`btn-tactile text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                active
                  ? 'bg-white shadow-sm'
                  : 'bg-[#FFFDF7] border-[#EDE6D6] hover:border-[#D5CCB8]'
              }`}
              style={{
                borderColor: active ? theme.accentColor : undefined,
                backgroundColor: active ? theme.softBg : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-2xl">{theme.emoji}</span>
                <span className="text-xs font-extrabold text-[#526475] tabular-nums">
                  {themeDoneCount}/3
                </span>
              </div>
              <div className="mt-1.5 font-extrabold text-sm sm:text-base text-[#1F2D3A]">
                {theme.name}
              </div>
              <div className="text-xs text-[#526475] truncate mt-0.5">{theme.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Theme Illustrated Banner */}
      <div className="relative rounded-[2rem] overflow-hidden border border-[#E6DFD1] shadow-sm bg-[#EBF6FF]">
        <img
          src={assetUrl(activeTheme.bannerImage)}
          alt={activeTheme.name}
          className="w-full aspect-[16/9] max-h-[340px] object-cover block"
        />
        <div className="sm:absolute sm:bottom-4 sm:left-4 sm:right-4 bg-[#FFFDF7]/95 backdrop-blur-md sm:rounded-2xl p-4 border-t sm:border border-[#E6DFD1] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1F2D3A] text-white text-[11px] font-extrabold">
              📘 {activeTheme.sourceLabel}
            </span>
            <h2 className="mt-1 text-xl font-black text-[#1F2D3A]">
              {activeTheme.emoji} {activeTheme.name}
            </h2>
          </div>
          <p className="text-xs sm:text-sm font-bold text-[#526475]">
            点下方任意卡片，看图听讲解、玩交互小实验！
          </p>
        </div>
      </div>

      {/* Entries Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {themeEntries.map((entry) => {
          const isLearned = learnedIds.includes(entry.id);
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => openEntry(entry)}
              className="btn-tactile group text-left bg-white rounded-[1.75rem] p-5 border border-[#E6DFD1] hover:border-[#248F5F] shadow-xs cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="w-12 h-12 rounded-2xl bg-[#FFFDF7] border border-[#EDE6D6] flex items-center justify-center text-3xl">
                    {entry.emoji}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {entry.interactiveLab && (
                      <span className="px-2.5 py-1 rounded-full bg-[#FFF4E6] text-[#C2570D] text-[11px] font-extrabold">
                        🔬 可交互实验
                      </span>
                    )}
                    {isLearned && (
                      <CheckCircle2 className="w-5 h-5 text-[#248F5F]" aria-label="已点亮" />
                    )}
                  </div>
                </div>

                <h3 className="mt-3.5 text-lg sm:text-xl font-extrabold text-[#1F2D3A] leading-snug">
                  <PinyinText text={entry.title} />
                </h3>
                <p className="mt-2 text-sm text-[#526475] leading-relaxed line-clamp-3">
                  {entry.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F2EDE2] flex items-center justify-between text-xs font-extrabold">
                <span className="text-[#6E7E8D] truncate max-w-[65%]">{entry.sourceRef}</span>
                <span className="inline-flex items-center gap-1 text-[#248F5F] shrink-0">
                  <BookOpen className="w-3.5 h-3.5" />
                  去探索
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
