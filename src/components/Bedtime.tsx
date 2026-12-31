import { useLayoutEffect, useRef } from 'react';
import { sleepHour, wakeHour } from '../utils/bedtime';

export function Bedtime() {
  const screen = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    screen.current?.focus({preventScroll:true});
  }, []);
  return (
    <main aria-labelledby="goodnight" className="bedtime-screen" ref={screen} tabIndex={-1}>
      <svg viewBox="0 0 320 190" aria-hidden="true">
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
    </main>
  );
}
