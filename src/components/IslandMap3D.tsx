import { isPaused } from '../utils/activity';
import { useOnPause } from '../utils/useOnPause';
import { totals } from '../data/courseIndex';
import { loadExtra } from '../store/backup';
import { keys, persist } from '../store/storage';
import { deviceProfile, pixelRatio, runScene } from '../utils/sceneLoop';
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
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { TabId } from '../types';
import { useApp } from '../store/AppContext';
import {
  ARCHIPELAGO_ISLANDS,
  BLOCK_GRID,
  BLOCK_PALETTE,
  CHEST_COORDS,
  SCENIC_SPOTS,
  SEA_BRIDGES,
  STAR_COORDS,
  WORLD_BOUNDARY,
  generateChestChallenge,
  getSurfaceState,
  isPointOnAnyIsland,
  type BlockTypeId,
  type ChestMicroChallenge,
  type PlacedBlock,
} from '../data/islandQuestsData';
import { buildArchipelagoWorld } from '../utils/islandWorldBuilder';
import { assetUrl } from '../utils/asset';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakEn, speakZh } from '../utils/speech';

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
  onExit: (failed: boolean) => void;
  onEnterIsland: (tab: TabId) => void;
}


export const IslandMap3D: React.FC<IslandMap3DProps> = ({ onEnterIsland, onExit }) => {
  const { state, awardStars, setImmersiveMode } = useApp();
  const [walkMode, setWalkMode] = useState(false);
  const [sprintMode, setSprintMode] = useState(false);
  const [nearbyLandmarkId, setNearbyLandmarkId] = useState<TabId | null>(null);
  const [collectedStarFlags, setCollectedStarFlags] = useState<boolean[]>(() =>
    STAR_COORDS.map(() => false)
  );
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [walkZoom, setWalkZoom] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 520 ? 1.5 : 1.15
  );
  const [isNight, setIsNight] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [isSailing, setIsSailing] = useState(false);
  const [currentZoneLabel, setCurrentZoneLabel] = useState('🐰 萌宠主岛');
  const [easterEggMsg, setEasterEggMsg] = useState<string | null>(null);

  // WildBlocks-inspired Learning-to-Build State
  const [buildMode, setBuildMode] = useState(false);
  const [selectedBlockType, setSelectedBlockType] = useState<BlockTypeId>('wood');
  const [initialBuild] = useState(() => loadExtra('builder', { blocks: [], stock: 8 }));
  const [placedBlocks, setPlacedBlocks] = useState<PlacedBlock[]>(initialBuild.blocks);
  const [blockStock, setBlockStock] = useState(initialBuild.stock);
  const [openedChestFlags, setOpenedChestFlags] = useState<boolean[]>(() =>
    CHEST_COORDS.map(() => false)
  );
  const [activeChestModal, setActiveChestModal] = useState<{
    chestIdx: number;
    challenge: ChestMicroChallenge;
    wrongIdx: number | null;
  } | null>(null);
  const [builderQuestClaimed, setBuilderQuestClaimed] = useState(false);

  const collectedCount = collectedStarFlags.filter(Boolean).length;
  const openedChestCount = openedChestFlags.filter(Boolean).length;

  useEffect(() => {
    persist(keys.builder, { blocks: placedBlocks, stock: blockStock });
  }, [placedBlocks, blockStock]);

  const masteredHanzi = Object.values(state.hanziProgress).filter((h) => h.mastered).length;
  const totalStories = totals.stories + state.aiStories.length;
  const totalMath = totals.math;
  const quest = state.dailyQuest;

  const landmarks: LandmarkDef[] = useMemo(() => {
    const progressByTab: Record<TabId, { progressText: string; isQuestTarget: boolean }> = {
      hanzi: {
        progressText: `${masteredHanzi}/${totals.hanzi} 字`,
        isQuestTarget: !quest.hanziDone,
      },
      encyclopedia: {
        progressText: `${(state.learnedEncyclopediaIds || []).length}/${totals.encyclopedia} 词条`,
        isQuestTarget: false,
      },
      story: {
        progressText: `${state.completedStories.length}/${totalStories} 本`,
        isQuestTarget: !quest.storyOrEnglishDone,
      },
      math: {
        progressText: `${state.completedSudoku} 局 · ${state.solvedMathIds.length}/${totalMath}`,
        isQuestTarget: !quest.mathDone,
      },
      pet: {
        progressText: `Lv.${state.pet.level} · ${state.unlockedStickers.length} 贴纸`,
        isQuestTarget: false,
      },
      english: {
        progressText: `${state.learnedEnglishWords.length}/${totals.english} 词`,
        isQuestTarget: false,
      },
      blocks: {
        progressText: `${(state.completedBlueprints || []).length}/${totals.blueprints} 模型`,
        isQuestTarget: false,
      },
      home: { progressText: '', isQuestTarget: false },
      practice: { progressText: '', isQuestTarget: false },
      parent: { progressText: '', isQuestTarget: false },
    };

    return ARCHIPELAGO_ISLANDS.map((isl) => ({
      id: isl.id,
      name: isl.name,
      shortName: isl.shortName,
      emoji: isl.emoji,
      pos: [isl.cx, 0.36, isl.cz],
      labelHeight: isl.labelHeight,
      cameraOffset: isl.cameraOffset,
      accent: isl.accent,
      bg: isl.bg,
      desc: isl.desc,
      speech: isl.speech,
      progressText: progressByTab[isl.id]?.progressText || '',
      isQuestTarget: Boolean(progressByTab[isl.id]?.isQuestTarget),
    }));
  }, [
    masteredHanzi,
    quest.hanziDone,
    quest.mathDone,
    quest.storyOrEnglishDone,
    state.completedStories.length,
    state.completedSudoku,
    state.completedBlueprints,
    state.learnedEncyclopediaIds,
    state.learnedEnglishWords.length,
    state.pet.level,
    state.solvedMathIds.length,
    state.unlockedStickers.length,
    totalMath,
    totalStories,
  ]);

  const [selectedId, setSelectedId] = useState<TabId>(() => {
    if (!quest.hanziDone) return 'hanzi';
    if (!quest.mathDone) return 'math';
    if (!quest.storyOrEnglishDone) return 'story';
    return 'encyclopedia';
  });

  const activeLandmark = landmarks.find((l) => l.id === selectedId) || landmarks[0];

  // Refs for Three.js & 60fps direct-DOM projection
  const stage = useRef<HTMLDivElement>(null);
  const walkButton = useRef<HTMLButtonElement>(null);
  const chest = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const joyElRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const avatarOverlayRef = useRef<HTMLDivElement | null>(null);
  const radarPlayerRef = useRef<HTMLDivElement | null>(null);

  const isNightRef = useRef(isNight);
  const isFlyingRef = useRef(isFlying);
  const isSailingRef = useRef(false);
  const currentZoneRef = useRef('🐰 萌宠主岛');
  const lastIslandIdRef = useRef<TabId>('pet');
  const walkModeRef = useRef(walkMode);
  const sprintModeRef = useRef(sprintMode);
  const selectedIdRef = useRef(selectedId);
  const nearbyIdRef = useRef<TabId | null>(null);
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  useOnPause(() => {
    keysRef.current.clear();
    joyCenterRef.current = null;
    joyVecRef.current = {x:0,y:0};
    setJoyKnob({x:0,y:0});
    setIsFlying(false);
  });
  const keysRef = useRef<Set<string>>(new Set());
  const walkTargetRef = useRef<THREE.Vector3 | null>(null);
  const walkWaypointsRef = useRef<THREE.Vector3[]>([]);
  const groundYRef = useRef(0.36);
  const playerPosRef = useRef<{ x: number; z: number }>({ x: 0, z: 4.4 });
  const jumpVelRef = useRef(0);
  const playerYOffsetRef = useRef(0);
  const joyCenterRef = useRef<{ x: number; y: number } | null>(null);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const spawnBurstRef = useRef<((pos: [number, number, number]) => void) | null>(null);
  const setTargetRingRef = useRef<((x: number, z: number) => void) | null>(null);
  const boostWindmillRef = useRef(0);
  const boostBalloonRef = useRef(0);
  const boostCarouselRef = useRef(0);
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
    isNightRef.current = isNight;
  }, [isNight]);

  useEffect(() => {
    isFlyingRef.current = isFlying;
  }, [isFlying]);

  useEffect(() => {
    sprintModeRef.current = sprintMode;
  }, [sprintMode]);

  useEffect(() => {
    walkZoomRef.current = walkZoom;
  }, [walkZoom]);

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

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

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
      walkWaypointsRef.current = [];
      joyVecRef.current = { x: 0, y: 0 };
      setJoyKnob({ x: 0, y: 0 });
      setNearbyLandmarkId(null);
      nearbyIdRef.current = null;
      setBuildMode(false);
    }
    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      setImmersiveMode(false);
    };
  }, [walkMode, setImmersiveMode]);

  // WildBlocks Starter Quest Completion Bonus (+10 stars + 10 blocks!)
  useEffect(() => {
    if (
      !builderQuestClaimed &&
      openedChestCount >= 1 &&
      placedBlocks.length >= 3 &&
      collectedCount >= 3
    ) {
      setBuilderQuestClaimed(true);
      setBlockStock((s) => s + 10);
      playCelebration();
      awardStars(10, '完成「小小岛屿建筑师」全部探险任务！奖励 10 星 + 10 积木！');
      speakZh('太棒啦！你和小兔子绒绒完成了知识寻宝、捡星星和亲手搭积木三大探险任务，获得超级大奖励！');
    }
  }, [builderQuestClaimed, openedChestCount, placedBlocks.length, collectedCount, awardStars]);

  // Keep the renderer mounted while the map takes over the screen. Leave
  // the eye-care overlay (outside the app shell) available above both layers.
  const chestOpen = !!activeChestModal;
  React.useLayoutEffect(() => {
    if (!walkMode) return;
    const panel = chestOpen ? chest.current : stage.current;
    if (!panel) return;
    const disabled: HTMLElement[] = [];
    let node: HTMLElement | null = panel;
    while (node?.parentElement && !node.classList.contains('app-shell')) {
      for (const sibling of node.parentElement.children) {
        if (sibling instanceof HTMLElement && sibling !== node && !sibling.inert) {
          sibling.inert = true;
          disabled.push(sibling);
        }
      }
      node = node.parentElement;
    }
    panel.focus({preventScroll:true});
    return () => {
      for (const sibling of disabled) sibling.inert = false;
    };
  }, [walkMode,chestOpen]);

  // Keyboard controls (WASD / Arrows / Space / Shift)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused()) return;
      if (!walkModeRef.current) return;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        e.preventDefault();
        if (e.repeat) return;
        if (activeChestModalOpenRef.current) setActiveChestModal(null);
        else if (buildModeRef.current) setBuildMode(false);
        else exitWalkMode();
        return;
      }
      if (activeChestModalOpenRef.current || (k === ' ' && e.target instanceof HTMLButtonElement)) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        walkTargetRef.current = null;
        walkWaypointsRef.current = [];
        if (k === ' ' && playerYOffsetRef.current <= 0.01) {
          jumpVelRef.current = 5.2;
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

  const adjustWalkZoom = (delta: number) => {
    playTap();
    setWalkZoom((prev) => {
      const next = Math.max(0.7, Math.min(3.2, Number((prev + delta).toFixed(2))));
      walkZoomRef.current = next;
      return next;
    });
  };

  const openKnowledgeChest = (chestIdx: number) => {
    if (openedChestFlagsRef.current[chestIdx] || activeChestModalOpenRef.current) return;
    playTap();
    walkTargetRef.current = null;
    walkWaypointsRef.current = [];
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
    if (!isPointOnAnyIsland(gx, gz)) {
      playTryAgain();
      showBannerToast('🌊 海面和桥上不能搭积木哦，请到任意一座小岛草地或沙滩上搭建吧！');
      return;
    }
    if (blockStockRef.current <= 0) {
      playTryAgain();
      showBannerToast('🧱 积木用完啦！快去找岛上的「🎁 知识宝箱」答题赢积木吧！');
      speakZh('积木用完啦！快去找岛上发光的宝箱，答对一道小题目就能赢取新积木哦！');
      return;
    }
    const existingStack = placedBlocksRef.current.filter(
      (b) => Math.abs(b.x - gx) < 0.05 && Math.abs(b.z - gz) < 0.05
    );
    if (existingStack.length >= 6) {
      playTryAgain();
      showBannerToast('这里已经搭了 6 层高啦，换旁边一块继续搭吧！');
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
    setPlacedBlocks((prev) => [...prev, nextBlock].slice(-120));
    spawnBurstRef.current?.([gx, 0.5 + nextBlock.y * BLOCK_GRID, gz]);
  };

  const handleUndoBlock = () => {
    if (placedBlocks.length === 0) return;
    playTap();
    setPlacedBlocks((prev) => prev.slice(0, -1));
    setBlockStock((s) => s + 1);
  };

  const focusLandmark = (lm: LandmarkDef, speak = true) => {
    setSelectedId(lm.id);
    setIsFlying(false);
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...lm.cameraOffset),
      target: new THREE.Vector3(lm.pos[0], 0.8, lm.pos[2]),
    };
    spawnBurstRef.current?.(lm.pos);
    if (speak) speakZh(lm.speech);
  };

  const walkToLandmark = (lm: LandmarkDef) => {
    playTap();
    const curSurf = getSurfaceState(playerPosRef.current.x, playerPosRef.current.z);
    const curIsland = curSurf.islandId;
    const tx = lm.pos[0];
    const tz = lm.pos[2] + (lm.id === 'blocks' ? 3.8 : lm.id === 'pet' ? 3.2 : 2.2);
    const finalPt = new THREE.Vector3(tx, 0.36, tz);

    const bridgeByTarget: Partial<Record<TabId, typeof SEA_BRIDGES[number]>> = {
      hanzi: SEA_BRIDGES[0],
      encyclopedia: SEA_BRIDGES[1],
      math: SEA_BRIDGES[2],
      blocks: SEA_BRIDGES[3],
    };

    const waypoints: THREE.Vector3[] = [];
    let routeNote = `⛵ 正开着小帆船驶向「${lm.shortName}」...`;

    if (curIsland === lm.id) {
      waypoints.push(finalPt);
      routeNote = `🧭 正在跑向「${lm.shortName}」中心...`;
    } else if (curIsland === 'pet' && bridgeByTarget[lm.id]) {
      const b = bridgeByTarget[lm.id]!;
      waypoints.push(
        new THREE.Vector3(b.from[0], 0.38, b.from[1]),
        new THREE.Vector3(b.to[0], 0.38, b.to[1]),
        finalPt
      );
      routeNote = `🌉 正在走过「${b.name}」前往「${lm.shortName}」...`;
    } else if (lm.id === 'pet' && curIsland && bridgeByTarget[curIsland]) {
      const b = bridgeByTarget[curIsland]!;
      waypoints.push(
        new THREE.Vector3(b.to[0], 0.38, b.to[1]),
        new THREE.Vector3(b.from[0], 0.38, b.from[1]),
        finalPt
      );
      routeNote = `🌉 正在走过「${b.name}」返回「萌宠主岛」...`;
    } else if (curIsland === 'pet' && lm.id === 'story') {
      waypoints.push(new THREE.Vector3(7.2, 0.2, -3.5), new THREE.Vector3(11.0, 0.2, -6.5), finalPt);
      routeNote = `⛵ 正从码头扬帆出海，前往「粉色樱花故事岛」...`;
    } else if (curIsland === 'pet' && lm.id === 'english') {
      waypoints.push(new THREE.Vector3(6.8, 0.2, 4.4), new THREE.Vector3(10.6, 0.2, 7.6), finalPt);
      routeNote = `⛵ 正从码头扬帆出海，前往「热带海豚英语岛」...`;
    } else {
      waypoints.push(finalPt);
    }

    walkTargetRef.current = waypoints[0];
    walkWaypointsRef.current = waypoints.slice(1);
    setTargetRingRef.current?.(tx, tz);
    showBannerToast(routeNote);
  };

  const resetCamera = () => {
    playTap();
    setIsFlying(false);
    const isNarrow = (mountRef.current?.clientWidth || 600) < 520;
    cameraGoalRef.current = {
      pos: isNarrow ? new THREE.Vector3(0, 50, 64) : new THREE.Vector3(0, 41, 52),
      target: new THREE.Vector3(0, 0.2, 0.5),
    };
  };

  const enterWalkMode = () => {
    playCelebration();
    setIsFlying(false);
    cameraGoalRef.current = null;
    setWalkMode(true);
    speakZh('群岛漫游开始啦！和小兔子绒绒一起走跨海大桥去汉字岛、百科岛、数学岛和积木岛，或者开小帆船去故事岛和英语岛吧！');
  };

  const exitWalkMode = () => {
    playTap();
    keysRef.current.clear();
    setWalkMode(false);
    requestAnimationFrame(()=>walkButton.current?.focus({preventScroll:true}));
    const isNarrow = (mountRef.current?.clientWidth || 600) < 520;
    cameraGoalRef.current = {
      pos: isNarrow ? new THREE.Vector3(0, 50, 64) : new THREE.Vector3(0, 41, 52),
      target: new THREE.Vector3(0, 0.2, 0.5),
    };
  };

  const triggerJumpAndCheer = () => {
    if (playerYOffsetRef.current <= 0.01) {
      jumpVelRef.current = 5.4;
    }
    cheerSpinRef.current = 1.0;
    playCelebration();
  };

  // Unified Joystick helpers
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
    walkWaypointsRef.current = [];
    updateJoyFromPoint(clientX, clientY);
  };

  const endJoy = () => {
    joyCenterRef.current = null;
    joyVecRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  // Native non-passive touch listeners on Virtual Joystick (100% immune to iOS/WeChat scroll cancel!)
  useEffect(() => {
    if (!walkMode || buildMode) return;
    const el = joyElRef.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const t = e.touches[0];
      if (t) beginJoyAtElement(el, t.clientX, t.clientY);
    };
    const onMove = (e: TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const t = e.touches[0];
      if (t) updateJoyFromPoint(t.clientX, t.clientY);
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

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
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
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 300;
    const scene = new THREE.Scene();

    const isNarrow = width < 520;
    const initAspect = width / height;
    const camera = new THREE.PerspectiveCamera(initAspect < 0.85 ? 58 : 44, initAspect, 0.1, 320);
    if (isNarrow) {
      camera.position.set(0, 50, 64);
    } else {
      camera.position.set(0, 41, 52);
    }

    const profile = deviceProfile();
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    let cw = width, ch = height;
    function resizeRenderer(w: number, h: number) {
      cw = w;
      ch = h;
      const ratio = pixelRatio(w, h, window.devicePixelRatio, profile);
      renderer.setDrawingBufferSize(w, h, ratio);
      renderer.domElement.style.width = w + 'px';
      renderer.domElement.style.height = h + 'px';
    }
    resizeRenderer(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 12;
    controls.maxDistance = 88;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.target.set(0, 0.2, 0.5);

    const onControlStart = () => {
      cameraGoalRef.current = null;
      setIsFlying(false);
    };
    controls.addEventListener('start', onControlStart);

    // Build the 6-Island 3D Archipelago with Cross-Sea Bridges & Amphibious Sailboat!
    const world = buildArchipelagoWorld(scene, openedChestFlagsRef.current, placedBlocksRef.current, profile.shadowSize);
    spawnBurstRef.current = world.spawnBurst;
    syncBlocksMeshRef.current = world.rebuildPlacedBlocks;

    setTargetRingRef.current = (x: number, z: number) => {
      const ts = getSurfaceState(x, z);
      world.targetRing.position.set(x, ts.y + 0.06, z);
      world.targetRing.visible = true;
    };

    openChestVisualRef.current = (idx: number) => {
      const cv = world.chestVisuals[idx];
      if (!cv) return;
      cv.opened = true;
      cv.gem.visible = false;
      world.spawnBurst([cv.pos[0], 0.8, cv.pos[1]]);
    };

    placeBlockInFrontRef.current = () => {
      const fx = world.playerGroup.position.x + Math.sin(world.playerGroup.rotation.y) * 1.3;
      const fz = world.playerGroup.position.z + Math.cos(world.playerGroup.rotation.y) * 1.3;
      const gx = Math.round(fx / BLOCK_GRID) * BLOCK_GRID;
      const gz = Math.round(fz / BLOCK_GRID) * BLOCK_GRID;
      placeVoxelBlockAt(gx, gz);
    };

    // --- Raycasting & Unified Touch/Mouse Input ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt: { x: number; y: number } | null = null;

    const handleTapAtClientPoint = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(world.interactiveTargets, false);
      if (hits.length > 0) {
        const tag = String(hits[0].object.userData.clickTag || '');
        if (tag === 'egg:windmill') {
          boostWindmillRef.current = 1.0;
          world.spawnBurst([-16.2, 1.4, 10.2]);
          triggerEasterEgg('💨 呼呼！数学岛的大风车加速转起来啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:balloon') {
          boostBalloonRef.current = 1.0;
          world.spawnBurst([17.2, 3.0, 11.5]);
          triggerEasterEgg('🎈 哇！英语岛的三只彩虹热气球升空啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:carousel') {
          boostCarouselRef.current = 1.0;
          world.spawnBurst([-15.4, 2.0, 15.6]);
          triggerEasterEgg('🎠 叮当！数学岛旋转木马加速转圈啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:fountain') {
          world.spawnBurst([0, 1.0, -2.5]);
          triggerEasterEgg('⛲ 叮咚！在萌宠主岛许愿喷泉许下一个小愿望！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:ferris') {
          world.spawnBurst([-20.8, 2.8, 12.6]);
          triggerEasterEgg('🎡 哇！数学岛童话摩天轮升到最高处啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:camp') {
          world.spawnBurst([21.2, 1.0, -12.4]);
          triggerEasterEgg('🏕️ 噼里啪啦！樱花故事岛篝火烤棉花糖真香呀！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:dino') {
          world.spawnBurst([4.2, 1.8, -22.2]);
          triggerEasterEgg('🦕 吼呜~ 百科岛的长颈腕龙和三角龙向你友好点头！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:snow') {
          world.spawnBurst([-4.2, 1.4, -22.2]);
          triggerEasterEgg('⛄ 嘻嘻！百科岛小雪人抖抖雪花向你招手！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:dolphin') {
          world.spawnBurst([17.0, 1.0, 20.5]);
          triggerEasterEgg('🐬 哗啦！海豚湾两只小海豚跃出海面给你鼓掌啦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:ferry') {
          world.spawnBurst([10.0, 0.6, 0.5]);
          triggerEasterEgg('⛵ 呜呜~ 跨海渡船鸣笛致敬！点「登岛漫游」自己也能开小帆船哦！（彩蛋 +1 星）');
          return;
        }
        if (tag === 'egg:blocks') {
          world.spawnBurst([0, 1.8, 22.7]);
          triggerEasterEgg('🧱 咔嗒！积木岛的 3D 展示台转起来啦！进入积木岛可以亲手搭火箭和城堡哦！（彩蛋 +1 星）');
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
        const groundHits = raycaster.intersectObject(world.walkPlane, false);
        if (groundHits.length > 0) {
          const pt = groundHits[0].point;
          const rDist = Math.hypot(pt.x, pt.z);
          const clampedX = rDist > WORLD_BOUNDARY ? (pt.x / rDist) * WORLD_BOUNDARY : pt.x;
          const clampedZ = rDist > WORLD_BOUNDARY ? (pt.z / rDist) * WORLD_BOUNDARY : pt.z;
          if (buildModeRef.current) {
            const gx = Math.round(clampedX / BLOCK_GRID) * BLOCK_GRID;
            const gz = Math.round(clampedZ / BLOCK_GRID) * BLOCK_GRID;
            placeVoxelBlockAt(gx, gz);
            return;
          }
          const ts = getSurfaceState(clampedX, clampedZ);
          walkTargetRef.current = new THREE.Vector3(clampedX, ts.y, clampedZ);
          walkWaypointsRef.current = [];
          world.targetRing.position.set(clampedX, ts.y + 0.06, clampedZ);
          world.targetRing.visible = true;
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

    // Native Touch: Single-finger Tap-to-Walk + Full-Screen Swipe-to-Steer + Two-Finger Pinch Zoom
    let touchTapStart: { x: number; y: number } | null = null;
    let touchSteerOrigin: { x: number; y: number } | null = null;
    let isCanvasSteering = false;
    let pinchStartDist: number | null = null;
    let pinchStartZoom = 1.5;

    const onTouchStart = (e: TouchEvent) => {
      if (walkModeRef.current) e.preventDefault();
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
      if (walkModeRef.current) e.preventDefault();
      if (e.touches.length === 1 && touchSteerOrigin) {
        const dx = e.touches[0].clientX - touchSteerOrigin.x;
        const dy = e.touches[0].clientY - touchSteerOrigin.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          touchTapStart = null;
          if (walkModeRef.current && !buildModeRef.current) {
            isCanvasSteering = true;
            walkTargetRef.current = null;
            walkWaypointsRef.current = [];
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
      const nextZoom = Math.max(0.7, Math.min(3.2, Number((pinchStartZoom * scale).toFixed(2))));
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
          handleTapAtClientPoint(touchTapStart.x, touchTapStart.y);
        }
        touchTapStart = null;
        touchSteerOrigin = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!walkModeRef.current) return;
      e.preventDefault();
      const nextZoom = Math.max(
        0.7,
        Math.min(3.2, Number((walkZoomRef.current + Math.sign(e.deltaY) * 0.14).toFixed(2)))
      );
      walkZoomRef.current = nextZoom;
      setWalkZoom(nextZoom);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: false });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: false });
    renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: false });
    renderer.domElement.addEventListener('touchcancel', onTouchEnd, { passive: false });
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 300;
      const asp = w / h;
      camera.aspect = asp;
      camera.fov = asp < 0.85 ? 58 : 44;
      camera.updateProjectionMatrix();
      resizeRenderer(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    // Animation loop
    const projVec = new THREE.Vector3();
    const followCamPos = new THREE.Vector3();
    const followTarget = new THREE.Vector3();
    let dustTimer = 0;

    const animate = (dt: number, t: number) => {

      boostWindmillRef.current = Math.max(0, boostWindmillRef.current - dt * 0.45);
      boostBalloonRef.current = Math.max(0, boostBalloonRef.current - dt * 0.5);
      boostCarouselRef.current = Math.max(0, boostCarouselRef.current - dt * 0.45);
      cheerSpinRef.current = Math.max(0, cheerSpinRef.current - dt * 1.6);

      const inWalk = walkModeRef.current;
      world.playerGroup.visible = inWalk;
      controls.enabled = !inWalk;

      // Animate Chests & Proximity Open
      world.chestVisuals.forEach((cv, idx) => {
        if (cv.opened) {
          cv.lidPivot.rotation.x = THREE.MathUtils.lerp(cv.lidPivot.rotation.x, -1.15, dt * 5);
        } else {
          cv.gem.rotation.y = t * 2.4 + idx;
          cv.gem.position.y = 1.15 + Math.sin(t * 3.0 + idx) * 0.16;
          if (inWalk && !activeChestModalOpenRef.current) {
            const dChest = Math.hypot(
              world.playerGroup.position.x - cv.pos[0],
              world.playerGroup.position.z - cv.pos[1]
            );
            if (dChest < 1.25) {
              openKnowledgeChest(idx);
            }
          }
        }
      });

      // Animate Collectible Stars & Pickup (islands, bridges & sea lanes!)
      world.collectibleStars.forEach((st, idx) => {
        if (st.collected) return;
        st.mesh.rotation.y = t * 2.2 + idx;
        st.mesh.position.y = st.baseY + Math.sin(t * 2.8 + idx) * 0.15;
        if (inWalk) {
          const distToStar = Math.hypot(
            world.playerGroup.position.x - st.basePos[0],
            world.playerGroup.position.z - st.basePos[1]
          );
          if (distToStar < (isSailingRef.current ? 1.3 : 1.05)) {
            st.collected = true;
            st.mesh.visible = false;
            world.spawnBurst([st.basePos[0], st.baseY, st.basePos[1]]);
            playSuccess();
            collectedCountRef.current += 1;
            const nextC = collectedCountRef.current;
            setCollectedStarFlags((prev) => prev.map((v, i) => (i === idx ? true : v)));
            if (nextC === STAR_COORDS.length) {
              playCelebration();
              awardStars(10, `太厉害了！集齐全部 ${STAR_COORDS.length} 颗群岛金星！额外奖励 10 星！`);
              speakZh('哇！你和小兔子绒绒集齐了奇幻群岛全部三十颗闪亮星星，超级探险家大满贯！');
            } else {
              awardStars(1, `在奇幻群岛捡到第 ${nextC} 颗闪亮星星！`);
            }
          }
        }
      });

      let isMoving = false;
      let sailingNow = false;
      if (inWalk) {
        let moveX = joyVecRef.current.x;
        let moveZ = joyVecRef.current.y;
        const keys = keysRef.current;
        if (keys.has('w') || keys.has('arrowup')) moveZ -= 1;
        if (keys.has('s') || keys.has('arrowdown')) moveZ += 1;
        if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
        if (keys.has('d') || keys.has('arrowright')) moveX += 1;

        if (Math.hypot(moveX, moveZ) < 0.08 && walkTargetRef.current) {
          const dx = walkTargetRef.current.x - world.playerGroup.position.x;
          const dz = walkTargetRef.current.z - world.playerGroup.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.55) {
            if (walkWaypointsRef.current.length > 0) {
              walkTargetRef.current = walkWaypointsRef.current.shift()!;
            } else {
              walkTargetRef.current = null;
              world.targetRing.visible = false;
            }
          } else {
            moveX = dx / dist;
            moveZ = dz / dist;
          }
        }

        const preSurf = getSurfaceState(world.playerGroup.position.x, world.playerGroup.position.z);
        const speed =
          preSurf.surface === 'ocean'
            ? sprintModeRef.current
              ? 11.2
              : 7.8
            : sprintModeRef.current
              ? 9.6
              : 6.4;
        const mag = Math.hypot(moveX, moveZ);
        isMoving = mag > 0.08;
        if (isMoving) {
          const nx = moveX / Math.max(1, mag);
          const nz = moveZ / Math.max(1, mag);
          let nextX = world.playerGroup.position.x + nx * speed * dt;
          let nextZ = world.playerGroup.position.z + nz * speed * dt;
          const rad = Math.hypot(nextX, nextZ);
          if (rad > WORLD_BOUNDARY) {
            nextX = (nextX / rad) * WORLD_BOUNDARY;
            nextZ = (nextZ / rad) * WORLD_BOUNDARY;
          }
          world.playerGroup.position.x = nextX;
          world.playerGroup.position.z = nextZ;

          const targetYaw = Math.atan2(nx, nz);
          let diff = targetYaw - world.playerGroup.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          world.playerGroup.rotation.y += diff * Math.min(1, dt * 12);
        }

        playerPosRef.current.x = world.playerGroup.position.x;
        playerPosRef.current.z = world.playerGroup.position.z;

        // Dynamic Archipelago Surface Detection: Island vs Arched Bridge vs Sailboat Ocean!
        const surf = getSurfaceState(world.playerGroup.position.x, world.playerGroup.position.z);
        sailingNow = surf.surface === 'ocean';

        if (sailingNow !== isSailingRef.current) {
          isSailingRef.current = sailingNow;
          setIsSailing(sailingNow);
          if (sailingNow) {
            playTap();
            showBannerToast('⛵ 扬帆起航！正驾着小帆船在蓝色大海航行！');
          }
        }

        // Update Current Zone Indicator & Island Arrival Announcement
        let nextZoneLabel = '⛵ 奇幻海域';
        if (surf.islandId) {
          const isl = ARCHIPELAGO_ISLANDS.find((i) => i.id === surf.islandId);
          if (isl) {
            nextZoneLabel = `${isl.emoji} ${isl.shortName}`;
            if (lastIslandIdRef.current !== isl.id) {
              lastIslandIdRef.current = isl.id;
              playTap();
              showBannerToast(`🏝️ 登岸「${isl.name}」啦！`);
            }
          }
        } else if (surf.bridgeId) {
          const br = SEA_BRIDGES.find((b) => b.id === surf.bridgeId);
          nextZoneLabel = br ? `🌉 ${br.name}` : '🌉 跨海大桥';
        }
        if (nextZoneLabel !== currentZoneRef.current) {
          currentZoneRef.current = nextZoneLabel;
          setCurrentZoneLabel(nextZoneLabel);
        }

        // Emit footstep dust on islands/bridges OR expanding wake ripples when sailing!
        if (isMoving) {
          dustTimer += dt;
          const interval = sailingNow
            ? sprintModeRef.current
              ? 0.09
              : 0.14
            : sprintModeRef.current
              ? 0.1
              : 0.18;
          if (dustTimer > interval && playerYOffsetRef.current <= 0.05) {
            dustTimer = 0;
            world.spawnTrailPuff(
              world.playerGroup.position.x,
              groundYRef.current,
              world.playerGroup.position.z,
              sailingNow
            );
          }
        }

        // Jump physics + Smooth Ground / Bridge Arch / Ocean Wave Tracking
        if (jumpVelRef.current > 0 || playerYOffsetRef.current > 0) {
          playerYOffsetRef.current += jumpVelRef.current * dt;
          jumpVelRef.current -= 14.5 * dt;
          if (playerYOffsetRef.current <= 0) {
            playerYOffsetRef.current = 0;
            jumpVelRef.current = 0;
          }
        }
        groundYRef.current = THREE.MathUtils.lerp(groundYRef.current, surf.y, Math.min(1, dt * 11));
        world.playerGroup.position.y =
          groundYRef.current +
          (sailingNow ? Math.sin(t * 2.6) * 0.06 : 0) +
          playerYOffsetRef.current;

        // Live 6-Island Archipelago Mini-Map Radar player dot (scaled to ±31 world span!)
        if (radarPlayerRef.current) {
          const rx = ((world.playerGroup.position.x + 31) / 62) * 100;
          const ry = ((world.playerGroup.position.z + 31) / 62) * 100;
          radarPlayerRef.current.style.left = `${Math.max(5, Math.min(95, rx))}%`;
          radarPlayerRef.current.style.top = `${Math.max(5, Math.min(95, ry))}%`;
        }

        // Landmark proximity door trigger (near any of the 6 island centers!)
        let nearest: LandmarkDef | null = null;
        let minD = 4.4;
        for (const lm of landmarks) {
          const d = Math.hypot(
            world.playerGroup.position.x - lm.pos[0],
            world.playerGroup.position.z - lm.pos[2]
          );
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

        // Scenic spot discovery toast
        for (const sz of SCENIC_SPOTS) {
          if (
            Math.hypot(world.playerGroup.position.x - sz.x, world.playerGroup.position.z - sz.z) <
            sz.radius
          ) {
            if (lastScenicRef.current !== sz.id) {
              lastScenicRef.current = sz.id;
              playTap();
              showBannerToast(sz.msg);
            }
            break;
          }
        }

        // Smooth Third-Person Follow Camera (slightly elevated when sailing for panoramic sea views!)
        const zFactor = walkZoomRef.current * (sailingNow ? 1.12 : 1.0);
        followCamPos.set(
          world.playerGroup.position.x,
          world.playerGroup.position.y + 5.1 * zFactor,
          world.playerGroup.position.z + 6.2 * zFactor
        );
        followTarget.set(
          world.playerGroup.position.x,
          world.playerGroup.position.y + 0.65,
          world.playerGroup.position.z - 1.35
        );
        camera.position.lerp(followCamPos, dt * 4.5);
        controls.target.lerp(followTarget, dt * 5.5);
      } else if (isFlyingRef.current) {
        const angle = t * 0.28;
        camera.position.lerp(
          followCamPos.set(Math.sin(angle) * 38, 22 + Math.sin(t * 0.6) * 2.5, Math.cos(angle) * 38 - 3.5),
          dt * 2.2
        );
        controls.target.lerp(followTarget.set(0, 0.5, -3.5), dt * 3);
      } else if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, dt * 3.8);
        controls.target.lerp(cameraGoalRef.current.target, dt * 4.2);
        if (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.1) {
          cameraGoalRef.current = null;
        }
      }

      world.updateWorld({
        dt,
        t,
        night: isNightRef.current,
        inWalk,
        isMoving,
        isSailing: sailingNow,
        sprinting: sprintModeRef.current,
        playerYOffset: playerYOffsetRef.current,
        boostWindmill: boostWindmillRef.current,
        boostBalloon: boostBalloonRef.current,
        boostCarousel: boostCarouselRef.current,
        cheerSpin: cheerSpinRef.current,
      });

      controls.update(dt);
      renderer.render(scene, camera);

      // Project 3D Landmark Labels (clipped away from HUD & 6-Island Archipelago Mini-Map Radar)
      const minTopY = inWalk ? 78 : 54;
      landmarks.forEach((lm) => {
        const el = labelRefs.current[lm.id];
        if (!el) return;
        projVec.set(lm.pos[0], lm.pos[1] + lm.labelHeight + world.archipelagoGroup.position.y, lm.pos[2]);
        projVec.project(camera);
        const rawSx = (projVec.x * 0.5 + 0.5) * cw;
        const sx = inWalk ? rawSx : Math.max(52, Math.min(cw - 52, rawSx));
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        const inRadarZone = inWalk && sx > cw - 150 && sy < 225;
        const inQuestZone = inWalk && sx < 220 && sy < 175;
        const visible =
          !inRadarZone && !inQuestZone && projVec.z < 1 && sx > 24 && sx < cw - 24 && sy > minTopY && sy < ch - 36;
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        el.style.opacity = visible ? '1' : '0';
        if (el.disabled === visible) el.disabled = !visible;
        el.style.pointerEvents = visible ? 'auto' : 'none';
      });

      // Project Bunny Mascot Avatar cleanly right above the selected island badge in panoramic mode
      const avEl = avatarOverlayRef.current;
      if (avEl) {
        if (inWalk) {
          avEl.style.opacity = '0';
        } else {
          const cur = landmarks.find((l) => l.id === selectedIdRef.current) || landmarks[0];
          projVec.set(cur.pos[0], cur.pos[1] + cur.labelHeight + world.archipelagoGroup.position.y, cur.pos[2]);
          projVec.project(camera);
          const rawSx = (projVec.x * 0.5 + 0.5) * cw;
          const sx = Math.max(52, Math.min(cw - 52, rawSx));
          const sy = Math.max(48, (-projVec.y * 0.5 + 0.5) * ch - 38);
          avEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          avEl.style.opacity = '1';
        }
      }
    };

    const stopScene = runScene(renderer.domElement, animate, () => onExit(true), profile.fps);

    return () => {
      stopScene();
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('touchend', onTouchEnd);
      renderer.domElement.removeEventListener('touchcancel', onTouchEnd);
      renderer.domElement.removeEventListener('wheel', onWheel);
      spawnBurstRef.current = null;
      setTargetRingRef.current = null;
      syncBlocksMeshRef.current = null;
      openChestVisualRef.current = null;
      world.dispose();
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        ref={stage}
        tabIndex={walkMode ? -1 : undefined}
        role={walkMode ? 'dialog' : undefined}
        aria-modal={walkMode || undefined}
        aria-label={walkMode ? '登岛漫游，方向键移动，空格跳跃，按 Esc 退出' : undefined}
        className={`map-webgl relative w-full select-none overflow-hidden touch-none ${
          walkMode ? 'flex-1 h-full' : 'h-[360px] sm:h-[460px]'
        }`}
      >
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* === PANORAMIC MODE CONTROLS === */}
        {!walkMode && (
          <>
            <button
              type="button"
              ref={walkButton}
              onClick={enterWalkMode}
              className="btn-tactile absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-xs sm:text-sm font-black border-2 border-white/90 shadow-lg cursor-pointer"
            >
              <Footprints className="w-4 h-4" />
              <span>登岛漫游</span>
            </button>

            <div className="map-caption pointer-events-none absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF7]/90 backdrop-blur-sm border border-[#E6DFD1] text-[#1F2D3A] text-[10px] sm:text-xs font-extrabold shadow-xs">
              <span>🏝️ 7 座主题独立群岛 · 4 座跨海拱桥 + 小帆船畅游</span>
            </div>

            <div className="map-tools absolute top-3 right-3 z-20 flex items-center gap-1.5">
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
                  if (next) speakZh('起飞啦！和小兔子绒绒一起环岛飞行看风景！');
                }}
                title="一键环岛飞行" aria-pressed={isFlying}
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
                  onExit(false);
                }}
                title="切换 2D 手绘地图" aria-label="切换 2D 手绘地图"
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
            <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 z-30 flex items-center justify-between gap-1.5 pointer-events-none">
              <button
                type="button"
                onClick={exitWalkMode}
                className="pointer-events-auto btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#FFFDF7]/95 text-[#1F2D3A] border border-[#E6DFD1] text-xs sm:text-sm font-black shadow-md cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>退出</span>
                <span className="hidden sm:inline">漫游</span>
              </button>

              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-black shadow-md truncate ${
                    isSailing
                      ? 'bg-[#0284C7]/90 text-white border border-[#7DD3FC]'
                      : 'bg-[#FFFDF7]/92 text-[#1F2D3A] border border-[#E6DFD1]'
                  }`}
                >
                  <span className="truncate">{isSailing ? '⛵ 帆船航行中' : currentZoneLabel}</span>
                </div>
                <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1F2D3A]/85 backdrop-blur-sm text-[#FDE68A] text-[11px] sm:text-xs font-black shadow-md shrink-0">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {collectedCount}/{STAR_COORDS.length}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTap();
                  setIsNight((n) => !n);
                }}
                className={`pointer-events-auto btn-tactile inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-full text-xs sm:text-sm font-black border shadow-md cursor-pointer shrink-0 ${
                  isNight
                    ? 'bg-[#1E293B] text-[#FDE047] border-[#475569]'
                    : 'bg-[#FFFDF7]/95 text-[#B85408] border-[#E6DFD1]'
                }`}
              >
                {isNight ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span className="hidden sm:inline">{isNight ? '白天' : '夜景'}</span>
              </button>
            </div>

            {/* Top-Left WildBlocks-Style Adventure Quest Card */}
            <div className="pointer-events-none absolute top-[max(4rem,calc(env(safe-area-inset-top)+3.3rem))] left-3 z-30 bg-[#FFFDF7]/92 backdrop-blur-sm border border-[#E6DFD1] rounded-2xl px-3 py-2 shadow-md max-w-[196px]">
              <div className="text-[11px] font-black text-[#1F2D3A] flex items-center gap-1">
                <Gift className="w-3.5 h-3.5 text-[#E06D14]" />
                <span>{builderQuestClaimed ? '🏆 群岛建筑师！' : '群岛任务（+10星+10木）'}</span>
              </div>
              <div className="mt-1 space-y-0.5 text-[10px] font-bold text-[#526475]">
                <div className={openedChestCount >= 1 ? 'text-[#248F5F] line-through' : ''}>
                  {openedChestCount >= 1 ? '✅' : '🎁'} 开知识宝箱 ({Math.min(1, openedChestCount)}/1)
                </div>
                <div className={placedBlocks.length >= 3 ? 'text-[#248F5F] line-through' : ''}>
                  {placedBlocks.length >= 3 ? '✅' : '🧱'} 亲手搭积木 ({Math.min(3, placedBlocks.length)}/3)
                </div>
                <div className={collectedCount >= 3 ? 'text-[#248F5F] line-through' : ''}>
                  {collectedCount >= 3 ? '✅' : '⭐'} 捡群岛金星 ({Math.min(3, collectedCount)}/3)
                </div>
              </div>
            </div>

            {/* Live Interactive 6-Island Archipelago Mini-Map Radar (Top-Right) */}
            <div className="absolute top-[max(4rem,calc(env(safe-area-inset-top)+3.3rem))] right-3 z-30 flex flex-col items-center gap-1">
              <div
                className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#15729D]/88 backdrop-blur-md border-2 border-white/90 shadow-xl overflow-hidden"
                aria-label="六岛群岛航海雷达地图"
              >
                {/* Cross-Sea Bridges (solid) & Boat Sailing Routes (dashed) */}
                <svg
                  viewBox="0 0 100 100"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  {/* Boat sailing channels (Pet <-> Story, Pet <-> English, Story <-> English) */}
                  <line
                    x1="50"
                    y1="50"
                    x2="79"
                    y2="33"
                    stroke="#BAE6FD"
                    strokeWidth="1.6"
                    strokeDasharray="2.5 2.5"
                    opacity="0.85"
                  />
                  <line
                    x1="50"
                    y1="50"
                    x2="77.4"
                    y2="69"
                    stroke="#BAE6FD"
                    strokeWidth="1.6"
                    strokeDasharray="2.5 2.5"
                    opacity="0.85"
                  />
                  <line
                    x1="79"
                    y1="33"
                    x2="77.4"
                    y2="69"
                    stroke="#BAE6FD"
                    strokeWidth="1.2"
                    strokeDasharray="2 2.5"
                    opacity="0.65"
                  />
                  {/* 3 Walkable Arched Cross-Sea Bridges */}
                  {SEA_BRIDGES.map((b) => (
                    <line
                      key={b.id}
                      x1={((b.from[0] + 31) / 62) * 100}
                      y1={((b.from[1] + 31) / 62) * 100}
                      x2={((b.to[0] + 31) / 62) * 100}
                      y2={((b.to[1] + 31) / 62) * 100}
                      stroke="#FDE68A"
                      strokeWidth="3.4"
                      strokeLinecap="round"
                    />
                  ))}
                </svg>

                {/* 6 Independent Tappable Themed Islands */}
                {ARCHIPELAGO_ISLANDS.map((isl) => {
                  const lm = landmarks.find((l) => l.id === isl.id);
                  const diaPct = ((isl.radius * 2) / 62) * 100;
                  return (
                    <button
                      key={`ri-${isl.id}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (lm) walkToLandmark(lm);
                      }}
                      title={`走桥或开船前往${isl.name}`}
                      className="absolute rounded-full border border-white/85 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center shadow-xs cursor-pointer hover:scale-110 transition"
                      style={{
                        width: `${diaPct}%`,
                        height: `${diaPct}%`,
                        left: `${((isl.cx + 31) / 62) * 100}%`,
                        top: `${((isl.cz + 31) / 62) * 100}%`,
                        backgroundColor: isl.topColor,
                      }}
                    >
                      <span className="text-[10px] sm:text-[11px] leading-none drop-shadow-xs">
                        {isl.emoji}
                      </span>
                    </button>
                  );
                })}

                {/* Unopened Knowledge Chests (12 cyan dots) */}
                {CHEST_COORDS.map(([cx, cz], i) =>
                  openedChestFlags[i] ? null : (
                    <span
                      key={`rc-${i}`}
                      className="pointer-events-none absolute w-1.5 h-1.5 rounded-xs bg-[#38BDF8] border border-white/90 -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${((cx + 31) / 62) * 100}%`,
                        top: `${((cz + 31) / 62) * 100}%`,
                      }}
                    />
                  )
                )}

                {/* Uncollected Golden Stars (30 gold dots) */}
                {STAR_COORDS.map(([sx, sz], i) =>
                  collectedStarFlags[i] ? null : (
                    <span
                      key={`rs-${i}`}
                      className="pointer-events-none absolute w-1 h-1 rounded-full bg-[#FDE047] -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${((sx + 31) / 62) * 100}%`,
                        top: `${((sz + 31) / 62) * 100}%`,
                      }}
                    />
                  )
                )}

                {/* Live Moving Boy + Bunny / Sailboat Position Dot */}
                <div
                  ref={radarPlayerRef}
                  className={`pointer-events-none absolute w-3.5 h-3.5 rounded-full -translate-x-1/2 -translate-y-1/2 shadow-md z-10 transition-colors ${
                    isSailing
                      ? 'bg-[#38BDF8] border-2 border-white ring-2 ring-[#FDE047]'
                      : 'bg-white border-2 border-[#E06D14]'
                  }`}
                  style={{ left: '50%', top: '57%' }}
                />
              </div>
              <span className="pointer-events-none px-2 py-0.5 rounded-full bg-[#1F2D3A]/75 text-white text-[9px] font-extrabold shadow-xs">
                点岛走桥 / 开船
              </span>
            </div>

            {/* Right-Side Quick Zoom Controls */}
            <div className="absolute top-[max(12.8rem,calc(env(safe-area-inset-top)+12.2rem))] right-3 z-30 flex flex-col items-center gap-1.5 bg-[#FFFDF7]/92 backdrop-blur-sm border border-[#E6DFD1] rounded-full p-1.5 shadow-md">
              <button
                type="button"
                onClick={() => adjustWalkZoom(-0.3)}
                disabled={walkZoom <= 0.72}
                title="拉近视角"
                aria-label="拉近视角"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#ECF9F2] text-[#1F2D3A] flex items-center justify-center border border-[#EDE6D6] disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-black text-[#526475] tabular-nums leading-none">
                {walkZoom >= 2.2 ? '全景' : walkZoom <= 0.95 ? '近景' : '视野'}
              </span>
              <button
                type="button"
                onClick={() => adjustWalkZoom(0.3)}
                disabled={walkZoom >= 3.18}
                title="拉远开阔视野"
                aria-label="拉远开阔视野"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#ECF9F2] text-[#1F2D3A] flex items-center justify-center border border-[#EDE6D6] disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom-Left Virtual Thumb Joystick (native non-passive touch listeners!) */}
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
                  {isSailing ? '⛵' : '🧭'}
                </div>
                {!nearbyLandmark && (
                  <span className="pointer-events-none absolute left-0 -top-6 whitespace-nowrap text-[11px] font-black text-white drop-shadow">
                    {isSailing ? '⛵ 滑屏 / 摇杆开小船 · 点岛靠岸' : '滑屏 / 摇杆走桥 · 下海自动变帆船'}
                  </span>
                )}
              </div>
            )}

            {/* Bottom-Right Action Stack: Sprint + Build Blocks + Jump */}
            {!buildMode && (
              <div className="absolute bottom-[max(1.6rem,env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSprintMode((s) => !s);
                  }}
                  className={`btn-tactile inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-black border-2 border-white shadow-lg cursor-pointer ${
                    sprintMode ? 'bg-[#FACC15] text-[#1F2D3A]' : 'bg-[#FFFDF7]/92 text-[#526475]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>{sprintMode ? '加速中' : isSailing ? '顺风加速' : '加速跑'}</span>
                </button>

                <div className="flex items-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setBuildMode(true);
                      speakZh('进入积木工坊啦！点草地或者点放前方，就能亲手搭建你的奇幻小屋！');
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
              </div>
            )}

            {/* WildBlocks-Inspired 8-Block 3D Builder Hotbar */}
            {buildMode && (
              <div className="absolute bottom-[max(0.85rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-lg bg-[#FFFDF7]/96 backdrop-blur-md rounded-3xl p-3 border-2 border-white shadow-2xl space-y-2.5 animate-pop-in">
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

                {/* 8 Block Palette Slots (scrollable horizontally on narrow phones) */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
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
                        className={`shrink-0 min-w-[54px] flex flex-col items-center justify-center py-1.5 px-1.5 rounded-2xl border-2 transition cursor-pointer ${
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
                  点「放前方」或直接点任意小岛草地堆叠积木 · 积木不够就去找 6 岛上的 12 个发光宝箱答题赢取！
                </p>
              </div>
            )}

            {/* Proximity Auto-Door Card */}
            {nearbyLandmark && !buildMode && (
              <div className="absolute bottom-[max(9.6rem,calc(env(safe-area-inset-bottom)+8.8rem))] sm:bottom-8 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-sm bg-[#FFFDF7]/96 backdrop-blur-md rounded-3xl p-3.5 sm:p-4 border-2 border-white shadow-2xl flex items-center justify-between gap-3 animate-pop-in">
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

            {/* Knowledge Treasure Chest Micro-Challenge Modal */}
            {activeChestModal && (
              <div ref={chest} role="dialog" aria-modal="true" aria-label="知识宝箱" tabIndex={-1}
                className="fixed inset-0 z-50 bg-[#1F2D3A]/60 backdrop-blur-xs flex overflow-auto p-4">
                <div className="m-auto w-full max-w-md bg-[#FFFDF7] rounded-[2rem] p-5 sm:p-6 border-2 border-white shadow-2xl space-y-4 animate-pop-in">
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
          </>
        )}

        {/* Easter Egg / Scenic Discovery Floating Toast (positioned clear of Quest Card & Radar!) */}
        {easterEggMsg && (
          <div
            className={`pointer-events-none absolute z-30 px-3.5 py-1.5 rounded-2xl bg-[#1F2D3A]/92 text-[#FDE68A] text-xs sm:text-sm font-extrabold shadow-lg animate-pop-in ${
              walkMode
                ? 'top-[max(10.6rem,calc(env(safe-area-inset-top)+9.9rem))] left-3 max-w-[62%] leading-snug'
                : 'top-14 left-1/2 -translate-x-1/2 whitespace-nowrap'
            }`}
          >
            {easterEggMsg}
          </div>
        )}

        {/* 3D-Projected Bunny Explorer Avatar (panoramic mode) */}
        <div
          ref={avatarOverlayRef}
          className="pointer-events-none absolute top-0 left-0 z-20 will-change-transform transition-opacity duration-200"
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden border-[2.5px] border-white shadow-lg ring-2 ring-[#E06D14] bg-[#FFF4E4]">
            <img
              src={assetUrl('/images/mascot-bunny.webp')}
              alt="小兔子绒绒位置"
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
              aria-label={`探索${lm.name}`} aria-pressed={isSelected}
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

      {/* Selected Landmark Action Dock (panoramic mode) */}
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
