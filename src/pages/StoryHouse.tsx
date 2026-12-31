import { useOnPause } from '../utils/useOnPause';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Star,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { BUILTIN_STORIES } from '../data/storyData';
import { HANZI_MAP } from '../data/hanziData';
import { useApp } from '../store/AppContext';
import type { HanziItem, StoryBook, StoryChoice } from '../types';
import { getPinyinTokens, PinyinText } from '../components/PinyinText';
import { CreativeStudio } from '../components/CreativeStudio';
import { validStory } from '../utils/storyValidation';
import { assetUrl } from '../utils/asset';
import { playCelebration, playPageFlip, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { isWeChatBrowser, speakZh, stopSpeaking } from '../utils/speech';

const bookGuides = new Map<string,readonly [number,string,string]>([
  ['story-sun', [5, '找一找', '绒绒在哪里看到了日出？']],
  ['story-water', [6, '讲顺序', '嘀嗒先去了哪里？后来帮助了谁？']],
  ['story-rain', [6, '想原因', '为什么蘑菇伞下像一个温暖的小家？']],
  ['story-starboat', [7, '续故事', '如果明天再出发，你想带绒绒去哪里？为什么？']],
] as const);

export const StoryHouse: React.FC = () => {
  const { state, recordStoryComplete, setActiveTab, setImmersiveMode } = useApp();

  const allStories = useMemo(() => [...state.aiStories.filter(validStory), ...BUILTIN_STORIES], [state.aiStories]);

  const [activeStory, setActiveStory] = useState<StoryBook | null>(null);
  const [houseTab, setHouseTab] = useState<'books' | 'studio'>('books');
  const [currentPageId, setCurrentPageId] = useState<string>('p1');
  const [choiceFeedback, setChoiceFeedback] = useState<string | null>(null);
  const [sentence,setSentence] = useState<number | null>(null);
  const [band,setBand] = useState(0);
  const [isReading, setIsReading] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const autoPlayRef = useRef(false);
  const autoTimerRef = useRef<number | null>(null);
  const choiceTimer = useRef<number | null>(null);
  const quizTimer = useRef<number | null>(null);
  function cancelTimers() {
    for (const timer of [autoTimerRef, choiceTimer, quizTimer]) {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    }
  }
  useOnPause(() => {
    setSentence(null);
    cancelTimers();
    autoPlayRef.current = false;
    setAutoPlay(false);
    setIsReading(false);
    setChoiceFeedback(null);
    setQuizFeedback(null);
  });
  const [inspectedChar, setInspectedChar] = useState<HanziItem | null>(null);

  useEffect(() => {
    autoPlayRef.current = autoPlay;
  }, [autoPlay]);

  // Auto-enable distraction-free immersive focus while reading a storybook
  useEffect(() => {
    setImmersiveMode(Boolean(activeStory));
    return () => {
      setImmersiveMode(false);
      cancelTimers();
    };
  }, [activeStory, setImmersiveMode]);

  // End quiz state
  const [inQuiz, setInQuiz] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [storyFinished, setStoryFinished] = useState(false);

  const scheduleAutoFlip = (page: StoryBook['pages'][number]) => {
    if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    if (!autoPlayRef.current) return;
    // Pause automatically at branching choices so the child chooses!
    if (page.choices && page.choices.length > 0) return;
    autoTimerRef.current = window.setTimeout(() => {
      if (autoPlayRef.current) {
        goNextPage(page.nextPageId);
      }
    }, 1100);
  };

  const openStory = (story: StoryBook) => {
    setSentence(null);
    playPageFlip();
    if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    setActiveStory(story);
    const firstPage = story.pages[0];
    setCurrentPageId(firstPage?.id || 'p1');
    setChoiceFeedback(null);
    setInspectedChar(null);
    setInQuiz(false);
    setQuizIdx(0);
    setQuizFeedback(null);
    setStoryFinished(false);
    setIsReading(true);
    speakZh(`${story.title}。${firstPage?.text || ''}`, {
      onEnd: () => {
        setIsReading(false);
        if (firstPage) scheduleAutoFlip(firstPage);
      },
    });
  };

  const currentPage = useMemo(() => {
    if (!activeStory) return null;
    return activeStory.pages.find((p) => p.id === currentPageId) || activeStory.pages[0];
  }, [activeStory, currentPageId]);

  const readCurrentPage = () => {
    if (!currentPage) return;
    playTap();
    setSentence(null);
    if (isReading) {
      stopSpeaking();
      setIsReading(false);
      return;
    }
    setIsReading(true);
    speakZh(currentPage.text, {
      onEnd: () => {
        setIsReading(false);
        scheduleAutoFlip(currentPage);
      },
    });
  };

  const toggleAutoPlay = () => {
    playTap();
    setSentence(null);
    const next = !autoPlay;
    setAutoPlay(next);
    autoPlayRef.current = next;
    if (next && currentPage && !isReading) {
      setIsReading(true);
      speakZh(currentPage.text, {
        onEnd: () => {
          setIsReading(false);
          scheduleAutoFlip(currentPage);
        },
      });
    } else if (!next && autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
    }
  };

  const goNextPage = (nextId?: string) => {
    if (!activeStory) return;
    setSentence(null);
    playPageFlip();
    if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    setChoiceFeedback(null);
    setInspectedChar(null);

    if (nextId) {
      const next = activeStory.pages.find((p) => p.id === nextId);
      if (next) {
        setCurrentPageId(next.id);
        setIsReading(true);
        speakZh(next.text, {
          onEnd: () => {
            setIsReading(false);
            scheduleAutoFlip(next);
          },
        });
        return;
      }
    }

    // Reached end of story -> go to quiz or finish
    setAutoPlay(false);
    stopSpeaking();
    setIsReading(false);
    if (activeStory.quiz && activeStory.quiz.length > 0) {
      setInQuiz(true);
      setQuizIdx(0);
      setQuizFeedback(null);
      speakZh(`故事听完啦！来回答一个有趣的小问题吧：${activeStory.quiz[0].question}`);
    } else {
      recordStoryComplete(activeStory.id);
      playCelebration();
      setStoryFinished(true);
    }
  };

  const handleChoice = (choice: StoryChoice) => {
    playSuccess();
    if (choiceTimer.current !== null) return;
    setSentence(null);
    setChoiceFeedback(choice.feedback);
    let moved = false;
    const advance = () => {
      if (moved) return;
      moved = true;
      choiceTimer.current = null;
      goNextPage(choice.nextPageId);
    };
    choiceTimer.current = window.setTimeout(advance, 4200);
    speakZh(choice.feedback, {
      onEnd: () => {
        if (choiceTimer.current === null) return;
        window.clearTimeout(choiceTimer.current);
        choiceTimer.current = window.setTimeout(advance, 350);
      },
    });
  };

  const handleCharClick = (ch: string) => {
    setSentence(null);
    setIsReading(false);
    if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    autoPlayRef.current = false;
    setAutoPlay(false);
    const info = HANZI_MAP[ch];
    playTap();
    if (info) {
      setInspectedChar(info);
      speakZh(`${info.char}，${info.words[0]}。${info.meaning}`);
    } else if (/[\u4e00-\u9fa5]/.test(ch)) {
      setInspectedChar(null);
      speakZh(ch);
    }
  };

  const handleQuizPick = (isCorrect: boolean, encouragement: string) => {
    if (!activeStory || quizTimer.current !== null) return;
    if (isCorrect) {
      playSuccess();
      setQuizFeedback({ text: encouragement, ok: true });
      speakZh(encouragement);
      quizTimer.current = window.setTimeout(() => {
        quizTimer.current = null;
        if (quizIdx + 1 < activeStory.quiz.length) {
          const next = quizIdx + 1;
          setQuizIdx(next);
          setQuizFeedback(null);
          speakZh(activeStory.quiz[next].question);
        } else {
          recordStoryComplete(activeStory.id);
          playCelebration();
          setStoryFinished(true);
          setInQuiz(false);
        }
      }, 1300);
    } else {
      playTryAgain();
      setQuizFeedback({ text: '再想一想刚才的故事，再选一次看看！', ok: false });
      speakZh('差一点点哦，再想一想刚才的故事吧！');
    }
  };

  // Interactive Storybook Reader View
  if (activeStory && currentPage) {
    const guide = bookGuides.get(activeStory.id);
    const sentences = currentPage.text.match(/[^。！？!?]+[。！？!?]*[”’」』]*|[。！？!?]+/gu) ?? [currentPage.text];
    const follow = (index:number) => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
      autoPlayRef.current = false;
      setAutoPlay(false);
      setInspectedChar(null);
      setIsReading(true);
      setSentence(index);
      speakZh(sentences[index], {rate:0.8,onEnd:()=>setIsReading(false)});
    };
    const activeQuiz = activeStory.quiz[quizIdx];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-28">
        <div className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              playTap();
              cancelTimers();
              autoPlayRef.current=false;
              setAutoPlay(false);
              setActiveStory(null);
            }}
            className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E6DFD1] text-sm font-bold text-[#334656] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回故事书架</span>
          </button>

          <div className="flex items-center gap-2">
            {!inQuiz && !storyFinished && (
              <button
                type="button"
                onClick={toggleAutoPlay}
                className={`btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-extrabold border cursor-pointer ${
                  autoPlay
                    ? 'bg-[#248F5F] text-white border-[#248F5F]'
                    : 'bg-[#FFF4E4] text-[#B85408] border-[#F5D3A0]'
                }`}
              >
                {autoPlay ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                <span>{autoPlay ? '连播中' : '自动连播'}</span>
              </button>
            )}
            <p className="hidden sm:block text-base font-extrabold text-[#1F2D3A] truncate">
              {activeStory.title}
            </p>
          </div>
        </div>

        {/* Story Finished Celebration */}
        {storyFinished ? (
          <div className="bg-white rounded-[2rem] p-8 sm:p-10 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
            <div className="w-24 h-24 mx-auto rounded-full overflow-hidden border-4 border-[#BFE6D0] bg-[#ECF9F2] mb-4">
              <img src={assetUrl('/images/mascot-bunny.webp')} alt="绒绒祝贺" className="w-full h-full object-cover" />
            </div>
            <h2 className="text-3xl font-extrabold text-[#1F2D3A]">
              故事大王！读完《{activeStory.title}》啦
            </h2>
            <p className="mt-2 text-[17px] text-[#526475]">
              每本故事首次读完可得 5 颗小星星。故事里认识的新汉字，你也可以去汉字岛练一练笔顺哦。
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openStory(activeStory)}
                className="btn-tactile px-6 py-3.5 rounded-full bg-[#ECF9F2] text-[#1C754D] font-extrabold text-[17px] cursor-pointer border border-[#BFE6D0]"
              >
                再听一遍换个分支
              </button>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                className="btn-tactile px-7 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
              >
                去选下一本绘本
              </button>
            </div>
          </div>
        ) : inQuiz && activeQuiz ? (
          /* End of Story Mini Quiz */
          <div className="bg-white rounded-[2rem] p-6 sm:p-9 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
            <p className="text-sm font-bold text-[#248F5F] tabular-nums">
              故事小问答 {quizIdx + 1} / {activeStory.quiz.length}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-[#1F2D3A]">
              <PinyinText text={activeQuiz.question} />
            </h2>

            <button
              type="button"
              onClick={() => speakZh(activeQuiz.question)}
              className="btn-tactile mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>再听一遍问题</span>
            </button>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {activeQuiz.options.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleQuizPick(opt.isCorrect, activeQuiz.encouragement)}
                  className="btn-tactile p-6 rounded-3xl bg-[#FFFDF7] hover:bg-[#ECF9F2] border-2 border-[#E6DFD1] hover:border-[#248F5F] flex flex-col items-center gap-3 cursor-pointer"
                >
                  <span className="text-5xl">{opt.emoji}</span>
                  <span className="text-xl font-extrabold text-[#1F2D3A]">
                    <PinyinText text={opt.label} />
                  </span>
                </button>
              ))}
            </div>

            {quizFeedback && (
              <p
                className={`mt-6 text-[17px] font-extrabold animate-pop-in ${
                  quizFeedback.ok ? 'text-[#248F5F]' : 'text-[#C45B0B]'
                }`}
              >
                {quizFeedback.text}
              </p>
            )}
          </div>
        ) : (
          /* Illustrated Story Page */
          <div className="bg-white rounded-[2rem] overflow-hidden border border-[#E6DFD1] shadow-sm">
            <div className="relative bg-[#EBF6FF]">
              <img
                src={assetUrl(currentPage.illustration)}
                alt={activeStory.title}
                className="w-full aspect-[16/9] max-h-[380px] object-cover block"
              />
              <button
                type="button"
                onClick={readCurrentPage}
                className="btn-tactile absolute bottom-4 right-4 inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#FFFDF7]/95 text-[#1F2D3A] font-extrabold text-sm shadow-md border border-[#E6DFD1] cursor-pointer"
              >
                <Volume2 className={`w-5 h-5 ${isReading ? 'text-[#248F5F]' : 'text-[#E06D14]'}`} />
                <span>{isReading ? '停止朗读' : '朗读这一页'}</span>
              </button>
            </div>

            {isWeChatBrowser() && activeStory.isAiGenerated && (
              <div className="px-6 pt-3 text-xs font-bold text-[#B85408] bg-[#FFF4E4] py-2 border-b border-[#F5D3A0]">
                提示：AI 实时生成的故事在微信内可能无语音，点右上角「在默认浏览器打开」可朗读哦！
              </div>
            )}

            <div className="p-6 sm:p-8">
              {!choiceFeedback && <div className="lesson-trail follow-controls flex flex-wrap gap-2 items-center">
                <button className="lesson-action" onClick={()=>follow(sentence ?? 0)}>{sentence === null ? '逐句跟读' : '重听这句'}</button>
                {sentence !== null && <>
                  <span role="status">第 {sentence+1} / {sentences.length} 句</span>
                  <button disabled={sentence===0} onClick={()=>follow(sentence-1)}>上一句</button>
                  <button disabled={sentence+1===sentences.length} onClick={()=>follow(sentence+1)}>下一句</button>
                </>}
              </div>}
              {/* Clickable Story Text with Highlighted Vocabulary Characters & Toggleable Ruby Pinyin */}
              <div
                className={`text-2xl sm:text-[1.75rem] font-semibold text-[#1F2D3A] tracking-wide select-none ${
                  state.settings.showPinyin ? 'leading-[2.45]' : 'leading-[1.9]'
                }`}
              >
                {sentences.map((line,i)=><span key={i} aria-current={sentence===i ? 'step' : undefined} className={sentence===i?'reading-line':''}>
                {getPinyinTokens(line).map((tok, idx) => {
                  const ch = tok.origin;
                  const isKnownHanzi = Boolean(HANZI_MAP[ch]);
                  const isTarget = activeStory.targetChars.includes(ch);

                  if (!tok.isZh) {
                    return <span key={idx}>{ch}</span>;
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleCharClick(ch)}
                      className={`inline-block rounded-lg px-0.5 mx-[2px] cursor-pointer transition-colors duration-150 ${
                        isTarget
                          ? 'text-[#C45B0B] bg-[#FFF4E4] hover:bg-[#FDE4BF] font-extrabold underline decoration-[#F5B971] decoration-2 underline-offset-4'
                          : isKnownHanzi
                            ? 'hover:bg-[#ECF9F2] hover:text-[#1C754D]'
                            : 'hover:bg-[#F3EFE6]'
                      }`}
                      title={isKnownHanzi ? `点击查看「${ch}」的读音与图解` : `点击朗读「${ch}」`}
                    >
                      {state.settings.showPinyin && tok.pinyin ? (
                        <ruby className={`pinyin-ruby ${isTarget ? 'pinyin-accent' : ''}`}>
                          {ch}
                          <rp>(</rp>
                          <rt>{tok.pinyin}</rt>
                          <rp>)</rp>
                        </ruby>
                      ) : (
                        ch
                      )}
                    </button>
                  );
                })}
                </span>)}
              </div>
              {guide && !currentPage.nextPageId && !currentPage.choices?.length &&
                <p className="mt-4 font-bold text-[#19543e]">一起说说 · {guide[2]}</p>}
              <p className="mt-3 text-sm text-[#526475]">
                小提示：点击橘色高亮的汉字宝宝，可以弹出拼音、组词和发声讲解哦！
              </p>

              {/* Inline Character Popover Card */}
              {inspectedChar && (
                <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-[#FFF4E6] border border-[#F3D7B6] flex items-center justify-between gap-4 animate-pop-in">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-white border border-[#F5D3A0] flex flex-col items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-[#E06D14] leading-none">
                        {inspectedChar.pinyin}
                      </span>
                      <span className="font-hanzi text-4xl text-[#1F2D3A] leading-tight">
                        {inspectedChar.char}
                      </span>
                    </div>
                    <div>
                      <p className="text-[17px] font-extrabold text-[#1F2D3A]">
                        {inspectedChar.visualEmoji} {inspectedChar.meaning} · 组词：{inspectedChar.words.join(' / ')}
                      </p>
                      <p className="text-sm text-[#526475] mt-0.5">{inspectedChar.visualHint}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedChar(null)}
                    className="p-2 rounded-full hover:bg-white/70 text-[#526475] cursor-pointer"
                    aria-label="关闭汉字提示"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              )}

              {/* Branching Choices OR Next Page Button */}
              <div className="mt-7 pt-6 border-t border-[#EFEAE0]">
                {choiceFeedback ? (
                  <div className="p-4 rounded-2xl bg-[#ECF9F2] text-[#1C754D] font-extrabold text-[17px] text-center animate-pop-in">
                    🐰 绒绒说：<PinyinText text={choiceFeedback} />
                  </div>
                ) : currentPage.choices && currentPage.choices.length > 0 ? (
                  <div>
                    <p className="text-[17px] font-extrabold text-[#1F2D3A] mb-3">
                      <PinyinText text="你来帮绒绒选一选，故事接下来怎么发展？" />
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {currentPage.choices.map((ch) => (
                        <button
                          key={ch.label}
                          type="button"
                          onClick={() => handleChoice(ch)}
                          className="btn-tactile p-5 rounded-2xl bg-[#ECF9F2] hover:bg-[#D5F2E3] border-2 border-[#BFE6D0] text-left flex items-center gap-3.5 cursor-pointer"
                        >
                          <span className="text-4xl shrink-0">{ch.emoji}</span>
                          <span className="text-[17px] font-extrabold text-[#1F2D3A]">
                            <PinyinText text={ch.label} />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => goNextPage(currentPage.nextPageId)}
                      className="btn-tactile inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white font-extrabold text-[17px] cursor-pointer"
                    >
                      <span>{currentPage.nextPageId ? '翻到下一页' : '进入故事小问答'}</span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Story Shelf & Creative Studio View
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1F2D3A]">互动故事屋</h1>
          <p className="mt-1 text-[17px] text-[#526475]">
            边听有声绘本边认汉字，还能在画板上创作属于自己的故事！
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#EFEAE0] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                playTap();
                setHouseTab('books');
              }}
              className={`px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
                houseTab === 'books'
                  ? 'bg-[#248F5F] text-white shadow-xs'
                  : 'text-[#4A5B6B] hover:text-[#1F2D3A]'
              }`}
            >
              📚 互动绘本
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                setHouseTab('studio');
              }}
              className={`px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
                houseTab === 'studio'
                  ? 'bg-[#E06D14] text-white shadow-xs'
                  : 'text-[#4A5B6B] hover:text-[#1F2D3A]'
              }`}
            >
              🎨 小小创作家
            </button>
          </div>

          {houseTab === 'books' && (
            <button
              type="button"
              onClick={() => {
                playTap();
                setActiveTab('parent');
                window.scrollTo(0,0);
              }}
              className="btn-tactile inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1F2D3A] hover:bg-[#334656] text-white font-bold text-sm cursor-pointer shrink-0"
            >
              <Wand2 className="w-4 h-4 text-[#FDE68A]" />
              <span>家长创作绘本</span>
            </button>
          )}
        </div>
      </div>

      {houseTab === 'studio' ? (
        <CreativeStudio />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="lesson-trail md:col-span-2 flex flex-wrap items-center gap-2">
          <strong>选绘本 · 推荐 {state.settings.age ?? 6} 岁档</strong>
          {[0,5,6,7].map(n=><button key={n} aria-pressed={band===n} onClick={()=>setBand(n)}>{n ? n+' 岁档' : '全部绘本'}</button>)}
        </div>
        {allStories.filter(story=>!band || bookGuides.get(story.id)?.[0]===band).map((story) => {
          const guide = bookGuides.get(story.id);
          const isDone = state.completedStories.includes(story.id);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => openStory(story)}
              className="btn-tactile group text-left bg-white rounded-[1.75rem] overflow-hidden border border-[#E6DFD1] shadow-xs cursor-pointer flex flex-col"
            >
              <div className="relative overflow-hidden bg-[#EBF6FF]">
                <img
                  src={assetUrl(story.coverImage)}
                  alt={story.title}
                  className="w-full aspect-[16/9] object-cover block transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-6 w-full flex-1 flex flex-col justify-between">
                {guide && <span className="text-sm font-bold text-[#18754e]">{guide[0]} 岁档 · {guide[1]}</span>}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-2xl font-extrabold text-[#1F2D3A]">{story.title}</h2>
                    {isDone && (
                      <CheckCircle2 className="w-6 h-6 text-[#248F5F] shrink-0" aria-label="已读完" />
                    )}
                  </div>
                  <p className="mt-1.5 text-[17px] text-[#526475]">{story.subtitle}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F2EDE2] flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#B85408] truncate">
                    包含汉字：{story.targetChars.slice(0, 6).join(' · ')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#248F5F] shrink-0">
                    <BookOpen className="w-4 h-4" />
                    开始听故事
                  </span>
                </div>
              </div>
            </button>
          );
        })}
        </div>
      )}

    </div>
  );
};
