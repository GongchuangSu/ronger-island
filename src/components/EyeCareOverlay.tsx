import React, { useMemo, useState } from 'react';
import { MoonStar, Unlock } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { playSuccess, playTryAgain } from '../utils/sound';
import { assetUrl } from '../utils/asset';

export const EyeCareOverlay: React.FC = () => {
  const { restUntil, eyeCareLocked, unlockEyeCare, state } = useApp();
  const [now, setNow] = useState(Date.now);
  const panel = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!eyeCareLocked) return;
    panel.current?.focus();
    setNow(Date.now());
    if (!restUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [eyeCareLocked,restUntil]);
  const left = Math.max(0,Math.ceil(((restUntil || 0)-now)/1000));
  const [showUnlock, setShowUnlock] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);

  const mathQuiz = useMemo(() => {
    const a = Math.floor(Math.random() * 6) + 4; // 4..9
    const b = Math.floor(Math.random() * 5) + 3; // 3..7
    return { a, b, result: a * b };
  }, [eyeCareLocked]);

  if (!eyeCareLocked) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(answer.trim()) === mathQuiz.result) {
      playSuccess();
      setAnswer('');
      setShowUnlock(false);
      setError(false);
      unlockEyeCare();
    } else {
      playTryAgain();
      setError(true);
    }
  };

  return (
    <div ref={panel} role="dialog" aria-modal="true" aria-label="护眼休息" tabIndex={-1} className="fixed inset-0 z-[9999] bg-[#1B2B3A]/95 backdrop-blur-md overflow-auto p-3 sm:p-6">
      <div className="max-w-md w-full mx-auto my-6 bg-[#FFFDF7] rounded-3xl p-4 sm:p-8 text-center shadow-2xl animate-pop-in">
        <div className="w-28 h-28 mx-auto mb-5 rounded-full overflow-hidden border-4 border-[#F5D3A0] bg-[#FFF4E4]">
          <img src={assetUrl('/images/mascot-bunny.webp')} alt="小兔子绒绒" className="w-full h-full object-cover" />
        </div>

        <div className="flex items-center justify-center gap-2 text-[#2B72B8] font-bold mb-2">
          <MoonStar className="w-5 h-5" />
          <span>护眼休息时间到啦</span>
        </div>

        <h2 className="text-2xl font-extrabold text-[#1F2D3A] mb-3">
          绒绒打哈欠啦，一起休息眼睛吧
        </h2>
        <p className="text-[17px] text-[#526475] mb-6">
          已经专注探索了 {state.settings.eyeCareMinutes} 分钟！去看看远处的绿色大树、喝口温水，保护亮晶晶的小眼睛。
        </p>

        {!!restUntil && <p className="font-bold mb-4 tabular-nums" role="timer">
          {Math.floor(left/60)} 分 {String(left%60).padStart(2,'0')} 秒后自动结束休息
        </p>}
        {!showUnlock ? (
          <button
            type="button"
            onClick={() => setShowUnlock(true)}
            className="btn-tactile inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ECF9F2] text-[#1C754D] font-bold text-sm cursor-pointer border border-[#B9E6D0]"
          >
            <Unlock className="w-4 h-4" />
            <span>家长解锁继续使用</span>
          </button>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-left bg-[#F7F4EC] p-5 rounded-2xl">
            <label htmlFor="care-answer" className="block text-sm font-bold text-[#1F2D3A]">
              家长验证：请问 {mathQuiz.a} × {mathQuiz.b} = ？
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                id="care-answer" autoFocus aria-invalid={error}
                inputMode="numeric"
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setError(false);
                }}
                placeholder="输入答案"
                className="min-w-0 flex-1 px-4 py-2.5 rounded-xl bg-white border border-[#D8CFC0] text-[#1F2D3A] font-bold focus:outline-none focus:border-[#248F5F]"
              />
              <button
                type="submit"
                className="btn-tactile shrink-0 px-5 py-2.5 rounded-xl bg-[#248F5F] text-white font-bold cursor-pointer"
              >
                解锁
              </button>
            </div>
            {error && <p role="alert" className="text-sm text-[#C94440] font-medium">答案不对哦，请再算一次。</p>}
          </form>
        )}
      </div>
    </div>
  );
};
