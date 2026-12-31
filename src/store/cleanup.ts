import type { PersistedState } from '../types';
import { keys, readRaw, replaceRecords } from './storage.ts';

export const categories = {
  drawings: '绘画作品',
  stories: '自创绘本及其阅读记录',
  bricks: '积木作品、草稿和底板设置',
  map: '地图搭建记录和积木库存',
  speaking: '口语记录和本次录音',
};
export type Category = keyof typeof categories;
const extras = {
  bricks: ['creations','draft','board'],
  map: ['builder'],
  speaking: ['speaking'],
} as const;

export function categoryBytes(category: Category, state: PersistedState) {
  if (category === 'drawings' || category === 'stories') {
    const items = category === 'drawings' ? state.artworks : state.aiStories;
    return items.length ? new Blob([JSON.stringify(items)]).size : 0;
  }
  try {
    return extras[category].reduce((sum,id) => sum + new Blob([readRaw(keys[id]) ?? '']).size, 0);
  } catch { return null; }
}

// Write through the rollback-capable backup transaction. Neither a failed
// deletion nor a canceled confirmation may modify the live React state.
export function clearCategory(category: Category, state: PersistedState) {
  if (category === 'drawings' || category === 'stories') {
    const removed = new Set(state.aiStories.map(book => book.id));
    const next = category === 'drawings' ? {...state, artworks:[]} :
      {...state, aiStories:[], completedStories:state.completedStories.filter(id => !removed.has(id))};
    replaceRecords({main:next});
    return next;
  }
  replaceRecords(Object.fromEntries(extras[category].map(id => [id,null])));
  return state;
}
