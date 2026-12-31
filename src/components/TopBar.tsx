import React, { useEffect, useState } from 'react';
import {
  Blocks,
  BookOpen,
  Brain,
  Compass,
  Globe,
  Heart,
  Home,
  Maximize2,
  Minimize2,
  Music,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { TabId } from '../types';
import { playTap } from '../utils/sound';
import { stopSpeaking } from '../utils/speech';
import { assetUrl } from '../utils/asset';

const NAV_ITEMS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: '奇幻岛', icon: <Home className="w-4 h-4 shrink-0" /> },
  { id: 'hanzi', label: '汉字岛', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
  { id: 'story', label: '故事屋', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'english', label: '英语角', icon: <Globe className="w-4 h-4 shrink-0" /> },
  { id: 'math', label: '数学岛', icon: <Brain className="w-4 h-4 shrink-0" /> },
  { id: 'encyclopedia', label: '百科馆', icon: <Compass className="w-4 h-4 shrink-0" /> },
  { id: 'blocks', label: '积木岛', icon: <Blocks className="w-4 h-4 shrink-0" /> },
  { id: 'pet', label: '萌宠屋', icon: <Heart className="w-4 h-4 shrink-0" /> },
];

export const TopBar: React.FC = () => {
  const { state, activeTab, setActiveTab, immersiveMode, setImmersiveMode, updateSettings, bedtimeUntil, relockBedtime } =
    useApp();
  const [scrolled, setScrolled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleNav = (id: TabId) => {
    playTap();
    stopSpeaking();
    setImmersiveMode(false);
    setActiveTab(id);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  const toggleBgm = () => {
    playTap();
    updateSettings({ bgmEnabled: !state.settings.bgmEnabled });
  };

  const togglePinyin = () => {
    playTap();
    updateSettings({ showPinyin: !state.settings.showPinyin });
  };

  const toggleFullscreen = () => {
    playTap();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setImmersiveMode(false);
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        // iOS Safari fallback: toggle clean distraction-free focus mode
        setImmersiveMode(!immersiveMode);
      });
    } else {
      setImmersiveMode(!immersiveMode);
    }
  };

  const isHomeHero = activeTab === 'home' && !scrolled;

  return (
    <>
      <header
        className={`app-header sticky top-0 z-40 w-full transition-[background-color,border-color,box-shadow] duration-200 ${
          isHomeHero
            ? 'bg-transparent border-b border-transparent'
            : 'bg-[#FFFDF7]/95 backdrop-blur-md border-b border-[#E6DFD1] shadow-xs'
        }`}
      >
        {bedtimeUntil > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 bg-[#182d48] text-[#dce9f8] text-sm px-2">
            <span role="status">临时解锁至 {new Date(bedtimeUntil).toTimeString().slice(0,5)}</span>
            <button type="button" onClick={relockBedtime} className="px-2 font-bold text-[#ffe6b6] cursor-pointer">
              立即休息
            </button>
          </div>
        )}
        <div className="top-row max-w-7xl mx-auto px-2.5 sm:px-4 h-16 flex items-center justify-between gap-1.5">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2 text-left cursor-pointer focus:outline-none shrink-0 min-h-11"
          >
            <img
              src={assetUrl('/favicon.svg')}
              alt="绒耳奇幻岛"
              className="w-8 h-8 xl:w-9 xl:h-9 rounded-xl shadow-xs shrink-0"
            />
            <span className="brand-label max-[375px]:hidden text-lg xl:text-xl font-extrabold tracking-tight text-[#1F2D3A] whitespace-nowrap">
              绒耳奇幻岛
            </span>
          </button>

          {/* Desktop single-line nav (hidden during deep lesson focus to avoid distraction) */}
          {!immersiveMode && (
            <nav className="desktop-links hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleNav(item.id)}
                    className={`btn-tactile flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3 py-2 rounded-full text-xs xl:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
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
          )}

          {/* Right controls: Pinyin + BGM + Fullscreen Focus + Star balance + Parent */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={togglePinyin}
              title={state.settings.showPinyin ? '关闭汉字拼音标注' : '开启汉字拼音标注'}
              aria-label="切换汉字拼音显示" aria-pressed={state.settings.showPinyin}
              className={`btn-tactile flex items-center justify-center gap-0.5 min-w-9 px-2.5 xl:px-3 h-9 xl:h-10 rounded-full border text-xs xl:text-sm font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                state.settings.showPinyin
                  ? 'bg-[#E06D14] text-white border-[#E06D14] shadow-xs'
                  : 'bg-white/95 text-[#526475] border-[#E6DFD1] hover:border-[#248F5F]'
              }`}
            >
              <span>拼</span>
              <span className="hidden sm:inline">{state.settings.showPinyin ? '开' : '关'}</span>
            </button>

            <button
              type="button"
              onClick={toggleBgm}
              title={state.settings.bgmEnabled ? '关闭轻柔八音盒背景音乐' : '开启轻柔八音盒背景音乐'}
              aria-label="切换背景音乐" aria-pressed={state.settings.bgmEnabled}
              className={`btn-tactile flex items-center justify-center w-9 h-9 xl:w-10 xl:h-10 rounded-full border shrink-0 cursor-pointer ${
                state.settings.bgmEnabled
                  ? 'bg-[#248F5F] text-white border-[#248F5F] shadow-xs'
                  : 'bg-white/95 text-[#526475] border-[#E6DFD1] hover:border-[#248F5F]'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen || immersiveMode ? '退出沉浸专注模式' : '进入全屏沉浸学习模式'}
              aria-label="切换全屏沉浸模式" aria-pressed={isFullscreen || immersiveMode}
              className={`btn-tactile hidden sm:flex items-center justify-center w-9 h-9 xl:w-10 xl:h-10 rounded-full border shrink-0 cursor-pointer ${
                isFullscreen || immersiveMode
                  ? 'bg-[#248F5F] text-white border-[#248F5F]'
                  : 'bg-white/95 text-[#526475] border-[#E6DFD1] hover:border-[#248F5F]'
              }`}
            >
              {isFullscreen || immersiveMode ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('pet')}
              title="查看小星星并去萌宠屋" aria-label={`萌宠屋，已有 ${state.stars} 颗星`}
              className="btn-tactile flex items-center gap-1 px-2.5 xl:px-3 h-9 xl:h-10 rounded-full bg-[#FFF4E4] border border-[#F5D3A0] text-[#B85408] font-extrabold text-xs xl:text-sm whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
              <span className="max-w-14 truncate">{state.stars}</span>
            </button>

            {!immersiveMode && (
              <button
                type="button"
                onClick={() => handleNav('parent')}
                title="家长中心"
                aria-label="家长中心" aria-current={activeTab === "parent" ? "page" : undefined}
                className={`btn-tactile flex items-center justify-center gap-1 min-w-9 px-2.5 xl:px-3 h-9 xl:h-10 rounded-full text-xs xl:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                  activeTab === 'parent'
                    ? 'bg-[#1F2D3A] text-white border-[#1F2D3A]'
                    : 'bg-white/95 text-[#526475] border-[#E6DFD1] hover:border-[#248F5F] hover:text-[#1F2D3A]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">家长</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / Tablet compact bottom dock (auto-hidden in immersive lesson/story mode!) */}
      {!immersiveMode && (
        <nav
          aria-label="移动端导航"
          className="bottom-links lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDF7]/95 backdrop-blur-md border-t border-[#E6DFD1] px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <div className="dock-grid grid grid-cols-8 gap-0.5 max-w-lg mx-auto max-[375px]:grid-cols-4">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => handleNav(item.id)}
                  className={`flex min-h-11 flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-[10px] font-bold cursor-pointer transition-colors duration-150 ${
                    active ? 'bg-[#ECF9F2] text-[#248F5F]' : 'text-[#526475]'
                  }`}
                >
                  {item.icon}
                  <span className="mt-0.5 text-[0.75rem] leading-tight whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
};
