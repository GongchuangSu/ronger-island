import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Eraser, RotateCcw, Save, Sparkles, Trash2, Undo2, Volume2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { PinyinText } from './PinyinText';
import { speakZh } from '../utils/speech';
import { playTap, playSuccess } from '../utils/sound';

const COLORS = [
  { name: '墨黑', hex: '#1F2D3A' },
  { name: '暖橙', hex: '#E06D14' },
  { name: '森林绿', hex: '#248F5F' },
  { name: '天空蓝', hex: '#2563EB' },
  { name: '草莓红', hex: '#E11D48' },
  { name: '太阳黄', hex: '#F59E0B' },
];

const STAMPS = ['🐰', '☀️', '🌈', '🌳', '🌸', '🚗', '⭐', '🦋'];

const BASE_WORD_CHIPS = [
  '小兔子',
  '太阳',
  '彩虹',
  '大树',
  '花朵',
  '星星',
  '在森林里',
  '喜欢',
  '开心',
  '去探险',
  'Bunny',
  'Sun',
  'Happy',
];

export const CreativeStudio: React.FC = () => {
  const { state, saveArtwork, deleteArtwork } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);

  const [brushColor, setBrushColor] = useState('#E06D14');
  const [brushSize, setBrushSize] = useState<'thin' | 'thick'>('thick');
  const [toolMode, setToolMode] = useState<'draw' | 'erase' | 'stamp'>('draw');
  const [activeStamp, setActiveStamp] = useState('🐰');
  const [sentence, setSentence] = useState('小兔子在森林里看彩虹！');
  const [canUndo, setCanUndo] = useState(false);

  const wordChips = useMemo(() => {
    const mastered = Object.values(state.hanziProgress)
      .filter((h) => h.mastered)
      .map((h) => h.char)
      .slice(0, 10);
    return Array.from(new Set([...BASE_WORD_CHIPS, ...mastered]));
  }, [state.hanziProgress]);

  const fillPaperBackground = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, w, h);
  };

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      historyRef.current = [...historyRef.current.slice(-14), snap];
      setCanUndo(historyRef.current.length > 1);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 720;
    const h = 480;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    fillPaperBackground(ctx, w, h);
    historyRef.current = [ctx.getImageData(0, 0, w, h)];
    setCanUndo(false);
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);

    if (toolMode === 'stamp') {
      playTap();
      ctx.save();
      ctx.font = '64px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeStamp, pt.x, pt.y);
      ctx.restore();
      pushSnapshot();
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPtRef.current = pt;

    ctx.beginPath();
    ctx.arc(
      pt.x,
      pt.y,
      (toolMode === 'erase' ? 18 : brushSize === 'thick' ? 11 : 5) / 2,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = toolMode === 'erase' ? '#FFFDF7' : brushColor;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || toolMode === 'stamp') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPtRef.current) return;

    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = toolMode === 'erase' ? '#FFFDF7' : brushColor;
    ctx.lineWidth = toolMode === 'erase' ? 24 : brushSize === 'thick' ? 12 : 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    pushSnapshot();
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || historyRef.current.length <= 1) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    playTap();
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    if (prev) {
      ctx.putImageData(prev, 0, 0);
    }
    setCanUndo(historyRef.current.length > 1);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    playTap();
    fillPaperBackground(ctx, canvas.width, canvas.height);
    pushSnapshot();
  };

  const handleSaveToGallery = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    if (!saveArtwork(sentence, dataUrl)) {
      window.alert('作品未保存。请先下载图片，再检查浏览器存储空间。');
      return;
    }
    playSuccess();
    speakZh(`太有创意了！你的原创绘本已经保存到作品墙啦！${sentence}`);
  };

  const handleDownload = (dataUrl?: string, title?: string) => {
    const src = dataUrl || canvasRef.current?.toDataURL('image/png');
    if (!src) return;
    const a = document.createElement('a');
    a.href = src;
    a.download = `绒耳绘本_${(title || sentence || '作品').slice(0, 12)}.png`;
    a.click();
  };

  return (
    <div className="space-y-5">
      {/* Main Studio Card */}
      <div className="bg-white border border-[#EDE6D6] rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg sm:text-xl font-black text-[#1F2D3A] flex items-center gap-1.5">
              <Sparkles className="w-5 h-5 text-[#E06D14]" />
              <PinyinText text="小小创作家 · 绘本小画板" />
            </h3>
            <p className="text-xs sm:text-sm text-[#526475] mt-0.5">
              画一幅画、盖上可爱印章，再拼一句自己的故事，让绒绒读出来吧！
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleUndo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF6EC] border border-[#E5DEC9] text-xs font-bold text-[#1F2D3A] disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              撤销
            </button>
            <button
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF6EC] border border-[#E5DEC9] text-xs font-bold text-[#1F2D3A]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重画
            </button>
          </div>
        </div>

        {/* Drawing Canvas */}
        <div className="rounded-2xl overflow-hidden border-2 border-[#E5DEC9] bg-[#FFFDF7] shadow-inner">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full aspect-[3/2] block touch-none overscroll-none cursor-crosshair"
          />
        </div>

        {/* Palette & Brush Toolbar */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Colors */}
            <div className="flex items-center gap-2 flex-wrap">
              {COLORS.map((c) => (
                <button
                  key={c.hex}
                  aria-label={c.name}
                  onClick={() => {
                    playTap();
                    setBrushColor(c.hex);
                    setToolMode('draw');
                  }}
                  className={`w-8 h-8 rounded-full border-2 transition ${
                    toolMode === 'draw' && brushColor === c.hex
                      ? 'scale-115 border-[#1F2D3A] ring-2 ring-[#E06D14]/40'
                      : 'border-white shadow-sm'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <button
                onClick={() => {
                  playTap();
                  setToolMode('erase');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold border transition ${
                  toolMode === 'erase'
                    ? 'bg-[#1F2D3A] text-white border-[#1F2D3A]'
                    : 'bg-[#FAF6EC] text-[#526475] border-[#E5DEC9]'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                橡皮
              </button>
            </div>

            {/* Brush size */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setBrushSize('thin');
                  setToolMode('draw');
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  toolMode === 'draw' && brushSize === 'thin'
                    ? 'bg-[#248F5F] text-white border-[#248F5F]'
                    : 'bg-white text-[#526475] border-[#E5DEC9]'
                }`}
              >
                细笔
              </button>
              <button
                onClick={() => {
                  setBrushSize('thick');
                  setToolMode('draw');
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  toolMode === 'draw' && brushSize === 'thick'
                    ? 'bg-[#248F5F] text-white border-[#248F5F]'
                    : 'bg-white text-[#526475] border-[#E5DEC9]'
                }`}
              >
                粗笔
              </button>
            </div>
          </div>

          {/* Sticker Stamps */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            <span className="text-xs font-bold text-[#526475] shrink-0">贴纸印章：</span>
            {STAMPS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => {
                  playTap();
                  setActiveStamp(emoji);
                  setToolMode('stamp');
                }}
                className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center shrink-0 border transition ${
                  toolMode === 'stamp' && activeStamp === emoji
                    ? 'bg-[#FFF4E6] border-[#E06D14] scale-105 shadow-sm'
                    : 'bg-[#FFFDF7] border-[#E5DEC9]'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Sentence Composer */}
        <div className="bg-[#FFFDF7] border border-[#EFE7D4] rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#526475]">
              ✍️ 给你的画配一句话（点下方词语卡片就能拼句子）
            </span>
            <button
              onClick={() => setSentence('')}
              className="text-xs font-bold text-[#94A3B8] hover:text-[#526475]"
            >
              清空文字
            </button>
          </div>

          <input
            type="text"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder="例如：小兔子在森林里看彩虹！"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5DEC9] text-sm sm:text-base font-bold text-[#1F2D3A] focus:outline-none focus:border-[#248F5F]"
          />

          <div className="flex flex-wrap gap-1.5">
            {wordChips.map((chip) => (
              <button
                key={chip}
                onClick={() => {
                  playTap();
                  setSentence((prev) => `${prev}${chip}`);
                }}
                className="px-2.5 py-1 rounded-full bg-white border border-[#E5DEC9] text-xs font-bold text-[#1F2D3A] hover:border-[#248F5F] active:scale-95"
              >
                + {chip}
              </button>
            ))}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => speakZh(sentence || '这是一幅超棒的画！')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF4E6] border border-[#F3D7B6] text-[#C2570D] font-bold text-sm"
            >
              <Volume2 className="w-4 h-4" />
              听绒绒读
            </button>
            <button
              onClick={handleSaveToGallery}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#248F5F] text-white font-bold text-sm shadow-sm hover:bg-[#1D7A50]"
            >
              <Save className="w-4 h-4" />
              保存到作品墙
            </button>
            <button
              onClick={() => handleDownload()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FAF6EC] border border-[#E5DEC9] text-[#1F2D3A] font-bold text-sm"
            >
              <Download className="w-4 h-4" />
              存图
            </button>
          </div>
        </div>
      </div>

      {/* My Artwork Gallery */}
      <div className="bg-white border border-[#EDE6D6] rounded-3xl p-4 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-base sm:text-lg font-black text-[#1F2D3A]">
            🖼️ 我的原创绘本作品墙（{state.artworks?.length || 0} 幅）
          </h4>
        </div>

        {!state.artworks || state.artworks.length === 0 ? (
          <div className="text-center py-8 bg-[#FFFDF7] rounded-2xl border border-dashed border-[#E5DEC9] text-sm text-[#6E7E8D]">
            画完第一幅小画，点「保存到作品墙」，就能在这里开个人小画展啦！🎨
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {state.artworks.map((art) => (
              <div
                key={art.id}
                className="rounded-2xl border border-[#EDE6D6] bg-[#FFFDF7] overflow-hidden flex flex-col"
              >
                <img
                  src={art.imageDataUrl}
                  alt={art.sentence}
                  className="w-full aspect-[3/2] object-cover bg-white border-b border-[#EDE6D6]"
                />
                <div className="p-3 space-y-2">
                  <p className="text-sm font-bold text-[#1F2D3A] leading-relaxed">
                    <PinyinText text={art.sentence} />
                  </p>
                  <div className="flex items-center justify-between text-xs text-[#6E7E8D]">
                    <span>{new Date(art.createdAt).toLocaleDateString('zh-CN')}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => speakZh(art.sentence)}
                        className="p-1.5 rounded-full bg-white border border-[#E5DEC9] text-[#248F5F]"
                        title="朗读"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDownload(art.imageDataUrl, art.sentence)}
                        className="p-1.5 rounded-full bg-white border border-[#E5DEC9] text-[#1F2D3A]"
                        title="下载"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteArtwork(art.id)}
                        className="p-1.5 rounded-full bg-white border border-[#E5DEC9] text-[#DC2626]"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
