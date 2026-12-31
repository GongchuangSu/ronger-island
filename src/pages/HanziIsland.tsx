import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw, Sparkles, Star, Volume2 } from 'lucide-react';
import { HANZI_ISLANDS, HANZI_LIST } from '../data/hanziData';
import { useApp } from '../store/AppContext';
import type { HanziItem } from '../types';
import { HanziStrokeCanvas } from '../components/HanziStrokeCanvas';
import { RongrongGuide } from '../components/RongrongGuide';
import { PinyinText } from '../components/PinyinText';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh, stopSpeaking } from '../utils/speech';
import { reviewBatchSize } from '../utils/hanziProgress';
import { reviewTime, useHanziSchedule } from '../utils/useHanziSchedule';
import { assetUrl } from '../utils/asset';

type LessonStep = 'explore' | 'listen' | 'match' | 'write' | 'done';

const STEP_LABELS: { id: LessonStep; title: string }[] = [
  { id: 'explore', title: '1. 趣认' },
  { id: 'listen', title: '2. 趣听' },
  { id: 'match', title: '3. 趣配' },
  { id: 'write', title: '4. 趣写' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Curated high-frequency 2-char vocabulary pairs built from our 96 characters for "组词连连看"
const WORD_PAIRS: [string, string, string][] = [
  ['日', '出', '🌅'], ['白', '云', '☁️'], ['大', '山', '⛰️'], ['小', '鱼', '🐟'],
  ['西', '瓜', '🍉'], ['春', '天', '🌷'], ['夏', '天', '☀️'], ['秋', '风', '🍁'],
  ['冬', '天', '⛄'], ['蓝', '天', '🌤️'], ['绿', '叶', '🍃'], ['红', '花', '🌸'],
  ['月', '光', '🌙'], ['阳', '光', '✨'], ['水', '果', '🍎'], ['小', '鸟', '🐦'],
  ['书', '本', '📚'], ['写', '字', '✏️'], ['读', '书', '📖'], ['森', '林', '🌳'],
  ['快', '乐', '😄'], ['高', '山', '🏔️'], ['长', '大', '🌱'], ['小', '学', '🎓'],
  ['好', '友', '🤝'], ['大', '米', '🍚'], ['小', '草', '🌿'], ['白', '雪', '❄️'],
  ['下', '雨', '🌧️'], ['上', '学', '🎒'], ['飞', '鸟', '🕊️'], ['火', '山', '🌋'],
];

interface WordTile {
  uid: string;
  char: string;
  pairId: number;
  word: string;
  emoji: string;
}

function buildWordConnectRound(): WordTile[] {
  const picked = shuffle(WORD_PAIRS).slice(0, 4);
  const tiles: WordTile[] = [];
  picked.forEach(([a, b, emoji], idx) => {
    const word = `${a}${b}`;
    tiles.push({ uid: `${idx}-a`, char: a, pairId: idx, word, emoji });
    tiles.push({ uid: `${idx}-b`, char: b, pairId: idx, word, emoji });
  });
  return shuffle(tiles);
}

export const HanziIsland: React.FC = () => {
  const { state, recordAnswer, recordHanziMastery, recordReview, awardStars, setImmersiveMode, triggerConfetti } = useApp();
  const [selectedIslandId, setSelectedIslandId] = useState<string>(HANZI_ISLANDS[0].id);
  const [activeChar, setActiveChar] = useState<HanziItem | null>(null);
  const [step, setStep] = useState<LessonStep>('explore');

  // Review bubble game state
  const [reviewMode, setReviewMode] = useState(false);

  // Higher-tier Word Connect ("组词连连看") game state
  const [wordGameMode, setWordGameMode] = useState(false);
  const [wordTiles, setWordTiles] = useState<WordTile[]>(() => buildWordConnectRound());
  const [pickedUid, setPickedUid] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [wordGameMsg, setWordGameMsg] = useState('点两个汉字把它们拼成词语吧！');

  // Auto-enable distraction-free immersive focus during character lesson or review challenge
  useEffect(() => {
    setImmersiveMode(Boolean(activeChar) || reviewMode || wordGameMode);
    return () => setImmersiveMode(false);
  }, [activeChar, reviewMode, wordGameMode, setImmersiveMode]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewFeedback, setReviewFeedback] = useState<string>('');

  // Step 2: Listen & Find state
  const [listenSolved, setListenSolved] = useState(false);
  const [wrongChoice, setWrongChoice] = useState<string | null>(null);

  // Step 3: Match Meaning state
  const [matchSolved, setMatchSolved] = useState(false);
  const [wrongMatch, setWrongMatch] = useState<string | null>(null);

  // Step 4: Write complete flag
  const [writeDone, setWriteDone] = useState(false);

  const activeIsland = useMemo(
    () => HANZI_ISLANDS.find((i) => i.id === selectedIslandId) || HANZI_ISLANDS[0],
    [selectedIslandId]
  );

  const islandChars = useMemo(
    () => HANZI_LIST.filter((c) => c.islandId === selectedIslandId),
    [selectedIslandId]
  );

  const {mastered,due,upcoming} = useHanziSchedule(state.hanziProgress);
  const [round, setRound] = useState<{ queue: HanziItem[]; scheduled: boolean; remaining: number }>(
    {queue:[],scheduled:false,remaining:0}
  );
  const [recap,setRecap] = useState<HanziItem[]>([]);
  const [reviewSolved, setReviewSolved] = useState(false);
  const reviewTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (reviewTimer.current !== null) window.clearTimeout(reviewTimer.current);
  }, []);

  const exitReview = () => {
    if (reviewTimer.current !== null) window.clearTimeout(reviewTimer.current);
    reviewTimer.current = null;
    setReviewMode(false);
    stopSpeaking();
  };

  const [attempt, setAttempt] = useState(0);
  const listenOptions = useMemo(() => {
    if (!activeChar) return [];
    const others = shuffle(HANZI_LIST.filter((c) => c.char !== activeChar.char)).slice(0, 3);
    return shuffle([activeChar, ...others]);
  }, [activeChar, step, attempt]);

  const matchOptions = useMemo(() => {
    if (!activeChar) return [];
    const others = shuffle(HANZI_LIST.filter(c => c.char !== activeChar.char &&
      c.visualEmoji !== activeChar.visualEmoji && !c.meaning.includes(activeChar.char) &&
      !c.words[0].includes(activeChar.char))).slice(0, 2);
    return shuffle([activeChar, ...others]);
  }, [activeChar, step, attempt]);

  const openLesson = (item: HanziItem) => {
    setRecap([]);
    playTap();
    setActiveChar(item);
    setStep('explore');
    setListenSolved(false);
    setWrongChoice(null);
    setMatchSolved(false);
    setWrongMatch(null);
    setWriteDone(false);
    speakZh(`${item.char}，${item.words[0]}的${item.char}。${item.rhyme}`);
  };

  const goToStep = (next: LessonStep) => {
    if (next === step) setAttempt((n) => n + 1);
    playTap();
    setStep(next);
    if (!activeChar) return;
    if (next === 'listen') {
      setListenSolved(false);
      setWrongChoice(null);
      speakZh(`听一听，下面哪一个是「${activeChar.char}」字呀？${activeChar.words[0]}的${activeChar.char}。`);
    } else if (next === 'match') {
      setMatchSolved(false);
      setWrongMatch(null);
      speakZh(`帮「${activeChar.char}」字找到它的好朋友图片吧！`);
    } else if (next === 'write') {
      speakZh(`现在来写一写「${activeChar.char}」字，先看绒绒写一遍哦。`);
    }
  };

  const handleListenPick = (picked: HanziItem) => {
    if (!activeChar || listenSolved) return;
    recordAnswer('listen:' + activeChar.char, picked.char === activeChar.char);
    if (picked.char === activeChar.char) {
      playSuccess();
      triggerConfetti();
      setListenSolved(true);
      speakZh(`啵！答对啦！这就是「${activeChar.char}」，${activeChar.words[0]}！`);
    } else {
      playTryAgain();
      setWrongChoice(picked.char);
      speakZh(`这是「${picked.char}」哦，再仔细找找「${activeChar.char}」在哪里吧！`);
    }
  };

  const handleMatchPick = (picked: HanziItem) => {
    if (!activeChar || matchSolved) return;
    recordAnswer('match:' + activeChar.char, picked.char === activeChar.char);
    if (picked.char === activeChar.char) {
      playSuccess();
      setMatchSolved(true);
      speakZh(`太棒了！「${activeChar.char}」就是${activeChar.meaning}！`);
    } else {
      playTryAgain();
      setWrongMatch(picked.char);
      speakZh(`差一点点哦，想想「${activeChar.char}」的口诀：${activeChar.rhyme}`);
    }
  };

  const needsListen = !listenSolved || !!wrongChoice;
  const needsMatch = !matchSolved || !!wrongMatch;
  const finishLesson = () => {
    if (!activeChar || step !== 'write') return;
    if (needsListen) return goToStep('listen');
    if (needsMatch) return goToStep('match');
    if (!writeDone) return;
    recordHanziMastery(activeChar.char);
    playCelebration();
    setStep('done');
  };

  const startReviewGame = () => {
    const queue = (due.length ? due : shuffle(mastered)).slice(0, reviewBatchSize);
    if (!queue.length) return;
    setRecap([]);
    setRound({queue,scheduled:due.length>0,remaining:Math.max(0,due.length-queue.length)});
    setReviewSolved(false);
    playTap();
    setReviewMode(true);
    setReviewIndex(0);
    setReviewFeedback('');
    const first = queue[0];
    speakZh(`复习泡泡来啦！找一找「${first.char}」在哪里，${first.words[0]}的${first.char}。`);
  };

  const currentReviewTarget = round.queue[reviewIndex];
  const reviewOptions = useMemo(() => {
    if (!currentReviewTarget) return [];
    const others = shuffle(HANZI_LIST.filter((c) => c.char !== currentReviewTarget.char)).slice(0, 3);
    return shuffle([currentReviewTarget, ...others]);
  }, [currentReviewTarget, reviewIndex]);

  const handleReviewPick = (picked: HanziItem) => {
    if (!currentReviewTarget || reviewTimer.current !== null) return;
    const correct = picked.char === currentReviewTarget.char;
    const final = reviewIndex + 1 === round.queue.length;
    recordAnswer('listen:' + currentReviewTarget.char,correct);
    if (round.scheduled) recordReview(currentReviewTarget.char,correct,final && !round.remaining);
    if (correct) {
      playSuccess();
      setReviewSolved(true);
      const corrected = round.scheduled && state.hanziProgress[picked.char]?.reviewMissed;
      setReviewFeedback(corrected ? '订正成功，明天再练一次！' :
        final && !round.scheduled ? '自由练习完成啦！' : `答对啦！就是「${picked.char}」！`);
      speakZh(`答对啦！就是${picked.char}！`);
      reviewTimer.current = window.setTimeout(() => {
        reviewTimer.current = null;
        setReviewSolved(false);
        if (reviewIndex + 1 < round.queue.length) {
          const nextIdx = reviewIndex + 1;
          setReviewIndex(nextIdx);
          setReviewFeedback('');
          const nextChar = round.queue[nextIdx];
          speakZh(`下一个，找一找「${nextChar.char}」，${nextChar.words[0]}的${nextChar.char}。`);
        } else {
          if (round.scheduled) setRecap(round.queue);
          setReviewMode(false);
        }
      }, 950);
    } else {
      playTryAgain();
      setReviewFeedback(`这是「${picked.char}」哦，再听一遍，换一个试试！`);
      speakZh(`这是${picked.char}，再找找${currentReviewTarget.char}`);
    }
  };

  const startWordGame = () => {
    setRecap([]);
    playTap();
    setWordGameMode(true);
    setWordTiles(buildWordConnectRound());
    setPickedUid(null);
    setMatchedPairs([]);
    setWordGameMsg('点两个汉字把它们拼成词语吧！');
  };

  const handleWordTileTap = (tile: WordTile) => {
    if (matchedPairs.includes(tile.pairId)) return;
    if (pickedUid === tile.uid) {
      setPickedUid(null);
      return;
    }
    playTap();
    if (!pickedUid) {
      setPickedUid(tile.uid);
      setWordGameMsg(`选了「${tile.char}」，快找哪个字能和它组成词语？`);
      return;
    }
    const first = wordTiles.find((t) => t.uid === pickedUid);
    if (!first) {
      setPickedUid(tile.uid);
      return;
    }
    if (first.pairId === tile.pairId) {
      playSuccess();
      const nextMatched = [...matchedPairs, tile.pairId];
      setMatchedPairs(nextMatched);
      setPickedUid(null);
      setWordGameMsg(`太棒啦！拼出了词语「${tile.word}」${tile.emoji}！`);
      speakZh(tile.word);
      if (nextMatched.length === 4) {
        playCelebration();
        awardStars(4, '完成高阶组词连连看！');
      }
    } else {
      playTryAgain();
      setPickedUid(null);
      setWordGameMsg(`「${first.char}」和「${tile.char}」不是一对哦，换个组合试试！`);
    }
  };

  // Higher-Tier Word Connect Game View
  if (wordGameMode) {
    const allCleared = matchedPairs.length === 4;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-20">
        <button
          type="button"
          onClick={() => setWordGameMode(false)}
          className="btn-tactile inline-flex items-center gap-2 px-4 h-10 rounded-full bg-white border border-[#E6DFD1] text-sm font-bold text-[#334656] cursor-pointer mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回汉字岛</span>
        </button>

        <div className="bg-white rounded-[2rem] p-5 sm:p-8 border border-[#E6DFD1] shadow-sm text-center">
          <p className="text-sm font-extrabold text-[#E06D14] tabular-nums">
            高阶词汇挑战 · 已拼出 {matchedPairs.length} / 4 组词语
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-[#1F2D3A]">汉字组词连连看</h2>

          <div className="mt-4 max-w-md mx-auto">
            <RongrongGuide
              mood={allCleared ? 'cheer' : 'idle'}
              message={wordGameMsg}
            />
          </div>

          <div className="mt-6 grid grid-cols-4 gap-2.5 sm:gap-4 max-w-lg mx-auto">
            {wordTiles.map((tile) => {
              const isMatched = matchedPairs.includes(tile.pairId);
              const isSelected = pickedUid === tile.uid;
              return (
                <button
                  key={tile.uid}
                  type="button"
                  onClick={() => handleWordTileTap(tile)}
                  disabled={isMatched}
                  className={`btn-tactile aspect-square rounded-2xl sm:rounded-3xl border-2 font-hanzi text-4xl sm:text-5xl font-bold flex flex-col items-center justify-center cursor-pointer ${
                    isMatched
                      ? 'bg-[#ECF9F2] border-[#BFE6D0] text-[#248F5F] opacity-55'
                      : isSelected
                        ? 'bg-[#FFF4E4] border-[#E06D14] text-[#C45B0B] scale-105 shadow-md'
                        : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#1F2D3A] hover:border-[#248F5F]'
                  }`}
                >
                  <span>{tile.char}</span>
                  {isMatched && <span className="text-base mt-0.5">{tile.emoji}</span>}
                </button>
              );
            })}
          </div>

          {allCleared && (
            <div className="mt-6 flex justify-center gap-3 animate-pop-in">
              <button
                type="button"
                onClick={startWordGame}
                className="btn-tactile inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-base cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                <span>再来一组新词语</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Review Challenge View
  if (reviewMode && currentReviewTarget) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-28">
        <button
          type="button"
          onClick={exitReview}
          className="btn-tactile inline-flex items-center gap-2 text-sm font-bold text-[#526475] hover:text-[#1F2D3A] cursor-pointer mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回汉字岛</span>
        </button>

        <div className="bg-white rounded-[2rem] p-6 sm:p-8 border border-[#E6DFD1] shadow-sm text-center">
          <p className="text-sm font-bold text-[#248F5F] tabular-nums">
            {round.scheduled ? '复习进度' : '自由练习'} {reviewIndex + 1} / {round.queue.length}
          </p>
          <h2 className="mt-2 text-2xl font-extrabold text-[#1F2D3A]">听声音，点出正确的汉字泡泡</h2>

          <button
            type="button"
            onClick={() =>
              speakZh(`请找出「${currentReviewTarget.char}」字，${currentReviewTarget.words[0]}的${currentReviewTarget.char}`)
            }
            className="btn-tactile mt-5 inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-extrabold text-lg border border-[#F5D3A0] cursor-pointer"
          >
            <Volume2 className="w-6 h-6" />
            <span>再听一遍提示</span>
          </button>

          <div className="mt-8 grid grid-cols-2 gap-4 max-w-md mx-auto">
            {reviewOptions.map((opt) => (
              <button
                key={opt.char}
                type="button"
                disabled={reviewSolved}
                onClick={() => handleReviewPick(opt)}
                className="btn-tactile py-8 rounded-3xl bg-[#FFFDF7] hover:bg-[#ECF9F2] border-2 border-[#E6DFD1] hover:border-[#248F5F] font-hanzi text-6xl font-bold text-[#1F2D3A] cursor-pointer"
              >
                {opt.char}
              </button>
            ))}
          </div>

          <p role="status" className="mt-6 text-[17px] font-bold text-[#176744] min-h-[28px]">{reviewFeedback}</p>
        </div>
      </div>
    );
  }

  // Active Character 4-Step Micro-Loop View
  if (activeChar) {
    const islandIdx = islandChars.findIndex((c) => c.char === activeChar.char);
    const nextCharInIsland = islandChars[islandIdx + 1];

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-5">
          <button
            type="button"
            onClick={() => {
              playTap();
              setActiveChar(null);
            }}
            className="btn-tactile self-start inline-flex items-center gap-1.5 px-4 h-10 rounded-full bg-white border border-[#E6DFD1] text-sm font-bold text-[#334656] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回{activeIsland.name}</span>
          </button>

          {/* Connected Step Indicator (full-width 4-col grid on mobile, zero wrapping!) */}
          {step !== 'done' && (
            <div className="grid grid-cols-4 sm:flex items-center gap-1 bg-[#F3EFE6] p-1 rounded-2xl sm:rounded-full w-full sm:w-auto">
              {STEP_LABELS.map((s) => {
                const isCurrent = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToStep(s.id)}
                    className={`px-2 sm:px-4 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-sm font-bold whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                      isCurrent ? 'bg-[#248F5F] text-white shadow-xs' : 'text-[#526475] hover:text-[#1F2D3A]'
                    }`}
                  >
                    {s.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-[2rem] p-6 sm:p-9 border border-[#E6DFD1] shadow-sm">
          {/* STEP 1: Explore */}
          {step === 'explore' && (
            <div className="animate-pop-in">
              <div className="flex flex-col sm:flex-row items-center gap-8">
                {/* Large Calligraphy Character Stage */}
                <button
                  type="button"
                  onClick={() => speakZh(`${activeChar.char}，${activeChar.words.join('，')}`)}
                  className="btn-tactile w-56 h-56 rounded-[2rem] mizige-grid border-2 border-[#F3D7B6] flex flex-col items-center justify-center shrink-0 cursor-pointer relative"
                >
                  <span className="text-xl font-bold text-[#E06D14] tracking-wide mb-1">
                    {activeChar.pinyin}
                  </span>
                  <span className="font-hanzi text-8xl leading-none text-[#1F2D3A]">
                    {activeChar.char}
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#526475]">
                    <Volume2 className="w-4 h-4 text-[#E06D14]" />
                    点我听读音
                  </span>
                </button>

                {/* Pictogram story, rhyme & words */}
                <div className="flex-1 text-left w-full space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="text-5xl" role="img" aria-label={activeChar.meaning}>
                      {activeChar.visualEmoji}
                    </span>
                    <div>
                      <h2 className="text-2xl font-extrabold text-[#1F2D3A]">{activeChar.meaning}</h2>
                      <p className="text-sm font-semibold text-[#526475]">共 {activeChar.strokeCount} 画</p>
                    </div>
                  </div>

                  <p className="text-[17px] text-[#334656]">
                    <PinyinText text={activeChar.visualHint} />
                  </p>

                  <div className="p-4 rounded-2xl bg-[#FFF4E6] border border-[#F5D3A0]">
                    <p className="text-sm font-bold text-[#B85408]">趣味顺口溜</p>
                    <p className="mt-1 text-[17px] font-bold text-[#1F2D3A]">
                      <PinyinText text={activeChar.rhyme} />
                    </p>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#526475] mb-2">点一点常用词，听绒绒读：</p>
                    <div className="flex flex-wrap gap-2.5">
                      {activeChar.words.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => {
                            playTap();
                            speakZh(w);
                          }}
                          className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ECF9F2] hover:bg-[#D5F2E3] text-[#1C754D] font-bold text-[17px] cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4 shrink-0" />
                          <PinyinText text={w} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[#EFEAE0] flex flex-col sm:flex-row items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => speakZh(activeChar.sentence)}
                  className="btn-tactile text-left inline-flex items-center gap-2.5 text-[17px] font-semibold text-[#334656] hover:text-[#248F5F] cursor-pointer"
                >
                  <Volume2 className="w-5 h-5 text-[#248F5F] shrink-0" />
                  <span>
                    例句：<PinyinText text={activeChar.sentence} />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => goToStep('listen')}
                  className="btn-tactile shrink-0 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>去玩听音找字</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Listen & Pop Magic Bubbles */}
          {step === 'listen' && (
            <div className="text-center animate-pop-in">
              <div className="max-w-lg mx-auto mb-5">
                <RongrongGuide
                  mood={listenSolved ? 'cheer' : wrongChoice ? 'encourage' : 'idle'}
                  message={
                    listenSolved
                      ? `啵！戳破魔法泡泡啦！这就是「${activeChar.char}」！`
                      : wrongChoice
                        ? `没关系，点我再听一遍读音，找到「${activeChar.words[0]}」的那个字！`
                        : `听绒绒读音，点出你听到的字！`
                  }
                  speakText={`${activeChar.char}，${activeChar.words[0]}的${activeChar.char}`}
                />
              </div>

              <div className="mt-6 grid grid-cols-2 gap-5 max-w-md mx-auto">
                {listenOptions.map((opt, idx) => {
                  const isCorrectSolved = listenSolved && opt.char === activeChar.char;
                  const isWrong = wrongChoice === opt.char;
                  const bubbleTints = [
                    'bg-[#EBF6FF] border-[#B3DAFA]',
                    'bg-[#FFF4E6] border-[#F5D3A0]',
                    'bg-[#F5F1FF] border-[#D8CCF8]',
                    'bg-[#ECF9F2] border-[#BFE6D0]',
                  ];
                  return (
                    <button
                      key={opt.char}
                      type="button"
                      onClick={() => handleListenPick(opt)}
                      className={`btn-tactile aspect-square max-h-44 mx-auto w-full rounded-full border-4 font-hanzi text-6xl sm:text-7xl font-bold cursor-pointer shadow-sm flex items-center justify-center ${
                        isCorrectSolved
                          ? 'bg-[#248F5F] border-[#1C754D] text-white scale-105'
                          : isWrong
                            ? 'bg-[#FFF0F0] border-[#E5989B] text-[#9E3535] animate-gentle-shake'
                            : `${bubbleTints[idx % bubbleTints.length]} text-[#1F2D3A] hover:border-[#E06D14]`
                      }`}
                    >
                      {opt.char}
                    </button>
                  );
                })}
              </div>

              <div className="mt-7 min-h-[56px] flex items-center justify-center">
                {listenSolved && (
                  <button
                    type="button"
                    onClick={() => goToStep(wrongChoice ? 'listen' : 'match')}
                    className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer animate-pop-in"
                  >
                    <span>{wrongChoice ? '再听一次，独立找出汉字' : '太棒了！下一关配对'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Meaning Match */}
          {step === 'match' && (
            <div className="text-center animate-pop-in">
              <h2 className="text-2xl font-extrabold text-[#1F2D3A]">
                「<span className="font-hanzi text-3xl text-[#E06D14]">{activeChar.char}</span>」代表哪张卡片？
              </h2>
              <p className="mt-1.5 text-[17px] text-[#526475]">根据字形和意思，帮汉字找到好朋友</p>

              <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
                {matchOptions.map((opt) => {
                  const isCorrectSolved = matchSolved && opt.char === activeChar.char;
                  const isWrong = wrongMatch === opt.char;
                  return (
                    <button
                      key={opt.char}
                      type="button"
                      onClick={() => handleMatchPick(opt)}
                      className={`btn-tactile p-6 rounded-3xl border-2 flex flex-col items-center gap-3 cursor-pointer ${
                        isCorrectSolved
                          ? 'bg-[#ECF9F2] border-[#248F5F]'
                          : isWrong
                            ? 'bg-[#FFF0F0] border-[#E5989B] animate-gentle-shake'
                            : 'bg-[#FFFDF7] border-[#E6DFD1] hover:border-[#248F5F]'
                      }`}
                    >
                      <span className="text-6xl">{opt.visualEmoji}</span>
                      <span className="text-[17px] font-extrabold text-[#1F2D3A]">
                        <PinyinText text={opt.meaning.replaceAll(opt.char,'□')} />
                      </span>
                      <span className="text-sm font-semibold text-[#526475]">
                        <PinyinText text={opt.words[0].replaceAll(opt.char,'□')} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-7 min-h-[56px] flex items-center justify-center">
                {matchSolved ? (
                  <button
                    type="button"
                    onClick={() => goToStep(wrongMatch ? 'match' : 'write')}
                    className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer animate-pop-in"
                  >
                    <span>{wrongMatch ? '再试一次，独立配对' : '真厉害！去米字格描红'}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <p className="text-[17px] text-[#526475]">
                    {wrongMatch ? `小提示：${activeChar.rhyme}` : '选出对应的图案卡片吧'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Stroke Order Tracing */}
          {step === 'write' && (
            <div className="text-center animate-pop-in">
              <h2 className="text-2xl font-extrabold text-[#1F2D3A] mb-1">
                跟着笔顺描一描「<span className="font-hanzi text-[#E06D14]">{activeChar.char}</span>」
              </h2>
              <p className="text-[17px] text-[#526475] mb-6">
                拼音 {activeChar.pinyin} · 共 {activeChar.strokeCount} 画
              </p>

              <HanziStrokeCanvas char={activeChar.char} onComplete={() => setWriteDone(true)} />

              <div className="mt-7 flex justify-center">
                <button
                  type="button"
                  disabled={!needsListen && !needsMatch && !writeDone}
                  onClick={finishLesson}
                  className={`btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full font-extrabold text-[17px] cursor-pointer ${
                    writeDone && !needsListen && !needsMatch
                      ? 'bg-[#248F5F] text-white shadow-lg shadow-[#248F5F]/20'
                      : 'bg-[#FFF4E4] text-[#B85408] border border-[#F5D3A0]'
                  }`}
                >
                  <Star className="w-5 h-5 fill-current" />
                  <span>{needsListen ? '去完成趣听' : needsMatch ? '去完成趣配' : writeDone ? '领取 3 颗小星星！' : '描完这个字就能领星星啦'}</span>
                </button>
              </div>
            </div>
          )}

          {/* DONE */}
          {step === 'done' && (
            <div className="text-center py-6 animate-pop-in">
              <div className="w-24 h-24 mx-auto rounded-full overflow-hidden border-4 border-[#F5D3A0] bg-[#FFF4E4] mb-4">
                <img src={assetUrl('/images/mascot-bunny.webp')} alt="绒绒为你鼓掌" className="w-full h-full object-cover" />
              </div>
              <h2 className="text-3xl font-extrabold text-[#1F2D3A]">
                太厉害啦！学会了「<span className="font-hanzi text-[#E06D14]">{activeChar.char}</span>」
              </h2>
              <p className="mt-2 text-[17px] text-[#526475]">
                绒绒送你 3 颗闪亮小星星，快去看看下一个汉字或者去故事屋找找它吧！
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {nextCharInIsland && (
                  <button
                    type="button"
                    onClick={() => openLesson(nextCharInIsland)}
                    className="btn-tactile inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                  >
                    <span>学下一个字「{nextCharInIsland.char}」</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveChar(null)}
                  className="btn-tactile px-6 py-3.5 rounded-full bg-[#F3EFE6] text-[#334656] font-bold text-[17px] cursor-pointer"
                >
                  回到汉字地图
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Island Map Overview
  const masteredCount = mastered.length;
  const corrected = recap.filter(item=>state.hanziProgress[item.char]?.reviewStage===0);
  const next = upcoming[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1F2D3A]">趣味汉字岛</h1>
          <p className="mt-1 text-[17px] text-[#526475]">
            精选 {HANZI_LIST.length} 个部编版幼小衔接高频字（12 大主题岛），已掌握 {masteredCount} / {HANZI_LIST.length} 字。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startWordGame}
            className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white font-extrabold text-sm cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>高阶：组词连连看</span>
          </button>

          {mastered.length > 0 && !(recap.length && due.length) && (
            <button
              type="button"
              onClick={startReviewGame}
              className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFF4E4] hover:bg-[#FDE8C8] text-[#B85408] font-extrabold text-sm border border-[#F5D3A0] cursor-pointer shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{due.length ? `复习泡泡（${due.length}）` : '自由练习（不计星）'}</span>
            </button>
          )}
        </div>
      </div>

      {masteredCount>0 && <section aria-label="识字复习安排" className="mb-6 rounded-3xl bg-[#edf8f3] p-5 text-[#184d40] space-y-2">
        {recap.length>0 && <div role="status">
          <h2 className="font-extrabold text-lg">{corrected.length
            ? `这组完成啦！首次答对 ${recap.length-corrected.length} 字，订正 ${corrected.length} 字`
            : `这组 ${recap.length} 个字都一次答对啦！`}</h2>
          {corrected.length>0 && <p>明天再练一练「{corrected.map(item=>item.char).join('、')}」。</p>}
        </div>}
        {due.length ? <>
          <p>还有 {due.length} 个字等你复习。{due.length>reviewBatchSize && `每组最多 ${reviewBatchSize} 个。`}全部完成可得 4 颗星。</p>
          {recap.length>0 && <button className="bg-[#176744] text-white font-bold rounded-full px-5 py-3"
            onClick={startReviewGame}>继续下一组（{Math.min(reviewBatchSize,due.length)} 字）</button>}
        </> : next && <p>下次复习 · {reviewTime(state.hanziProgress[next.char].nextReviewAt)}，现在可以自由练习。</p>}
      </section>}

      {/* Island Theme Selector (Segmented Tabs) */}
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto pt-1 pb-2 mb-5 -mx-4 px-4 sm:mx-0 sm:px-0">
        {HANZI_ISLANDS.map((island) => {
          const isSelected = island.id === selectedIslandId;
          const charsInThis = HANZI_LIST.filter((c) => c.islandId === island.id);
          const doneCount = charsInThis.filter((c) => state.hanziProgress[c.char]?.mastered).length;
          return (
            <button
              key={island.id}
              type="button"
              onClick={() => {
                playTap();
                setSelectedIslandId(island.id);
              }}
              className={`btn-tactile shrink-0 flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-left cursor-pointer ${
                isSelected
                  ? 'bg-[#1F2D3A] text-white border-[#1F2D3A] shadow-sm'
                  : 'bg-white text-[#1F2D3A] border-[#E6DFD1] hover:border-[#248F5F]'
              }`}
            >
              <span className="text-2xl">{island.emoji}</span>
              <div>
                <div className="font-extrabold text-sm leading-tight">{island.name}</div>
                <div
                  className={`text-sm tabular-nums ${
                    isSelected ? 'text-[#CBD5E1]' : 'text-[#526475]'
                  }`}
                >
                  {doneCount}/{charsInThis.length}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Island Character Stepping Stones */}
      <div
        className="rounded-[2rem] p-5 sm:p-8 border border-[#E6DFD1]"
        style={{ backgroundColor: activeIsland.softBg }}
      >
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#1F2D3A]">
              {activeIsland.emoji} {activeIsland.name}
            </h2>
            <p className="text-[17px] text-[#526475] mt-0.5">{activeIsland.subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {islandChars.map((item) => {
            const prog = state.hanziProgress[item.char];
            const isMastered = Boolean(prog?.mastered);
            return (
              <button
                key={item.char}
                type="button"
                onClick={() => openLesson(item)}
                className={`hanzi-card btn-tactile relative rounded-3xl px-2 py-4 bg-white border-2 text-center cursor-pointer flex flex-col items-center ${
                  isMastered ? 'border-[#248F5F]' : 'border-white hover:border-[#E06D14]'
                } shadow-xs`}
              >
                {isMastered && (
                  <CheckCircle2 className="size-5 text-[#248F5F] absolute top-1.5 right-1.5" />
                )}
                <span className="text-sm font-bold text-[#526475]">{item.pinyin}</span>
                <span className="hanzi-square font-hanzi my-2 text-[#1F2D3A]">
                  <span className="-translate-y-[0.08em]">{item.char}</span>
                </span>
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#334656]">
                  <span>{item.visualEmoji}</span>
                  <span>{item.words[0]}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
