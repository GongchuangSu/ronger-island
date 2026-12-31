import { useEffect, useRef, useState } from 'react';
import { Download, Pause, RefreshCw } from 'lucide-react';

interface Status {
  done: number;
  total: number;
  bytes: number;
  remainingBytes: number;
  busy: boolean;
  error: 'quota' | 'permission' | 'failed' | null;
  paused: boolean;
  pausing: boolean;
  shellReady: boolean;
}

function amount(bytes: number) {
  if (bytes === 0) return '0 MB';
  return bytes < 100000 ? Math.ceil(bytes / 1000)+' KB' : (bytes / 1e6).toFixed(1)+' MB';
}

function describe(s: Status, online: boolean) {
  if (s.pausing) return '正在保存已接收的文件…';
  if (s.busy) return '正在下载，请保持页面打开';
  if (s.error === 'permission') return '缓存失败，请允许本站使用浏览器存储后重试。';
  if (s.error === 'quota') return '缓存失败，设备空间不足。请腾出空间后继续下载。';
  if (!s.shellReady) return s.error ? '缓存失败，启动文件尚未就绪，请联网重试。' : '启动文件不完整，请联网修复后再离线使用。';
  if (s.error) return online ? '缓存失败，请检查网络后重试。已下载的文件会保留。' : '网络已断开，联网后可以继续下载。';
  if (s.done === s.total) return '内置课程已可离线使用';
  if (s.paused) return '下载已暂停，已缓存的文件会保留。';
  return '首页已可离线启动';
}

export function OfflineCourses() {
  const [status, setStatus] = useState<Status>();
  const [online, setOnline] = useState(navigator.onLine);
  const port = useRef<MessagePort | null>(null);
  const sequence = useRef(0);
  const [unavailable, setUnavailable] = useState(false);
  const [waiting,setWaiting] = useState(false);
  const available = import.meta.env.PROD && 'serviceWorker' in navigator;

  function disconnect() {
    port.current?.postMessage('disconnect');
    port.current?.close();
    port.current = null;
  }

  async function request(action: 'connect' | 'pause' | 'download' | 'remove') {
    const id = ++sequence.current;
    setWaiting(true);
    try {
      // A service worker can be stopped between clicks, so reconnect for each command.
      const registration = await navigator.serviceWorker.ready;
      if (id !== sequence.current) return;
      if (!registration.active) return setUnavailable(true);
      disconnect();
      const channel = new MessageChannel();
      port.current = channel.port1;
      channel.port1.onmessage = event => {
        if (id !== sequence.current) return;
        setWaiting(false);
        setStatus(event.data);
        setUnavailable(false);
      };
      registration.active.postMessage(action, [channel.port2]);
    } catch {
      if (id === sequence.current) setUnavailable(true);
    }
  }

  useEffect(() => {
    if (!available) return;
    void request('connect');
    function networkChanged() { setOnline(navigator.onLine); }
    window.addEventListener('online',networkChanged);
    window.addEventListener('offline',networkChanged);
    return () => {
      sequence.current++;
      disconnect();
      window.removeEventListener('online',networkChanged);
      window.removeEventListener('offline',networkChanged);
    };
  }, [available]);

  useEffect(()=>{
    if (!available || (!waiting && !status?.busy)) return;
    const timeout = window.setTimeout(()=>setUnavailable(true), 15000);
    return ()=>window.clearTimeout(timeout);
  },[available,status,waiting]);

  const ready = status?.shellReady && !status.error && status.done === status.total;
  const percent = status?.bytes ? Math.floor((status.bytes-status.remainingBytes)*100/status.bytes) : 0;
  const actionClass = 'inline-flex gap-2 items-center rounded-full bg-emerald-700 text-white font-bold px-5 py-3 disabled:opacity-60';
  return (
    <section tabIndex={-1} id="offline-lessons" className="rounded-[2rem] p-6 sm:p-7 border border-[#E6DFD1] bg-white space-y-3">
      <h2 className="text-xl font-extrabold">离线课程</h2>
      <p className="text-sm text-[#526475]">建议在 Wi-Fi 下下载内置课程、笔顺、3D 场景和音频。AI 故事和部分语音识别仍需联网。版本更新或清理浏览器缓存后请重新检查。</p>
      <div className="rounded-2xl bg-[#edf8f3] p-4 space-y-3">
        <p role="status" className="font-bold">
          {!available ? '请使用 HTTPS 或 localhost 打开生产版。' : unavailable ? '离线缓存响应超时，请检查网络和存储权限后刷新。' :
            status ? describe(status,online) : '正在检查离线启动缓存…'}
        </p>
        {status && <>
          {status.shellReady && !ready && <p className="text-sm">断网时仍可打开首页，完成每日练习和复测。</p>}
          <div className="flex justify-between gap-2 flex-wrap text-sm text-[#195642] tabular-nums">
            <span>{status.done} / {status.total} 项</span>
            <strong>已缓存 {percent}%</strong>
          </div>
          <progress aria-label="离线课程已缓存字节" aria-valuetext={percent+'%'}
            className="block h-2.5 w-full appearance-none overflow-hidden rounded-full bg-[#cce4db] [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-[#197557] [&::-moz-progress-bar]:bg-[#197557]"
            value={status.bytes-status.remainingBytes} max={status.bytes} />
          <p className="flex flex-wrap justify-between gap-1 text-sm tabular-nums">
            <span>课程包 {amount(status.bytes)}</span>
            {status.remainingBytes>0 && <span>剩余 {amount(status.remainingBytes)}</span>}
          </p>
          {!online && !ready && !status.error && <p className="text-sm">当前离线，联网后可手动下载。</p>}
        </>}
      </div>
      <div className="flex items-center gap-2 flex-wrap text-sm">
        {status?.busy ? <button disabled={status.pausing || waiting} className={actionClass} onClick={()=>void request('pause')}>
          <Pause size={16}/>暂停下载
        </button> : status && !ready && <button disabled={!online || waiting} onClick={()=>void request('download')} className={actionClass}>
          <Download size={16}/>{!status.shellReady ? '修复并下载' : status.done || status.paused ? '继续下载' : '下载离线课程'}
        </button>}
        {available && (!status?.busy || unavailable) && <button className="inline-flex gap-2 items-center p-3 text-emerald-900 font-bold"
          onClick={()=>void request('connect')}><RefreshCw size={16}/>重新检查</button>}
        {status && status.done > 0 && <button disabled={status.busy || waiting} className="p-3 text-red-800"
          onClick={() => { if (window.confirm('删除离线课程缓存？学习进度将保留。')) void request('remove'); }}>
          删除课程缓存
        </button>}
      </div>
    </section>
  );
}
