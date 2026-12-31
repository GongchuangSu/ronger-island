const baseKeys = {
  main: 'ronger_island_state_v1',
  creations: 'ronger_brick_creations_v1',
  draft: 'ronger_brick_free_autosave_v1',
  board: 'ronger_brick_board_prefs_v1',
  builder: 'ronger_island_builder_v1',
  speaking: 'ronger_speaking_theater_v1',
} as const;

// Keep a document pinned to one profile, including its final pagehide writes.
// Slot 1 retains the original keys so old installs need no migration.
export const slots = [1,2,3,4] as const;
type Slot = typeof slots[number];
const selection = 'ronger_active_profile_v1';
export const profile = ((): Slot => {
  try {
    const n = Number(localStorage.getItem(selection));
    return slots.find(id=>id===n) ?? 1;
  } catch { return 1; }
})();
export function scoped(key:string,id:Slot=profile) {
  return id===1 ? key : key + ':child:' + id;
}
export const keys = Object.fromEntries(Object.entries(baseKeys).map(([id,key])=>[id,scoped(key)])) as Record<keyof typeof baseKeys,string>;

export function profileName(id:Slot):string {
  try {
    const raw = localStorage.getItem(scoped(baseKeys.main,id));
    if (!raw) return '新档案';
    const name = JSON.parse(raw)?.settings?.childName;
    return typeof name==='string' && name.trim() ? name : '小探险家';
  } catch { return '待检查'; }
}

export function switchProfile(id:Slot) {
  if (hasUnsaved()) return '还有记录尚未保存，请先重试保存或导出备份。';
  try {
    localStorage.setItem(selection,String(id));
    window.location.reload();
    return '';
  } catch { return '无法保存档案选择，请检查浏览器存储权限和空间。'; }
}

const unreadable = new Set<string>();
export const hasUnreadable = () => unreadable.size > 0;

// Loading a damaged record must not overwrite it with a default on mount.
export function readRecord<T>(key: string, fallback: T, decode: (value: unknown) => T): T {
  try {
    const raw = readRaw(key);
    return raw === null ? fallback : decode(JSON.parse(raw));
  } catch {
    if (!unreadable.has(key)) {
      unreadable.add(key);
      queueMicrotask(notify);
    }
    return fallback;
  }
}

const unsaved = new Map<string, string | null>();
const listeners = new Set<() => void>();
export const hasUnsaved = () => unsaved.size > 0;
export function subscribeStorage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function notify() { listeners.forEach(listener => listener()); }

export function readRaw(key: string) {
  return unsaved.has(key) ? unsaved.get(key)! : localStorage.getItem(key);
}

function writeRaw(key: string, raw: string | null) {
  if (raw === null) localStorage.removeItem(key);
  else localStorage.setItem(key, raw);
}

// Keep failed autosaves available for export and retry until the page closes.
export function persist(key: string, data: unknown, retain = true) {
  if (unreadable.has(key)) return false;
  const raw = data === null ? null : JSON.stringify(data);
  try {
    writeRaw(key, raw);
    if (unsaved.delete(key)) notify();
    return true;
  } catch {
    if (retain) {
      unsaved.set(key, raw);
      notify();
    }
    return false;
  }
}

export function retryStorage() {
  for (const [key, raw] of unsaved) {
    try { writeRaw(key, raw); unsaved.delete(key); } catch { /* still full */ }
  }
  notify();
}

// Only touch application keys. Shrink first so restoring a similar-size backup
// does not require double the quota. Roll back completed writes on failure.
export function replaceRecords(records: Partial<Record<keyof typeof keys, unknown>>) {
  const changes = (Object.keys(keys) as (keyof typeof keys)[])
    .filter(id => Object.hasOwn(records, id))
    .map(id => {
      const key = keys[id];
      const before = localStorage.getItem(key);
      const after = records[id] === null ? null : JSON.stringify(records[id]);
      return { key, before, after, delta: (after?.length ?? 0) - (before?.length ?? 0) };
    }).sort((a,b) => a.delta - b.delta);
  const done = [];
  try {
    for (const change of changes) {
      writeRaw(change.key, change.after);
      done.push(change);
    }
  } catch {
    for (const { key, before } of done.reverse()) {
      try { writeRaw(key, before); } catch {
        if (!unsaved.has(key)) unsaved.set(key, before);
      }
    }
    notify();
    throw new Error('写入失败，请检查浏览器存储空间并导出当前记录。');
  }
  for (const { key } of changes) {
    unsaved.delete(key);
    unreadable.delete(key);
  }
  notify();
}
