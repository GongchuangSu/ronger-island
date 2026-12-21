import React, { useEffect, useState } from 'react';
import { BookOpen, Brain, Globe, Heart, Home, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { TabId } from '../types';
import { playTap } from '../utils/sound';
import { stopSpeaking } from '../utils/speech';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: '奇幻岛', icon: <Home className="w-5 h-5" /> },
  { id: 'hanzi', label: '汉字岛', icon: <Sparkles className="w-5 h-5" /> },
  { id: 'story', label: '故事屋', icon: <BookOpen className="w-5 h-5" /> },
  { id: 'english', label: '英语角', icon: <Globe className="w-5 h-5" /> },
  { id: 'math', label: '数学岛', icon: <Brain className="w-5 h-5" /> },
  { id: 'pet', label: '萌宠屋', icon: <Heart className="w-5 h-5" /> },
];

export const TopBar: React.FC = () => {
  const { state, activeTab, setActiveTab } = useApp();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNav = (id: TabId) => {
    playTap();
    stopSpeaking();
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isHomeHero = activeTab === 'home' && !scrolled;

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-[background-color,border-color,box-shadow] duration-200 ${
          isHomeHero
            ? 'bg-transparent border-b border-transparent'
            : 'bg-[#FFFDF7]/95 backdrop-blur-md border-b border-[#E6DFD1] shadow-xs'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer focus:outline-none"
          >
            <img
              src="/favicon.svg"
              alt="绒耳奇幻岛"
              className="w-9 h-9 rounded-xl shadow-xs shrink-0"
            />
            <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F2D3A]">
              绒耳奇幻岛
            </span>
          </button>

          {/* Desktop single-line nav */}
          <nav className="hidden md:flex items-center gap-1" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`btn-tactile flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold cursor-pointer ${
                    active
                      ? 'bg-[#248F5F] text-white shadow-xs'
                      : 'text-[#334656] hover:bg-[#ECF9F2] hover:text-[#1C754D]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right actions: Star balance + Parent Center */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleNav('pet')}
              title="查看小星星并去萌宠屋"
              className="btn-tactile flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFF4E4] border border-[#F5D3A0] text-[#B85408] font-bold text-sm cursor-pointer tabular-nums"
            >
              <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
              <span>{state.stars}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav('parent')}
              title="家长中心"
              className={`btn-tactile flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-semibold cursor-pointer border ${
                activeTab === 'parent'
                  ? 'bg-[#1F2D3A] text-white border-[#1F2D3A]'
                  : 'bg-white/90 text-[#526475] border-[#E6DFD1] hover:border-[#248F5F] hover:text-[#1F2D3A]'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden sm:inline">家长</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet compact bottom dock */}
      <nav
        aria-label="移动端导航"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDF7]/95 backdrop-blur-md border-t border-[#E6DFD1] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-6 gap-0.5 max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl text-xs font-bold cursor-pointer transition-colors duration-150 ${
                  active ? 'bg-[#ECF9F2] text-[#248F5F]' : 'text-[#526475]'
                }`}
              >
                {item.icon}
                <span className="mt-0.5 text-[12px] whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
