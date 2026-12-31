import React from 'react';
import { Volume2 } from 'lucide-react';
import { PinyinText } from './PinyinText';
import { playTap } from '../utils/sound';
import { speakZh } from '../utils/speech';
import { assetUrl } from '../utils/asset';

interface RongrongGuideProps {
  message: string;
  mood?: 'idle' | 'cheer' | 'encourage';
  speakText?: string;
}

export const RongrongGuide: React.FC<RongrongGuideProps> = ({
  message,
  mood = 'idle',
  speakText,
}) => {
  const handleTap = () => {
    playTap();
    speakZh(speakText || message);
  };

  return (
    <button
      type="button"
      onClick={handleTap}
      className={`btn-tactile w-full text-left flex items-center gap-3.5 px-4 py-3 rounded-2xl border cursor-pointer ${
        mood === 'cheer'
          ? 'bg-[#ECF9F2] border-[#BFE6D0]'
          : mood === 'encourage'
            ? 'bg-[#FFF4E4] border-[#F5D3A0]'
            : 'bg-[#FFFDF7] border-[#E6DFD1]'
      }`}
    >
      <div
        className={`w-12 h-12 rounded-2xl overflow-hidden border-2 shrink-0 bg-[#FFF4E4] ${
          mood === 'cheer' ? 'border-[#248F5F] animate-pop-in' : 'border-[#F5D3A0]'
        }`}
      >
        <img
          src={assetUrl('/images/mascot-bunny.webp')}
          alt="小兔子绒绒"
          className="w-full h-full object-cover"
        />
      </div>
      <p className="flex-1 text-base font-bold text-[#1F2D3A]">
        <PinyinText text={message} />
      </p>
      <span className="w-9 h-9 rounded-full bg-white/90 border border-[#E6DFD1] flex items-center justify-center text-[#248F5F] shrink-0">
        <Volume2 className="w-4 h-4" />
      </span>
    </button>
  );
};
