import React, { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { Play, RotateCcw, Sparkles } from 'lucide-react';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh } from '../utils/speech';
import { assetUrl } from '../utils/asset';

async function loadLocalCharData(char: string) {
  try {
    const localRes = await fetch(assetUrl(`/hanzi-data/${encodeURIComponent(char)}.json`));
    if (localRes.ok) {
      return await localRes.json();
    }
  } catch {
    // Fallback below
  }
  const res = await fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encodeURIComponent(char)}.json`);
  return res.json();
}

interface HanziStrokeCanvasProps {
  char: string;
  onComplete: () => void;
}

export const HanziStrokeCanvas: React.FC<HanziStrokeCanvasProps> = ({ char, onComplete }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const [statusMsg, setStatusMsg] = useState('先看看绒绒示范的笔顺，再用小手跟着描一描！');
  const [completed, setCompleted] = useState(false);
  const [strokeProgress, setStrokeProgress] = useState<{ current: number; total: number } | null>(null);

  const startQuiz = (writer: HanziWriter) => {
    setCompleted(false);
    setStatusMsg('用手指或鼠标，沿着浅灰色笔画写一写吧！');
    writer.quiz({
      leniency: 1.65, // Extra forgiving for 5-7 year old fine motor skills
      showHintAfterMisses: 1, // Errorless learning: gently show stroke direction right away
      highlightOnComplete: true,
      onCorrectStroke: (data) => {
        playSuccess();
        setStrokeProgress({
          current: data.strokeNum + 1,
          total: data.strokeNum + 1 + data.strokesRemaining,
        });
        if (data.strokesRemaining > 0) {
          setStatusMsg(`写得真棒！还剩 ${data.strokesRemaining} 笔就完成啦！`);
        }
      },
      onMistake: () => {
        playTryAgain();
        setStatusMsg('没关系，跟着发光的指引线条再画一次吧！');
      },
      onComplete: () => {
        playCelebration();
        setCompleted(true);
        setStatusMsg(`太厉害啦！「${char}」字写得工工整整！`);
        speakZh(`太棒了，你把${char}字写得真漂亮！`);
        onComplete();
      },
    });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.innerHTML = '';
    setCompleted(false);
    setStrokeProgress(null);

    let cancelled = false;
    const size = Math.min(280, Math.max(230, window.innerWidth - 88));

    const writer = HanziWriter.create(el, char, {
      width: size,
      height: size,
      padding: 16,
      showOutline: true,
      showCharacter: false,
      strokeColor: '#1F2D3A',
      outlineColor: '#D5CCBC',
      highlightColor: '#248F5F',
      drawingColor: '#E06D14',
      drawingWidth: 22,
      strokeAnimationSpeed: 0.9,
      delayBetweenStrokes: 260,
      charDataLoader: (c, onLoad) => {
        loadLocalCharData(c)
          .then((data) => {
            if (!cancelled) onLoad(data as Parameters<typeof onLoad>[0]);
          })
          .catch(() => {
            if (!cancelled) setStatusMsg('暂时无法加载笔顺数据，点击下方“我写好啦”也可以继续哦！');
          });
      },
    });

    writerRef.current = writer;

    // Show one clear stroke animation first, then immediately enable touch tracing
    writer.animateCharacter({
      onComplete: () => {
        if (!cancelled) {
          startQuiz(writer);
        }
      },
    });

    return () => {
      cancelled = true;
      writer.cancelQuiz();
      el.innerHTML = '';
    };
  }, [char]);

  const handleReplay = () => {
    playTap();
    const writer = writerRef.current;
    if (!writer) return;
    setStatusMsg('仔细看每一笔的起笔方向哦...');
    writer.cancelQuiz();
    writer.animateCharacter({
      onComplete: () => startQuiz(writer),
    });
  };

  const handleResetQuiz = () => {
    playTap();
    const writer = writerRef.current;
    if (!writer) return;
    writer.cancelQuiz();
    startQuiz(writer);
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative rounded-3xl border-2 border-[#E8C89B] mizige-grid shadow-inner p-2 touch-none overscroll-none select-none">
        <div ref={containerRef} className="cursor-crosshair touch-none" />
        {completed && (
          <div className="absolute -top-3 -right-3 w-11 h-11 rounded-full bg-[#248F5F] text-white flex items-center justify-center shadow-md animate-pop-in">
            <Sparkles className="w-6 h-6" />
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-[17px] font-bold text-[#1F2D3A] min-h-[28px]">
        {statusMsg}
      </p>

      {strokeProgress && !completed && (
        <p className="mt-1 text-sm font-semibold text-[#526475] tabular-nums">
          笔画进度：{strokeProgress.current} / {strokeProgress.total}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleReplay}
          className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EBF6FF] text-[#1D5B99] font-bold text-sm cursor-pointer border border-[#C6E0FA]"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>看笔顺示范</span>
        </button>

        <button
          type="button"
          onClick={handleResetQuiz}
          className="btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#334656] font-bold text-sm cursor-pointer border border-[#E6DFD1]"
        >
          <RotateCcw className="w-4 h-4" />
          <span>重新描一描</span>
        </button>
      </div>
    </div>
  );
};
