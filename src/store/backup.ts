import { validStory } from '../utils/storyValidation.ts';
import { validLog } from '../utils/learning.ts';
import { cardSubjects } from '../data/courseIndex.ts';
import { keys, readRaw, readRecord, replaceRecords } from './storage.ts';
import { DEFAULT_STATE, emptyDailyQuest, todayKey } from './defaults.ts';
import type { PersistedState, StoryBook } from '../types';
import type { BrickPiece, SavedBrickCreation } from '../data/brickBlueprintsData';
import type { PlacedBlock } from '../data/islandQuestsData';
import type { SpeakingStepCompletion } from '../utils/voiceRecorder';

export const maxBackupBytes = 16 * 1024 * 1024;
const extras = ['creations', 'draft', 'board', 'builder', 'speaking'] as const;
type Extras = Partial<Record<typeof extras[number], unknown>>;

function check(value: unknown): asserts value {
  if (!value) throw new Error('备份格式不完整或数据异常，未更改学习记录。');
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
const str = (v: unknown) => typeof v === 'string';
const strings = (v: unknown) => Array.isArray(v) && v.every(str);
const localCover = (v: string) => /^\/images\/story-[a-z-]+\.jpg$/.test(v);
const picture = (v: string) => str(v) && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v);
const size = (v: number) => [12,16,20].includes(v);
const theme = (v: string) => ['meadow','beach','space'].includes(v);
const coords = (v: PlacedBlock | BrickPiece) => v && str(v.id) && [v.x,v.y,v.z].every(Number.isFinite);
function pieces(v: BrickPiece[]) {
  return Array.isArray(v) && v.length <= 300 && v.every(b => coords(b) &&
    [b.x,b.z].every(n => Number.isInteger(n) && n >= -9 && n <= 10) && count(b.y) &&
    ['1x1','2x1','2x2','3x1','slope','arch','cylinder','cone'].includes(b.shape) &&
    [0,90,180,270].includes(b.rot) && /^#[\da-f]{6}$/i.test(b.color));
}
function creation(c: SavedBrickCreation) {
  return c && str(c.id) && str(c.name) && str(c.emoji) && count(c.createdAt) && pieces(c.bricks) &&
    (c.thumbnail === undefined || picture(c.thumbnail)) &&
    (c.boardSize === undefined || size(c.boardSize)) && (c.boardTheme === undefined || theme(c.boardTheme));
}
function legacyStory(b: StoryBook) {
  if (!b || ![b.id,b.title,b.subtitle,b.coverImage].every(str) || !localCover(b.coverImage) || !strings(b.targetChars) ||
      !Array.isArray(b.pages) || !b.pages.length || b.pages.length > 100 || !Array.isArray(b.quiz)) return false;
  const ids = new Set(b.pages.map(p => p?.id));
  return ids.size === b.pages.length && b.pages.every(p => p && str(p.id) && str(p.text) && str(p.illustration) && localCover(p.illustration) &&
    (p.nextPageId === undefined || ids.has(p.nextPageId)) &&
    (p.choices === undefined || (Array.isArray(p.choices) && p.choices.every(c =>
      c && str(c.label) && str(c.emoji) && str(c.feedback) && ids.has(c.nextPageId))))) &&
    b.quiz.every(q => q && str(q.question) && str(q.encouragement) && Array.isArray(q.options) &&
      q.options.every(o => o && str(o.label) && str(o.emoji) && typeof o.isCorrect === 'boolean') &&
      q.options.filter(o => o.isCorrect).length === 1);
}
function validateExtras(data: Extras) {
  const { creations, draft, board, builder, speaking } = data;
  for (const key of extras) check(Object.hasOwn(data,key));
  if (creations !== null) check(Array.isArray(creations) && creations.length <= 16 && creations.every(creation));
  if (draft !== null) check(Array.isArray(draft) && pieces(draft));
  if (board !== null) check(object(board) && size(board.size as number) && theme(board.theme as string));
  if (builder !== null) check(object(builder) && count(builder.stock) && Array.isArray(builder.blocks) &&
    builder.blocks.length <= 120 && builder.blocks.every((b: PlacedBlock) => coords(b) &&
      ['wood','brick','stone','leaf','flower','sunflower','lantern','rainbow'].includes(b.type)));
  if (speaking !== null) check(object(speaking) && Object.values(speaking).every(list =>
    Array.isArray(list) && list.length <= 3 && list.every((step: SpeakingStepCompletion) => step &&
      ['voice','picture','self'].includes(step.method) && str(step.at) && Number.isFinite(Date.parse(step.at)) &&
      Object.keys(step).every(k => k === 'method' || k === 'at'))));
}

interface ExtraTypes {
  board: { size: 12 | 16 | 20; theme: 'meadow' | 'beach' | 'space' };
  draft: BrickPiece[];
  creations: SavedBrickCreation[];
  builder: { blocks: PlacedBlock[]; stock: number };
  speaking: Record<string, SpeakingStepCompletion[]>;
}

export function loadExtra<K extends keyof ExtraTypes>(id: K, fallback: ExtraTypes[K]): ExtraTypes[K] {
  return readRecord(keys[id], fallback, value => {
    check(value !== null);
    validateExtras({ board: null, draft: null, creations: null, builder: null, speaking: null, [id]: value });
    return value as ExtraTypes[K];
  });
}

export function normalizeMath(state: PersistedState) {
  state.solvedMathIds = [...new Set(state.solvedMathIds.filter(id => cardSubjects.has('math:' + id)))];
}

export function validateMain(s: PersistedState) {
  check(count(s.stars) && count(s.completedSudoku));
  check([s.completedStories,s.learnedPhonics,s.learnedEnglishWords,s.solvedMathIds,s.completedLifeTaskDates,
    s.learnedEncyclopediaIds,s.completedBlueprints,s.unlockedStickers].every(strings));
  check(s.learning === undefined || validLog(s.learning));
  check(object(s.hanziProgress) && Object.entries(s.hanziProgress).every(([char,h]) => h && h.char === char &&
    typeof h.mastered === 'boolean' && count(h.stars) && count(h.practiceCount) && count(h.lastPracticedAt) &&
    (h.reviewMissed === undefined || typeof h.reviewMissed === 'boolean') &&
    count(h.nextReviewAt) && (h.reviewStage === undefined || [0,1,2,3].includes(h.reviewStage))));
  check(object(s.dailyMinutes) && Object.values(s.dailyMinutes).every(count));
  check(object(s.bestSchulteSec) && Object.values(s.bestSchulteSec).every(n => Number.isFinite(n) && n >= 0));
  check(Array.isArray(s.artworks) && s.artworks.length <= 12 && s.artworks.every(a =>
    a && str(a.id) && str(a.sentence) && picture(a.imageDataUrl) && count(a.createdAt)));
  check(Array.isArray(s.aiStories) && s.aiStories.length <= 12 && s.aiStories.every(legacyStory));
  const { pet, settings, dailyQuest: q } = s;
  check(pet && [pet.level,pet.fedCount,pet.xp].every(count) && strings(pet.ownedAccessories) &&
    [pet.equippedGlasses,pet.equippedHat].every(v => v === null || str(v)));
  check(q && str(q.date) && [q.hanziDone,q.storyOrEnglishDone,q.chestClaimed,q.mathDone].every(v => typeof v === 'boolean'));
  check(q.assisted === undefined || (strings(q.assisted) && q.assisted.length <= cardSubjects.size &&
    q.assisted.every(id => cardSubjects.has(id))));
  check(q.hints === undefined || (strings(q.hints) && q.hints.length <= cardSubjects.size && q.hints.every(id=>cardSubjects.has(id))));
  check(settings && (settings.age === undefined || [5,6,7].includes(settings.age)) &&
    (settings.readPracticeAloud === undefined || typeof settings.readPracticeAloud === 'boolean') &&
    (settings.flatMode === undefined || typeof settings.flatMode === 'boolean') &&
    (settings.restMinutes === undefined || [0,5,10].includes(settings.restMinutes)) &&
    (settings.adaptive === undefined || typeof settings.adaptive === 'boolean') && str(settings.childName) && Number.isFinite(settings.speechRate) &&
    settings.speechRate > 0 && settings.speechRate <= 2 && [0,15,20,30,40].includes(settings.eyeCareMinutes) &&
    (settings.careIntervalVersion === undefined || settings.careIntervalVersion === 2) &&
    [settings.soundEnabled,settings.bgmEnabled,settings.showPinyin].every(v => typeof v === 'boolean'));
}

export function exportBackup(state: PersistedState) {
  const data: Extras = {};
  for (const key of extras) data[key] = JSON.parse(readRaw(keys[key]) ?? 'null');
  const { ai: _private, ...settings } = state.settings;
  const json = JSON.stringify({ version: 2, main: { ...state, settings }, extras: data });
  parseBackup(json);
  return json;
}

export function parseBackup(json: string) {
  check(new Blob([json]).size <= maxBackupBytes);
  const data = JSON.parse(json);
  check(object(data));
  const legacy = !Object.hasOwn(data, 'version');
  if (!legacy && data.version !== 2) throw new Error('不支持此备份版本，请更新应用。');
  const raw = legacy ? data : data.main;
  check(object(raw) && count(raw.stars) && object(raw.hanziProgress) && object(raw.settings) && object(raw.pet));
  if (!legacy) check(Object.keys(DEFAULT_STATE).every(k => Object.hasOwn(raw,k)));
  const main = {
    ...DEFAULT_STATE, ...raw,
    pet: { ...DEFAULT_STATE.pet, ...raw.pet },
    settings: { ...DEFAULT_STATE.settings, ...raw.settings, ai: DEFAULT_STATE.settings.ai },
  } as PersistedState;
  validateMain(main);
  check(main.aiStories.every(validStory));
  normalizeMath(main);
  if (main.dailyQuest.date !== todayKey()) main.dailyQuest = emptyDailyQuest();
  const records: Extras = {};
  if (!legacy) {
    check(object(data.extras));
    validateExtras(data.extras);
    for (const key of extras) records[key] = data.extras[key];
  }
  return { legacy, main, records };
}

export function restoreBackup(plan: ReturnType<typeof parseBackup>) {
  replaceRecords({ main: plan.main, ...plan.records });
}

export function resetRecords() {
  replaceRecords(Object.fromEntries(Object.keys(keys).map(key => [key, null])));
}
