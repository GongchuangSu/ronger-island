import { STORY_AUDIO } from '../data/storyAudio';
import { useEffect, useRef, useState } from 'react';
import type { StoryBook, StoryPage } from '../types';
import { cast, narration, storyKey, storyLines, type Line, type Speaker } from '../data/storyVoices';
import { speak, stopSpeaking } from '../utils/speech';
import { setQuietReading } from '../utils/bgm';
import { useOnPause } from '../utils/useOnPause';
import { isPaused } from '../utils/activity';

export type ReadingMode = 'listen' | 'follow' | 'role' | 'night';

export function sayLine(line:Line, options: Parameters<typeof speak>[2] = {}) {
  speak(line.text,'zh-CN',{storyClip:STORY_AUDIO[storyKey(line)],voice:cast[line.speaker],...options});
}

// A run owns its callbacks, including the interval between pages. Changing
// modes, hiding the page or leaving the story invalidates the entire run.
export function useStoryReader(book:StoryBook|null, advance:(id?:string)=>void) {
  const [mode,setMode] = useState<ReadingMode>('listen');
  const [role,setRole] = useState<Speaker>('绒绒');
  const [sentence,setSentence] = useState<number|null>(null);
  const [waiting,setWaiting] = useState(false);
  const [isReading,setReading] = useState(false);
  const [unavailable,setUnavailable] = useState(false);
  const [autoPlay,setAuto] = useState(false);
  const auto = useRef(false);
  const timer = useRef<number|null>(null);
  const run = useRef(0);
  const next = useRef(advance);
  next.current = advance;
  const night = mode==='night';
  useEffect(()=>{
    if (!night || !book) return;
    setQuietReading(true);
    return ()=>setQuietReading(false);
  },[night,book]);

  function cancel() {
    run.current++;
    if (timer.current!==null) window.clearTimeout(timer.current);
    timer.current=null;
    stopSpeaking();
  }
  function autoplay(value:boolean) {
    auto.current=value;
    setAuto(value);
  }
  function stop() {
    cancel();
    autoplay(false);
    setWaiting(false);
    setSentence(null);
    setReading(false);
    setUnavailable(false);
  }
  useOnPause(stop);
  useEffect(()=>cancel,[]);

  function play(story:StoryBook,page:StoryPage,options:{
    mode?:ReadingMode; role?:Speaker; index?:number; title?:boolean; demo?:boolean;
  }={}) {
    cancel();
    const token=run.current;
    const kind=options.mode ?? mode;
    const actor=options.role ?? role;
    const lines=storyLines(story,page);
    const current=()=>token===run.current && !isPaused();
    setMode(kind);
    setRole(actor);
    setWaiting(false);
    setUnavailable(false);
    setSentence(null);
    if (kind==='follow') autoplay(false);
    if (kind==='night') autoplay(true);
    const fail=()=>{
      if (!current()) return;
      setReading(false);
      setUnavailable(true);
      autoplay(false);
    };
    function voice(line:Line,done:()=>void) {
      setReading(true);
      sayLine(line,{
        rate:kind==='night'?0.82:kind==='follow'||options.demo?0.88:undefined,
        volume:kind==='night'?0.62:1,
        onEnd:()=>{if(current()) done()},
        onUnavailable:fail,
      });
    }
    function read(i:number) {
      if (!current()) return;
      const line=lines[i];
      if (!line) {
        setReading(false);
        setSentence(null);
        if (auto.current && (!page.choices?.length || kind==='night')) {
          timer.current=window.setTimeout(()=>{
            if (current() && auto.current) next.current(page.nextPageId ?? page.choices?.[0]?.nextPageId);
          },kind==='night'?1800:1100);
        }
        return;
      }
      setSentence(i);
      if (kind==='role' && line.speaker===actor) {
        setWaiting(true);
        setReading(false);
        if (options.demo) voice(line,()=>setReading(false));
        return;
      }
      voice(line,()=>{
        if (kind==='follow') setReading(false);
        else read(i+1);
      });
    }
    const begin=()=>read(options.index ?? 0);
    if (options.title && kind!=='follow') voice(narration(story.title),begin);
    else begin();
  }

  function toggle(page:StoryPage) {
    if (!book) return;
    if (auto.current) {
      autoplay(false);
      if (timer.current!==null) window.clearTimeout(timer.current);
    } else {
      autoplay(true);
      if (!isReading && !waiting) play(book,page);
    }
  }
  return {mode,role,sentence,waiting,isReading,unavailable,autoPlay,night,play,stop,toggle,setMode};
}
