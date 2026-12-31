import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { assetUrl } from '../utils/asset';

// A normal reload can still be served by the old worker while an update waits.
// Only switch versions on an explicit retry, after the new shell is installed.
async function activateUpdate() {
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return;
  if (!registration.waiting && !registration.installing) await registration.update();
  const worker = registration.waiting || registration.installing;
  if (!worker) return;
  await new Promise<void>(resolve=>{
    function finish() {
      clearTimeout(timer);
      worker!.removeEventListener('statechange', check);
      resolve();
    }
    function check() {
      if (worker!.state === 'installed') worker!.postMessage('activate-update');
      if (worker!.state === 'activated' || worker!.state === 'redundant') finish();
    }
    const timer = setTimeout(finish, 10000);
    worker.addEventListener('statechange', check);
    check();
  });
}

export function CourseRecovery({destination}: {destination:string}) {
  const {activeTab,setActiveTab} = useApp();
  const [online,setOnline] = useState(navigator.onLine);
  const [busy,setBusy] = useState(false);
  const mounted = useRef(false);
  useEffect(()=>{
    mounted.current = true;
    const sync = ()=>setOnline(navigator.onLine);
    window.addEventListener('online',sync);
    window.addEventListener('offline',sync);
    return ()=>{
      mounted.current = false;
      window.removeEventListener('online',sync);
      window.removeEventListener('offline',sync);
    };
  },[]);

  async function retry() {
    setBusy(true);
    try { await activateUpdate(); } catch { /* A plain reload can still recover a transient failure. */ }
    if (!mounted.current) return;
    if (!navigator.onLine) return setBusy(false);
    try {
      if (activeTab !== 'practice') sessionStorage.setItem('island:retry',activeTab);
    } catch { /* Storage may be disabled. */ }
    location.reload();
  }

  return <section className="practice-world text-center">
    <div className="practice-panel max-w-md mx-auto">
      <img className="finish-bunny" src={assetUrl('/images/mascot-bunny.webp')} alt=""/>
      <h2 role="alert" className="font-bold text-xl">{destination}暂时打不开</h2>
      <p className="my-4">{online ? '页面可能已更新，重新加载后再试一次。' :
        '现在没有网络。可以先回首页做每日练习，联网后再来。'}</p>
      <button className="practice-action" disabled={busy || !online} onClick={retry}>
        <RefreshCw size={18}/>{busy ? '正在检查更新…' : '重新加载'}
      </button>
      {activeTab!=='home' && <button className="mt-3 p-3 font-bold" onClick={()=>setActiveTab('home')}>返回奇幻岛</button>}
    </div>
  </section>;
}
