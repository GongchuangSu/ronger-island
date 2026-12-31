import { LessonTrail } from '../components/LessonTrail';
import { useOnPause } from '../utils/useOnPause';
import { VoiceConsent } from '../components/VoiceConsent';
import { speechRecognizer } from '../utils/voiceRecorder';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Gamepad2, Mic, RefreshCw, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { CVC_SPELLING_LIST, ENGLISH_CATEGORIES, ENGLISH_WORDS, PHONICS_LIST } from '../data/englishData';
import { judgeSingleEnglishWord } from '../data/speakingTheaterData';
import { SpeakingTheater } from '../components/SpeakingTheater';
import { useApp } from '../store/AppContext';
import type { EnglishWord, PhonicsItem } from '../types';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakEn, speakEnZhEn, stopSpeaking } from '../utils/speech';

type EnglishSubTab = 'theater' | 'phonics' | 'words' | 'spell' | 'listen-game' | 'memory-game';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface MemoryCard {
  uid: string;
  wordId: string;
  kind: 'emoji' | 'word';
  display: string;
  sub?: string;
}

export const EnglishCorner: React.FC = () => {
  const { state, recordAnswer, recordPhonicsLearned, recordEnglishWordLearned, awardStars } = useApp();
  const [subTab, setSubTab] = useState<EnglishSubTab>('theater');

  // Phonics active item
  const [activePhonics, setActivePhonics] = useState<PhonicsItem>(PHONICS_LIST[0]);
  const [speakResult, setSpeakResult] = useState<string>('');

  // Words category
  const [categoryId, setCategoryId] = useState<string>(ENGLISH_CATEGORIES[0].id);
  const [activeWord, setActiveWord] = useState<EnglishWord | null>(null);

  // CVC Phonics Spelling Workshop state (高阶拼词工坊)
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellInput, setSpellInput] = useState<string[]>([]);
  const [spellSolved, setSpellSolved] = useState(false);
  const [spellFeedback, setSpellFeedback] = useState('');

  const activeSpell = CVC_SPELLING_LIST[spellIdx];
  const spellTilePool = useMemo(() => {
    const letters = activeSpell.word.toUpperCase().split('');
    const extras = ['A', 'E', 'I', 'O', 'U', 'M', 'S', 'T', 'P', 'R', 'N', 'B'].filter(
      (l) => !letters.includes(l)
    );
    return shuffle([...letters, extras[0], extras[1]]);
  }, [activeSpell]);

  const handleSpellTile = (ch: string) => {
    if (spellSolved) return;
    playTap();
    speakEn(ch.toLowerCase());
    const next = [...spellInput, ch];
    if (next.length <= activeSpell.word.length) {
      setSpellInput(next);
      if (next.length === activeSpell.word.length) {
        const built = next.join('').toLowerCase();
        if (built === activeSpell.word) {
          playCelebration();
          setSpellSolved(true);
          setSpellFeedback(`Awesome! 你拼出了 ${activeSpell.word.toUpperCase()} (${activeSpell.zh})!`);
          speakEn(`${activeSpell.word}! Great job!`);
          awardStars(3, `拼词工坊拼出 "${activeSpell.word}"！`);
        } else {
          playTryAgain();
          setSpellFeedback('顺序差一点点，点击“清空重拼”再听一遍拼读吧！');
          speakEn(activeSpell.word);
        }
      }
    }
  };

  const nextSpellWord = (idx: number) => {
    playTap();
    setSpellIdx(idx);
    setSpellInput([]);
    setSpellSolved(false);
    setSpellFeedback('');
    speakEn(CVC_SPELLING_LIST[idx].word);
  };

  // Listen & Pick game
  const nextRound = useRef<number | null>(null);
  const missed = useRef(false);
  const [quizTarget, setQuizTarget] = useState<EnglishWord>(() => ENGLISH_WORDS[0]);
  const [quizOptions, setQuizOptions] = useState<EnglishWord[]>(() =>
    shuffle(ENGLISH_WORDS).slice(0, 4)
  );
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<string>('');

  // Memory Match game (6 pairs = 12 cards)
  const [memoryCards, setMemoryCards] = useState<MemoryCard[]>(() => buildMemoryDeck());
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedWordIds, setMatchedWordIds] = useState<string[]>([]);

  function buildMemoryDeck(): MemoryCard[] {
    const needsReview = ENGLISH_WORDS.filter(w => state.learning?.pending['word:' + w.id]);
    const focus = shuffle(needsReview).slice(0, 3);
    const chosen = [...focus, ...shuffle(ENGLISH_WORDS.filter(w => !focus.includes(w)))].slice(0, 6);
    const cards: MemoryCard[] = [];
    chosen.forEach((w) => {
      cards.push({ uid: `${w.id}-e`, wordId: w.id, kind: 'emoji', display: w.emoji, sub: w.zh });
      cards.push({ uid: `${w.id}-w`, wordId: w.id, kind: 'word', display: w.word });
    });
    return shuffle(cards);
  }

  const startNextListenRound = (announce = true) => {
    const unseen = ENGLISH_WORDS.filter(w => !state.learnedEnglishWords.includes(w.id) && w !== quizTarget);
    const target = shuffle(unseen.length ? unseen : ENGLISH_WORDS.filter(w => w !== quizTarget))[0];
    const pool = shuffle([target, ...shuffle(ENGLISH_WORDS.filter(w => w !== target)).slice(0, 3)]);
    missed.current = false;
    setQuizOptions(pool);
    setQuizTarget(target);
    setQuizFeedback('');
    if (announce) {
      speakEn(target.word);
    }
  };

  const [consentOpen, setConsentOpen] = useState(false);
  const recognition = useRef<SpeechRecognition | null>(null);
  const stopPractice = () => {
    const rec = recognition.current;
    if (!rec) return;
    recognition.current = null;
    rec.onresult = rec.onerror = rec.onend = null;
    try { rec.stop(); } catch { /* Already ended or failed to start. */ }
  };
  useEffect(() => stopPractice, []);
  useOnPause(() => {
    setConsentOpen(false);
    if (recognition.current) {
      stopPractice();
      setSpeakResult('跟读已暂停。如需再试，请重新选择跟读方式。');
    }
  });

  const switchSubTab = (tab: EnglishSubTab) => {
    playTap();
    stopPractice();
    setSubTab(tab);
    setSpeakResult('');
    if (tab === 'listen-game') {
      if (nextRound.current !== null) window.clearTimeout(nextRound.current);
      nextRound.current = null;
      setQuizScore(0);
      startNextListenRound(true);
    } else if (tab === 'spell') {
      setSpellInput([]);
      setSpellSolved(false);
      setSpellFeedback('');
      speakEn(CVC_SPELLING_LIST[spellIdx].word);
    } else if (tab === 'memory-game') {
      setMemoryCards(buildMemoryDeck());
      setFlippedUids([]);
      setMatchedWordIds([]);
    }
  };

  const handlePhonicsSelect = (item: PhonicsItem) => {
    playTap();
    stopPractice();
    setActivePhonics(item);
    setSpeakResult('');
    recordPhonicsLearned(item.letter);
    speakEn(item.letter === 'I' ? item.word : `${item.letter}. ${item.soundCue}.`);
  };

  const practiceAlone = () => {
    setConsentOpen(false);
    setSpeakResult(`听一听，跟着读 “${activePhonics.word}”。这次不开麦，不自动评分。`);
    speakEn(activePhonics.word);
  };

  const handleSpeakPractice = () => {
    setConsentOpen(false);
    const Recognizer = speechRecognizer();
    if (!Recognizer) return practiceAlone();
    stopSpeaking();
    const expectedWord = activePhonics.word;
    try {
      const rec = new Recognizer();
      recognition.current = rec;
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 3;
      setSpeakResult('正在认真听你读英语...');
      rec.onresult = (e) => {
        if (recognition.current !== rec) return;
        stopPractice();
        const heard = e.results?.[0]?.[0]?.transcript || '';
        const judged = judgeSingleEnglishWord(expectedWord, heard);
        setSpeakResult(judged.feedbackZh);
        if (judged.passed) {
          playSuccess();
          awardStars(1, `准确开口读英语 "${expectedWord}"！`);
        } else {
          playTryAgain();
          speakEn(expectedWord);
        }
      };
      rec.onend = rec.onerror = () => {
        if (recognition.current !== rec) return;
        stopPractice();
        setSpeakResult('这次没有识别到声音，可以自己跟读哦！');
      };
      rec.start();
    } catch {
      stopPractice();
      practiceAlone();
    }
  };

  const categoryWords = useMemo(
    () => ENGLISH_WORDS.filter((w) => w.categoryId === categoryId),
    [categoryId]
  );

  const handleWordClick = (w: EnglishWord) => {
    playTap();
    setActiveWord(w);
    recordEnglishWordLearned(w.id);
    speakEn(w.word);
  };

  useEffect(() => () => {
    if (nextRound.current !== null) window.clearTimeout(nextRound.current);
    nextRound.current = null;
  }, [subTab]);

  const handleListenPick = (picked: EnglishWord) => {
    if (nextRound.current !== null) return;
    recordAnswer('word:' + quizTarget.id, picked.id === quizTarget.id);
    if (picked.id === quizTarget.id) {
      playSuccess();
      recordEnglishWordLearned(picked.id);
      const nextScore = missed.current ? 0 : quizScore + 1;
      setQuizScore(nextScore);
      setQuizFeedback(`Awesome! That is ${picked.word} (${picked.zh})!`);
      speakEn(`Awesome! ${picked.word}!`);
      if (nextScore > 0 && nextScore % 3 === 0) {
        awardStars(3, '英语听音寻宝连对 3 题！');
      }
      nextRound.current = window.setTimeout(() => {
        nextRound.current = null;
        startNextListenRound(true);
      }, 1150);
    } else {
      playTryAgain();
      missed.current = true;
      setQuizScore(0);
      setQuizFeedback(`这是 ${picked.word} (${picked.zh})，再听一遍找找看哦！`);
      speakEn(`${picked.word}. Try again! ${quizTarget.word}.`);
    }
  };

  const handleMemoryFlip = (card: MemoryCard) => {
    if (flippedUids.length >= 2) return;
    if (flippedUids.includes(card.uid) || matchedWordIds.includes(card.wordId)) return;

    playTap();
    const wordObj = ENGLISH_WORDS.find((w) => w.id === card.wordId);
    if (wordObj) speakEn(wordObj.word);

    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      const firstCard = memoryCards.find((c) => c.uid === nextFlipped[0]);
      const secondCard = memoryCards.find((c) => c.uid === nextFlipped[1]);
      if (firstCard && secondCard && firstCard.wordId === secondCard.wordId) {
        playSuccess();
        recordEnglishWordLearned(firstCard.wordId);
        const nextMatched = [...matchedWordIds, firstCard.wordId];
        setMatchedWordIds(nextMatched);
        setFlippedUids([]);
        if (nextMatched.length === 6) {
          playCelebration();
          awardStars(5, '完成英语翻牌消消乐大挑战！');
        }
      } else {
        window.setTimeout(() => {
          setFlippedUids([]);
        }, 780);
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1F2D3A]">快乐英语角</h1>
          <p className="mt-1 text-[17px] text-[#526475]">
            自然拼读、主题点读与趣味英语小游戏，让孩子大胆听、开心说。
          </p>
        </div>

        {/* Connected Segmented Mode Switcher (6 balanced modes including Speaking Theater!) */}
        <div className="course-modes grid grid-cols-3 xl:inline-flex gap-1 bg-[#EFEAE0] p-1.5 rounded-2xl w-full xl:w-auto">
          {[
            { id: 'theater', label: '🧺 情景开口' },
            { id: 'phonics', label: '🔤 自然拼读' },
            { id: 'words', label: '🍎 主题单词' },
            { id: 'spell', label: '🚂 拼词工坊' },
            { id: 'listen-game', label: '🎯 听音寻宝' },
            { id: 'memory-game', label: '🃏 翻牌消消乐' },
          ].map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchSubTab(t.id as EnglishSubTab)}
                className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                  active ? 'bg-[#2B72B8] text-white shadow-xs' : 'text-[#4A5B6B] hover:text-[#1F2D3A]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <LessonTrail subject="english" />

      {/* SUBTAB 0: RONGRONG SPEAKING THEATER (Picnic & Toy Shop 3-Step Tasks) */}
      {subTab === 'theater' && <SpeakingTheater />}

      {subTab === 'phonics' && <SoundPairs beforePlay={stopPractice} />}
      {/* SUBTAB 1: PHONICS A-Z */}
      {subTab === 'phonics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Phonics Stage */}
          <div className="lg:col-span-5 bg-white rounded-[2rem] p-6 sm:p-8 border border-[#E6DFD1] shadow-sm text-center">
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => speakEn(activePhonics.word, { rate: 0.8 })}
                className="btn-tactile w-28 h-28 rounded-3xl bg-[#EBF6FF] border-2 border-[#B8DAFA] flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="text-5xl font-extrabold text-[#1D5B99] leading-none">
                  {activePhonics.letter}
                  <span className="text-3xl font-bold text-[#3B82C4] ml-0.5">
                    {activePhonics.letter.toLowerCase()}
                  </span>
                </span>
                <span className="mt-1 text-sm font-bold text-[#526475]">{activePhonics.phonetic}</span>
              </button>

              <button
                type="button"
                onClick={() => speakEn(activePhonics.word)}
                className="btn-tactile w-28 h-28 rounded-3xl bg-[#FFF4E6] border-2 border-[#F5D3A0] flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="text-5xl">{activePhonics.emoji}</span>
                <span className="mt-1 text-sm font-bold text-[#B85408]">{activePhonics.wordZh}</span>
              </button>
            </div>

            <p className="mt-3 text-sm text-[#526475]">{activePhonics.letter === 'X' ? '听词尾的 x' : activePhonics.letter === 'Q' ? '听开头的 qu' : '听单词开头'} · {activePhonics.phonetic}</p>
            <h2 className="mt-5 text-3xl font-extrabold text-[#1F2D3A]">{activePhonics.word}</h2>
            <p className="mt-2 text-[17px] text-[#334656] font-semibold">{activePhonics.chant}</p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => speakEn(`${activePhonics.soundCue}. ${activePhonics.chant}`)}
                className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#2B72B8] text-white font-extrabold text-sm cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>听自然拼读歌谣</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopPractice();
                  if (speechRecognizer()) setConsentOpen(true);
                  else practiceAlone();
                }}
                className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#ECF9F2] text-[#1C754D] font-extrabold text-sm border border-[#BFE6D0] cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>大声跟读</span>
              </button>
            </div>

            {consentOpen && <VoiceConsent onCancel={practiceAlone} onRecognize={handleSpeakPractice} />}
            {speakResult && (
              <p className="mt-4 text-sm font-extrabold text-[#248F5F] animate-pop-in">{speakResult}</p>
            )}
          </div>

          {/* 26 Letters Grid */}
          <div className="lg:col-span-7 bg-[#EBF6FF]/70 rounded-[2rem] p-5 sm:p-6 border border-[#C8E1FA]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#1F2D3A]">点亮 26 个字母宝宝</h3>
              <span className="text-sm font-bold text-[#1D5B99] tabular-nums">
                已点亮 {state.learnedPhonics.length} / 26
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {PHONICS_LIST.map((item) => {
                const isSelected = activePhonics.letter === item.letter;
                const isLearned = state.learnedPhonics.includes(item.letter);
                return (
                  <button
                    key={item.letter}
                    type="button"
                    onClick={() => handlePhonicsSelect(item)}
                    className={`btn-tactile relative py-3.5 rounded-2xl font-extrabold text-xl cursor-pointer border-2 ${
                      isSelected
                        ? 'bg-[#2B72B8] text-white border-[#2B72B8] shadow-sm'
                        : isLearned
                          ? 'bg-white text-[#1F2D3A] border-[#248F5F]'
                          : 'bg-white text-[#1F2D3A] border-white hover:border-[#2B72B8]'
                    }`}
                  >
                    {item.letter}
                    <span className="text-sm font-semibold opacity-75 ml-0.5">
                      {item.letter.toLowerCase()}
                    </span>
                    {isLearned && !isSelected && (
                      <span className="w-2 h-2 rounded-full bg-[#248F5F] absolute top-1.5 right-1.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: THEMED VOCABULARY */}
      {subTab === 'words' && (
        <div>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pt-1 pb-2 mb-5 -mx-4 px-4 sm:mx-0 sm:px-0">
            {ENGLISH_CATEGORIES.map((cat) => {
              const active = cat.id === categoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    playTap();
                    setCategoryId(cat.id);
                    setActiveWord(null);
                  }}
                  className={`btn-tactile shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl border font-bold text-sm cursor-pointer ${
                    active
                      ? 'bg-[#1F2D3A] text-white border-[#1F2D3A]'
                      : 'bg-white text-[#334656] border-[#E6DFD1] hover:border-[#2B72B8]'
                  }`}
                >
                  <span className="text-xl">{cat.emoji}</span>
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>

          {activeWord && (
            <div className="mb-6 p-5 sm:p-6 rounded-3xl bg-[#EBF6FF] border border-[#C3E0FA] flex flex-col sm:flex-row items-center justify-between gap-4 animate-pop-in">
              <div className="flex items-center gap-4 text-left">
                <span className="text-5xl">{activeWord.emoji}</span>
                <div>
                  <p className="text-2xl font-extrabold text-[#1F2D3A]">
                    {activeWord.word} <span className="text-lg font-bold text-[#526475]">· {activeWord.zh}</span>
                  </p>
                  <p className="text-[17px] font-semibold text-[#1D5B99] mt-0.5">{activeWord.sentence}</p>
                  <p className="text-sm text-[#526475]">{activeWord.sentenceZh}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => speakEnZhEn(activeWord.word, activeWord.zh, { sandwich: true })}
                  className="btn-tactile inline-flex items-center gap-1.5 px-4 py-3 rounded-full bg-[#FFF4E6] border border-[#F5D3A0] text-[#B85408] font-extrabold text-sm cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>英→中→英磨耳朵</span>
                </button>
                <button
                  type="button"
                  onClick={() => speakEn(`${activeWord.word}. ${activeWord.sentence}`)}
                  className="btn-tactile inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#2B72B8] text-white font-bold text-sm cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>读单词和句子</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {categoryWords.map((w) => {
              const learned = state.learnedEnglishWords.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => handleWordClick(w)}
                  className={`btn-tactile relative p-5 rounded-3xl bg-white border-2 text-center cursor-pointer flex flex-col items-center ${
                    activeWord?.id === w.id
                      ? 'border-[#2B72B8] shadow-sm'
                      : learned
                        ? 'border-[#BFE6D0]'
                        : 'border-[#E6DFD1] hover:border-[#2B72B8]'
                  }`}
                >
                  {learned && <CheckCircle2 className="w-5 h-5 text-[#248F5F] absolute top-3.5 right-3.5" />}
                  <span className="text-5xl my-1">{w.emoji}</span>
                  <span className="mt-2 text-xl font-extrabold text-[#1F2D3A]">{w.word}</span>
                  <span className="text-sm font-semibold text-[#526475]">{w.zh}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 2.5: HIGH-TIER CVC PHONICS SPELLING WORKSHOP */}
      {subTab === 'spell' && (
        <div className="max-w-2xl mx-auto bg-white rounded-[2rem] p-5 sm:p-9 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
          <p className="text-sm font-extrabold text-[#2B72B8] tabular-nums">
            高阶自然拼读拼词 · {spellIdx + 1} / {CVC_SPELLING_LIST.length}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-[#1F2D3A]">听音拼出英语单词</h2>

          <div className="mt-5 flex flex-col items-center">
            <button
              type="button"
              onClick={() => speakEn(activeSpell.word)}
              className="btn-tactile w-28 h-28 rounded-3xl bg-[#FFF4E6] border-2 border-[#F5D3A0] flex flex-col items-center justify-center cursor-pointer"
            >
              <span className="text-5xl">{activeSpell.emoji}</span>
              <span className="mt-1 text-sm font-bold text-[#B85408]">{activeSpell.zh}</span>
            </button>
            <button
              type="button"
              onClick={() => speakEn(activeSpell.word)}
              className="btn-tactile mt-3 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#EBF6FF] text-[#1D5B99] font-bold text-sm cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>听发音（{activeSpell.phonicsHint}）</span>
            </button>
          </div>

          {/* Letter Slots */}
          <div className="mt-6 flex items-center justify-center gap-3">
            {Array.from({ length: activeSpell.word.length }, (_, i) => {
              const ch = spellInput[i] || '';
              return (
                <div
                  key={i}
                  className={`w-16 h-18 sm:w-20 sm:h-20 rounded-2xl border-2 flex items-center justify-center text-4xl font-extrabold ${
                    spellSolved
                      ? 'bg-[#ECF9F2] border-[#248F5F] text-[#1C754D]'
                      : ch
                        ? 'bg-[#EBF6FF] border-[#2B72B8] text-[#1D5B99]'
                        : 'bg-[#FFFDF7] border-dashed border-[#CBD5E1] text-[#94A3B8]'
                  }`}
                >
                  {ch || '_'}
                </div>
              );
            })}
          </div>

          {/* Letter Tiles */}
          {!spellSolved ? (
            <>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {spellTilePool.map((ch, idx) => (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    onClick={() => handleSpellTile(ch)}
                    className="btn-tactile w-15 h-15 rounded-2xl bg-[#FFFDF7] hover:bg-[#EBF6FF] border-2 border-[#E6DFD1] hover:border-[#2B72B8] text-2xl font-extrabold text-[#1F2D3A] cursor-pointer shadow-xs"
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSpellInput([]);
                    setSpellFeedback('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F3EFE6] text-[#526475] font-bold text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>清空重拼</span>
                </button>
              </div>
            </>
          ) : (
            <div className="mt-6 animate-pop-in">
              <button
                type="button"
                onClick={() => nextSpellWord((spellIdx + 1) % CVC_SPELLING_LIST.length)}
                className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-base cursor-pointer"
              >
                <span>拼下一个单词</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {spellFeedback && (
            <p className={`mt-4 text-base font-extrabold ${spellSolved ? 'text-[#248F5F]' : 'text-[#C45B0B]'}`}>
              {spellFeedback}
            </p>
          )}
        </div>
      )}

      {/* SUBTAB 3: LISTEN & PICK MINI-GAME */}
      {subTab === 'listen-game' && (
        <div className="max-w-2xl mx-auto bg-white rounded-[2rem] p-6 sm:p-9 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
          <div className="flex items-center justify-center gap-2 text-sm font-extrabold text-[#2B72B8] tabular-nums">
            <Gamepad2 className="w-4 h-4" />
            <span>已答对 {quizScore} 题（每连对 3 题送 3 颗小星星）</span>
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-[#1F2D3A]">听英文单词，选出对应的图卡</h2>

          <button
            type="button"
            onClick={() => speakEn(quizTarget.word)}
            className="btn-tactile mt-5 inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-[#2B72B8] hover:bg-[#1D5B99] text-white font-extrabold text-lg cursor-pointer shadow-md shadow-[#2B72B8]/20"
          >
            <Volume2 className="w-6 h-6" />
            <span>点击听单词发音</span>
          </button>

          <div className="mt-7 grid grid-cols-2 gap-4">
            {quizOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleListenPick(opt)}
                className="btn-tactile p-6 rounded-3xl bg-[#FFFDF7] hover:bg-[#EBF6FF] border-2 border-[#E6DFD1] hover:border-[#2B72B8] flex flex-col items-center gap-2 cursor-pointer"
              >
                <span className="text-6xl">{opt.emoji}</span>
                <span className="text-[17px] font-extrabold text-[#1F2D3A]">{opt.zh}</span>
              </button>
            ))}
          </div>

          <p className="mt-6 text-[17px] font-extrabold text-[#248F5F] min-h-[28px]">{quizFeedback}</p>
        </div>
      )}

      {/* SUBTAB 4: MEMORY MATCH GAME */}
      {subTab === 'memory-game' && (
        <div className="max-w-3xl mx-auto bg-white rounded-[2rem] p-6 sm:p-8 border border-[#E6DFD1] shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A]">英语图文翻牌消消乐</h2>
              <p className="text-sm text-[#526475] tabular-nums">
                找出 6 对一样的图案与英文单词（已完成 {matchedWordIds.length} / 6 对）
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                setMemoryCards(buildMemoryDeck());
                setFlippedUids([]);
                setMatchedWordIds([]);
              }}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF6FF] text-[#1D5B99] font-bold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>换一组新卡片</span>
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3.5">
            {memoryCards.map((card) => {
              const isMatched = matchedWordIds.includes(card.wordId);
              const isFlipped = isMatched || flippedUids.includes(card.uid);
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleMemoryFlip(card)}
                  className={`btn-tactile h-28 sm:h-32 rounded-3xl border-2 flex flex-col items-center justify-center p-2 cursor-pointer ${
                    isMatched
                      ? 'bg-[#ECF9F2] border-[#248F5F]'
                      : isFlipped
                        ? 'bg-[#FFFDF7] border-[#2B72B8]'
                        : 'bg-[#EBF6FF] border-[#C3E0FA] hover:border-[#2B72B8]'
                  }`}
                >
                  {isFlipped ? (
                    card.kind === 'emoji' ? (
                      <>
                        <span className="text-4xl sm:text-5xl">{card.display}</span>
                        <span className="mt-1 text-sm font-bold text-[#526475]">{card.sub}</span>
                      </>
                    ) : (
                      <span className="text-lg sm:text-xl font-extrabold text-[#1D5B99] break-words">
                        {card.display}
                      </span>
                    )
                  ) : (
                    <Sparkles className="w-7 h-7 text-[#2B72B8]/50" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// Same rhyme, different initial consonant. Reuse the recorded whole words.
const pairs = [['cat','hat'], ['bed','red'], ['fox','box']];
function SoundPairs({beforePlay}:{beforePlay:()=>void}) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState('');
  const [heard,setHeard] = useState(false);
  const options = pairs[round % pairs.length];
  const target = options[round % 2];
  const solved = picked === target;
  function play(word:string) {
    beforePlay();
    speakEn(word,{rate:0.8});
  }
  return <section className="lesson-trail" aria-label="辨别首音">
    <div className="flex flex-wrap gap-2 items-center">
      <strong>听首音，选出你听到的词</strong>
      <button className="lesson-action" onClick={()=>{play(target);setHeard(true)}}>慢速听词</button>
      {options.map(word=><button key={word} aria-pressed={picked===word} disabled={!heard || solved} onClick={()=>{
        setPicked(word);
        play(word);
      }}><b>{word[0]}</b>{word.slice(1)}</button>)}
      {solved && <button onClick={()=>{setRound(round+1);setPicked('');setHeard(false)}}>下一组</button>}
    </div>
    <p role="status" className="mt-2">{picked && (solved ? '听对啦！' : '再听一次目标词。你选的是 ') }
      {picked && picked + ' · ' + CVC_SPELLING_LIST.find(w=>w.word===picked)?.phonicsHint}</p>
  </section>;
}
