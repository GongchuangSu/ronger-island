import { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { categories, categoryBytes, clearCategory, type Category } from '../store/cleanup';
import { clearSessionSpeakingRecords } from '../utils/voiceRecorder';
import { hasUnreadable } from '../store/storage';

export function StorageManager({speakingTick}:{speakingTick:number}) {
  const {state,applyRestoredState} = useApp();
  const [message,setMessage] = useState('');
  const [revision,refresh] = useState(0);
  const rows = useMemo(() => (Object.keys(categories) as Category[]).map(id => ({
    id, name:categories[id], bytes:categoryBytes(id,state),
  })),[state,revision,speakingTick]);

  function clear(id:Category) {
    if (!window.confirm('确定清除「'+categories[id]+'」吗？无法撤销，建议先导出备份。')) return;
    try {
      const next = clearCategory(id,state);
      if (id === 'speaking') clearSessionSpeakingRecords();
      if (next !== state) applyRestoredState(next,true);
      refresh(n=>n+1);
      setMessage('已清除'+categories[id]+'。');
    } catch {
      setMessage('清除失败，请检查存储权限和可用空间。');
    }
  }

  return <details className="rounded-3xl border border-[#E6DFD1] bg-white p-5">
    <summary className="cursor-pointer font-bold text-lg">按类别管理本机记录</summary>
    <p className="my-3 text-sm">显示各类数据的估算大小，不含内存中的录音和离线课程。清理前可在上方导出进度。星星、贴纸和其他课程进度会保留。</p>
    {hasUnreadable() && <p>部分记录无法读取，请先恢复备份。</p>}
    {rows.map(({id,name,bytes})=><div key={id} className="border-t border-stone-100 py-2 flex items-center justify-between gap-2">
      <div>{name}<p className="text-sm text-[#526475]">{bytes === null ? '无法读取' : !bytes ? '无存档' :
        bytes >= 1000000 ? (bytes/1000000).toFixed(2)+' MB' : Math.ceil(bytes/1000)+' KB'}</p></div>
      <button className="p-3 rounded-xl font-bold text-red-800 bg-red-50 disabled:opacity-40 shrink-0"
        aria-label={'清除'+name} disabled={hasUnreadable() || bytes === null || (!bytes && id!=='speaking')}
        onClick={()=>clear(id)}>清除</button>
    </div>)}
    {message && <p role="status" className="pt-3 font-bold">{message}</p>}
  </details>;
}
