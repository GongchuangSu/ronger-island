import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Compass,
  Footprints,
  Gift,
  Map as MapIcon,
  Moon,
  Plane,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Undo2,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { TabId } from '../types';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { BUILTIN_STORIES } from '../data/storyData';
import { ENGLISH_WORDS } from '../data/englishData';
import { ENCYCLOPEDIA_ENTRIES } from '../data/encyclopediaData';
import { BALANCE_PROBLEMS, LOGIC_PROBLEMS, PATTERN_PROBLEMS } from '../data/mathData';
import {
  BLOCK_PALETTE,
  generateChestChallenge,
  type BlockTypeId,
  type ChestMicroChallenge,
  type PlacedBlock,
} from '../data/islandQuestsData';
import { assetUrl } from '../utils/asset';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakEn, speakZh } from '../utils/speech';
import { InteractiveIslandMap } from './InteractiveIslandMap';

interface LandmarkDef {
  id: TabId;
  name: string;
  shortName: string;
  emoji: string;
  pos: [number, number, number];
  labelHeight: number;
  cameraOffset: [number, number, number];
  accent: string;
  bg: string;
  desc: string;
  speech: string;
  progressText: string;
  isQuestTarget: boolean;
}

interface IslandMap3DProps {
  onEnterIsland: (tab: TabId) => void;
}

const ISLAND_RADIUS = 12.2;
const WALK_RADIUS = 11.2;
const BLOCK_GRID = 0.8;
const BUILDER_STORAGE_KEY = 'ronger_island_builder_v1';

const CHEST_COORDS: [number, number][] = [
  [-2.6, 3.2],   // Right near start so kids discover it immediately!
  [2.8, 3.0],
  [-5.6, -1.8],
  [5.8, -1.5],
  [-2.4, -5.8],
  [2.6, -5.6],
];

function loadBuilderData(): { blocks: PlacedBlock[]; stock: number } {
  try {
    const raw = localStorage.getItem(BUILDER_STORAGE_KEY);
    if (!raw) return { blocks: [], stock: 6 };
    const parsed = JSON.parse(raw) as { blocks?: PlacedBlock[]; stock?: number };
    const blocks = Array.isArray(parsed.blocks) ? parsed.blocks.slice(0, 80) : [];
    const stock = typeof parsed.stock === 'number' && Number.isFinite(parsed.stock) ? Math.max(0, parsed.stock) : 6;
    return { blocks, stock };
  } catch {
    return { blocks: [], stock: 6 };
  }
}

