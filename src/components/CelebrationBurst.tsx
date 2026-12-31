import React from 'react';
import { Star } from 'lucide-react';
import { useApp } from '../store/AppContext';

export const CelebrationBurst: React.FC = () => {
  const { celebrationToast } = useApp();
  if (!celebrationToast) return null;

  return (
    <div role="status" className="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full max-w-sm">
      <div className="animate-pop-in flex items-center gap-3 bg-[#1F2D3A] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-white/10">
        <div className="w-10 h-10 rounded-full bg-[#FFF4E4] flex items-center justify-center shrink-0">
          <Star className="w-6 h-6 fill-[#F59E0B] text-[#F59E0B]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-base leading-snug">{celebrationToast.message}</p>
          <p className="text-sm text-[#FDE68A] font-semibold tabular-nums">
            {celebrationToast.stars > 0 ? `获得 +${celebrationToast.stars} 颗小星星` : '又巩固了一次，真棒！'}
          </p>
        </div>
      </div>
    </div>
  );
};
