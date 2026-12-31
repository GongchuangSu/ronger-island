import { AudioLines, BookOpen, Drama, Moon } from 'lucide-react';
import type { ReadingMode } from '../pages/useStoryReader';

const modes = [
  ['listen','听故事',AudioLines],
  ['follow','逐句跟读',BookOpen],
  ['role','角色扮演',Drama],
  ['night','睡前故事',Moon],
] as const;
export function ReadingModes({mode,change,disabled=false}:{
  mode:ReadingMode; change:(value:ReadingMode)=>void; disabled?:boolean
}) {
  return <div className="book-modes" role="group" aria-label="阅读方式">
    {modes.map(([id,title,Icon])=><button key={id} aria-pressed={mode===id} disabled={disabled}
      onClick={()=>change(id)}><Icon size={19} aria-hidden/>{title}</button>)}
  </div>;
}