const STAR_COORDS: [number, number][] = [
  [-2.6, -1.8],
  [2.6, -1.8],
  [-3.8, -0.2], // on the arch bridge!
  [3.6, 0.4],
  [0.0, -4.8],
  [-6.8, 0.2],
  [6.8, 0.2],
  [0.0, 5.4],
  [-4.2, -5.8],
  [4.2, -5.8],
  [-4.4, 5.8],
  [4.4, 5.8],
  [-8.6, 2.2],
  [8.6, -2.0],
  [-1.8, 8.2],
  [1.8, 8.2],
];

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/** Procedural sunlit storybook grass canvas texture (zero network cost) */
function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#78CA69';
  ctx.fillRect(0, 0, 256, 256);

  // Soft sunlit meadow patches
  const patches = [
    ['#8AD673', 42],
    ['#68BA5B', 36],
    ['#98DE7E', 24],
  ] as const;
  for (const [col, count] of patches) {
    ctx.fillStyle = col;
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Tiny grass blades & clover flecks
  ctx.fillStyle = '#53A34A';
  for (let i = 0; i < 160; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/** Procedural warm wood plank texture */
function createWoodTexture(base = '#B97B48', grain = '#9C6234'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = grain;
  ctx.lineWidth = 2;
  for (let y = 16; y < 128; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const IslandMap3D: React.FC<IslandMap3DProps> = ({ onEnterIsland }) => {
  const { state, awardStars, setImmersiveMode } = useApp();
  const [webglOk] = useState<boolean>(() => isWebGLAvailable());
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [walkMode, setWalkMode] = useState(false);
  const [nearbyLandmarkId, setNearbyLandmarkId] = useState<TabId | null>(null);
  const [collectedStarFlags, setCollectedStarFlags] = useState<boolean[]>(() =>
    STAR_COORDS.map(() => false)
  );
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [walkZoom, setWalkZoom] = useState<number>(() => (typeof window !== 'undefined' && window.innerWidth < 520 ? 1.45 : 1.05));
  const [isNight, setIsNight] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [easterEggMsg, setEasterEggMsg] = useState<string | null>(null);

  // WildBlocks-inspired Learning-to-Build State!
  const [buildMode, setBuildMode] = useState(false);
  const [selectedBlockType, setSelectedBlockType] = useState<BlockTypeId>('wood');
  const [placedBlocks, setPlacedBlocks] = useState<PlacedBlock[]>(() => loadBuilderData().blocks);
  const [blockStock, setBlockStock] = useState<number>(() => loadBuilderData().stock);
  const [openedChestFlags, setOpenedChestFlags] = useState<boolean[]>(() => CHEST_COORDS.map(() => false));
  const [activeChestModal, setActiveChestModal] = useState<{
    chestIdx: number;
    challenge: ChestMicroChallenge;
    wrongIdx: number | null;
  } | null>(null);
  const [builderQuestClaimed, setBuilderQuestClaimed] = useState(false);

  const openedChestCount = openedChestFlags.filter(Boolean).length;

  useEffect(() => {
    try {
      localStorage.setItem(BUILDER_STORAGE_KEY, JSON.stringify({ blocks: placedBlocks, stock: blockStock }));
    } catch {
      // ignore quota errors
    }
  }, [placedBlocks, blockStock]);

  const collectedCount = collectedStarFlags.filter(Boolean).length;

  const masteredHanzi = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  const totalStories = BUILTIN_STORIES.length + state.aiStories.length;
  const totalMath = BALANCE_PROBLEMS.length + PATTERN_PROBLEMS.length + LOGIC_PROBLEMS.length;
  const quest = state.dailyQuest;

  const landmarks: LandmarkDef[] = useMemo(
    () => [
      {
        id: 'hanzi',
        name: '趣味汉字岛',
        shortName: '汉字岛',
        emoji: '✏️',
        pos: [-7.2, 0.35, -4.4],
        labelHeight: 2.9,
        cameraOffset: [-11.5, 7.6, 3.8],
        accent: '#E06D14',
        bg: '#FFF4E6',
        desc: '96 个部编高频字象形趣认、魔法泡泡、笔顺描红与组词连连看。',
        speech: '飞到趣味汉字岛啦！红顶竹林亭子里藏着好多会变魔术的汉字宝宝！',
        progressText: `${masteredHanzi}/${HANZI_LIST.length} 字`,
        isQuestTarget: !quest.hanziDone,
      },
      {
        id: 'encyclopedia',
        name: '奇幻百科馆',
        shortName: '百科馆',
        emoji: '🔭',
        pos: [0.0, 0.72, -7.8],
        labelHeight: 3.3,
        cameraOffset: [0.8, 8.2, 2.2],
        accent: '#2B59C3',
        bg: '#EEF4FF',
        desc: '参考中国与世界百科全书，含八大行星、月相滑块、磁铁实验与恐龙大熊猫！',
        speech: '到达高山星空天文台奇幻百科馆！看看头顶旋转的土星，一起探索中国和世界百科吧！',
        progressText: `${(state.learnedEncyclopediaIds || []).length}/${ENCYCLOPEDIA_ENTRIES.length} 词条`,
        isQuestTarget: false,
      },
      {
        id: 'story',
        name: '互动故事屋',
        shortName: '故事屋',
        emoji: '🍄',
        pos: [7.2, 0.35, -4.2],
        labelHeight: 3.0,
        cameraOffset: [11.5, 7.6, 4.0],
        accent: '#248F5F',
        bg: '#ECF9F2',
        desc: '爸爸、宝贝和绒绒主演的有声互动绘本，还能在画板创作自己的故事！',
        speech: '来到大红蘑菇故事屋！冒着暖暖炊烟的小屋里藏着父子主演的绘本哦！',
        progressText: `${state.completedStories.length}/${totalStories} 本`,
        isQuestTarget: !quest.storyOrEnglishDone,
      },
      {
        id: 'math',
        name: '思维数学岛',
        shortName: '数学岛',
        emoji: '🧩',
        pos: [-7.0, 0.35, 4.6],
        labelHeight: 3.1,
        cameraOffset: [-11.5, 7.8, 12.2],
        accent: '#D95D39',
        bg: '#FFF2EE',
        desc: '无限数独、魔法天平、规律火车、鸡兔同笼与专注力舒尔特方格训练营！',
        speech: '来到风车城堡数学岛！看看转个不停的大风车和呜呜跑的小火车吧！',
        progressText: `${state.completedSudoku} 局 · ${state.solvedMathIds.length}/${totalMath}`,
        isQuestTarget: !quest.mathDone,
      },
      {
        id: 'pet',
        name: '萌宠树屋',
        shortName: '萌宠屋',
        emoji: '🐰',
        pos: [0.0, 0.35, 2.0],
        labelHeight: 3.2,
        cameraOffset: [0.4, 7.4, 11.2],
        accent: '#7C4DFF',
        bg: '#F5F1FF',
        desc: '大橡树上小兔子绒绒的树屋，喂胡萝卜、换装扮、看专属探险合影与贴纸册！',
        speech: '回到大橡树萌宠树屋啦！绒绒正在胡萝卜菜园旁边蹦蹦跳跳等你呢！',
        progressText: `Lv.${state.pet.level} · ${state.unlockedStickers.length} 贴纸`,
        isQuestTarget: false,
      },
      {
        id: 'english',
        name: '快乐英语角',
        shortName: '英语角',
        emoji: '🎈',
        pos: [7.2, 0.28, 4.8],
        labelHeight: 3.3,
        cameraOffset: [11.8, 7.8, 12.2],
        accent: '#2B72B8',
        bg: '#EBF6FF',
        desc: '彩虹热气球港口！26 字母自然拼读、76 个生活词、CVC 拼词与翻牌消消乐。',
        speech: '来到灯塔热气球港口英语角！点一点热气球还能触发惊喜彩蛋哦！',
        progressText: `${state.learnedEnglishWords.length}/${ENGLISH_WORDS.length} 词`,
        isQuestTarget: false,
      },
    ],
    [
      masteredHanzi,
      quest.hanziDone,
      quest.mathDone,
      quest.storyOrEnglishDone,
      state.completedStories.length,
      state.completedSudoku,
      state.learnedEncyclopediaIds,
      state.learnedEnglishWords.length,
      state.pet.level,
      state.solvedMathIds.length,
      state.unlockedStickers.length,
      totalMath,
      totalStories,
    ]
  );

  const [selectedId, setSelectedId] = useState<TabId>(() => {
    if (!quest.hanziDone) return 'hanzi';
    if (!quest.mathDone) return 'math';
    if (!quest.storyOrEnglishDone) return 'story';
    return 'encyclopedia';
  });

  const activeLandmark = landmarks.find((l) => l.id === selectedId) || landmarks[0];

  // Refs for Three.js & 60fps direct-DOM projection
  const mountRef = useRef<HTMLDivElement | null>(null);
  const joyElRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const avatarOverlayRef = useRef<HTMLDivElement | null>(null);
  const radarPlayerRef = useRef<HTMLDivElement | null>(null);

  const isNightRef = useRef(isNight);
  const isFlyingRef = useRef(isFlying);
  const walkModeRef = useRef(walkMode);
  const selectedIdRef = useRef(selectedId);
  const nearbyIdRef = useRef<TabId | null>(null);
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const walkTargetRef = useRef<THREE.Vector3 | null>(null);
  const jumpVelRef = useRef(0);
  const playerYOffsetRef = useRef(0);
  const joyCenterRef = useRef<{ x: number; y: number } | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const spawnBurstRef = useRef<((pos: [number, number, number]) => void) | null>(null);
  const setTargetRingRef = useRef<((x: number, z: number) => void) | null>(null);
  const boostWindmillRef = useRef(0);
  const boostBalloonRef = useRef(0);
  const cheerSpinRef = useRef(0);
  const lastEggAtRef = useRef(0);
  const lastScenicRef = useRef<string | null>(null);
  const collectedCountRef = useRef(0);
  const walkZoomRef = useRef(walkZoom);
  const buildModeRef = useRef(buildMode);
  const selectedBlockTypeRef = useRef<BlockTypeId>(selectedBlockType);
  const blockStockRef = useRef(blockStock);
  const placedBlocksRef = useRef<PlacedBlock[]>(placedBlocks);
  const openedChestFlagsRef = useRef<boolean[]>(openedChestFlags);
  const activeChestModalOpenRef = useRef(false);
  const syncBlocksMeshRef = useRef<((blocks: PlacedBlock[]) => void) | null>(null);
  const placeBlockInFrontRef = useRef<(() => void) | null>(null);
  const openChestVisualRef = useRef<((idx: number) => void) | null>(null);

  useEffect(() => {
    buildModeRef.current = buildMode;
  }, [buildMode]);

  useEffect(() => {
    selectedBlockTypeRef.current = selectedBlockType;
  }, [selectedBlockType]);

  useEffect(() => {
    blockStockRef.current = blockStock;
  }, [blockStock]);

  useEffect(() => {
    placedBlocksRef.current = placedBlocks;
    syncBlocksMeshRef.current?.(placedBlocks);
  }, [placedBlocks]);

  useEffect(() => {
    openedChestFlagsRef.current = openedChestFlags;
  }, [openedChestFlags]);

  useEffect(() => {
    activeChestModalOpenRef.current = Boolean(activeChestModal);
  }, [activeChestModal]);

  // WildBlocks Starter Quest Completion Bonus (+8 stars + 8 free blocks!)
  useEffect(() => {
    if (
      !builderQuestClaimed &&
      openedChestCount >= 1 &&
      placedBlocks.length >= 3 &&
      collectedCount >= 3
    ) {
      setBuilderQuestClaimed(true);
      setBlockStock((s) => s + 8);
      playCelebration();
      awardStars(8, '完成「小小岛屿建筑师」全部探险任务！额外奖励 8 星 + 8 块积木！');
      speakZh('太棒啦！你完成了知识寻宝、捡星星和亲手搭积木三大探险任务，获得小小岛屿建筑师大奖励！');
    }
  }, [builderQuestClaimed, openedChestCount, placedBlocks.length, collectedCount, awardStars]);

  const openKnowledgeChest = (chestIdx: number) => {
    if (openedChestFlagsRef.current[chestIdx] || activeChestModalOpenRef.current) return;
    playTap();
    walkTargetRef.current = null;
    const challenge = generateChestChallenge();
    setActiveChestModal({ chestIdx, challenge, wrongIdx: null });
    if (challenge.speechLang === 'en') {
      speakEn(challenge.speech);
    } else {
      speakZh(challenge.speech);
    }
  };

  const handleChestOptionPick = (optIdx: number, isCorrect: boolean) => {
    if (!activeChestModal) return;
    if (isCorrect) {
      const { chestIdx, challenge } = activeChestModal;
      playCelebration();
      setOpenedChestFlags((prev) => prev.map((v, i) => (i === chestIdx ? true : v)));
      openChestVisualRef.current?.(chestIdx);
      setBlockStock((s) => s + challenge.rewardBlocks);
      awardStars(2, `打开${challenge.category}！获得 +${challenge.rewardBlocks} 块建造积木！`);
      speakZh(challenge.successSpeech);
      setActiveChestModal(null);
    } else {
      playTryAgain();
      setActiveChestModal((prev) => (prev ? { ...prev, wrongIdx: optIdx } : null));
      speakZh('差一点点！再仔细想想，点上面的喇叭可以再听一遍哦！');
    }
  };

  const placeVoxelBlockAt = (gx: number, gz: number) => {
    if (blockStockRef.current <= 0) {
      playTryAgain();
      showBannerToast('🧱 积木用完啦！快去找岛上的「🎁 知识宝箱」答题赢积木吧！');
      speakZh('积木用完啦！快去找岛上发光的宝箱，答对一道小题目就能赢取新积木哦！');
      return;
    }
    const existingStack = placedBlocksRef.current.filter(
      (b) => Math.abs(b.x - gx) < 0.05 && Math.abs(b.z - gz) < 0.05
    );
    if (existingStack.length >= 5) {
      playTryAgain();
      showBannerToast('这里已经搭了 5 层高啦，换旁边一块继续搭吧！');
      return;
    }
    const maxY = existingStack.reduce((m, b) => Math.max(m, b.y), -1);
    const nextBlock: PlacedBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: gx,
      y: maxY + 1,
      z: gz,
      type: selectedBlockTypeRef.current,
    };
    playSuccess();
    setBlockStock((s) => Math.max(0, s - 1));
    setPlacedBlocks((prev) => [...prev, nextBlock].slice(-80));
    spawnBurstRef.current?.([gx, 0.5 + nextBlock.y * BLOCK_GRID, gz]);
  };

  const handleUndoBlock = () => {
    if (placedBlocks.length === 0) return;
    playTap();
    setPlacedBlocks((prev) => prev.slice(0, -1));
    setBlockStock((s) => s + 1);
  };

  useEffect(() => {
    walkZoomRef.current = walkZoom;
  }, [walkZoom]);

  const adjustWalkZoom = (delta: number) => {
    playTap();
    setWalkZoom((prev) => {
      const next = Math.max(0.65, Math.min(2.4, Number((prev + delta).toFixed(2))));
      walkZoomRef.current = next;
      return next;
    });
  };

  useEffect(() => {
    isNightRef.current = isNight;
  }, [isNight]);

  useEffect(() => {
    isFlyingRef.current = isFlying;
  }, [isFlying]);

  useEffect(() => {
    walkModeRef.current = walkMode;
    setImmersiveMode(walkMode);
    if (walkMode) {
      document.body.style.overflow = 'hidden';
      document.body.style.touchAction = 'none';
    } else {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      walkTargetRef.current = null;
      joyVecRef.current = { x: 0, y: 0 };
      setJoyKnob({ x: 0, y: 0 });
      setNearbyLandmarkId(null);
      nearbyIdRef.current = null;
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      setImmersiveMode(false);
    };
  }, [walkMode, setImmersiveMode]);

  // Attach native non-passive touch listeners to Virtual Joystick so iOS Safari / WeChat NEVER cancel drags!
  useEffect(() => {
    if (!walkMode || buildMode) return;
    const el = joyElRef.current;
    if (!el) return;

    const onStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const t = e.touches[0];
      if (!t) return;
      beginJoyAtElement(el, t.clientX, t.clientY);
    };
    const onMove = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const t = e.touches[0];
      if (!t) return;
      updateJoyFromPoint(t.clientX, t.clientY);
    };
    const onEnd = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      endJoy();
    };

    el.addEventListener('touchstart', onStart, { passive: false });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: false });
    el.addEventListener('touchcancel', onEnd, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [walkMode, buildMode]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  // Keyboard controls (WASD / Arrows / Space) for desktop walk-around
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!walkModeRef.current) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        walkTargetRef.current = null;
        if (k === ' ' && playerYOffsetRef.current <= 0.01) {
          jumpVelRef.current = 4.8;
          playTap();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const showBannerToast = (msg: string) => {
    setEasterEggMsg(msg);
    window.setTimeout(() => {
      setEasterEggMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const triggerEasterEgg = (msg: string, withStar = true) => {
    const now = Date.now();
    playSuccess();
    showBannerToast(msg);
    if (withStar && now - lastEggAtRef.current > 8000) {
      lastEggAtRef.current = now;
      awardStars(1, msg);
    }
  };

  const focusLandmark = (lm: LandmarkDef, speak = true) => {
    setSelectedId(lm.id);
    setIsFlying(false);
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...lm.cameraOffset),
      target: new THREE.Vector3(lm.pos[0] * 0.65, 0.7, lm.pos[2] * 0.65),
    };
    spawnBurstRef.current?.(lm.pos);
    if (speak) {
      speakZh(lm.speech);
    }
  };

  const walkToLandmark = (lm: LandmarkDef) => {
    playTap();
    // Walk right up to the front edge of that landmark
    const tx = lm.pos[0] * 0.88;
    const tz = Math.min(WALK_RADIUS - 0.5, lm.pos[2] + 1.35);
    walkTargetRef.current = new THREE.Vector3(tx, 0.35, tz);
    setTargetRingRef.current?.(tx, tz);
    showBannerToast(`🧭 正在跑向「${lm.shortName}」...`);
  };

  const resetCamera = () => {
    playTap();
    setIsFlying(false);
    const isNarrow = (mountRef.current?.clientWidth || 600) < 520;
    cameraGoalRef.current = {
      pos: isNarrow ? new THREE.Vector3(0, 17.5, 23.5) : new THREE.Vector3(0, 15.2, 20.5),
      target: new THREE.Vector3(0, 0.3, 0.2),
    };
  };

  const enterWalkMode = () => {
    playCelebration();
    setIsFlying(false);
    cameraGoalRef.current = null;
    setWalkMode(true);
    speakZh('欢迎来到超大 3D 奇幻岛！用左下角摇杆或直接点草地，去看看摩天轮、露营篝火、恐龙花园和跳跃海豚吧！');
  };

  const exitWalkMode = () => {
    playTap();
    setWalkMode(false);
    const isNarrow = (mountRef.current?.clientWidth || 600) < 520;
    cameraGoalRef.current = {
      pos: isNarrow ? new THREE.Vector3(0, 17.5, 23.5) : new THREE.Vector3(0, 15.2, 20.5),
      target: new THREE.Vector3(0, 0.3, 0.2),
    };
  };

  const triggerJumpAndCheer = () => {
    if (playerYOffsetRef.current <= 0.01) {
      jumpVelRef.current = 5.2;
    }
    cheerSpinRef.current = 1.0;
    playCelebration();
  };

  // Unified clientX/Y joystick updater (works on iOS Safari, WeChat, Android & Desktop!)
  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    if (!joyCenterRef.current) return;
    const dx = clientX - joyCenterRef.current.x;
    const dy = clientY - joyCenterRef.current.y;
    const maxR = 40;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 3 ? (Math.cos(angle) * clamped) / maxR : 0;
    const ny = dist > 3 ? (Math.sin(angle) * clamped) / maxR : 0;
    joyVecRef.current = { x: nx, y: ny };
    setJoyKnob({ x: nx * maxR, y: ny * maxR });
  };

  const beginJoyAtElement = (el: HTMLElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    joyCenterRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    walkTargetRef.current = null;
    updateJoyFromPoint(clientX, clientY);
  };

  const endJoy = () => {
    joyCenterRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Handled natively by TouchEvents for iOS/WeChat reliability
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    beginJoyAtElement(e.currentTarget, e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !joyCenterRef.current) return;
    e.stopPropagation();
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    e.stopPropagation();
    endJoy();
  };

  // --- Three.js Scene Lifecycle ---
  useEffect(() => {
    if (!webglOk || viewMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 300;

    const scene = new THREE.Scene();
    const daySky = new THREE.Color('#C5E8FF');
    const nightSky = new THREE.Color('#0C1631');
    scene.background = daySky.clone();
    scene.fog = new THREE.FogExp2('#C5E8FF', 0.016);

    const isNarrow = width < 520;
    const initAspect = width / height;
    const camera = new THREE.PerspectiveCamera(initAspect < 0.85 ? 58 : 44, initAspect, 0.1, 180);
    if (isNarrow) {
      camera.position.set(0, 17.5, 23.5);
    } else {
      camera.position.set(0, 15.2, 20.5);
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 8.0;
    controls.maxDistance = 38;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.target.set(0, 0.3, 0.2);

    const onControlStart = () => {
      cameraGoalRef.current = null;
      setIsFlying(false);
    };
    controls.addEventListener('start', onControlStart);

    // --- Lights ---
    const hemiLight = new THREE.HemisphereLight('#FFFDF7', '#5CA85E', 1.0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF4D4', 1.6);
    sunLight.position.set(14, 22, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 60;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.001;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#8CC8FF', 0.5);
    rimLight.position.set(-8, 6, -9);
    scene.add(rimLight);

    // Procedural textures
    const grassTex = createGrassTexture();
    const woodTex = createWoodTexture();

    const mat = (color: string, roughness = 0.78, metalness = 0.05) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });

    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });

    const glowMat = (color: string, emissive: string, intensity = 0.9) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: intensity,
        roughness: 0.38,
      });

    // --- Ocean Surface ---
    const oceanGeo = new THREE.PlaneGeometry(96, 96, 30, 30);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanPos = oceanGeo.attributes.position;
    const oceanBaseY = new Float32Array(oceanPos.count);
    for (let i = 0; i < oceanPos.count; i++) {
      oceanBaseY[i] = oceanPos.getY(i);
    }
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#4EC0DF',
      roughness: 0.25,
      metalness: 0.12,
      transparent: true,
      opacity: 0.92,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.y = -1.35;
    ocean.receiveShadow = true;
    scene.add(ocean);

    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(ISLAND_RADIUS - 0.1, ISLAND_RADIUS + 0.8, 64),
      new THREE.MeshBasicMaterial({
        color: '#E8FAFF',
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
      })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = -1.27;
    scene.add(foamRing);

    // --- Rainbow Arch (Day Mode) & Golden Crescent Moon (Night Mode) ---
    const rainbowGroup = new THREE.Group();
    rainbowGroup.position.set(0, 0.4, -14.5);
    const rbColors = ['#F87171', '#FB923C', '#FACC15', '#4ADE80', '#60A5FA', '#A78BFA'];
    const rbMats: THREE.MeshBasicMaterial[] = [];
    rbColors.forEach((col, i) => {
      const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42 });
      rbMats.push(m);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(11.5 - i * 0.28, 0.12, 8, 48, Math.PI), m);
      rainbowGroup.add(arc);
    });
    scene.add(rainbowGroup);

    const moonMat = new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0 });
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 20), moonMat);
    moonMesh.position.set(13, 13.5, -18);
    scene.add(moonMesh);

    // --- Grand Expanded Floating Island Base (Radius = 12.2!) ---
    const islandGroup = new THREE.Group();
    scene.add(islandGroup);

    const cliff = new THREE.Mesh(
      new THREE.CylinderGeometry(ISLAND_RADIUS, 6.2, 2.5, 24),
      mat('#C58D62', 0.92)
    );
    cliff.position.y = -1.1;
    cliff.receiveShadow = true;
    cliff.castShadow = true;
    islandGroup.add(cliff);

    const rockTip = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.2, 18), mat('#A8744E', 0.95));
    rockTip.rotation.x = Math.PI;
    rockTip.position.y = -3.45;
    islandGroup.add(rockTip);

    // Textured lush grass plateau!
    const grassTopMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.88 });
    const grassTop = new THREE.Mesh(
      new THREE.CylinderGeometry(ISLAND_RADIUS + 0.2, ISLAND_RADIUS, 0.56, 48),
      grassTopMat
    );
    grassTop.position.y = 0.08;
    grassTop.receiveShadow = true;
    islandGroup.add(grassTop);

    const northHill = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.6, 0.65, 24), grassTopMat);
    northHill.position.set(0, 0.4, -7.8);
    northHill.receiveShadow = true;
    islandGroup.add(northHill);

    // East English Harbor sandy cove + South Sunny Dolphin Beach!
    const beach = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.34, 24), mat('#F6DF9F', 0.9));
    beach.position.set(7.4, 0.16, 4.9);
    beach.receiveShadow = true;
    islandGroup.add(beach);

    const southBeach = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.32, 24), mat('#F7E2A5', 0.9));
    southBeach.position.set(0, 0.15, 9.3);
    southBeach.receiveShadow = true;
    islandGroup.add(southBeach);

    // Wooden harbor pier extending into the water
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.82), woodMat);
    pier.position.set(9.8, -0.32, 6.2);
    pier.rotation.y = -0.45;
    pier.castShadow = true;
    islandGroup.add(pier);

    // Golden cobblestone path network connecting all 12 zones!
    const stoneMat = mat('#F0D59B', 0.88);
    const pathPoints: [number, number][] = [];
    // Ring road + radial spokes
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pathPoints.push([Math.cos(a) * 5.2, Math.sin(a) * 5.2]);
    }
    for (let d = -6.5; d <= 8.0; d += 1.05) {
      if (Math.abs(d - 2.0) > 0.9 && Math.abs(d + 2.0) > 1.1) pathPoints.push([0, d]);
    }
    for (let d = -8.0; d <= 8.0; d += 1.1) {
      if (Math.abs(d) > 1.2 && Math.abs(d + 3.8) > 1.4) pathPoints.push([d, 0]);
    }
    pathPoints.forEach(([px, pz]) => {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.07, 10), stoneMat);
      stone.position.set(px, 0.36, pz);
      stone.receiveShadow = true;
      islandGroup.add(stone);
    });

    // Wildflowers & decorative shrubs around meadows
    const flowerColors = ['#FFFFFF', '#FDE047', '#FB7185', '#C084FC', '#38BDF8'];
    const flowerCoords: [number, number][] = [
      [-4.6, -0.4], [-4.3, 1.1], [-2.1, -3.4], [-1.4, 3.8], [-2.9, 3.6],
      [1.8, -3.5], [2.2, 3.7], [4.7, -0.3], [4.6, -2.5], [-4.4, -2.7],
      [-0.8, 0.6], [0.9, -0.6], [-2.5, -0.3], [2.6, 0.7],
    ];
    flowerCoords.forEach(([fx, fz], i) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 5), mat('#2E8B57'));
      stem.position.set(fx, 0.42, fz);
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        mat(flowerColors[i % flowerColors.length], 0.6)
      );
      petal.position.set(fx, 0.51, fz);
      islandGroup.add(stem, petal);
    });

    // Stylized rim pine/berry trees framing the outer edge (never blocking camera!)
    [
      [-4.8, -0.8, 0.85],
      [4.9, -0.7, 0.9],
      [-2.1, -4.3, 0.8],
      [2.2, -4.2, 0.85],
    ].forEach(([tx, tz, sc]) => {
      const tg = new THREE.Group();
      tg.position.set(tx, 0.35, tz);
      tg.scale.setScalar(sc);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.55, 8), woodMat);
      tr.position.y = 0.27;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 9), mat('#3F9D52'));
      c1.position.y = 0.75;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.58, 9), mat('#56B864'));
      c2.position.y = 1.15;
      c2.castShadow = true;
      tg.add(tr, c1, c2);
      islandGroup.add(tg);
    });

    // 3 Fluttering Colorful Butterflies
    const butterflies: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cz: number; phase: number }[] = [];
    const bfConfigs: [number, number, string][] = [
      [-1.5, 0.2, '#F472B6'],
      [1.8, -0.3, '#FACC15'],
      [-0.6, 3.2, '#38BDF8'],
    ];
    bfConfigs.forEach(([cx, cz, col], idx) => {
      const bg = new THREE.Group();
      const wm = mat(col, 0.5);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.1), wm);
      wingL.position.x = -0.07;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.1), wm);
      wingR.position.x = 0.07;
      bg.add(wingL, wingR);
      bg.position.set(cx, 1.0, cz);
      islandGroup.add(bg);
      butterflies.push({ group: bg, wingL, wingR, cx, cz, phase: idx * 2.1 });
    });

    const interactiveTargets: THREE.Object3D[] = [];
    const registerClickable = (obj: THREE.Object3D, tag: string) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.clickTag = tag;
          interactiveTargets.push(child);
        }
      });
    };

    const glowingWindows: THREE.MeshStandardMaterial[] = [];

    // =========================================================================
    // LANDMARK 1: 趣味汉字岛（竹林红亭 + 巨型毛笔）
    // =========================================================================
    const hanziGroup = new THREE.Group();
    hanziGroup.position.set(-7.2, 0.35, -4.4);
    islandGroup.add(hanziGroup);

    const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 0.22, 8), mat('#D8D0C0'));
    pavBase.position.y = 0.11;
    pavBase.castShadow = true;
    pavBase.receiveShadow = true;
    hanziGroup.add(pavBase);

    const pillarMat = mat('#A54A2A');
    [
      [-0.55, -0.55],
      [0.55, -0.55],
      [-0.55, 0.55],
      [0.55, 0.55],
    ].forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.95, 8), pillarMat);
      p.position.set(x, 0.68, z);
      p.castShadow = true;
      hanziGroup.add(p);
    });

    const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.72, 8), mat('#D95D39'));
    pavRoof.position.y = 1.48;
    pavRoof.castShadow = true;
    hanziGroup.add(pavRoof);

    const pavTopKnob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), mat('#F5B041', 0.3, 0.5));
    pavTopKnob.position.y = 1.9;
    hanziGroup.add(pavTopKnob);

    const brushGroup = new THREE.Group();
    brushGroup.position.set(1.05, 1.1, -0.45);
    brushGroup.rotation.z = -0.25;
    const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 1.35, 10), woodMat);
    const brushTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 10), mat('#1F2D3A'));
    brushTip.position.y = 0.85;
    brushGroup.add(brushHandle, brushTip);
    hanziGroup.add(brushGroup);

    const bambooMat = mat('#3B9D5A');
    [
      [-1.15, -0.4, 1.6],
      [-0.95, -0.85, 1.9],
      [-1.3, 0.2, 1.4],
    ].forEach(([bx, bz, bh]) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, bh, 8), bambooMat);
      stalk.position.set(bx, bh / 2, bz);
      stalk.castShadow = true;
      hanziGroup.add(stalk);
    });
    registerClickable(hanziGroup, 'landmark:hanzi');

    // =========================================================================
    // LANDMARK 2: 奇幻百科馆（星空天文台 + 旋转土星）
    // =========================================================================
    const encyGroup = new THREE.Group();
    encyGroup.position.set(0.0, 0.72, -7.8);
    islandGroup.add(encyGroup);

    const obsBody = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, 1.0, 20), mat('#FFF5E4'));
    obsBody.position.y = 0.5;
    obsBody.castShadow = true;
    obsBody.receiveShadow = true;
    encyGroup.add(obsBody);

    const obsBand = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.16, 20), mat('#D96B52'));
    obsBand.position.y = 0.96;
    encyGroup.add(obsBand);

    const obsDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      mat('#F6EFE2', 0.5)
    );
    obsDome.position.y = 1.0;
    obsDome.castShadow = true;
    encyGroup.add(obsDome);

    const telescope = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.15, 12), mat('#EAB308', 0.35, 0.55));
    telescope.position.set(0.45, 1.62, 0.25);
    telescope.rotation.z = -0.68;
    telescope.castShadow = true;
    encyGroup.add(telescope);

    const saturnOrbit = new THREE.Group();
    saturnOrbit.position.y = 2.35;
    const saturnPlanet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), glowMat('#F59E0B', '#D97706', 0.45));
    saturnPlanet.position.x = 0.95;
    const saturnRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.045, 8, 24),
      glowMat('#FDE68A', '#F59E0B', 0.55)
    );
    saturnRing.rotation.x = Math.PI / 2.4;
    saturnPlanet.add(saturnRing);
    saturnOrbit.add(saturnPlanet);
    encyGroup.add(saturnOrbit);
    registerClickable(encyGroup, 'landmark:encyclopedia');

    // =========================================================================
    // LANDMARK 3: 互动故事屋（大红蘑菇屋 + 冒烟烟囱）
    // =========================================================================
    const storyGroup = new THREE.Group();
    storyGroup.position.set(7.2, 0.35, -4.2);
    islandGroup.add(storyGroup);

    const mushStem = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.88, 1.05, 18), mat('#FFF2DC'));
    mushStem.position.y = 0.52;
    mushStem.castShadow = true;
    mushStem.receiveShadow = true;
    storyGroup.add(mushStem);

    const mushCap = new THREE.Mesh(
      new THREE.SphereGeometry(1.32, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      mat('#DF4E38')
    );
    mushCap.position.y = 0.92;
    mushCap.castShadow = true;
    storyGroup.add(mushCap);

    const dotMat = mat('#FFFDF7');
    [
      [0.65, 1.65, 0.65],
      [-0.7, 1.58, 0.58],
      [0.1, 1.98, 0.52],
      [0.85, 1.4, -0.45],
      [-0.55, 1.72, -0.62],
    ].forEach(([dx, dy, dz]) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), dotMat);
      dot.position.set(dx, dy, dz);
      storyGroup.add(dot);
    });

    const storyWinMat = glowMat('#FDE047', '#F59E0B', 0.85);
    glowingWindows.push(storyWinMat);
    const storyWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.1), storyWinMat);
    storyWin.position.set(0.45, 0.55, 0.78);
    storyGroup.add(storyWin);

    const storyDoor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.1), woodMat);
    storyDoor.position.set(-0.18, 0.28, 0.82);
    storyGroup.add(storyDoor);

    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.55, 8), mat('#B5ADA0'));
    chimney.position.set(0.55, 1.95, -0.2);
    storyGroup.add(chimney);

    const smokePuffs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.14 + i * 0.04, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.65 })
      );
      puff.position.set(0.55, 2.35 + i * 0.38, -0.2);
      storyGroup.add(puff);
      smokePuffs.push(puff);
    }
    registerClickable(storyGroup, 'landmark:story');

    // =========================================================================
    // LANDMARK 4: 思维数学岛（风车城堡 + 旋转风车 + 绕圈小火车）
    // =========================================================================
    const mathGroup = new THREE.Group();
    mathGroup.position.set(-7.0, 0.35, 4.6);
    islandGroup.add(mathGroup);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 1.75, 14), mat('#F7EBDA'));
    tower.position.y = 0.88;
    tower.castShadow = true;
    tower.receiveShadow = true;
    mathGroup.add(tower);

    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.72, 14), mat('#D95D39'));
    towerRoof.position.y = 2.08;
    towerRoof.castShadow = true;
    mathGroup.add(towerRoof);

    const windmillHub = new THREE.Group();
    windmillHub.position.set(0, 1.48, 0.76);
    const hubPin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 10), mat('#7A4424'));
    hubPin.rotation.x = Math.PI / 2;
    windmillHub.add(hubPin);

    const bladeMat = mat('#F4C37D');
    for (let i = 0; i < 4; i++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (i * Math.PI) / 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.05), bladeMat);
      blade.position.y = 0.5;
      blade.castShadow = true;
      bladeWrap.add(blade);
      windmillHub.add(bladeWrap);
    }
    mathGroup.add(windmillHub);

    const track = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.05, 6, 32), mat('#8D6E63'));
    track.rotation.x = Math.PI / 2;
    track.position.y = 0.05;
    mathGroup.add(track);

    const trainPivot = new THREE.Group();
    const trainEngine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.45), mat('#2563EB'));
    trainEngine.position.set(1.25, 0.18, 0);
    trainEngine.castShadow = true;
    const trainCar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.36), mat('#F59E0B'));
    trainCar.position.set(1.18, 0.16, -0.46);
    trainCar.rotation.y = 0.32;
    trainCar.castShadow = true;
    trainPivot.add(trainEngine, trainCar);
    mathGroup.add(trainPivot);

    registerClickable(mathGroup, 'landmark:math');
    registerClickable(windmillHub, 'egg:windmill');

    // =========================================================================
    // LANDMARK 5: 萌宠树屋（大橡树 + 木质树屋 + 蹦跳绒绒 + 胡萝卜菜园）
    // =========================================================================
    const petGroup = new THREE.Group();
    petGroup.position.set(0.0, 0.35, 1.8);
    islandGroup.add(petGroup);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.54, 1.55, 12), woodMat);
    trunk.position.y = 0.78;
    trunk.castShadow = true;
    petGroup.add(trunk);

    const foliageMat = mat('#4FA853');
    [
      [0, 2.05, 0, 1.15],
      [-0.75, 1.75, 0.3, 0.78],
      [0.78, 1.78, -0.2, 0.82],
      [0.1, 2.55, -0.25, 0.72],
    ].forEach(([fx, fy, fz, fr]) => {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(fr, 14, 14), foliageMat);
      leaf.position.set(fx, fy, fz);
      leaf.castShadow = true;
      petGroup.add(leaf);
    });

    const treeHouse = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.78), woodMat);
    treeHouse.position.set(0.25, 1.55, 0.58);
    treeHouse.castShadow = true;
    petGroup.add(treeHouse);

    const thRoof = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.45, 4), mat('#A84A2C'));
    thRoof.rotation.y = Math.PI / 4;
    thRoof.position.set(0.25, 2.1, 0.58);
    petGroup.add(thRoof);

    const thWinMat = glowMat('#FEF08A', '#F59E0B', 0.9);
    glowingWindows.push(thWinMat);
    const thWin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.08), thWinMat);
    thWin.position.set(0.25, 1.58, 0.97);
    petGroup.add(thWin);

    const bunnyGroup = new THREE.Group();
    bunnyGroup.position.set(-0.85, 0.22, 0.82);
    const bunnyBody = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), mat('#FFFFFF', 0.6));
    const bunnyHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), mat('#FFFFFF', 0.6));
    bunnyHead.position.y = 0.34;
    const bunnyScarf = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 16), mat('#4BA368'));
    bunnyScarf.rotation.x = Math.PI / 2;
    bunnyScarf.position.y = 0.18;
    const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 8), mat('#FFFFFF'));
    earL.position.set(-0.09, 0.64, 0);
    earL.rotation.z = 0.14;
    const earR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 8), mat('#FFFFFF'));
    earR.position.set(0.09, 0.64, 0);
    earR.rotation.z = -0.14;
    bunnyGroup.add(bunnyBody, bunnyHead, bunnyScarf, earL, earR);
    petGroup.add(bunnyGroup);

    const carrotMat = mat('#F97316');
    const carrotLeafMat = mat('#22C55E');
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), carrotMat);
      c.rotation.x = Math.PI;
      c.position.set(0.75 + i * 0.22, 0.12, 0.95);
      const cl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), carrotLeafMat);
      cl.position.set(0.75 + i * 0.22, 0.25, 0.95);
      petGroup.add(c, cl);
    }
    registerClickable(petGroup, 'landmark:pet');

    // =========================================================================
    // LANDMARK 6: 快乐英语角（红白灯塔 + 旋转灯束 + 热气球 + 小帆船）
    // =========================================================================
    const engGroup = new THREE.Group();
    engGroup.position.set(7.2, 0.28, 4.8);
    islandGroup.add(engGroup);

    [
      [0.32, '#FFFFFF', 0.42, 0.46],
      [0.72, '#DC2626', 0.38, 0.42],
      [1.12, '#FFFFFF', 0.34, 0.38],
      [1.52, '#DC2626', 0.3, 0.34],
    ].forEach(([y, col, rt, rb]) => {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rt as number, rb as number, 0.4, 14),
        mat(col as string)
      );
      seg.position.y = y as number;
      seg.castShadow = true;
      engGroup.add(seg);
    });

    const lhLampMat = glowMat('#FEF08A', '#F59E0B', 1.2);
    glowingWindows.push(lhLampMat);
    const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12), lhLampMat);
    lhLamp.position.y = 1.88;
    engGroup.add(lhLamp);

    const lhCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.34, 12), mat('#DC2626'));
    lhCap.position.y = 2.2;
    engGroup.add(lhCap);

    const beamPivot = new THREE.Group();
    beamPivot.position.y = 1.88;
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 3.2, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#FEF08A',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamCone.rotation.z = -Math.PI / 2;
    beamCone.position.x = 1.65;
    beamPivot.add(beamCone);
    engGroup.add(beamPivot);

    const balloonGroup = new THREE.Group();
    const makeBalloon = (color: string, bx: number, by: number, bz: number, scale = 1) => {
      const b = new THREE.Group();
      b.position.set(bx, by, bz);
      b.scale.setScalar(scale);
      const env = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), mat(color, 0.6));
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 8, 20), mat('#FEF08A'));
      stripe.rotation.x = Math.PI / 2;
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), woodMat);
      basket.position.y = -0.66;
      b.add(env, stripe, basket);
      return b;
    };
    const balloon1 = makeBalloon('#EC4899', -0.95, 2.35, -0.35, 1.0);
    const balloon2 = makeBalloon('#38BDF8', 0.95, 2.65, 0.45, 0.82);
    balloonGroup.add(balloon1, balloon2);
    engGroup.add(balloonGroup);

    const boatGroup = new THREE.Group();
    boatGroup.position.set(1.25, -1.45, 1.45);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.85), woodMat);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 3), mat('#FFFDF7'));
    sail.position.set(0, 0.52, 0);
    boatGroup.add(hull, sail);
    engGroup.add(boatGroup);

    registerClickable(engGroup, 'landmark:english');
    registerClickable(balloonGroup, 'egg:balloon');

    // =========================================================================
    // 6 BRAND-NEW FUN SCENIC INTERACTIVE ZONES!
    // =========================================================================

    // SCENIC 1: ⛲ Wishing Fountain Plaza (0, 0.35, -2.0)
    const fountainGroup = new THREE.Group();
    fountainGroup.position.set(0, 0.35, -2.0);
    const fPool = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 0.28, 20), mat('#E5DEC9'));
    fPool.position.y = 0.14;
    const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.12, 20), mat('#38BDF8', 0.2));
    fWater.position.y = 0.25;
    const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.95, 12), mat('#EFEAE0'));
    fPillar.position.y = 0.65;
    const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.25, 0.2, 16), mat('#E5DEC9'));
    fBowl.position.y = 1.05;
    fountainGroup.add(fPool, fWater, fPillar, fBowl);
    const fountainDrops: THREE.Mesh[] = [];
    const dropMat = mat('#BAE6FD', 0.2);
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), dropMat);
      fountainGroup.add(d);
      fountainDrops.push(d);
    }
    islandGroup.add(fountainGroup);
    registerClickable(fountainGroup, 'egg:fountain');

    // SCENIC 2: 🎡 Rotating Pastel Ferris Wheel (-9.2, 0.35, 0.0)
    const ferrisGroup = new THREE.Group();
    ferrisGroup.position.set(-9.2, 0.35, 0.0);
    ferrisGroup.rotation.y = Math.PI / 4;
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.5, 8), mat('#F472B6'));
    legA.position.set(-0.55, 1.15, 0);
    legA.rotation.z = -0.22;
    const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.5, 8), mat('#F472B6'));
    legB.position.set(0.55, 1.15, 0);
    legB.rotation.z = 0.22;
    ferrisGroup.add(legA, legB);

    const ferrisWheel = new THREE.Group();
    ferrisWheel.position.set(0, 2.25, 0);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.07, 8, 28), mat('#FEF08A'));
    ferrisWheel.add(wheelRim);
    const cabinCols = ['#FB7185', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA', '#F97316'];
    const ferrisCabins: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.9, 6), mat('#FFFDF7'));
      spoke.rotation.z = ang;
      ferrisWheel.add(spoke);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.34), mat(cabinCols[i]));
      cabin.position.set(Math.cos(ang) * 1.45, Math.sin(ang) * 1.45, 0);
      cabin.castShadow = true;
      ferrisWheel.add(cabin);
      ferrisCabins.push(cabin);
    }
    ferrisGroup.add(ferrisWheel);
    islandGroup.add(ferrisGroup);
    registerClickable(ferrisGroup, 'egg:ferris');

    // SCENIC 3: 🏕️ Cozy Camping Tents & Flickering Campfire (9.0, 0.35, 0.2)
    const campGroup = new THREE.Group();
    campGroup.position.set(9.0, 0.35, 0.2);
    const tent1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.25, 4), mat('#F97316'));
    tent1.position.set(-0.7, 0.62, -0.7);
    tent1.rotation.y = 0.4;
    tent1.castShadow = true;
    const tent2 = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.05, 4), mat('#38BDF8'));
    tent2.position.set(0.85, 0.52, -0.4);
    tent2.rotation.y = -0.5;
    tent2.castShadow = true;
    const fireLog1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 6), woodMat);
    fireLog1.rotation.z = Math.PI / 2;
    fireLog1.position.set(0, 0.08, 0.45);
    const fireLog2 = fireLog1.clone();
    fireLog2.rotation.y = Math.PI / 2;
    const fireFlameMat = glowMat('#FB923C', '#EF4444', 1.6);
    glowingWindows.push(fireFlameMat);
    const fireFlame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 8), fireFlameMat);
    fireFlame.position.set(0, 0.36, 0.45);
    campGroup.add(tent1, tent2, fireLog1, fireLog2, fireFlame);
    islandGroup.add(campGroup);
    registerClickable(campGroup, 'egg:camp');

    // SCENIC 4: 🌉 Lilypad Pond + Jumping Fish + Wooden Arch Bridge (-3.8, 0.26, -0.2)
    const pondGroup = new THREE.Group();
    pondGroup.position.set(-3.8, 0.28, -0.2);
    const pondWater = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.14, 24), mat('#38BDF8', 0.2));
    pondWater.position.y = 0.05;
    pondGroup.add(pondWater);
    [
      [-0.85, 0.55],
      [0.9, -0.6],
      [0.65, 0.75],
    ].forEach(([lx, lz]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 12), mat('#22C55E'));
      pad.position.set(lx, 0.14, lz);
      const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mat('#F472B6'));
      lotus.position.set(lx, 0.22, lz);
      pondGroup.add(pad, lotus);
    });
    // Curved Wooden Arch Bridge across the pond
    for (let i = -3; i <= 3; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.85), woodMat);
      plank.position.set(i * 0.44, 0.38 - Math.abs(i) * 0.06, 0);
      plank.castShadow = true;
      pondGroup.add(plank);
    }
    const pondFish = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), mat('#FB923C'));
    pondFish.scale.set(1.5, 0.8, 0.6);
    pondFish.position.set(-0.5, 0.2, -0.85);
    pondGroup.add(pondFish);

    // 2 Cute Little Yellow Ducks swimming in a circle on the pond!
    const duckPivot = new THREE.Group();
    const makeDuck = (angle: number) => {
      const dg = new THREE.Group();
      const r = 1.15;
      dg.position.set(Math.cos(angle) * r, 0.17, Math.sin(angle) * r);
      dg.rotation.y = -angle;
      const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mat('#FACC15'));
      dBody.scale.set(1.2, 0.85, 0.9);
      const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), mat('#FDE047'));
      dHead.position.set(0.1, 0.13, 0);
      const dBeak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 6), mat('#F97316'));
      dBeak.rotation.z = -Math.PI / 2;
      dBeak.position.set(0.2, 0.12, 0);
      dg.add(dBody, dHead, dBeak);
      return dg;
    };
    duckPivot.add(makeDuck(0.6), makeDuck(3.8));
    pondGroup.add(duckPivot);
    islandGroup.add(pondGroup);

    // SCENIC 5: 🦕 Friendly Dinosaur Garden (3.9, 0.35, -7.2)
    const dinoGroup = new THREE.Group();
    dinoGroup.position.set(3.9, 0.35, -7.2);
    const dinoBody = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 14), mat('#4ADE80'));
    dinoBody.scale.set(1.3, 0.9, 0.85);
    dinoBody.position.y = 0.75;
    dinoBody.castShadow = true;
    const dinoNeckPivot = new THREE.Group();
    dinoNeckPivot.position.set(0.55, 0.95, 0);
    const dinoNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.35, 10), mat('#4ADE80'));
    dinoNeck.position.set(0.25, 0.6, 0);
    dinoNeck.rotation.z = -0.32;
    const dinoHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), mat('#22C55E'));
    dinoHead.position.set(0.52, 1.22, 0);
    dinoNeckPivot.add(dinoNeck, dinoHead);
    [
      [-0.45, -0.28],
      [-0.45, 0.28],
      [0.4, -0.28],
      [0.4, 0.28],
    ].forEach(([lx, lz]) => {
      const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.65, 8), mat('#22C55E'));
      dLeg.position.set(lx, 0.32, lz);
      dinoGroup.add(dLeg);
    });
    // 2 cute dinosaur eggs nearby!
    const egg1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mat('#FEF08A'));
    egg1.scale.set(0.85, 1.2, 0.85);
    egg1.position.set(-1.1, 0.25, 0.6);
    const egg2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), mat('#FBCFE8'));
    egg2.scale.set(0.85, 1.2, 0.85);
    egg2.position.set(-0.75, 0.22, 0.85);
    dinoGroup.add(dinoBody, dinoNeckPivot, egg1, egg2);
    islandGroup.add(dinoGroup);
    registerClickable(dinoGroup, 'egg:dino');

    // SCENIC 6: 🏖️ Sunny Beach Umbrella, Sandcastle & Leaping Dolphin (0, 0.16, 9.2)
    const beachGroup = new THREE.Group();
    beachGroup.position.set(0, 0.22, 9.2);
    const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), mat('#FFFFFF'));
    umbPole.position.set(-1.35, 0.65, -0.3);
    const umbTop = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.42, 12), mat('#F43F5E'));
    umbTop.position.set(-1.35, 1.35, -0.3);
    umbTop.castShadow = true;
    const castleBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.75), mat('#E9C46A'));
    castleBase.position.set(1.25, 0.25, -0.35);
    const castleTop = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 8), mat('#E76F51'));
    castleTop.position.set(1.25, 0.65, -0.35);
    // Leaping 3D Blue Dolphin out in the cove waves!
    const dolphinPivot = new THREE.Group();
    dolphinPivot.position.set(0, -1.35, 3.8);
    const dolphinBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.85, 6, 10), mat('#0284C7', 0.3));
    dolphinBody.rotation.z = Math.PI / 2;
    dolphinBody.position.set(0, 1.45, 0);
    dolphinPivot.add(dolphinBody);
    beachGroup.add(umbPole, umbTop, castleBase, castleTop, dolphinPivot);
    islandGroup.add(beachGroup);
    registerClickable(beachGroup, 'egg:dolphin');

    // =========================================================================
    // LIVING STORYBOOK MICRO-DETAILS: Lampposts, Signpost, Picket Fence, Soaring Birds!
    // =========================================================================
    // 6 Warm Glowing Storybook Lampposts along the island ring road
    const lampGlobeMat = glowMat('#FEF08A', '#F59E0B', 0.85);
    glowingWindows.push(lampGlobeMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.45;
      const lx = Math.cos(a) * 5.75;
      const lz = Math.sin(a) * 5.75;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.15, 8), mat('#475569'));
      post.position.set(lx, 0.92, lz);
      post.castShadow = true;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampGlobeMat);
      globe.position.set(lx, 1.54, lz);
      islandGroup.add(post, globe);
    }

    // Wooden Crossroads Signpost near central plaza
    const signGroup = new THREE.Group();
    signGroup.position.set(1.35, 0.35, -0.2);
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 8), woodMat);
    signPost.position.y = 0.52;
    const signBoard1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.05), mat('#F5D3A0'));
    signBoard1.position.set(0.18, 0.88, 0);
    signBoard1.rotation.y = 0.25;
    const signBoard2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.05), mat('#E9C46A'));
    signBoard2.position.set(-0.14, 0.68, 0);
    signBoard2.rotation.y = -0.35;
    signGroup.add(signPost, signBoard1, signBoard2);
    islandGroup.add(signGroup);

    // Cute White Picket Fence behind the Carrot Patch at Pet Treehouse
    const fenceMat = mat('#FFFDF7', 0.85);
    for (let i = 0; i < 5; i++) {
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.05), fenceMat);
      picket.position.set(0.62 + i * 0.25, 0.54, 3.12);
      islandGroup.add(picket);
    }
    const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.04), fenceMat);
    fenceRail.position.set(1.12, 0.58, 3.12);
    islandGroup.add(fenceRail);

    // 2 Soaring Sky Seagulls / Bluebirds circling high above the island!
    const birdsPivot = new THREE.Group();
    birdsPivot.position.y = 6.2;
    const birdWings: { l: THREE.Mesh; r: THREE.Mesh; phase: number }[] = [];
    [0, Math.PI].forEach((ang, idx) => {
      const bg = new THREE.Group();
      const rad = 6.8 + idx * 1.4;
      bg.position.set(Math.cos(ang) * rad, idx * 0.7, Math.sin(ang) * rad);
      bg.rotation.y = -ang;
      const bBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.24, 4, 6), mat('#FFFFFF'));
      bBody.rotation.x = Math.PI / 2;
      const bWingL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.14), mat('#E0F2FE'));
      bWingL.position.x = -0.22;
      const bWingR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.14), mat('#E0F2FE'));
      bWingR.position.x = 0.22;
      bg.add(bBody, bWingL, bWingR);
      birdsPivot.add(bg);
      birdWings.push({ l: bWingL, r: bWingR, phase: idx * 1.8 });
    });
    scene.add(birdsPivot);

    // --- Floating 3D Puffy Clouds ---
    const cloudsGroup = new THREE.Group();
    scene.add(cloudsGroup);
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95 });
    const cloudDefs: [number, number, number, number][] = [
      [-8.5, 4.8, -5.5, 1.1],
      [8.2, 5.4, -4.8, 1.25],
      [-7.2, 4.2, 6.2, 0.9],
      [7.8, 4.6, 5.5, 1.0],
    ];
    const clouds: THREE.Group[] = [];
    cloudDefs.forEach(([cx, cy, cz, sc]) => {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(sc);
      [
        [0, 0, 0, 0.75],
        [-0.65, -0.1, 0.1, 0.55],
        [0.68, -0.08, -0.05, 0.58],
      ].forEach(([px, py, pz, r]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
        s.position.set(px, py, pz);
        cg.add(s);
      });
      cloudsGroup.add(cg);
      clouds.push(cg);
    });

    // --- Night Starfield & Golden Fireflies ---
    const starCount = 240;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 22 + Math.random() * 24;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.48;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = 4 + r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: '#FEF08A', size: 0.34, transparent: true, opacity: 0 });
    const starsPoints = new THREE.Points(starGeo, starMat);
    scene.add(starsPoints);

    // Drifting fireflies over island at night
    const fireflyCount = 22;
    const ffPos = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 4.8;
      ffPos[i * 3] = Math.cos(a) * r;
      ffPos[i * 3 + 1] = 0.8 + Math.random() * 1.8;
      ffPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({ color: '#FDE047', size: 0.22, transparent: true, opacity: 0 });
    const fireflies = new THREE.Points(ffGeo, ffMat);
    islandGroup.add(fireflies);

    // =========================================================================
    // 3D WALKABLE TRIO: DAD (cream jacket + round glasses) + BOY (yellow jacket) + BUNNY RONGRONG!
    // =========================================================================
    const playerGroup = new THREE.Group();
    playerGroup.position.set(0, 0.35, 4.4);
    playerGroup.rotation.y = Math.PI;
    islandGroup.add(playerGroup);

    // Grounded soft shadow disc under trio
    const trioShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 20),
      new THREE.MeshBasicMaterial({ color: '#1F2D3A', transparent: true, opacity: 0.22 })
    );
    trioShadow.rotation.x = -Math.PI / 2;
    trioShadow.position.y = 0.02;
    playerGroup.add(trioShadow);

    // 1. Boy in Yellow Puffer Jacket + Cute Explorer Backpack + Face!
    const boyGroup = new THREE.Group();
    const boyTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.36, 12), mat('#FACC15', 0.6));
    boyTorso.position.y = 0.42;
    boyTorso.castShadow = true;
    // Cute orange explorer backpack on his back (looks awesome from 3rd-person view!)
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.14), mat('#E06D14', 0.7));
    backpack.position.set(0, 0.44, -0.21);
    backpack.castShadow = true;
    const bpFlap = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.15), mat('#F59E0B', 0.7));
    bpFlap.position.set(0, 0.54, -0.21);
    const boyHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), mat('#FFE0C2', 0.7));
    boyHead.position.y = 0.74;
    boyHead.castShadow = true;
    const boyHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mat('#1F2937', 0.85)
    );
    boyHair.position.y = 0.76;
    const eyeMat = mat('#111827', 0.2);
    const cheekMat = mat('#FDA4AF', 0.7);
    const bEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
    bEyeL.position.set(-0.065, 0.74, 0.175);
    const bEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
    bEyeR.position.set(0.065, 0.74, 0.175);
    const bCheekL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), cheekMat);
    bCheekL.position.set(-0.11, 0.7, 0.15);
    const bCheekR = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), cheekMat);
    bCheekR.position.set(0.11, 0.7, 0.15);
    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 4, 8), mat('#1E3A5F'));
    legL.position.set(-0.08, 0.16, 0);
    const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 4, 8), mat('#1E3A5F'));
    legR.position.set(0.08, 0.16, 0);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 8), mat('#FACC15'));
    armL.position.set(-0.23, 0.44, 0);
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 8), mat('#FACC15'));
    armR.position.set(0.23, 0.44, 0);
    boyGroup.add(
      boyTorso,
      backpack,
      bpFlap,
      boyHead,
      boyHair,
      bEyeL,
      bEyeR,
      bCheekL,
      bCheekR,
      legL,
      legR,
      armL,
      armR
    );
    playerGroup.add(boyGroup);

    // 2. Dad in Cream Hooded Jacket + Round Glasses + Hoodie Hood!
    const dadGroup = new THREE.Group();
    dadGroup.position.set(-0.56, 0, 0.16);
    const dadTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.52, 12), mat('#F5EFE4', 0.75));
    dadTorso.position.y = 0.58;
    dadTorso.castShadow = true;
    const dadHood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 8, 14), mat('#E8E0D2', 0.8));
    dadHood.rotation.x = Math.PI / 2.2;
    dadHood.position.set(0, 0.82, -0.06);
    const dadHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), mat('#F9D7B5', 0.72));
    dadHead.position.y = 0.98;
    dadHead.castShadow = true;
    const dadHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mat('#1F2937', 0.85)
    );
    dadHair.position.y = 1.01;
    // Dad's signature round glasses!
    const glassMat = mat('#334155', 0.3, 0.6);
    const gL = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 12), glassMat);
    gL.position.set(-0.065, 0.99, 0.19);
    const gR = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 12), glassMat);
    gR.position.set(0.065, 0.99, 0.19);
    const dadLegL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), mat('#1F2937'));
    dadLegL.position.set(-0.09, 0.2, 0);
    const dadLegR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), mat('#1F2937'));
    dadLegR.position.set(0.09, 0.2, 0);
    const dadArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), mat('#F5EFE4'));
    dadArmL.position.set(-0.26, 0.6, 0);
    const dadArmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), mat('#F5EFE4'));
    dadArmR.position.set(0.26, 0.6, 0);
    dadGroup.add(
      dadTorso,
      dadHood,
      dadHead,
      dadHair,
      gL,
      gR,
      dadLegL,
      dadLegR,
      dadArmL,
      dadArmR
    );
    playerGroup.add(dadGroup);

    // 3. Companion Bunny Rongrong with fluffy cotton tail & sage-green scarf!
    const compBunny = new THREE.Group();
    compBunny.position.set(0.48, 0.18, 0.22);
    const cbBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), mat('#FFFFFF', 0.6));
    const cbTail = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mat('#FFFFFF', 0.7));
    cbTail.position.set(0, -0.02, -0.16);
    const cbHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), mat('#FFFFFF', 0.6));
    cbHead.position.y = 0.22;
    const cbScarf = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 12), mat('#4BA368'));
    cbScarf.rotation.x = Math.PI / 2;
    cbScarf.position.y = 0.12;
    const cbEarL = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 4, 6), mat('#FFFFFF'));
    cbEarL.position.set(-0.06, 0.42, 0);
    const cbEarR = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 4, 6), mat('#FFFFFF'));
    cbEarR.position.set(0.06, 0.42, 0);
    compBunny.add(cbBody, cbTail, cbHead, cbScarf, cbEarL, cbEarR);
    playerGroup.add(compBunny);

    // Glowing green target ring on grass for Tap-to-Walk
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.38, 24),
      new THREE.MeshBasicMaterial({
        color: '#4ADE80',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      })
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = 0.38;
    targetRing.visible = false;
    islandGroup.add(targetRing);

    setTargetRingRef.current = (x: number, z: number) => {
      targetRing.position.set(x, 0.38, z);
      targetRing.visible = true;
    };

    // 8 Collectible Floating 3D Golden Stars
    const collectibleStars: { mesh: THREE.Mesh; collected: boolean; basePos: [number, number] }[] = [];
    const starColGeo = new THREE.OctahedronGeometry(0.25, 0);
    const starColMat = glowMat('#FDE047', '#F59E0B', 1.15);
    STAR_COORDS.forEach(([sx, sz]) => {
      const sm = new THREE.Mesh(starColGeo, starColMat);
      sm.position.set(sx, 0.95, sz);
      sm.castShadow = true;
      islandGroup.add(sm);
      collectibleStars.push({ mesh: sm, collected: false, basePos: [sx, sz] });
    });

    // Invisible walkable grass plane for Tap-to-Walk & Tap-to-Build raycasting
    const walkPlane = new THREE.Mesh(
      new THREE.CylinderGeometry(WALK_RADIUS + 0.6, WALK_RADIUS + 0.6, 0.05, 48),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    walkPlane.position.y = 0.35;
    islandGroup.add(walkPlane);

    // =========================================================================
    // WILDBLOCKS-INSPIRED: 6 GLOWING 3D KNOWLEDGE TREASURE CHESTS!
    // =========================================================================
    const chestVisuals: { lidPivot: THREE.Group; gem: THREE.Mesh; opened: boolean; pos: [number, number] }[] = [];
    const chestWoodMat = mat('#A45A2A', 0.78);
    const chestGoldMat = mat('#FACC15', 0.32, 0.55);
    const chestGemMat = glowMat('#38BDF8', '#0284C7', 1.3);

    CHEST_COORDS.forEach(([cx, cz], idx) => {
      const cg = new THREE.Group();
      cg.position.set(cx, 0.35, cz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.54), chestWoodMat);
      base.position.y = 0.21;
      base.castShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.58), chestGoldMat);
      trim.position.y = 0.38;
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.42, -0.27);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.2, 0.56), chestWoodMat);
      lid.position.set(0, 0.1, 0.27);
      lid.castShadow = true;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.08), chestGoldMat);
      lock.position.set(0, 0.02, 0.55);
      lidPivot.add(lid, lock);

      // Floating glowing gem above unopened chest
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), chestGemMat);
      gem.position.y = 1.05;

      cg.add(base, trim, lidPivot, gem);
      islandGroup.add(cg);
      registerClickable(cg, `chest:${idx}`);
      chestVisuals.push({ lidPivot, gem, opened: openedChestFlagsRef.current[idx], pos: [cx, cz] });
      if (openedChestFlagsRef.current[idx]) {
        lidPivot.rotation.x = -1.1;
        gem.visible = false;
      }
    });

    openChestVisualRef.current = (idx: number) => {
      const cv = chestVisuals[idx];
      if (!cv) return;
      cv.opened = true;
      cv.gem.visible = false;
      spawnBurstRef.current?.([cv.pos[0], 0.8, cv.pos[1]]);
    };

    // =========================================================================
    // WILDBLOCKS-INSPIRED: 3D VOXEL BLOCKS BUILDER GROUP!
    // =========================================================================
    const blocksGroup = new THREE.Group();
    islandGroup.add(blocksGroup);

    const blockGeo = new THREE.BoxGeometry(BLOCK_GRID - 0.03, BLOCK_GRID - 0.03, BLOCK_GRID - 0.03);
    const blockMaterials: Record<BlockTypeId, THREE.MeshStandardMaterial> = {
      wood: woodMat,
      brick: mat('#DF5A42', 0.82),
      leaf: mat('#4FA853', 0.85),
      flower: mat('#F472B6', 0.65),
      lantern: glowMat('#FEF08A', '#F59E0B', 1.25),
      rainbow: mat('#60A5FA', 0.45, 0.2),
    };
    glowingWindows.push(blockMaterials.lantern);

    const rebuildPlacedBlocks = (blocks: PlacedBlock[]) => {
      while (blocksGroup.children.length > 0) {
        blocksGroup.remove(blocksGroup.children[0]);
      }
      blocks.forEach((b, i) => {
        const m =
          b.type === 'rainbow'
            ? mat(['#F87171', '#FB923C', '#FACC15', '#4ADE80', '#60A5FA', '#C084FC'][i % 6], 0.5)
            : blockMaterials[b.type] || woodMat;
        const mesh = new THREE.Mesh(blockGeo, m);
        mesh.position.set(b.x, 0.36 + BLOCK_GRID / 2 + b.y * BLOCK_GRID, b.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        blocksGroup.add(mesh);
      });
    };
    syncBlocksMeshRef.current = rebuildPlacedBlocks;
    rebuildPlacedBlocks(placedBlocksRef.current);

    placeBlockInFrontRef.current = () => {
      const fx = playerGroup.position.x + Math.sin(playerGroup.rotation.y) * 1.25;
      const fz = playerGroup.position.z + Math.cos(playerGroup.rotation.y) * 1.25;
      const gx = Math.round(fx / BLOCK_GRID) * BLOCK_GRID;
      const gz = Math.round(fz / BLOCK_GRID) * BLOCK_GRID;
      if (Math.hypot(gx, gz) > WALK_RADIUS) {
        playTryAgain();
        showBannerToast('这里离海边太近啦，往岛上草地走两步再搭吧！');
        return;
      }
      placeVoxelBlockAt(gx, gz);
    };

    // --- 3D Golden Star Burst Particles ---
    interface StarBurstItem {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
    }
    const burstItems: StarBurstItem[] = [];
    const burstGeo = new THREE.OctahedronGeometry(0.14, 0);
    const burstMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });

    spawnBurstRef.current = (pos: [number, number, number]) => {
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(burstGeo, burstMat);
        m.position.set(pos[0], pos[1] + 1.3, pos[2]);
        scene.add(m);
        const angle = (i / 14) * Math.PI * 2;
        burstItems.push({
          mesh: m,
          vel: new THREE.Vector3(Math.cos(angle) * 0.06, 0.075 + Math.random() * 0.055, Math.sin(angle) * 0.06),
          life: 1.0,
        });
      }
    };

    // --- Raycasting ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt: { x: number; y: number } | null = null;

    // Unified Tap / Click handler (works identically for Mouse & Single-Finger Mobile Touch!)
    const handleTapAtClientPoint = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(interactiveTargets, false);
      if (hits.length > 0) {
        const tag = String(hits[0].object.userData.clickTag || '');
        if (tag === 'egg:windmill') {
          boostWindmillRef.current = 1.0;
          spawnBurstRef.current?.([-7.0, 0.8, 4.6]);
          triggerEasterEgg('💨 呼呼！你帮数学岛的大风车加速啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:balloon') {
          boostBalloonRef.current = 1.0;
          spawnBurstRef.current?.([7.2, 2.4, 4.8]);
          triggerEasterEgg('🎈 哇！彩虹热气球飞得更高啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:fountain') {
          spawnBurstRef.current?.([0, 0.8, -2.0]);
          triggerEasterEgg('⛲ 叮咚！在许愿喷泉许下一个快乐小愿望！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:ferris') {
          spawnBurstRef.current?.([-9.2, 2.2, 0]);
          triggerEasterEgg('🎡 哇！彩色摩天轮转呀转，风景太美啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:camp') {
          spawnBurstRef.current?.([9.0, 0.8, 0.2]);
          triggerEasterEgg('🏕️ 噼里啪啦！星空篝火烤棉花糖真香呀！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:dino') {
          spawnBurstRef.current?.([3.9, 1.5, -7.2]);
          triggerEasterEgg('🦕 吼呜~ 长颈腕龙友好地向你点了点头！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:dolphin') {
          spawnBurstRef.current?.([0, 0.8, 11.5]);
          triggerEasterEgg('🐬 哗啦！海豚宝宝跃出海面给你鼓掌啦！（彩蛋 +1 星）');
          return;
        }
        if (tag.startsWith('chest:')) {
          const chestIdx = Number(tag.replace('chest:', ''));
          if (!Number.isNaN(chestIdx)) {
            openKnowledgeChest(chestIdx);
            return;
          }
        }
        if (tag.startsWith('landmark:') && !walkModeRef.current) {
          const lmId = tag.replace('landmark:', '') as TabId;
          const lm = landmarks.find((l) => l.id === lmId);
          if (lm) {
            playTap();
            if (selectedIdRef.current === lm.id) {
              onEnterIsland(lm.id);
            } else {
              focusLandmark(lm, true);
            }
            return;
          }
        }
      }

      if (walkModeRef.current) {
        const groundHits = raycaster.intersectObject(walkPlane, false);
        if (groundHits.length > 0) {
          const pt = groundHits[0].point;
          const rDist = Math.hypot(pt.x, pt.z);
          const clampedX = rDist > WALK_RADIUS ? (pt.x / rDist) * WALK_RADIUS : pt.x;
          const clampedZ = rDist > WALK_RADIUS ? (pt.z / rDist) * WALK_RADIUS : pt.z;
          // In Build Mode, tapping grass snaps & places a 3D block right there!
          if (buildModeRef.current) {
            const gx = Math.round(clampedX / BLOCK_GRID) * BLOCK_GRID;
            const gz = Math.round(clampedZ / BLOCK_GRID) * BLOCK_GRID;
            placeVoxelBlockAt(gx, gz);
            return;
          }
          walkTargetRef.current = new THREE.Vector3(clampedX, 0.35, clampedZ);
          targetRing.position.set(clampedX, 0.38, clampedZ);
          targetRing.visible = true;
          playTap();
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      downPt = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !downPt) return;
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (dist > 10) return;
      handleTapAtClientPoint(e.clientX, e.clientY);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Native Touch on 3D Canvas:
    // - Single-finger quick tap -> Tap-to-Walk (or place block in buildMode)
    // - Single-finger drag anywhere in Walk Mode -> Floating Thumb-Steer!
    // - Two-finger pinch -> Smooth Zoom!
    let touchTapStart: { x: number; y: number } | null = null;
    let touchSteerOrigin: { x: number; y: number } | null = null;
    let isCanvasSteering = false;
    let pinchStartDist: number | null = null;
    let pinchStartZoom = 1.45;
    const onTouchStart = (e: TouchEvent) => {
      if (walkModeRef.current) {
        e.preventDefault();
      }
      if (e.touches.length === 1) {
        const pt = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        touchTapStart = pt;
        touchSteerOrigin = pt;
        isCanvasSteering = false;
      } else if (walkModeRef.current && e.touches.length === 2) {
        touchTapStart = null;
        touchSteerOrigin = null;
        if (isCanvasSteering) {
          isCanvasSteering = false;
          joyVecRef.current = { x: 0, y: 0 };
          setJoyKnob({ x: 0, y: 0 });
        }
        pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartZoom = walkZoomRef.current;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (walkModeRef.current) {
        e.preventDefault();
      }
      if (e.touches.length === 1 && touchSteerOrigin) {
        const dx = e.touches[0].clientX - touchSteerOrigin.x;
        const dy = e.touches[0].clientY - touchSteerOrigin.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          touchTapStart = null;
          // In Walk Mode (outside buildMode), dragging anywhere on the screen steers the trio smoothly!
          if (walkModeRef.current && !buildModeRef.current) {
            isCanvasSteering = true;
            walkTargetRef.current = null;
            const maxR = 48;
            const clamped = Math.min(d, maxR);
            const ang = Math.atan2(dy, dx);
            const nx = (Math.cos(ang) * clamped) / maxR;
            const ny = (Math.sin(ang) * clamped) / maxR;
            joyVecRef.current = { x: nx, y: ny };
            setJoyKnob({ x: nx * 36, y: ny * 36 });
          }
        }
      }
      if (!walkModeRef.current || e.touches.length !== 2 || !pinchStartDist) return;
      const curDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scale = pinchStartDist / Math.max(20, curDist);
      const nextZoom = Math.max(0.65, Math.min(2.6, Number((pinchStartZoom * scale).toFixed(2))));
      walkZoomRef.current = nextZoom;
      setWalkZoom(nextZoom);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchStartDist = null;
      if (e.touches.length === 0) {
        if (isCanvasSteering) {
          isCanvasSteering = false;
          joyVecRef.current = { x: 0, y: 0 };
          setJoyKnob({ x: 0, y: 0 });
        } else if (touchTapStart) {
          const pt = touchTapStart;
          handleTapAtClientPoint(pt.x, pt.y);
        }
        touchTapStart = null;
        touchSteerOrigin = null;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (!walkModeRef.current) return;
      e.preventDefault();
      const nextZoom = Math.max(
        0.65,
        Math.min(2.4, Number((walkZoomRef.current + Math.sign(e.deltaY) * 0.14).toFixed(2)))
      );
      walkZoomRef.current = nextZoom;
      setWalkZoom(nextZoom);
    };
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: false });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: false });
    renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: false });
    renderer.domElement.addEventListener('touchcancel', onTouchEnd, { passive: false });
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // --- Resize Observer ---
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 300;
      const asp = w / h;
      camera.aspect = asp;
      camera.fov = asp < 0.85 ? 58 : 44;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    // --- Animation Loop (60fps) ---
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      // Gentle island bob (subtle in walk mode for rock-solid footing)
      islandGroup.position.y = walkModeRef.current ? Math.sin(t * 0.9) * 0.03 : Math.sin(t * 1.1) * 0.1;

      // Subtle ocean waves
      for (let i = 0; i < oceanPos.count; i++) {
        const x = oceanPos.getX(i);
        const z = oceanPos.getZ(i);
        oceanPos.setY(
          i,
          oceanBaseY[i] + Math.sin(x * 0.35 + t * 1.6) * 0.08 + Math.cos(z * 0.35 + t * 1.3) * 0.08
        );
      }
      oceanPos.needsUpdate = true;

      // Butterflies fluttering
      butterflies.forEach((bf) => {
        bf.group.position.x = bf.cx + Math.cos(t * 0.9 + bf.phase) * 0.65;
        bf.group.position.z = bf.cz + Math.sin(t * 1.1 + bf.phase) * 0.55;
        bf.group.position.y = 0.95 + Math.sin(t * 3.2 + bf.phase) * 0.18;
        bf.group.rotation.y = -t * 0.9 - bf.phase;
        const flap = Math.sin(t * 18 + bf.phase) * 0.7;
        bf.wingL.rotation.z = flap;
        bf.wingR.rotation.z = -flap;
      });

      // 6 New Scenic Zone Animations!
      fountainDrops.forEach((drop, idx) => {
        const phase = (t * 1.4 + idx / 6) % 1;
        const ang = (idx / 6) * Math.PI * 2 + t * 0.4;
        const r = phase * 0.72;
        drop.position.set(Math.cos(ang) * r, 1.2 + Math.sin(phase * Math.PI) * 0.65, Math.sin(ang) * r);
      });
      ferrisWheel.rotation.z = t * 0.48;
      ferrisCabins.forEach((cab) => {
        cab.rotation.z = -t * 0.48;
      });
      fireFlame.scale.set(
        1 + Math.sin(t * 14) * 0.14,
        1 + Math.cos(t * 18) * 0.2,
        1 + Math.sin(t * 12) * 0.14
      );
      pondFish.position.y = 0.12 + Math.max(0, Math.sin(t * 2.4)) * 0.65;
      pondFish.rotation.z = Math.cos(t * 2.4) * 0.5;
      duckPivot.rotation.y = t * 0.55;
      dinoNeckPivot.rotation.z = Math.sin(t * 1.3) * 0.16;
      dolphinPivot.rotation.z = -t * 1.5;
      birdsPivot.rotation.y = -t * 0.28;
      birdWings.forEach((bw) => {
        const fl = Math.sin(t * 7.5 + bw.phase) * 0.45;
        bw.l.rotation.z = fl;
        bw.r.rotation.z = -fl;
      });

      // Landmark animations
      saturnOrbit.rotation.y = t * 0.9;
      brushGroup.position.y = 1.1 + Math.sin(t * 2.2) * 0.12;
      boostWindmillRef.current = Math.max(0, boostWindmillRef.current - dt * 0.45);
      windmillHub.rotation.z -= dt * (1.2 + boostWindmillRef.current * 7.5);
      trainPivot.rotation.y = t * 0.75;
      bunnyGroup.position.y = 0.22 + Math.abs(Math.sin(t * 3.8)) * 0.28;
      beamPivot.rotation.y = t * 0.85;

      boostBalloonRef.current = Math.max(0, boostBalloonRef.current - dt * 0.5);
      const bBoost = boostBalloonRef.current * 0.9;
      balloon1.position.y = 2.35 + Math.sin(t * 1.7) * 0.18 + bBoost;
      balloon2.position.y = 2.65 + Math.cos(t * 1.5) * 0.2 + bBoost;
      boatGroup.position.y = -1.42 + Math.sin(t * 2.1) * 0.07;
      boatGroup.rotation.z = Math.sin(t * 1.8) * 0.06;

      smokePuffs.forEach((puff, idx) => {
        const phase = (t * 0.6 + idx * 0.33) % 1;
        puff.position.y = 2.25 + phase * 1.15;
        puff.scale.setScalar(0.7 + phase * 0.8);
        (puff.material as THREE.MeshStandardMaterial).opacity = (1 - phase) * 0.65;
      });

      clouds.forEach((c, idx) => {
        c.position.x += Math.sin(t * 0.2 + idx) * 0.003;
        c.position.y += Math.cos(t * 0.45 + idx) * 0.002;
      });

      // Day / Night transitions
      const night = isNightRef.current;
      const targetSky = night ? nightSky : daySky;
      (scene.background as THREE.Color).lerp(targetSky, dt * 3.2);
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, night ? 0.38 : 1.6, dt * 3.2);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, night ? 0.48 : 1.0, dt * 3.2);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, night ? 0.95 : 0, dt * 3.0);
      ffMat.opacity = THREE.MathUtils.lerp(ffMat.opacity, night ? 0.92 : 0, dt * 3.0);
      moonMat.opacity = THREE.MathUtils.lerp(moonMat.opacity, night ? 0.96 : 0, dt * 3.0);
      rbMats.forEach((m) => {
        m.opacity = THREE.MathUtils.lerp(m.opacity, night ? 0 : 0.42, dt * 3.0);
      });
      starsPoints.rotation.y = t * 0.02;
      fireflies.rotation.y = t * 0.14;
      glowingWindows.forEach((wm) => {
        wm.emissiveIntensity = THREE.MathUtils.lerp(wm.emissiveIntensity, night ? 2.2 : 0.5, dt * 3.0);
      });
      (beamCone.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.lerp(
        (beamCone.material as THREE.MeshBasicMaterial).opacity,
        night ? 0.42 : 0.14,
        dt * 3.0
      );

      // Update 3D burst particles
      for (let i = burstItems.length - 1; i >= 0; i--) {
        const b = burstItems[i];
        b.mesh.position.add(b.vel);
        b.vel.y -= 0.0025;
        b.mesh.rotation.y += 0.15;
        b.life -= dt * 1.25;
        b.mesh.scale.setScalar(Math.max(0.01, b.life));
        if (b.life <= 0) {
          scene.remove(b.mesh);
          burstItems.splice(i, 1);
        }
      }

      // Animate Knowledge Treasure Chests (spin floating gem & smoothly open unlocked lids!)
      chestVisuals.forEach((cv, idx) => {
        if (cv.opened) {
          cv.lidPivot.rotation.x = THREE.MathUtils.lerp(cv.lidPivot.rotation.x, -1.15, dt * 5);
        } else {
          cv.gem.rotation.y = t * 2.4 + idx;
          cv.gem.position.y = 1.05 + Math.sin(t * 3.0 + idx) * 0.14;
          if (walkModeRef.current && !activeChestModalOpenRef.current) {
            const dChest = Math.hypot(
              playerGroup.position.x - cv.pos[0],
              playerGroup.position.z - cv.pos[1]
            );
            if (dChest < 1.15) {
              openKnowledgeChest(idx);
            }
          }
        }
      });

      // Collectible 3D Stars spin & pickup check
      collectibleStars.forEach((st, idx) => {
        if (st.collected) return;
        st.mesh.rotation.y = t * 2.2 + idx;
        st.mesh.position.y = 0.92 + Math.sin(t * 2.8 + idx) * 0.14;
        if (walkModeRef.current) {
          const distToStar = Math.hypot(
            playerGroup.position.x - st.basePos[0],
            playerGroup.position.z - st.basePos[1]
          );
          if (distToStar < 0.9) {
            st.collected = true;
            st.mesh.visible = false;
            spawnBurstRef.current?.([st.basePos[0], 0.5, st.basePos[1]]);
            playSuccess();
            collectedCountRef.current += 1;
            const nextC = collectedCountRef.current;
            setCollectedStarFlags((prev) => prev.map((v, i) => (i === idx ? true : v)));
            if (nextC === STAR_COORDS.length) {
              playCelebration();
              awardStars(5, '太厉害了！集齐全部 8 颗岛屿星星，额外奖励 5 星！');
              speakZh('哇！爸爸和宝贝集齐了奇幻岛全部八颗闪亮星星，超级探险家大满贯！');
            } else {
              awardStars(1, `在奇幻岛捡到第 ${nextC} 颗闪亮星星！`);
            }
          }
        }
      });

      // Walk-Around Character Physics, Movement & Third-Person Follow Camera
      const inWalk = walkModeRef.current;
      playerGroup.visible = inWalk;
      controls.enabled = !inWalk;

      if (inWalk) {
        let moveX = joyVecRef.current.x;
        let moveZ = joyVecRef.current.y;
        const keys = keysRef.current;
        if (keys.has('w') || keys.has('arrowup')) moveZ -= 1;
        if (keys.has('s') || keys.has('arrowdown')) moveZ += 1;
        if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
        if (keys.has('d') || keys.has('arrowright')) moveX += 1;

        if (Math.hypot(moveX, moveZ) < 0.08 && walkTargetRef.current) {
          const dx = walkTargetRef.current.x - playerGroup.position.x;
          const dz = walkTargetRef.current.z - playerGroup.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.24) {
            walkTargetRef.current = null;
            targetRing.visible = false;
          } else {
            moveX = dx / dist;
            moveZ = dz / dist;
          }
        }

        const speed = 4.6;
        const mag = Math.hypot(moveX, moveZ);
        const isMoving = mag > 0.08;
        if (isMoving) {
          const nx = moveX / Math.max(1, mag);
          const nz = moveZ / Math.max(1, mag);
          let nextX = playerGroup.position.x + nx * speed * dt;
          let nextZ = playerGroup.position.z + nz * speed * dt;
          const rad = Math.hypot(nextX, nextZ);
          if (rad > WALK_RADIUS) {
            nextX = (nextX / rad) * WALK_RADIUS;
            nextZ = (nextZ / rad) * WALK_RADIUS;
          }
          playerGroup.position.x = nextX;
          playerGroup.position.z = nextZ;

          const targetYaw = Math.atan2(nx, nz);
          let diff = targetYaw - playerGroup.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerGroup.rotation.y += diff * Math.min(1, dt * 11);

          // Walking swing for boy + dad + hopping bunny
          const swing = Math.sin(t * 12) * 0.65;
          legL.rotation.x = swing;
          legR.rotation.x = -swing;
          armL.rotation.x = -swing * 0.8;
          armR.rotation.x = swing * 0.8;
          dadLegL.rotation.x = -swing * 0.75;
          dadLegR.rotation.x = swing * 0.75;
          dadArmL.rotation.x = swing * 0.6;
          dadArmR.rotation.x = -swing * 0.6;
          compBunny.position.y = 0.18 + Math.abs(Math.sin(t * 9)) * 0.24;
        } else {
          legL.rotation.x *= 0.85;
          legR.rotation.x *= 0.85;
          armL.rotation.x *= 0.85;
          armR.rotation.x *= 0.85;
          dadLegL.rotation.x *= 0.85;
          dadLegR.rotation.x *= 0.85;
          dadArmL.rotation.x *= 0.85;
          dadArmR.rotation.x *= 0.85;
          compBunny.position.y = 0.18 + Math.abs(Math.sin(t * 3.5)) * 0.1;
        }

        // Cheer spin animation
        if (cheerSpinRef.current > 0) {
          cheerSpinRef.current = Math.max(0, cheerSpinRef.current - dt * 1.6);
          compBunny.rotation.y += dt * 12;
        }

        // Jump physics
        if (jumpVelRef.current > 0 || playerYOffsetRef.current > 0) {
          playerYOffsetRef.current += jumpVelRef.current * dt;
          jumpVelRef.current -= 14.5 * dt;
          if (playerYOffsetRef.current <= 0) {
            playerYOffsetRef.current = 0;
            jumpVelRef.current = 0;
          }
        }
        playerGroup.position.y = 0.35 + playerYOffsetRef.current;
        trioShadow.position.y = 0.02 - playerYOffsetRef.current;
        trioShadow.scale.setScalar(Math.max(0.55, 1 - playerYOffsetRef.current * 0.3));

        if (targetRing.visible) {
          targetRing.scale.setScalar(1 + Math.sin(t * 7) * 0.12);
        }

        // Update live Mini-Map Radar player dot (scaled to full ±12.5 island!)
        if (radarPlayerRef.current) {
          const rx = ((playerGroup.position.x + 12.5) / 25) * 100;
          const ry = ((playerGroup.position.z + 12.5) / 25) * 100;
          radarPlayerRef.current.style.left = `${Math.max(6, Math.min(94, rx))}%`;
          radarPlayerRef.current.style.top = `${Math.max(6, Math.min(94, ry))}%`;
        }

        // Proximity detection to the 6 landmarks
        let nearest: LandmarkDef | null = null;
        let minD = 2.45;
        for (const lm of landmarks) {
          const d = Math.hypot(playerGroup.position.x - lm.pos[0], playerGroup.position.z - lm.pos[2]);
          if (d < minD) {
            minD = d;
            nearest = lm;
          }
        }
        const nextNearId = nearest ? nearest.id : null;
        if (nextNearId !== nearbyIdRef.current) {
          nearbyIdRef.current = nextNearId;
          setNearbyLandmarkId(nextNearId);
          if (nearest) {
            setSelectedId(nearest.id);
            playTap();
          }
        }

        // Proximity scenic discovery badges (walking near the 6 fun attractions!)
        const scenicZones: { id: string; x: number; z: number; msg: string }[] = [
          { id: 'fountain', x: 0, z: -2.0, msg: '⛲ 来到中心许愿喷泉！水花闪闪发亮！' },
          { id: 'ferris', x: -9.2, z: 0, msg: '🎡 发现童话摩天轮游乐场！' },
          { id: 'camp', x: 9.0, z: 0.2, msg: '🏕️ 来到星空露营营地！篝火暖洋洋的！' },
          { id: 'pond', x: -3.8, z: -0.2, msg: '🦆 走上木拱桥啦！看看水里的小鸭和小鱼！' },
          { id: 'dino', x: 3.9, z: -7.2, msg: '🦕 哇！发现友好的长颈恐龙和恐龙蛋！' },
          { id: 'beach', x: 0, z: 9.2, msg: '🏖️ 到达阳光海豚湾！快看海豚跳出水面啦！' },
        ];
        for (const sz of scenicZones) {
          if (Math.hypot(playerGroup.position.x - sz.x, playerGroup.position.z - sz.z) < 2.1) {
            if (lastScenicRef.current !== sz.id) {
              lastScenicRef.current = sz.id;
              playTap();
              showBannerToast(sz.msg);
            }
            break;
          }
        }

        // Smooth Third-Person Follow Camera (scales cleanly with pinch/button walkZoom!)
        const zFactor = walkZoomRef.current;
        const followCamPos = new THREE.Vector3(
          playerGroup.position.x,
          playerGroup.position.y + 4.7 * zFactor,
          playerGroup.position.z + 5.6 * zFactor
        );
        const followTarget = new THREE.Vector3(
          playerGroup.position.x,
          playerGroup.position.y + 0.55,
          playerGroup.position.z - 1.25
        );
        camera.position.lerp(followCamPos, dt * 4.5);
        controls.target.lerp(followTarget, dt * 5.5);
      } else if (isFlyingRef.current) {
        const angle = t * 0.38;
        camera.position.lerp(
          new THREE.Vector3(Math.sin(angle) * 12.2, 7.6 + Math.sin(t * 0.7) * 0.8, Math.cos(angle) * 12.2),
          dt * 2.5
        );
        controls.target.lerp(new THREE.Vector3(0, 0.5, 0), dt * 3);
      } else if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, dt * 3.8);
        controls.target.lerp(cameraGoalRef.current.target, dt * 4.2);
        if (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.08) {
          cameraGoalRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Project 3D landmark labels (clip cleanly below top HUD bar in walkMode!)
      const cw = renderer.domElement.clientWidth;
      const ch = renderer.domElement.clientHeight;
      const minTopY = walkModeRef.current ? 76 : 44;
      landmarks.forEach((lm) => {
        const el = labelRefs.current[lm.id];
        if (!el) return;
        projVec.set(lm.pos[0], lm.pos[1] + lm.labelHeight + islandGroup.position.y, lm.pos[2]);
        projVec.project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        const inRadarZone = walkModeRef.current && sx > cw - 135 && sy < 190;
        const visible =
          !inRadarZone && projVec.z < 1 && sx > 24 && sx < cw - 24 && sy > minTopY && sy < ch - 28;
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        el.style.opacity = visible ? '1' : '0';
        el.style.pointerEvents = visible ? 'auto' : 'none';
      });

      // Project Father-Son Explorer Avatar (only in panoramic mode)
      const avEl = avatarOverlayRef.current;
      if (avEl) {
        if (walkModeRef.current) {
          avEl.style.opacity = '0';
        } else {
          const cur = landmarks.find((l) => l.id === selectedIdRef.current) || landmarks[0];
          projVec.set(cur.pos[0], cur.pos[1] + cur.labelHeight + 1.05 + islandGroup.position.y, cur.pos[2]);
          projVec.project(camera);
          const sx = (projVec.x * 0.5 + 0.5) * cw;
          const sy = (-projVec.y * 0.5 + 0.5) * ch;
          avEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          avEl.style.opacity = '1';
        }
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('touchend', onTouchEnd);
      renderer.domElement.removeEventListener('touchcancel', onTouchEnd);
      renderer.domElement.removeEventListener('wheel', onWheel);
      grassTex.dispose();
      woodTex.dispose();
      controls.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk, viewMode]);

  if (!webglOk || viewMode === '2d') {
    return (
      <div className="space-y-2">
        {webglOk && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                playTap();
                setViewMode('3d');
              }}
              className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#248F5F] text-white text-xs font-extrabold shadow-xs cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              切换回 3D 立体奇幻岛
            </button>
          </div>
        )}
        <InteractiveIslandMap onEnterIsland={onEnterIsland} />
      </div>
    );
  }

  const nearbyLandmark = nearbyLandmarkId
    ? landmarks.find((l) => l.id === nearbyLandmarkId) || null
    : null;

  return (
    <div
      className={
        walkMode
          ? 'fixed inset-0 z-50 w-screen h-dvh bg-[#C5E8FF] flex flex-col'
          : 'rounded-[2rem] overflow-hidden shadow-xl border-2 border-white/90 bg-[#C5E8FF]'
      }
    >
      {/* 3D WebGL Interactive Stage */}
      <div
        className={`relative w-full select-none overflow-hidden touch-none ${
          walkMode ? 'flex-1 h-full' : 'h-[360px] sm:h-[460px]'
        }`}
      >
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* === PANORAMIC MODE CONTROLS === */}
        {!walkMode && (
          <>
            <button
              type="button"
              onClick={enterWalkMode}
              className="btn-tactile absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-xs sm:text-sm font-black border-2 border-white/90 shadow-lg cursor-pointer"
            >
              <Footprints className="w-4 h-4" />
              <span>登岛漫游</span>
            </button>

            <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF7]/90 backdrop-blur-sm border border-[#E6DFD1] text-[#1F2D3A] text-[10px] sm:text-xs font-extrabold shadow-xs">
              <span>🖐️ 360° 旋转 · 点「登岛漫游」进岛奔跑捡星星</span>
            </div>

            <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  const next = !isNight;
                  setIsNight(next);
                  speakZh(next ? '哇！星星、月亮和萤火虫出来啦，奇幻岛变成童话夜景啦！' : '早安！彩虹和太阳公公升起来啦！');
                }}
                title={isNight ? '切换白天' : '切换夜晚星空'}
                className={`btn-tactile inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-extrabold border shadow-sm cursor-pointer ${
                  isNight
                    ? 'bg-[#1E293B] text-[#FDE047] border-[#475569]'
                    : 'bg-[#FFFDF7]/92 text-[#B85408] border-[#E6DFD1]'
                }`}
              >
                {isNight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isNight ? '白天' : '夜景'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  const next = !isFlying;
                  setIsFlying(next);
                  if (next) speakZh('起飞啦！爸爸、宝贝和绒绒一起环岛飞行看风景！');
                }}
                title="一键环岛飞行"
                className={`btn-tactile inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-extrabold border shadow-sm cursor-pointer ${
                  isFlying
                    ? 'bg-[#248F5F] text-white border-[#248F5F]'
                    : 'bg-[#FFFDF7]/92 text-[#1F2D3A] border-[#E6DFD1]'
                }`}
              >
                <Plane className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isFlying ? '停止飞行' : '环岛飞'}</span>
              </button>

              <button
                type="button"
                onClick={resetCamera}
                title="复位全景视角"
                className="btn-tactile p-1.5 sm:px-2.5 sm:py-1.5 rounded-full bg-[#FFFDF7]/92 text-[#1F2D3A] border border-[#E6DFD1] shadow-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  setViewMode('2d');
                }}
                title="切换 2D 手绘地图"
                className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FFFDF7]/92 text-[#526475] border border-[#E6DFD1] text-[11px] font-extrabold shadow-sm cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>2D</span>
              </button>
            </div>
          </>
        )}

        {/* === FULLSCREEN IMMERSIVE WALK-AROUND HUD === */}
        {walkMode && (
          <>
            {/* Top HUD Bar */}
            <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
              <button
                type="button"
                onClick={exitWalkMode}
                className="pointer-events-auto btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFDF7]/95 text-[#1F2D3A] border border-[#E6DFD1] text-xs sm:text-sm font-black shadow-md cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>退出漫游</span>
              </button>

              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1F2D3A]/85 backdrop-blur-sm text-[#FDE68A] text-xs sm:text-sm font-black shadow-md">
                <Star className="w-4 h-4 fill-current" />
                <span>
                  岛屿寻星 {collectedCount} / {STAR_COORDS.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  setIsNight((n) => !n);
                }}
                className={`pointer-events-auto btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs sm:text-sm font-black border shadow-md cursor-pointer ${
                  isNight
                    ? 'bg-[#1E293B] text-[#FDE047] border-[#475569]'
                    : 'bg-[#FFFDF7]/95 text-[#B85408] border-[#E6DFD1]'
                }`}
              >
                {isNight ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span className="hidden sm:inline">{isNight ? '白天' : '夜景'}</span>
              </button>
            </div>

            {/* Top-Left WildBlocks-Style Starter Adventure Quest Pill */}
            <div className="pointer-events-none absolute top-[max(4rem,calc(env(safe-area-inset-top)+3.3rem))] left-3 z-30 bg-[#FFFDF7]/92 backdrop-blur-sm border border-[#E6DFD1] rounded-2xl px-3 py-2 shadow-md max-w-[205px]">
              <div className="text-[11px] font-black text-[#1F2D3A] flex items-center gap-1">
                <Gift className="w-3.5 h-3.5 text-[#E06D14]" />
                <span>{builderQuestClaimed ? '🏆 建筑师大满贯！' : '探险任务（+8星+8木）'}</span>
              </div>
              <div className="mt-1 space-y-0.5 text-[10px] font-bold text-[#526475]">
                <div className={openedChestCount >= 1 ? 'text-[#248F5F] line-through' : ''}>
                  {openedChestCount >= 1 ? '✅' : '🎁'} 开知识宝箱 ({Math.min(1, openedChestCount)}/1)
                </div>
                <div className={placedBlocks.length >= 3 ? 'text-[#248F5F] line-through' : ''}>
                  {placedBlocks.length >= 3 ? '✅' : '🧱'} 亲手搭积木 ({Math.min(3, placedBlocks.length)}/3)
                </div>
                <div className={collectedCount >= 3 ? 'text-[#248F5F] line-through' : ''}>
                  {collectedCount >= 3 ? '✅' : '⭐'} 捡岛屿金星 ({Math.min(3, collectedCount)}/3)
                </div>
              </div>
            </div>

            {/* Live Interactive Mini-Map Radar (Top-Right below Day/Night button!) */}
            <div
              className="absolute top-[max(4rem,calc(env(safe-area-inset-top)+3.3rem))] right-3 z-30 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#1F2D3A]/65 backdrop-blur-md border-2 border-white/85 shadow-xl overflow-hidden"
              aria-label="迷你小岛雷达地图"
            >
              {/* Inner green island circle */}
              <div className="absolute inset-2 rounded-full bg-[#68BA5B]/75 border border-[#A7F3D0]/50" />

              {/* Unopened Knowledge Chests (cyan dots) on radar */}
              {CHEST_COORDS.map(([cx, cz], i) =>
                openedChestFlags[i] ? null : (
                  <span
                    key={`rc-${i}`}
                    className="pointer-events-none absolute w-2 h-2 rounded-xs bg-[#38BDF8] border border-white -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${((cx + 12.5) / 25) * 100}%`,
                      top: `${((cz + 12.5) / 25) * 100}%`,
                    }}
                  />
                )
              )}

              {/* Uncollected golden stars on radar */}
              {STAR_COORDS.map(([sx, sz], i) =>
                collectedStarFlags[i] ? null : (
                  <span
                    key={`rs-${i}`}
                    className="pointer-events-none absolute w-1.5 h-1.5 rounded-full bg-[#FDE047] -translate-x-1/2 -translate-y-1/2 shadow-xs"
                    style={{
                      left: `${((sx + 12.5) / 25) * 100}%`,
                      top: `${((sz + 12.5) / 25) * 100}%`,
                    }}
                  />
                )
              )}

              {/* 6 Tappable Landmark Dots on radar (tap to auto-walk there!) */}
              {landmarks.map((lm) => (
                <button
                  key={`rl-${lm.id}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    walkToLandmark(lm);
                  }}
                  title={`自动跑向${lm.shortName}`}
                  className="absolute w-3.5 h-3.5 rounded-full border border-white -translate-x-1/2 -translate-y-1/2 shadow-sm cursor-pointer hover:scale-125 transition"
                  style={{
                    backgroundColor: lm.accent,
                    left: `${((lm.pos[0] + 12.5) / 25) * 100}%`,
                    top: `${((lm.pos[2] + 12.5) / 25) * 100}%`,
                  }}
                />
              ))}

              {/* Live Moving Player Position Dot */}
              <div
                ref={radarPlayerRef}
                className="pointer-events-none absolute w-3.5 h-3.5 rounded-full bg-white border-2 border-[#E06D14] -translate-x-1/2 -translate-y-1/2 shadow-md z-10"
                style={{ left: '50%', top: '68%' }}
              />
            </div>

            {/* Right-Side Quick Zoom Controls (also supports two-finger pinch!) */}
            <div className="absolute top-[max(11rem,calc(env(safe-area-inset-top)+10.3rem))] right-3 z-30 flex flex-col items-center gap-1.5 bg-[#FFFDF7]/92 backdrop-blur-sm border border-[#E6DFD1] rounded-full p-1.5 shadow-md">
              <button
                type="button"
                onClick={() => adjustWalkZoom(-0.28)}
                disabled={walkZoom <= 0.68}
                title="拉近视角"
                aria-label="拉近视角"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#ECF9F2] text-[#1F2D3A] flex items-center justify-center border border-[#EDE6D6] disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-black text-[#526475] tabular-nums leading-none">
                {walkZoom >= 1.8 ? '全景' : walkZoom <= 0.95 ? '近景' : '视野'}
              </span>
              <button
                type="button"
                onClick={() => adjustWalkZoom(0.28)}
                disabled={walkZoom >= 2.38}
                title="拉远开阔视野"
                aria-label="拉远开阔视野"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#ECF9F2] text-[#1F2D3A] flex items-center justify-center border border-[#EDE6D6] disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom-Left Virtual Thumb Joystick (native non-passive touch listeners via joyElRef!) */}
            {!buildMode && (
            <div
              ref={joyElRef}
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              className="absolute bottom-[max(1.4rem,env(safe-area-inset-bottom))] left-5 z-30 w-32 h-32 rounded-full bg-white/32 backdrop-blur-sm border-2 border-white/85 shadow-xl flex items-center justify-center touch-none select-none cursor-pointer"
              aria-label="虚拟方向摇杆"
            >
              <span className="pointer-events-none absolute top-1.5 text-[9px] text-white/85 font-black">▲</span>
              <span className="pointer-events-none absolute bottom-1.5 text-[9px] text-white/85 font-black">▼</span>
              <span className="pointer-events-none absolute left-2 text-[9px] text-white/85 font-black">◀</span>
              <span className="pointer-events-none absolute right-2 text-[9px] text-white/85 font-black">▶</span>
              <div
                className="w-12 h-12 rounded-full bg-[#FFFDF7] border-2 border-[#248F5F] shadow-md flex items-center justify-center text-lg pointer-events-none"
                style={{ transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)` }}
              >
                🧭
              </div>
              {!nearbyLandmark && (
                <span className="pointer-events-none absolute -top-6 whitespace-nowrap text-[11px] font-black text-white drop-shadow">
                  滑屏 / 摇杆奔跑 · 点草地走
                </span>
              )}
            </div>
            )}

            {/* Bottom-Right Action Stack: Build Blocks + Jump */}
            {!buildMode && (
              <div className="absolute bottom-[max(1.7rem,env(safe-area-inset-bottom))] right-4 z-30 flex items-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setBuildMode(true);
                    speakZh('进入积木建造模式啦！点草地或者点放前方，就能亲手搭建你的奇幻小屋！');
                  }}
                  className="btn-tactile relative w-16 h-16 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white border-[3px] border-white shadow-xl flex flex-col items-center justify-center font-black text-[11px] cursor-pointer"
                >
                  <Boxes className="w-5 h-5" />
                  <span className="mt-0.5">搭积木</span>
                  <span className="absolute -top-1.5 -right-1.5 min-w-6 h-6 px-1 rounded-full bg-[#FACC15] text-[#1F2D3A] border-2 border-white text-[11px] font-black flex items-center justify-center shadow-xs">
                    {blockStock}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={triggerJumpAndCheer}
                  className="btn-tactile w-16 h-16 rounded-full bg-[#E06D14] hover:bg-[#C45B0B] text-white border-[3px] border-white shadow-xl flex flex-col items-center justify-center font-black text-[11px] cursor-pointer"
                >
                  <span className="text-lg leading-none">⬆️</span>
                  <span className="mt-0.5">跳一跳</span>
                </button>
              </div>
            )}

            {/* WildBlocks-Inspired 3D Block Building Hotbar */}
            {buildMode && (
              <div className="absolute bottom-[max(0.85rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-md bg-[#FFFDF7]/96 backdrop-blur-md rounded-3xl p-3 border-2 border-white shadow-2xl space-y-2.5 animate-pop-in">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#1F2D3A]">
                    <span>🧱 积木工坊</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFF4E6] text-[#C2570D]">
                      剩余 {blockStock} 块
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => placeBlockInFrontRef.current?.()}
                      className="btn-tactile inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#248F5F] text-white text-xs font-black cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      放前方
                    </button>
                    <button
                      type="button"
                      onClick={handleUndoBlock}
                      disabled={placedBlocks.length === 0}
                      className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FAF6EC] border border-[#E5DEC9] text-[#1F2D3A] text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      撤销
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setBuildMode(false);
                      }}
                      className="p-1.5 rounded-full bg-[#FAF6EC] border border-[#E5DEC9] text-[#526475] cursor-pointer"
                      aria-label="退出建造模式"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 6 Block Palette Slots */}
                <div className="grid grid-cols-6 gap-1.5">
                  {BLOCK_PALETTE.map((item) => {
                    const active = selectedBlockType === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          playTap();
                          setSelectedBlockType(item.id);
                        }}
                        className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl border-2 transition cursor-pointer ${
                          active
                            ? 'bg-[#ECF9F2] border-[#248F5F] scale-105 shadow-xs'
                            : 'bg-white border-[#EDE6D6]'
                        }`}
                      >
                        <span className="text-xl leading-none">{item.emoji}</span>
                        <span className="mt-1 text-[10px] font-extrabold text-[#1F2D3A] whitespace-nowrap">
                          {item.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] font-bold text-[#526475] text-center">
                  点「放前方」或直接点草地即可堆叠积木 · 积木不够就去找岛上发光宝箱答题赢取！
                </p>
              </div>
            )}

            {/* Knowledge Treasure Chest Micro-Challenge Modal */}
            {activeChestModal && (
              <div className="fixed inset-0 z-50 bg-[#1F2D3A]/60 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="w-full max-w-md bg-[#FFFDF7] rounded-[2rem] p-5 sm:p-6 border-2 border-white shadow-2xl space-y-4 animate-pop-in">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-white text-xs font-black"
                      style={{ backgroundColor: activeChestModal.challenge.badgeColor }}
                    >
                      <Gift className="w-3.5 h-3.5" />
                      {activeChestModal.challenge.category}（答对 +{activeChestModal.challenge.rewardBlocks} 积木）
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveChestModal(null)}
                      className="p-1.5 rounded-full bg-[#FAF6EC] text-[#526475] cursor-pointer"
                      aria-label="关闭宝箱"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-start justify-between gap-3 bg-white rounded-2xl p-4 border border-[#EDE6D6]">
                    <p className="text-base sm:text-lg font-black text-[#1F2D3A] leading-relaxed">
                      {activeChestModal.challenge.prompt}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeChestModal.challenge.speechLang === 'en') {
                          speakEn(activeChestModal.challenge.speech);
                        } else {
                          speakZh(activeChestModal.challenge.speech);
                        }
                      }}
                      className="shrink-0 p-2 rounded-full bg-[#FFF4E6] text-[#E06D14] cursor-pointer"
                      aria-label="再听一遍题目"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {activeChestModal.challenge.options.map((opt, idx) => {
                      const isWrong = activeChestModal.wrongIdx === idx;
                      return (
                        <button
                          key={`${opt.label}-${idx}`}
                          type="button"
                          onClick={() => handleChestOptionPick(idx, opt.isCorrect)}
                          className={`btn-tactile w-full p-3.5 rounded-2xl border-2 text-left font-black text-base sm:text-lg flex items-center gap-3 cursor-pointer transition ${
                            isWrong
                              ? 'bg-[#FEE2E2] border-[#EF4444] text-[#B91C1C]'
                              : 'bg-white border-[#E6DFD1] hover:border-[#248F5F] text-[#1F2D3A]'
                          }`}
                        >
                          {opt.emoji && <span className="text-2xl">{opt.emoji}</span>}
                          <span className="flex-1">{opt.label}</span>
                          <CheckCircle2 className="w-5 h-5 text-[#CBD5E1]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Proximity Auto-Door Card when walking near a landmark (hidden in buildMode to avoid clutter) */}
            {nearbyLandmark && !buildMode && (
              <div className="absolute bottom-[max(9.2rem,calc(env(safe-area-inset-bottom)+8.4rem))] sm:bottom-8 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-sm bg-[#FFFDF7]/96 backdrop-blur-md rounded-3xl p-3.5 sm:p-4 border-2 border-white shadow-2xl flex items-center justify-between gap-3 animate-pop-in">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0 border"
                    style={{ backgroundColor: nearbyLandmark.bg, borderColor: nearbyLandmark.accent }}
                  >
                    {nearbyLandmark.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-[#248F5F]">已走到门口啦！</div>
                    <div className="text-sm sm:text-base font-black text-[#1F2D3A] truncate">
                      {nearbyLandmark.name}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playCelebration();
                    setWalkMode(false);
                    onEnterIsland(nearbyLandmark.id);
                  }}
                  className="btn-tactile shrink-0 px-4 py-2.5 rounded-full text-white font-black text-xs sm:text-sm shadow-md cursor-pointer"
                  style={{ backgroundColor: nearbyLandmark.accent }}
                >
                  🚪 推门进入
                </button>
              </div>
            )}
          </>
        )}

        {/* Easter Egg / Navigation Floating Toast */}
        {easterEggMsg && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-[#1F2D3A]/92 text-[#FDE68A] text-xs sm:text-sm font-extrabold shadow-lg whitespace-nowrap animate-pop-in">
            {easterEggMsg}
          </div>
        )}

        {/* 3D-Projected Father-Son & Rongrong Explorer Avatar (panoramic mode) */}
        <div
          ref={avatarOverlayRef}
          className="pointer-events-none absolute top-0 left-0 z-20 will-change-transform transition-opacity duration-200"
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden border-[2.5px] border-white shadow-lg ring-2 ring-[#E06D14] bg-[#FFF4E4]">
            <img
              src={assetUrl('/images/family-duo.jpg')}
              alt="父子探险团位置"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* 6 3D-Projected Landmark Pins */}
        {landmarks.map((lm) => {
          const isSelected = lm.id === selectedId;
          return (
            <button
              key={lm.id}
              ref={(el) => {
                labelRefs.current[lm.id] = el;
              }}
              type="button"
              onClick={() => {
                playTap();
                if (walkMode) {
                  walkToLandmark(lm);
                } else if (selectedId === lm.id) {
                  onEnterIsland(lm.id);
                } else {
                  focusLandmark(lm, true);
                }
              }}
              aria-label={`探索${lm.name}`}
              className={`absolute top-0 left-0 z-10 will-change-transform cursor-pointer focus:outline-none ${
                isSelected ? 'z-20' : ''
              }`}
            >
              <div
                className={`flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border-2 shadow-md backdrop-blur-xs transition-colors ${
                  isSelected
                    ? 'text-white border-white scale-110'
                    : 'bg-[#FFFDF7]/92 text-[#1F2D3A] border-white/95 hover:bg-white'
                }`}
                style={{ backgroundColor: isSelected ? lm.accent : undefined }}
              >
                <span className="text-xs sm:text-base leading-none">{lm.emoji}</span>
                <span className="text-[11px] sm:text-xs font-black whitespace-nowrap">
                  {lm.shortName}
                </span>
                {lm.isQuestTarget && !isSelected && (
                  <span className="w-2 h-2 rounded-full bg-[#E06D14] shrink-0" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Landmark Action Dock (only in panoramic mode) */}
      {!walkMode && (
        <div className="bg-[#FFFDF7] p-4 sm:p-5 border-t border-[#E6DFD1] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl shrink-0 border-2 shadow-xs"
              style={{ backgroundColor: activeLandmark.bg, borderColor: activeLandmark.accent }}
            >
              {activeLandmark.emoji}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg sm:text-xl font-black text-[#1F2D3A]">{activeLandmark.name}</h3>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                  style={{ backgroundColor: activeLandmark.bg, color: activeLandmark.accent }}
                >
                  {activeLandmark.progressText}
                </span>
                {activeLandmark.isQuestTarget && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FFF4E6] text-[#C2570D] text-[11px] font-extrabold">
                    <Sparkles className="w-3 h-3" />
                    今日推荐
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playCelebration();
                    speakZh(activeLandmark.speech);
                  }}
                  className="p-1 rounded-full bg-[#FFF4E6] text-[#E06D14] cursor-pointer"
                  aria-label="听介绍"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#526475] leading-relaxed">
                {activeLandmark.desc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onEnterIsland(activeLandmark.id)}
            className="btn-tactile shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-extrabold text-sm sm:text-base shadow-md cursor-pointer"
            style={{ backgroundColor: activeLandmark.accent }}
          >
            <span>进入{activeLandmark.shortName}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
