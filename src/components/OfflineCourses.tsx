import { useEffect, useRef, useState } from 'react';

interface Status {
  done: number;
  total: number;
  bytes: number;
  busy: boolean;
  error: boolean;
}

export function OfflineCourses() {
  const [status, setStatus] = useState<Status>();
  const port = useRef<MessagePort | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  async function request(action: string) {
    const registration = await navigator.serviceWorker.ready;
    if (!registration.active) return;
    port.current?.postMessage('disconnect');
    port.current?.close();
    const channel = new MessageChannel();
    port.current = channel.port1;
    channel.port1.onmessage = event => setStatus(event.data);
    registration.active.postMessage(action, [channel.port2]);
  }
  const available = import.meta.env.PROD && 'serviceWorker' in navigator;
  useEffect(() => {
    if (!available) return;
    void request('connect');
    const timeout = window.setTimeout(() => setUnavailable(true), 15000);
    return () => {
      window.clearTimeout(timeout);
      port.current?.postMessage('disconnect');
      port.current?.close();
    };
  }, [available]);

  const ready = status && !status.error && status.done === status.total;
  return (
    <section tabIndex={-1} id="offline-lessons" className="rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] bg-white space-y-3">
      <h2 className="text-xl font-extrabold">离线课程</h2>
      <p className="text-sm text-[#526475]">建议在 Wi-Fi 下下载内置课程、笔顺、3D 场景和音频。AI 故事和部分语音识别仍需联网。版本更新或清理浏览器缓存后请重新检查。</p>
      <p role="status" className="font-bold">
        {!available ? '请使用 HTTPS 或 localhost 打开生产版。' : !status ? (unavailable ? '离线缓存尚未就绪，请检查网络和存储权限后刷新。' : '正在检查离线启动缓存…') :
          status.error ? '缓存失败，请检查网络及剩余空间后重试。' :
          ready ? '内置课程已可离线使用' : status.busy ? '正在下载，请保持页面打开' : '首页已可离线启动'}
      </p>
      {status && <>
        <progress className="w-full accent-emerald-700" value={status.done} max={status.total} />
        <div className="flex items-center gap-3 flex-wrap text-sm">
          <span>{status.done} / {status.total} 项</span>
          {!ready && <button disabled={status.busy} onClick={() => void request('download')}
            className="rounded-full bg-emerald-700 text-white font-bold px-5 py-3 disabled:opacity-50">
            {status.done ? '继续下载' : '下载离线课程'}（约 {Math.ceil(status.bytes / 1e6)} MB）
          </button>}
          {status.done > 0 && <button disabled={status.busy} className="p-2 text-red-800"
            onClick={() => { if (window.confirm('删除离线课程缓存？学习进度将保留。')) void request('remove'); }}>
            删除课程缓存
          </button>}
        </div>
      </>}
    </section>
  );
}
