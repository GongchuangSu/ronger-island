import { ReadingModes } from '../components/ReadingModes';
import { narration, quizIntro, storyLines, tryAgain, type Speaker } from '../data/storyVoices';
import { sayLine, useStoryReader, type ReadingMode } from './useStoryReader';
import './story-reader.css';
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
import { classicGuides } from '../data/classicStories';
import { HANZI_MAP } from '../data/hanziData';
import { useApp } from '../store/AppContext';
import type { HanziItem, StoryBook, StoryChoice } from '../types';
import { getPinyinTokens, PinyinText, type PinyinToken } from '../components/PinyinText';
import { CreativeStudio } from '../components/CreativeStudio';
import { validStory } from '../utils/storyValidation';
import { assetUrl } from '../utils/asset';
import { playCelebration, playPageFlip, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { isWeChatBrowser, speakZh, stopSpeaking } from '../utils/speech';

// Keep opening quotes with the next character and stops with the previous one.
function readingCells(text: string) {
  const cells: PinyinToken[][] = [];
  for (const token of getPinyinTokens(text)) {
    const last = cells.at(-1);
    if (last && (/^[，。！？、：；”’）》」…]/u.test(token.origin) ||
      /[“‘（《「]$/u.test(last[last.length - 1].origin))) {
      last.push(token);
    } else {
      cells.push([token]);
    }
  }
  return cells;
}

const bookGuides = new Map<string,readonly [number,string,string]>([
  ...classicGuides,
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
  const [band,setBand] = useState(0);
  const [genre,setGenre] = useState('全部');
  const [query,setQuery] = useState('');
  const shelfY = useRef(0);
  const shelf = allStories.filter(book => {
    const category = book.isAiGenerated ? '自创' : classicGuides.get(book.id)?.[1] ?? '原创';
    return (!band || bookGuides.get(book.id)?.[0] === band)
      && (genre === '全部' || genre === category)
      && book.title.includes(query.trim());
  });
  const reader = useStoryReader(activeStory,goNextPage);
  const {sentence,isReading,autoPlay,night,mode,waiting} = reader;
  const [goodnight,setGoodnight] = useState(false);
  const choiceTimer = useRef<number | null>(null);
  const quizTimer = useRef<number | null>(null);
  function cancelTimers() {
    for (const timer of [choiceTimer, quizTimer]) {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    }
  }
  useOnPause(() => {
    cancelTimers();
    setChoiceFeedback(null);
    setQuizFeedback(null);
  });
  const [inspectedChar, setInspectedChar] = useState<HanziItem | null>(null);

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

  function openStory(story:StoryBook) {
    if (!activeStory) shelfY.current = window.scrollY;
    cancelTimers();
    reader.stop();
    if (!night) playPageFlip();
    setActiveStory(story);
    const first=story.pages[0];
    setCurrentPageId(first.id);
    setChoiceFeedback(null);
    setInspectedChar(null);
    setInQuiz(false);
    setQuizIdx(0);
    setQuizFeedback(null);
    setStoryFinished(false);
    setGoodnight(false);
    const actor=storyLines(story,first).find(l=>l.speaker!=='旁白')?.speaker ?? '旁白';
    reader.play(story,first,{title:true,role:actor});
    window.scrollTo(0,0);
  }

  const currentPage = activeStory?.pages.find(p=>p.id===currentPageId);

  function goNextPage(nextId?:string) {
    if (!activeStory) return;
    if (!night) playPageFlip();
    setChoiceFeedback(null);
    setInspectedChar(null);
    window.scrollTo(0,0);
    const page=activeStory.pages.find(p=>p.id===nextId);
    if (page) {
      setCurrentPageId(page.id);
      reader.play(activeStory,page);
      return;
    }
    reader.stop();
    if (night) {
      setGoodnight(true);
      return;
    }
    setInQuiz(true);
    setQuizIdx(0);
    setQuizFeedback(null);
    sayLine(narration(quizIntro(activeStory.quiz[0].question)));
  }

  function backToShelf() {
    reader.stop();
    cancelTimers();
    setActiveStory(null);
    setGoodnight(false);
    requestAnimationFrame(() => window.scrollTo(0,shelfY.current));
  }

  const handleChoice = (choice: StoryChoice) => {
    playSuccess();
    if (choiceTimer.current !== null) return;
    stopSpeaking();
    setChoiceFeedback(choice.feedback);
    let moved = false;
    const advance = () => {
      if (moved) return;
      moved = true;
      choiceTimer.current = null;
      goNextPage(choice.nextPageId);
    };
    choiceTimer.current = window.setTimeout(advance, 4200);
    sayLine(narration(choice.feedback), {
      onEnd: () => {
        if (choiceTimer.current === null) return;
        window.clearTimeout(choiceTimer.current);
        choiceTimer.current = window.setTimeout(advance, 350);
      },
    });
  };

  const handleCharClick = (ch: string) => {
    reader.stop();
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
      const advance = () => {
        if (quizTimer.current===null) return;
        window.clearTimeout(quizTimer.current);
        quizTimer.current = null;
        if (quizIdx + 1 < activeStory.quiz.length) {
          const next = quizIdx + 1;
          setQuizIdx(next);
          setQuizFeedback(null);
          sayLine(narration(activeStory.quiz[next].question));
        } else {
          recordStoryComplete(activeStory.id);
          playCelebration();
          setStoryFinished(true);
          setInQuiz(false);
        }
      };
      quizTimer.current = window.setTimeout(advance, 6200);
      sayLine(narration(encouragement),{onEnd:advance});
    } else {
      playTryAgain();
      setQuizFeedback({ text: '再想一想刚才的故事，再选一次看看！', ok: false });
      sayLine(narration(tryAgain));
    }
  };

  const lines = useMemo(() => activeStory && currentPage
    ? storyLines(activeStory,currentPage).map(line=>({...line,cells:readingCells(line.text)}))
    : [], [activeStory,currentPage]);
  const activeLine = useRef<HTMLSpanElement>(null);
  const cue = useRef<HTMLElement>(null);
  useEffect(()=>{
    if (waiting) cue.current?.scrollIntoView({block:'nearest'});
    else if (isReading && mode==='listen' && activeLine.current) {
      const rect = activeLine.current.getBoundingClientRect();
      if (rect.bottom > window.innerHeight || rect.top < 0) {
        activeLine.current.scrollIntoView({block:'nearest'});
      }
    }
  },[waiting,sentence,isReading,mode]);

  // Interactive Storybook Reader View
  if (activeStory && currentPage) {
    const guide = bookGuides.get(activeStory.id);

    const roles=Array.from(new Set(activeStory.pages.flatMap(p=>storyLines(activeStory,p).map(l=>l.speaker))));
    const changeMode=(value:ReadingMode,role:Speaker=reader.role)=>{
      reader.stop();
      setInspectedChar(null);
      reader.play(activeStory,currentPage,{mode:value,role});
    };
    const follow=(index:number)=>reader.play(activeStory,currentPage,{mode:'follow',index});
    const current = sentence===null ? undefined : lines[sentence];
    const activeQuiz = activeStory.quiz[quizIdx];

    return (
      <div className={'book-reader max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-28'+(night?' bedtime':'')}>
        <div className="flex items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={backToShelf}
            className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#E6DFD1] text-sm font-bold text-[#334656] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回故事书架</span>
          </button>

          <div className="flex items-center gap-2">
            {!inQuiz && !storyFinished && !night && mode!=='follow' && (
              <button
                type="button"
                disabled={!!choiceFeedback} onClick={()=>reader.toggle(currentPage)}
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
        {goodnight ? (
          <section className="night-end">
            <span aria-hidden>☾</span><h2>晚安，做个好梦</h2>
            <p>《{activeStory.title}》讲完了。</p>
            <button onClick={()=>openStory(activeStory)}>再听一遍</button>
          </section>
        ) : storyFinished ? (
          <div className="bg-white rounded-[2rem] p-8 sm:p-10 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
            <div className="w-24 h-24 mx-auto rounded-full overflow-hidden border-4 border-[#BFE6D0] bg-[#ECF9F2] mb-4">
              <img src={assetUrl(activeStory.coverImage)} alt="" className="w-full h-full object-cover" />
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
                {activeStory.pages.some(p=>p.choices?.length) ? '再听一遍换个分支' : '再听一遍'}
              </button>
              <button
                type="button"
                onClick={backToShelf}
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
              disabled={quizFeedback?.ok} onClick={() => sayLine(narration(activeQuiz.question))}
              className="btn-tactile mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>再听一遍问题</span>
            </button>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {activeQuiz.options.map((opt) => (
                <button
                  key={opt.label}
                  aria-label={opt.emoji + ' ' + opt.label}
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
          <div className="book-sheet bg-white rounded-[2rem] overflow-hidden border border-[#E6DFD1] shadow-sm">
            <ReadingModes mode={mode} change={changeMode} disabled={!!choiceFeedback}/>
            <div className="relative bg-[#EBF6FF]">
              <img
                src={assetUrl(currentPage.illustration)}
                alt={activeStory.title}
                className="w-full aspect-[16/9] max-h-[440px] object-contain block"
              />
              <button
                type="button"
                hidden={waiting} disabled={!!choiceFeedback || waiting}
                onClick={()=>isReading ? reader.stop() : reader.play(activeStory,currentPage,{index:sentence ?? 0})}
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

            <div className="book-content p-6 sm:p-8">
              {!choiceFeedback && <section ref={cue} className="read-along">
                <div className="book-caption" role="status">
                  <strong>{waiting ? '轮到你啦 · '+reader.role : current?.speaker ?? activeStory.title}</strong>
                  <span>{current && sentence!==null ? `第 ${sentence+1} / ${lines.length} 句` :
                    night ? '慢速轻声 · 自动选第一条路' : mode==='follow' ? '每次听一句' : '点字听读音'}</span>
                </div>
                {reader.unavailable && <p role="alert">暂时听不到声音，可以重试或看文字继续。</p>}
                {mode==='follow' && <div className="reader-actions">
                  <button disabled={!sentence} onClick={()=>follow((sentence??0)-1)}>上一句</button>
                  <button onClick={()=>follow(sentence??0)}>重听这句</button>
                  <button disabled={sentence===null || sentence===lines.length-1} onClick={()=>follow((sentence??0)+1)}>下一句</button>
                </div>}
                {mode==='role' && <>
                  <label>我来演
                    <select aria-label="我来演" value={reader.role} onChange={e=>changeMode('role',e.target.value as Speaker)}>
                      {roles.map(name=><option key={name}>{name}</option>)}
                    </select>
                  </label>
                  <small>自己读，不开麦</small>
                  {!lines.some(l=>l.speaker===reader.role) && <p>这一页没有这个角色的台词，先听听其他人吧。</p>}
                  {waiting && current && <p className="my-script"><PinyinText text={current.text}/></p>}
                  {waiting && sentence!==null && <div className="reader-actions">
                    <button onClick={()=>reader.play(activeStory,currentPage,{index:sentence,demo:true})}>听示范</button>
                    <button className="read-done" onClick={()=>reader.play(activeStory,currentPage,{index:sentence+1})}>我读好了</button>
                  </div>}
                </>}
                {night && <p>自动翻页，遇到岔路走第一条。讲完就停，不做测验。</p>}
              </section>}
              {/* Clickable Story Text with Highlighted Vocabulary Characters & Toggleable Ruby Pinyin */}
              <div
                className={`book-prose text-2xl sm:text-[1.75rem] font-semibold text-[#1F2D3A] tracking-wide select-none ${
                  state.settings.showPinyin ? 'with-pinyin' : ''
                }`}
              >
                {lines.map(({cells},i) => (
                  <span
                    key={i}
                    ref={sentence===i ? activeLine : null}
                    aria-current={sentence===i ? 'step' : undefined}
                    className={sentence===i ? (waiting ? 'reading-line my-turn' : 'reading-line') : ''}
                  >
                    {cells.map((cell,j) => <span className="reading-cell" key={j}>
                      {cell.map((tok, idx) => {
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
                            disabled={night || !!choiceFeedback || waiting} onClick={() => handleCharClick(ch)}
                            className={`cursor-pointer ${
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
                  </span>
                ))}
              </div>
              {!night && guide && !currentPage.nextPageId && !currentPage.choices?.length &&
                <p className="mt-4 font-bold text-[#19543e]">一起说说 · {guide[2]}</p>}
              <p hidden={night} className="mt-3 text-sm text-[#526475]">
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
                {night ? (
                  <button className="night-next" onClick={()=>goNextPage(currentPage.nextPageId ?? currentPage.choices?.[0]?.nextPageId)}>
                    {currentPage.nextPageId || currentPage.choices?.length ? '下一页' : '结束故事'}
                  </button>
                ) : choiceFeedback ? (
                  <div className="p-4 rounded-2xl bg-[#ECF9F2] text-[#1C754D] font-extrabold text-[17px] text-center animate-pop-in">
                    <PinyinText text={choiceFeedback} />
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
                          disabled={waiting} onClick={() => handleChoice(ch)}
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
                      disabled={waiting} onClick={() => goNextPage(currentPage.nextPageId)}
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-6 pb-28">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 mb-3 sm:mb-6">
        <div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-[#1F2D3A]">互动故事屋</h1>
          <p className="hidden sm:block mt-1 text-[17px] text-[#526475]">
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
              className={`px-2 sm:px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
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
              className={`px-2 sm:px-4 py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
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
              aria-label="家长创作绘本"
              onClick={() => {
                playTap();
                setActiveTab('parent');
                window.scrollTo(0,0);
              }}
              className="btn-tactile inline-flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-full bg-[#1F2D3A] hover:bg-[#334656] text-white font-bold text-sm cursor-pointer shrink-0"
            >
              <Wand2 className="w-4 h-4 text-[#FDE68A]" />
              <span className="hidden sm:inline">家长创作绘本</span>
            </button>
          )}
        </div>
      </div>

      {houseTab === 'studio' ? (
        <CreativeStudio />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
        <div className="col-span-full"><ReadingModes mode={mode} change={reader.setMode}/></div>
        <div className="col-span-full rounded-3xl border border-[#E6DFD1] bg-white p-2 sm:p-4 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <strong aria-live="polite">共 {shelf.length} 本<span className="hidden sm:inline"> · 推荐 {state.settings.age ?? 6} 岁档</span></strong>
            <input type="search" aria-label="搜索书名" placeholder="搜索书名" value={query}
              onChange={e=>setQuery(e.target.value)}
              className="min-w-0 w-3/5 sm:w-64 ml-auto rounded-full bg-[#F7F5EF] px-4 py-3"/>
          </div>
          <div className="shelf-filters">
            <div role="group" aria-label="故事分类">
              {['全部','原创','童话','寓言','民间',...(allStories.some(s=>s.isAiGenerated)?['自创']:[])].map(g=>
                <button key={g} aria-pressed={genre===g} onClick={()=>{setGenre(g);if(g==='自创') setBand(0)}}>{g}</button>)}
            </div>
            <div role="group" aria-label="推荐年龄">
              {[0,5,6,7].map(n=><button key={n} aria-pressed={band===n} onClick={()=>{setBand(n);if(n && genre==='自创') setGenre('全部')}}>{n ? n+' 岁档' : '全部绘本'}</button>)}
            </div>
          </div>
        </div>
        {!shelf.length && <div className="col-span-full py-8 text-center">没有匹配的绘本。
          <button className="p-3 font-bold text-[#18754e]" onClick={()=>{setBand(0);setGenre('全部');setQuery('')}}>查看全部绘本</button>
        </div>}
        {shelf.map((story) => {
          const guide = bookGuides.get(story.id);
          const isDone = state.completedStories.includes(story.id);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => openStory(story)}
              className="btn-tactile group text-left bg-white rounded-2xl sm:rounded-[1.75rem] overflow-hidden border border-[#E6DFD1] shadow-xs cursor-pointer flex flex-col"
            >
              <div className="relative w-full overflow-hidden bg-[#EBF6FF]">
                <img
                  src={assetUrl(story.coverImage)}
                  loading="lazy" decoding="async" alt=""
                  className="w-full aspect-[16/9] object-cover block transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-2.5 sm:p-5 w-full flex-1 flex flex-col justify-between">
                {guide && <span className="text-sm font-bold text-[#18754e]">{guide[0]} 岁档 · {guide[1]}</span>}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base sm:text-2xl break-all font-extrabold text-[#1F2D3A]">{story.title}</h2>
                    {isDone && (
                      <CheckCircle2 className="w-6 h-6 text-[#248F5F] shrink-0" aria-label="已读完" />
                    )}
                  </div>
                  <p className="hidden sm:block mt-1.5 text-[17px] text-[#526475]">{story.subtitle}</p>
                </div>

                <div className="mt-2 sm:mt-5 pt-2 sm:pt-4 border-t border-[#F2EDE2] flex items-center justify-between gap-2">
                  <span className="hidden md:inline min-w-0 text-sm font-bold text-[#B85408] truncate">
                    包含汉字：{story.targetChars.slice(0, 6).join(' · ')}
                  </span>
                  <span className="book-start inline-flex shrink-0 whitespace-nowrap items-center gap-1 text-sm font-extrabold text-[#18754e]">
                    <BookOpen className="w-4 h-4" />
                    {{listen:'开始听故事',follow:'开始跟读',role:'开始扮演',night:'开始睡前故事'}[mode]}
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
