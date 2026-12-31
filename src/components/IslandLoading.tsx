import { assetUrl } from '../utils/asset';
import './IslandLoading.css';

export function IslandLoading({ destination }: { destination: string }) {
  return (
    <div className="island-loading" role="status" aria-atomic="true">
      <svg viewBox="0 0 300 166" aria-hidden="true">
        <defs>
          <radialGradient id="boat-fade">
            <stop offset=".82" stopColor="white"/>
            <stop offset="1" stopColor="white" stopOpacity="0"/>
          </radialGradient>
          <mask id="boat-passenger">
            <ellipse cx="150" cy="76" rx="43" ry="60" fill="url(#boat-fade)"/>
          </mask>
          <path id="boat-spark" d="M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9" />
        </defs>
        <g fill="#fff" opacity=".85">
          <path d="M23 80a11 11 0 0 1 12-12 17 17 0 0 1 33 0 11 11 0 0 1 12 12Z"/>
          <path d="M229 48a7 7 0 0 1 9-8 12 12 0 0 1 23 0 8 8 0 0 1 10 8Z"/>
        </g>
        <g fill="#efac36">
          <use href="#boat-spark" x="93" y="44"/>
          <use href="#boat-spark" x="218" y="81"/>
        </g>
        <ellipse cx="150" cy="138" rx="99" ry="10" fill="#c1e8df"/>
        <g className="paper-boat">
          <path fill="#e8ac54" d="M76 99l44-8 6 24ZM224 99l-44-8-6 24Z"/>
          <image href={assetUrl('/images/mascot-bunny.webp')} x="94" y="16" width="112" height="112" mask="url(#boat-passenger)"/>
          <path fill="#fffdf4" d="M76 99l103 25-67 13Z"/>
          <path fill="#ffe3a0" d="M224 99l-36 38h-76Z"/>
          <path fill="#ffc867" d="M224 99l-36 38h-34Z"/>
        </g>
        <g fill="none" stroke="#6fbdb6" strokeWidth="3" strokeLinecap="round">
          <path d="M59 127h24m132-5h16m-34 24h20m-130 5h31"/>
          <path stroke="white" d="M124 139q8 5 16 0t16 0t16 0"/>
        </g>
      </svg>
      <span>正在前往{destination}<i aria-hidden="true"/></span>
    </div>
  );
}
