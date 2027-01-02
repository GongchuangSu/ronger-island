import { useLayoutEffect, useRef, useState } from 'react';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { sleepHour, wakeHour, type BedtimeMinutes } from '../utils/bedtime';
import { useParentQuiz } from '../utils/useParentQuiz';

type UnlockProps = { onUnlock: (minutes: BedtimeMinutes) => void };
const holdSeconds = 3;

function ParentHold({onHeld}: {onHeld: () => void}) {
  const timer = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);

  function cancel() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }

  function start() {
    if (timer.current !== null || document.hidden) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      cancel();
      if (!document.hidden) onHeld();
    }, holdSeconds * 1000);
  }

  useLayoutEffect(() => {
    window.addEventListener('blur', cancel);
    window.addEventListener('pagehide', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pagehide', cancel);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, []);

  return (
    <button type="button" className="bedtime-hold" data-holding={holding}
      style={{animationDuration: holdSeconds + 's'}}
      onContextMenu={e=>e.preventDefault()}
      onPointerDown={e=>{
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerMove={e=>{
        if (timer.current === null) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) cancel();
      }}
      onPointerUp={cancel} onPointerCancel={cancel} onLostPointerCapture={cancel} onBlur={cancel}
      onKeyDown={e=>{
        if (e.key === 'Escape') cancel();
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={cancel}>
      <LockKeyhole size={15} aria-hidden="true"/> 家长解锁 · 长按 {holdSeconds} 秒
    </button>
  );
}

function ParentCheck({onUnlock, gate}: UnlockProps & {gate: ReturnType<typeof useParentQuiz>}) {
  const {quiz, answer, error, seconds} = gate;
  const [minutes, setMinutes] = useState<BedtimeMinutes>(10);
  const input = useRef<HTMLInputElement>(null);
  if (!quiz) return null;
  return (
    <form className="bedtime-check" aria-label="家长验证" onKeyDown={e=>{
      if (e.key === 'Escape') gate.close();
    }} onSubmit={e=>{
      e.preventDefault();
      if (gate.verify()) return onUnlock(minutes);
      input.current?.focus();
    }}>
      <ShieldCheck className="mx-auto mb-2 text-[#ffe6b6]" size={30} aria-hidden="true"/>
      <h1 id="goodnight">家长验证</h1>
      <div role="timer" className="mb-2 text-[#ffe6b6] tabular-nums">剩余 {seconds} 秒</div>
      <label className="block text-2xl font-bold tabular-nums" htmlFor="bedtime-answer">
        {quiz.a} × {quiz.b} = ?
      </label>
      <input autoFocus ref={input} id="bedtime-answer" inputMode="numeric" autoComplete="off"
        placeholder="输入答案" maxLength={2} aria-invalid={error} required value={answer}
        onChange={e=>gate.edit(e.target.value)}/>
      {error && <div role="alert" className="text-[#ffb9a7]">答案不对，请再算一次。</div>}
      <fieldset>
        <legend>临时解锁时长</legend>
        {([10,30] as const).map(n=>
          <label key={n}>
            <input type="radio" name="duration" checked={minutes===n} onChange={()=>setMinutes(n)}/>
            {n} 分钟
          </label>)}
      </fieldset>
      <div className="text-sm text-[#bdcfe7]">仅本页有效，刷新或到时自动结束。</div>
      <div className="mt-5 flex gap-3">
        <button type="button" onClick={()=>gate.close()}>取消</button>
        <button type="submit">确认解锁</button>
      </div>
    </form>
  );
}

export function Bedtime({onUnlock}: UnlockProps) {
  const gate = useParentQuiz(false);
  const checking = !!gate.quiz;
  const screen = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (!checking) screen.current?.focus({preventScroll:true});
  }, [checking]);
  return (
    <main aria-labelledby="goodnight" className="bedtime-screen" ref={screen} tabIndex={-1}>
      {checking ? <ParentCheck onUnlock={onUnlock} gate={gate}/> : <>
      <svg className="bedtime-art" viewBox="0 0 320 190" aria-hidden="true">
        <defs>
          <linearGradient id="moonlight" x2="0" y2="1">
            <stop stopColor="#fff0ba"/><stop offset="1" stopColor="#efbb7e"/>
          </linearGradient>
        </defs>
        <circle cx="160" cy="95" r="89" fill="#ffdc91" opacity=".05"/>
        <circle cx="160" cy="95" r="76" fill="#ffdc91" opacity=".08"/>
        <circle cx="160" cy="95" r="66" fill="url(#moonlight)"/>
        <g fill="#f8dc9b">
          {[[49,97,1],[251,45,.8],[73,46,.6],[277,102,.5],[218,13,.4],[22,74,.3]].map(([x,y,k])=>
            <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M0 -12 Q1 -1 9 0 Q1 1 0 12 Q-1 1 -9 0 Q-1 -1 0 -12"/>)}
        </g>
        <path fill="#506580" d="M32 150 Q26 132 62 132 C74 106 100 112 111 135 Q168 141 158 158Z"/>
        <path fill="#617997" d="M181 145 C192 122 214 120 226 129 C240 100 279 113 279 136 Q317 140 296 157Z"/>
        <g fill="#fff5e6" stroke="#d9cbbb" strokeWidth="1.5">
          <circle cx="219" cy="122" r="12"/>
          <ellipse cx="180" cy="128" rx="41" ry="29"/>
          <ellipse cx="113" cy="90" rx="10" ry="30" transform="rotate(-33 113 90)"/>
          <ellipse cx="137" cy="86" rx="10" ry="30" transform="rotate(-5 137 86)"/>
          <path d="M95 130 C92 85 160 79 166 123 C172 164 94 166 95 130Z"/>
        </g>
        <g fill="#f5bfac">
          <ellipse cx="114" cy="87" rx="4" ry="18" transform="rotate(-33 114 87)"/>
          <ellipse cx="137" cy="84" rx="4" ry="18" transform="rotate(-5 137 84)"/>
          <ellipse cx="106" cy="135" rx="6" ry="3"/><ellipse cx="151" cy="133" rx="6" ry="3"/>
        </g>
        <path fill="none" stroke="#554342" strokeWidth="2.7" strokeLinecap="round" d="M107 125 q5 6 11 0 M138 124 q5 6 11 -1 M126 132 l3 2 3 -2"/>
        <path fill="#aec2d6" d="M18 154 Q27 139 73 144 Q92 134 111 147 Q132 141 152 151 C168 129 195 133 205 144 Q239 128 266 145 Q314 146 301 159 C260 173 217 160 186 170 Q150 180 108 166 Q37 171 18 154"/>
        <ellipse cx="145" cy="148" rx="14" ry="7" fill="#fff5e6"/>
      </svg>
      <h1 id="goodnight">晚安，早点睡吧</h1>
      <p>绒绒已经睡着啦。<br/>放下屏幕，闭上眼睛，做个好梦。</p>
      <small>每晚 {sleepHour}:00 休息 · 早上 {wakeHour}:00 再见</small>
      {gate.notice && <div role="alert" className="mt-3 text-[#ffe6b6]">{gate.notice}，请重新长按。</div>}
      <ParentHold onHeld={gate.start}/>
      </>}
    </main>
  );
}
