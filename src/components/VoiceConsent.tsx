import { useEffect, useRef } from 'react';

interface Props {
  onCancel: () => void;
  onRecognize?: () => void;
  onLocal?: () => void;
}

export function VoiceConsent({ onCancel, onRecognize, onLocal }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog ref={dialog} onCancel={onCancel} aria-labelledby="voice-title"
      className="m-auto w-[92%] max-w-md rounded-3xl p-6 text-[#1F2D3A] backdrop:bg-black/50">
      <h3 id="voice-title" className="text-xl font-black">请家长选择本次跟读方式</h3>
      <p className="mt-3 text-sm leading-relaxed">
        浏览器语音识别可能把声音发送至浏览器服务商的服务器处理。每次只授权一句。
        {onLocal && '剧场录音和识别文字仅在应用当前页面暂存，可在家长中心清除，刷新也会清除。仅录音时不调用语音识别。'}
      </p>
      <div className="mt-4 grid gap-3 text-sm font-bold">
        <button type="button" className="rounded-full py-3 bg-[#F8F5EE]" onClick={onCancel}>
          {onLocal ? '先玩图卡模式' : '自己跟读'}（不开麦）
        </button>
        {onLocal && (
          <button type="button" className="rounded-full py-3 bg-[#EBF6FF] text-[#1D5B99]" onClick={onLocal}>
            家长同意仅本机录音，回听自评
          </button>
        )}
        {onRecognize && <button type="button" className="rounded-full py-3 bg-[#248F5F] text-white" onClick={onRecognize}>
          家长同意使用浏览器识别（可能联网）
        </button>}
      </div>
    </dialog>
  );
}
