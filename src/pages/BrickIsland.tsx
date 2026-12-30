import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Blocks,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  Hammer,
  Layers,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BOARD_SIZE_OPTIONS,
  BOARD_THEMES,
  BRICK_BLUEPRINTS,
  BRICK_COLORS,
  BRICK_HEIGHT,
  BRICK_SHAPES,
  MAX_FREE_BRICKS,
  clampBrickAnchor,
  clampBrickCentered,
  computeRotatedBrickPlacement,
  countBlueprintBricks,
  findStackY,
  getBoardThemeMeta,
  getBrickCenter,
  getColorName,
  getMinBoardSizeForBricks,
  getShapeName,
  isBrickWithinBoard,
  type BlueprintBrick,
  type BoardSize,
  type BoardThemeId,
  type BrickBlueprint,
  type BrickPiece,
  type BrickRotation,
  type BrickShapeId,
  type SavedBrickCreation,
} from '../data/brickBlueprintsData';
import {
  buildBrickBaseplate,
  buildBrickObject,
  buildDropFootprintGroup,
  buildSelectionHaloGroup,
  renderBrickShapeThumbnails,
} from '../utils/brickMeshBuilder';
import { useApp } from '../store/AppContext';
import { PinyinText } from '../components/PinyinText';
import { playBrickSnap, playCelebration, playTap, playTryAgain } from '../utils/sound';
import { speakZh, stopSpeaking } from '../utils/speech';

type StudioMode = 'guided' | 'demo' | 'free';
type CameraPreset = 'front' | 'side' | 'top' | 'iso';

const CREATIONS_KEY = 'ronger_brick_creations_v1';
const FREE_AUTOSAVE_KEY = 'ronger_brick_free_autosave_v1';
const BOARD_PREFS_KEY = 'ronger_brick_board_prefs_v1';

function loadBoardPrefs(bricks: BrickPiece[]): { size: BoardSize; theme: BoardThemeId } {
  const minRequired = getMinBoardSizeForBricks(bricks);
  try {
    const raw = localStorage.getItem(BOARD_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const savedSize: BoardSize = parsed?.size === 20 ? 20 : parsed?.size === 16 ? 16 : 12;
      const savedTheme: BoardThemeId =
        parsed?.theme === 'beach' || parsed?.theme === 'space' ? parsed.theme : 'meadow';
      return {
        size: savedSize >= minRequired ? savedSize : minRequired,
        theme: savedTheme,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { size: minRequired, theme: 'meadow' };
}

function loadSavedCreations(): SavedBrickCreation[] {
  try {
    const raw = localStorage.getItem(CREATIONS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, 16) : [];
  } catch {
    return [];
  }
}

function loadFreeBricks(): BrickPiece[] {
  try {
    const raw = localStorage.getItem(FREE_AUTOSAVE_KEY);
    if (!raw) {
      // Friendly starter sample on first visit to Free Build (a tiny colorful gate)
      return [
        { id: 'init-1', x: -1, y: 0, z: 0, shape: 'arch', color: '#F97316', rot: 0 },
        { id: 'init-2', x: -1, y: 1, z: 0, shape: '3x1', color: '#FACC15', rot: 0 },
        { id: 'init-3', x: 0, y: 2, z: 0, shape: 'cone', color: '#EF4444', rot: 0 },
      ];
    }
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, MAX_FREE_BRICKS) : [];
  } catch {
    return [];
  }
}

interface RenderBrickSpec {
  key: string;
  x: number;
  y: number;
  z: number;
  shape: BrickShapeId;
  color: string;
  rot: BrickRotation;
  ghost?: boolean;
  ghostIdx?: number;
  brickId?: string;
  selected?: boolean;
}

export const BrickIsland: React.FC = () => {
  const { state, recordBlueprintComplete, awardStars } = useApp();
  const completedBlueprints = state.completedBlueprints || [];

  const [mode, setMode] = useState<StudioMode>('guided');
  const [selectedBpId, setSelectedBpId] = useState<string>(BRICK_BLUEPRINTS[0].id);

  // --- Guided Step-by-Step State ---
  const [guidedStepIdx, setGuidedStepIdx] = useState(0);
  const [placedInStep, setPlacedInStep] = useState<number[]>([]);
  const [bpFinished, setBpFinished] = useState(false);
  const [guidedChallenge, setGuidedChallenge] = useState(false); // true = pick matching 3D part first!
  const [pickedPartKey, setPickedPartKey] = useState<string | null>(null);
  const bpBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // --- Dynamic Demo State ---
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [demoSpeed, setDemoSpeed] = useState<0.7 | 1 | 2>(1);
  const [demoCount, setDemoCount] = useState(0);
  const [explodeLevel, setExplodeLevel] = useState(0); // 0..100%

  // --- Free Self-Build State (with full 30-step Undo/Redo history, resizable baseplate & themes!) ---
  const [freeBricks, setFreeBricks] = useState<BrickPiece[]>(loadFreeBricks);
  const [freeBoardSize, setFreeBoardSize] = useState<BoardSize>(() => loadBoardPrefs(freeBricks).size);
  const [freeBoardTheme, setFreeBoardTheme] = useState<BoardThemeId>(() => loadBoardPrefs(freeBricks).theme);
  const activeBoardSize: BoardSize = mode === 'free' ? freeBoardSize : 12;
  const activeBoardTheme: BoardThemeId = mode === 'free' ? freeBoardTheme : 'meadow';
  const [historyPast, setHistoryPast] = useState<BrickPiece[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<BrickPiece[][]>([]);
  const [clearArmed, setClearArmed] = useState(false);
  const clearArmTimerRef = useRef<number | null>(null);
  const [editingCreationId, setEditingCreationId] = useState<string | null>(null);
  const [editingCreationName, setEditingCreationName] = useState('');
  const [selectedShape, setSelectedShape] = useState<BrickShapeId>('2x1');
  const [selectedColor, setSelectedColor] = useState<string>(BRICK_COLORS[0].hex);
  const [brickRot, setBrickRot] = useState<BrickRotation>(0);
  const [freeTool, setFreeTool] = useState<'build' | 'select' | 'erase'>('build');
  const [selectedBrickId, setSelectedBrickId] = useState<string | null>(null);
  const [savedCreations, setSavedCreations] = useState<SavedBrickCreation[]>(loadSavedCreations);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const selectedBrick = useMemo(
    () => (mode === 'free' && selectedBrickId ? freeBricks.find((b) => b.id === selectedBrickId) || null : null),
    [mode, freeBricks, selectedBrickId]
  );

  // --- 3D Viewport Controls & Long-Press Drag Feedback ---
  const [autoRotate, setAutoRotate] = useState(false);
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [holdRing, setHoldRing] = useState<{ x: number; y: number } | null>(null);
  const [paletteDragCursor, setPaletteDragCursor] = useState<{
    shape: BrickShapeId;
    x: number;
    y: number;
    overCanvas: boolean;
  } | null>(null);
  const suppressShapeClickRef = useRef(false);
  const paletteDragCleanupRef = useRef<(() => void) | null>(null);

  // Real 3D isometric studded thumbnails for all 8 brick shapes (live-updates with color & 90° rotation!)
  const shapeThumbs = useMemo(
    () => renderBrickShapeThumbnails(selectedColor, brickRot),
    [selectedColor, brickRot]
  );

  const blueprint: BrickBlueprint = useMemo(
    () => BRICK_BLUEPRINTS.find((b) => b.id === selectedBpId) || BRICK_BLUEPRINTS[0],
    [selectedBpId]
  );

  // Flatten blueprint bricks in step order for Dynamic Demo playback
  const flatBlueprintBricks = useMemo(() => {
    const out: (BlueprintBrick & { stepIdx: number; flatIdx: number })[] = [];
    let flatIdx = 0;
    blueprint.steps.forEach((step, stepIdx) => {
      step.bricks.forEach((b) => {
        out.push({ ...b, stepIdx, flatIdx: flatIdx++ });
      });
    });
    return out;
  }, [blueprint]);

  // Persist free build & creations
  useEffect(() => {
    try {
      localStorage.setItem(FREE_AUTOSAVE_KEY, JSON.stringify(freeBricks));
    } catch {
      // ignore quota errors
    }
  }, [freeBricks]);

  useEffect(() => {
    try {
      localStorage.setItem(CREATIONS_KEY, JSON.stringify(savedCreations));
    } catch {
      // ignore quota errors
    }
  }, [savedCreations]);

  useEffect(() => {
    try {
      localStorage.setItem(
        BOARD_PREFS_KEY,
        JSON.stringify({ size: freeBoardSize, theme: freeBoardTheme })
      );
    } catch {
      // ignore quota errors
    }
  }, [freeBoardSize, freeBoardTheme]);

  // Clean up speech & any active drag/timer listeners on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      paletteDragCleanupRef.current?.();
      if (clearArmTimerRef.current) window.clearTimeout(clearArmTimerRef.current);
    };
  }, []);

  const flashBanner = (msg: string) => {
    setSaveToast(msg);
    window.setTimeout(() => {
      setSaveToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // --- Select a Blueprint ---
  const selectBlueprint = (bp: BrickBlueprint, speak = true) => {
    playTap();
    setSelectedBpId(bp.id);
    setGuidedStepIdx(0);
    setPlacedInStep([]);
    setPickedPartKey(null);
    setBpFinished(false);
    setDemoCount(0);
    setDemoPlaying(true);
    setExplodeLevel(0);
    window.setTimeout(() => {
      bpBtnRefs.current[bp.id]?.scrollIntoView({
        inline: 'center',
        block: 'nearest',
        behavior: 'smooth',
      });
    }, 30);
    if (speak) speakZh(bp.introSpeech);
  };

  // --- Switch Studio Mode ---
  const switchMode = (next: StudioMode) => {
    playTap();
    stopSpeaking();
    setMode(next);
    setSelectedBrickId(null);
    if (next === 'demo') {
      setDemoCount(0);
      setDemoPlaying(true);
      setAutoRotate(true);
      setExplodeLevel(0);
      speakZh(`来看${blueprint.name}的动态拼搭示例吧！还可以拖动爆炸滑块透视每一层积木哦！`);
    } else if (next === 'guided') {
      setAutoRotate(false);
      setExplodeLevel(0);
    } else {
      setAutoRotate(false);
      setExplodeLevel(0);
      speakZh('进入自由搭建工坊啦！选好积木形状和颜色，点底板就能搭，拖动画布就能 360 度旋转！');
    }
  };

  // --- Guided Mode: Snap a specific ghost brick in current step ---
  const snapGuidedBrick = (idxInStep?: number, fromHelperBtn = false) => {
    if (bpFinished) return;
    const step = blueprint.steps[guidedStepIdx];
    if (!step) return;

    let targetIdx = idxInStep;
    if (targetIdx === undefined || placedInStep.includes(targetIdx)) {
      if (guidedChallenge && pickedPartKey && !fromHelperBtn) {
        targetIdx = step.bricks.findIndex(
          (b, i) => !placedInStep.includes(i) && `${b.shape}|${b.color}` === pickedPartKey
        );
      }
      if (targetIdx === undefined || targetIdx === -1 || placedInStep.includes(targetIdx)) {
        targetIdx = step.bricks.findIndex((_, i) => !placedInStep.includes(i));
      }
    }
    if (targetIdx === -1 || targetIdx === undefined) return;

    const brick = step.bricks[targetIdx];
    // In "找件挑战" mode, verify the child picked the matching 3D part from the tray first!
    if (guidedChallenge && !fromHelperBtn && idxInStep !== undefined) {
      const neededKey = `${brick.shape}|${brick.color}`;
      if (!pickedPartKey) {
        playTryAgain();
        flashBanner('👆 先点选下方托盘里对应的 3D 零件，再点发光虚影哦！');
        return;
      }
      if (pickedPartKey !== neededKey) {
        playTryAgain();
        flashBanner(
          `🔍 这里需要「${getColorName(brick.color)}${getShapeName(brick.shape)}」，再从托盘挑一下吧！`
        );
        return;
      }
    }

    const nextPlaced = [...placedInStep, targetIdx];
    setPlacedInStep(nextPlaced);
    playBrickSnap();

    const { cx, cz } = getBrickCenter(brick.shape, brick.x, brick.z, brick.rot || 0);
    spawnBurstRef.current?.([cx, brick.y * BRICK_HEIGHT + 0.5, cz]);

    if (nextPlaced.length >= step.bricks.length) {
      // Completed this step!
      setPickedPartKey(null);
      if (guidedStepIdx + 1 < blueprint.steps.length) {
        flashBanner(`🎉 完成「${step.title}」！进入下一步！`);
        window.setTimeout(() => {
          setGuidedStepIdx((s) => s + 1);
          setPlacedInStep([]);
        }, 550);
      } else {
        setBpFinished(true);
        playCelebration();
        recordBlueprintComplete(blueprint.id, blueprint.name);
        speakZh(blueprint.completeSpeech);
      }
    } else if (guidedChallenge && pickedPartKey) {
      // Clear picked part once all bricks of that part type in this step are placed
      const remainingSame = step.bricks.some(
        (b, i) => !nextPlaced.includes(i) && `${b.shape}|${b.color}` === pickedPartKey
      );
      if (!remainingSame) setPickedPartKey(null);
    }
  };

  const goGuidedStep = (nextStep: number) => {
    playTap();
    const clamped = Math.max(0, Math.min(blueprint.steps.length - 1, nextStep));
    setGuidedStepIdx(clamped);
    setPlacedInStep([]);
    setPickedPartKey(null);
    setBpFinished(false);
    const st = blueprint.steps[clamped];
    if (st) speakZh(`${st.title}。${st.tip}`);
  };

  // --- Dynamic Demo Auto-Play Timer ---
  useEffect(() => {
    if (mode !== 'demo' || !demoPlaying) return;
    if (demoCount >= flatBlueprintBricks.length) {
      setDemoPlaying(false);
      return;
    }
    const intervalMs = Math.round(580 / demoSpeed);
    const timer = window.setTimeout(() => {
      const nextIdx = demoCount;
      const b = flatBlueprintBricks[nextIdx];
      if (b) {
        const { cx, cz } = getBrickCenter(b.shape, b.x, b.z, b.rot || 0);
        spawnBurstRef.current?.([cx, b.y * BRICK_HEIGHT + 0.5, cz]);
        playBrickSnap();
      }
      setDemoCount((c) => c + 1);
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [mode, demoPlaying, demoCount, demoSpeed, flatBlueprintBricks]);

  // --- Undo / Redo History Commit Helper (StrictMode-safe!) ---
  const commitFreeBricks = (updater: (prev: BrickPiece[]) => BrickPiece[]) => {
    const prev = freeBricksRef.current;
    const next = updater(prev);
    if (next === prev) return;
    freeBricksRef.current = next;
    setFreeBricks(next);
    setHistoryPast((past) => [...past.slice(-29), prev]);
    setHistoryFuture([]);
    setClearArmed(false);
  };

  const undoFreeBricks = () => {
    if (historyPast.length === 0) return;
    playTap();
    const prevSnap = historyPast[historyPast.length - 1];
    const currSnap = freeBricksRef.current;
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [currSnap, ...f.slice(0, 29)]);
    freeBricksRef.current = prevSnap;
    setFreeBricks(prevSnap);
    const needed = getMinBoardSizeForBricks(prevSnap);
    if (needed > freeBoardSize) setFreeBoardSize(needed);
    if (selectedBrickIdRef.current && !prevSnap.some((b) => b.id === selectedBrickIdRef.current)) {
      setSelectedBrickId(null);
    }
    setClearArmed(false);
    flashBanner('↩️ 已撤销上一步操作');
  };

  const redoFreeBricks = () => {
    if (historyFuture.length === 0) return;
    playTap();
    const nextSnap = historyFuture[0];
    const currSnap = freeBricksRef.current;
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-29), currSnap]);
    freeBricksRef.current = nextSnap;
    setFreeBricks(nextSnap);
    const needed = getMinBoardSizeForBricks(nextSnap);
    if (needed > freeBoardSize) setFreeBoardSize(needed);
    if (selectedBrickIdRef.current && !nextSnap.some((b) => b.id === selectedBrickIdRef.current)) {
      setSelectedBrickId(null);
    }
    flashBanner('↪️ 已重做这一步');
  };

  // --- Load Blueprint into Free Build for Remixing ---
  const remixBlueprintInFreeMode = () => {
    playCelebration();
    const converted: BrickPiece[] = flatBlueprintBricks.map((b, i) => ({
      id: `remix-${Date.now()}-${i}`,
      x: b.x,
      y: b.y,
      z: b.z,
      shape: b.shape,
      color: b.color,
      rot: b.rot || 0,
    }));
    commitFreeBricks(() => converted);
    setSelectedBrickId(null);
    setMode('free');
    setAutoRotate(false);
    setExplodeLevel(0);
    flashBanner(`🛠️ 已把「${blueprint.name}」搬进自由工坊，尽情改装吧！`);
  };

  // --- Export Branded Keepsake Poster PNG ---
  const handleDownloadPoster = (title: string, brickCount: number, existingThumb?: string) => {
    const rawImg = existingThumb || captureSnapshotRef.current?.(true);
    if (!rawImg) {
      playTryAgain();
      flashBanner('先搭几块积木再拍照留念吧！');
      return;
    }
    playTap();
    const img = new Image();
    img.onload = () => {
      const cw = 960;
      const ch = 820;
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Warm cream keepsake frame
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = '#F5D3A0';
      ctx.lineWidth = 10;
      ctx.strokeRect(18, 18, cw - 36, ch - 36);

      // Header band
      ctx.fillStyle = '#1F2D3A';
      ctx.font = 'bold 34px "PingFang SC", sans-serif';
      ctx.fillText(`🧱 ${title}`, 48, 82);
      ctx.fillStyle = '#248F5F';
      ctx.font = 'bold 22px "PingFang SC", sans-serif';
      ctx.fillText(`绒耳奇幻岛 · 3D 积木工坊原创纪念卡 · 共 ${brickCount} 块积木`, 48, 120);

      // 3D Stage Snapshot
      const px = 48;
      const py = 148;
      const pw = cw - 96;
      const ph = 590;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 28);
      ctx.clip();
      const scale = Math.max(pw / img.width, ph / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
      ctx.restore();

      ctx.strokeStyle = '#D8EAFB';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 28);
      ctx.stroke();

      // Footer stamp
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 20px "PingFang SC", sans-serif';
      ctx.fillText('🐰 和小兔子绒绒一起，边玩边学上小学', 48, ch - 38);

      const link = document.createElement('a');
      link.download = `${title.replace(/\s+/g, '-')}-3D积木纪念照.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      flashBanner('📸 3D 积木纪念照已保存！');
    };
    img.src = rawImg;
  };

  // --- Save Custom Creation (with real 3D Snapshot Thumbnail!) ---
  const handleSaveCreation = () => {
    if (freeBricks.length === 0) {
      playTryAgain();
      flashBanner('底板还是空的哦，先搭几块积木再保存吧！');
      return;
    }
    playCelebration();
    const emojis = ['🏰', '🚀', '🤖', '🏡', '🌈', '🚗', '🦕', '🎪'];
    const idx = savedCreations.length + 1;
    const thumbnail = captureSnapshotRef.current?.(false) || undefined;
    const item: SavedBrickCreation = {
      id: `cre-${Date.now()}`,
      name: `我的积木作品 #${idx}`,
      emoji: emojis[(idx - 1) % emojis.length],
      bricks: [...freeBricks],
      createdAt: Date.now(),
      thumbnail,
      boardSize: freeBoardSize,
      boardTheme: freeBoardTheme,
    };
    setSavedCreations((prev) => [item, ...prev].slice(0, 12));
    awardStars(2, `保存了原创 3D 积木作品「${item.name}」！`);
    speakZh('太有创意啦！你的原创 3D 积木作品已经保存到展柜里啦！');
    flashBanner(`💾 已保存到我的作品展柜！（+2 星）`);
  };

  // --- Compute Exact 3D Render Specs for Current Mode ---
  const renderSpecs: RenderBrickSpec[] = useMemo(() => {
    if (mode === 'guided') {
      const specs: RenderBrickSpec[] = [];
      blueprint.steps.forEach((step, sIdx) => {
        if (sIdx < guidedStepIdx || bpFinished) {
          step.bricks.forEach((b, bIdx) => {
            specs.push({
              key: `${blueprint.id}-s${sIdx}-b${bIdx}`,
              x: b.x,
              y: b.y,
              z: b.z,
              shape: b.shape,
              color: b.color,
              rot: b.rot || 0,
            });
          });
        } else if (sIdx === guidedStepIdx) {
          step.bricks.forEach((b, bIdx) => {
            const isPlaced = placedInStep.includes(bIdx);
            specs.push({
              key: `${blueprint.id}-s${sIdx}-b${bIdx}-${isPlaced ? 'solid' : 'ghost'}`,
              x: b.x,
              y: b.y,
              z: b.z,
              shape: b.shape,
              color: b.color,
              rot: b.rot || 0,
              ghost: !isPlaced,
              ghostIdx: bIdx,
            });
          });
        }
      });
      return specs;
    }

    if (mode === 'demo') {
      return flatBlueprintBricks.slice(0, demoCount).map((b) => ({
        key: `demo-${blueprint.id}-${b.flatIdx}`,
        x: b.x,
        y: b.y,
        z: b.z,
        shape: b.shape,
        color: b.color,
        rot: b.rot || 0,
      }));
    }

    // Free Self-Build mode (position/rot/color/selected encoded in key so in-place edits sync cleanly!)
    return freeBricks.map((b) => {
      const isSelected = b.id === selectedBrickId;
      return {
        key: `${b.id}@${b.x},${b.y},${b.z},${b.rot},${b.color},${isSelected ? 'sel' : ''}`,
        x: b.x,
        y: b.y,
        z: b.z,
        shape: b.shape,
        color: b.color,
        rot: b.rot,
        brickId: b.id,
        selected: isSelected,
      };
    });
  }, [mode, blueprint, guidedStepIdx, placedInStep, bpFinished, flatBlueprintBricks, demoCount, freeBricks, selectedBrickId]);

  // Current active step metadata for Guided & Demo UI
  const currentStepObj = blueprint.steps[Math.min(guidedStepIdx, blueprint.steps.length - 1)];
  const demoCurrentStepIdx = useMemo(() => {
    if (demoCount === 0) return 0;
    const last = flatBlueprintBricks[Math.min(demoCount - 1, flatBlueprintBricks.length - 1)];
    return last ? last.stepIdx : 0;
  }, [demoCount, flatBlueprintBricks]);

  // Group parts required for the current Guided step (with real 3D mini brick thumbnails!)
  const currentStepPartsSummary = useMemo(() => {
    if (!currentStepObj) return [];
    const map = new Map<
      string,
      { key: string; shape: BrickShapeId; color: string; count: number; done: number; thumb: string }
    >();
    currentStepObj.bricks.forEach((b, idx) => {
      const k = `${b.shape}|${b.color}`;
      let existing = map.get(k);
      if (!existing) {
        const thumbs = renderBrickShapeThumbnails(b.color, 0);
        existing = {
          key: k,
          shape: b.shape,
          color: b.color,
          count: 0,
          done: 0,
          thumb: thumbs[b.shape] || '',
        };
        map.set(k, existing);
      }
      existing.count += 1;
      if (bpFinished || placedInStep.includes(idx)) existing.done += 1;
    });
    return Array.from(map.values());
  }, [currentStepObj, placedInStep, bpFinished]);

  const maxLayerY = useMemo(
    () => renderSpecs.reduce((m, s) => Math.max(m, s.y), 0),
    [renderSpecs]
  );

  // =========================================================================
  // THREE.JS 3D BRICK STUDIO SCENE LIFECYCLE
  // =========================================================================
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef(mode);
  const freeToolRef = useRef(freeTool);
  const selectedShapeRef = useRef(selectedShape);
  const selectedColorRef = useRef(selectedColor);
  const brickRotRef = useRef(brickRot);
  const freeBricksRef = useRef(freeBricks);
  const activeBoardSizeRef = useRef<BoardSize>(activeBoardSize);
  const activeBoardThemeRef = useRef<BoardThemeId>(activeBoardTheme);
  const selectedBrickIdRef = useRef(selectedBrickId);
  const autoRotateRef = useRef(autoRotate);
  const explodeRef = useRef(explodeLevel / 100);
  const maxLayerYRef = useRef(maxLayerY);
  const snapGuidedRef = useRef(snapGuidedBrick);
  const commitFreeBricksRef = useRef(commitFreeBricks);

  const cameraPresetRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const zoomCameraRef = useRef<((factor: number) => void) | null>(null);
  const spawnBurstRef = useRef<((pos: [number, number, number]) => void) | null>(null);
  const syncSceneBricksRef = useRef<((specs: RenderBrickSpec[]) => void) | null>(null);
  const updateBoardSceneRef = useRef<
    ((size: BoardSize, theme: BoardThemeId, refocusCamera?: boolean) => void) | null
  >(null);
  const clearHoverGhostRef = useRef<(() => void) | null>(null);
  const refreshHoverGhostRef = useRef<(() => void) | null>(null);
  const captureSnapshotRef = useRef<((highRes?: boolean) => string | null) | null>(null);
  const paletteDragRef = useRef<{
    start: (shape: BrickShapeId) => void;
    move: (clientX: number, clientY: number) => boolean;
    end: (clientX: number, clientY: number) => boolean;
    cancel: () => void;
  } | null>(null);

  useEffect(() => { modeRef.current = mode; clearHoverGhostRef.current?.(); }, [mode]);
  useEffect(() => { freeToolRef.current = freeTool; clearHoverGhostRef.current?.(); }, [freeTool]);
  useEffect(() => { selectedShapeRef.current = selectedShape; refreshHoverGhostRef.current?.(); }, [selectedShape]);
  useEffect(() => { selectedColorRef.current = selectedColor; refreshHoverGhostRef.current?.(); }, [selectedColor]);
  useEffect(() => { brickRotRef.current = brickRot; refreshHoverGhostRef.current?.(); }, [brickRot]);
  useEffect(() => { freeBricksRef.current = freeBricks; }, [freeBricks]);
  useEffect(() => { selectedBrickIdRef.current = selectedBrickId; }, [selectedBrickId]);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { explodeRef.current = explodeLevel / 100; }, [explodeLevel]);
  useEffect(() => { maxLayerYRef.current = maxLayerY; }, [maxLayerY]);
  useEffect(() => { snapGuidedRef.current = snapGuidedBrick; });
  useEffect(() => { commitFreeBricksRef.current = commitFreeBricks; });

  useEffect(() => {
    const sizeChanged = activeBoardSizeRef.current !== activeBoardSize;
    activeBoardSizeRef.current = activeBoardSize;
    activeBoardThemeRef.current = activeBoardTheme;
    updateBoardSceneRef.current?.(activeBoardSize, activeBoardTheme, sizeChanged);
  }, [activeBoardSize, activeBoardTheme]);

  // --- Safe Board Size Expansion / Shrink & Theme Switch ---
  const handleChangeBoardSize = (nextSize: BoardSize) => {
    if (nextSize === freeBoardSize) return;
    if (nextSize < freeBoardSize) {
      const outOfBounds = freeBricks.filter(
        (b) => !isBrickWithinBoard(b.shape, b.x, b.z, b.rot, nextSize)
      );
      if (outOfBounds.length > 0) {
        playTryAgain();
        flashBanner(
          `⚠️ 边缘有 ${outOfBounds.length} 块积木超出 ${nextSize}×${nextSize}，先移进中间再缩小哦！`
        );
        return;
      }
    }
    playTap();
    setFreeBoardSize(nextSize);
    if (nextSize > freeBoardSize) {
      flashBanner(`🗺️ 底板已扩大至 ${nextSize}×${nextSize}（${nextSize * nextSize} 格）！尽情创作吧！`);
    } else {
      flashBanner(`📐 底板已切换为 ${nextSize}×${nextSize} 尺寸`);
    }
  };

  const handleChangeBoardTheme = (nextTheme: BoardThemeId) => {
    if (nextTheme === freeBoardTheme) return;
    playTap();
    setFreeBoardTheme(nextTheme);
    const meta = getBoardThemeMeta(nextTheme);
    flashBanner(`${meta.emoji} 已切换为「${meta.name}底板」场景！`);
  };

  // --- Direct Selected-Brick Manipulation Actions (Rotate, Stack, Duplicate, Recolor, Nudge, Delete) ---
  const rotateSelectedOrNext = (delta: 90 | -90 = 90) => {
    const selId = selectedBrickIdRef.current;
    if (modeRef.current === 'free' && selId) {
      const target = freeBricksRef.current.find((b) => b.id === selId);
      if (target) {
        const meta = BRICK_SHAPES.find((s) => s.id === target.shape);
        if (meta && !meta.rotatable) {
          playBrickSnap();
          const { cx, cz } = getBrickCenter(target.shape, target.x, target.z, target.rot);
          spawnBurstRef.current?.([cx, target.y * BRICK_HEIGHT + 0.55, cz]);
          flashBanner(`✨ 「${meta.name}」四面一样，换长砖/斜坡/拱门旋转更明显哦！`);
          return;
        }
        const res = computeRotatedBrickPlacement(
          freeBricksRef.current,
          target,
          delta,
          activeBoardSizeRef.current
        );
        if (!res.ok) {
          playTryAgain();
          flashBanner('这里上方空间满啦，先把积木拖到空地再旋转吧！');
          return;
        }
        playBrickSnap();
        setBrickRot(res.rot);
        commitFreeBricks((prev) =>
          prev.map((b) =>
            b.id === target.id ? { ...b, x: res.x, y: res.y, z: res.z, rot: res.rot } : b
          )
        );
        const { cx, cz } = getBrickCenter(target.shape, res.x, res.z, res.rot);
        spawnBurstRef.current?.([cx, res.y * BRICK_HEIGHT + 0.5, cz]);
        return;
      }
    }
    playTap();
    setBrickRot((r) => ((((r + delta) % 360) + 360) % 360) as BrickRotation);
  };

  const stackOnSelectedBrick = () => {
    const selId = selectedBrickIdRef.current;
    if (!selId) return;
    const base = freeBricksRef.current.find((b) => b.id === selId);
    if (!base) return;
    const shape = selectedShapeRef.current;
    const rot = brickRotRef.current;
    const { cx, cz } = getBrickCenter(base.shape, base.x, base.z, base.rot);
    const [gx, gz] = clampBrickCentered(shape, cx, cz, rot, activeBoardSizeRef.current);
    const stackY = findStackY(freeBricksRef.current, shape, gx, gz, rot);
    if (stackY >= 10) {
      playTryAgain();
      flashBanner('这里已经叠了 10 层高啦，换旁边一块继续搭吧！');
      return;
    }
    const newBrick: BrickPiece = {
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: gx,
      y: stackY,
      z: gz,
      shape,
      color: selectedColorRef.current,
      rot,
    };
    playBrickSnap();
    commitFreeBricks((prev) => [...prev, newBrick].slice(-MAX_FREE_BRICKS));
    setSelectedBrickId(newBrick.id);
    const newCenter = getBrickCenter(shape, gx, gz, rot);
    spawnBurstRef.current?.([newCenter.cx, stackY * BRICK_HEIGHT + 0.45, newCenter.cz]);
  };

  const duplicateSelectedBrick = () => {
    const selId = selectedBrickIdRef.current;
    if (!selId) return;
    const base = freeBricksRef.current.find((b) => b.id === selId);
    if (!base) return;
    const cur = freeBricksRef.current;
    const isVert = base.rot === 90 || base.rot === 270;
    const spanX =
      base.shape === '3x1' || base.shape === 'arch'
        ? isVert
          ? 1
          : 3
        : base.shape === '2x1'
          ? isVert
            ? 1
            : 2
          : base.shape === '2x2'
            ? 2
            : 1;
    const spanZ =
      base.shape === '3x1' || base.shape === 'arch'
        ? isVert
          ? 3
          : 1
        : base.shape === '2x1'
          ? isVert
            ? 2
            : 1
          : base.shape === '2x2'
            ? 2
            : 1;

    const candidates: [number, number][] = [
      [base.x + spanX, base.z],
      [base.x - spanX, base.z],
      [base.x, base.z + spanZ],
      [base.x, base.z - spanZ],
      [base.x, base.z],
    ];

    let placed: { x: number; y: number; z: number } | null = null;
    for (const [tx, tz] of candidates) {
      const [gx, gz] = clampBrickAnchor(base.shape, tx, tz, base.rot, activeBoardSizeRef.current);
      if (gx === base.x && gz === base.z && !(tx === base.x && tz === base.z)) continue;
      const sy = findStackY(cur, base.shape, gx, gz, base.rot);
      if (sy < 10 && (sy === base.y || (tx === base.x && tz === base.z))) {
        placed = { x: gx, y: sy, z: gz };
        break;
      }
      if (!placed && sy < 10) {
        placed = { x: gx, y: sy, z: gz };
      }
    }

    if (!placed) {
      playTryAgain();
      flashBanner('周围都摆满啦，先挪出一点空位再复制吧！');
      return;
    }

    const clone: BrickPiece = {
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: placed.x,
      y: placed.y,
      z: placed.z,
      shape: base.shape,
      color: base.color,
      rot: base.rot,
    };
    playBrickSnap();
    commitFreeBricks((prev) => [...prev, clone].slice(-MAX_FREE_BRICKS));
    setSelectedBrickId(clone.id);
    const { cx, cz } = getBrickCenter(clone.shape, clone.x, clone.z, clone.rot);
    spawnBurstRef.current?.([cx, clone.y * BRICK_HEIGHT + 0.45, cz]);
  };

  const deleteSelectedBrick = () => {
    const selId = selectedBrickIdRef.current;
    if (!selId) return;
    const target = freeBricksRef.current.find((b) => b.id === selId);
    if (!target) return;
    playTap();
    const { cx, cz } = getBrickCenter(target.shape, target.x, target.z, target.rot);
    spawnBurstRef.current?.([cx, target.y * BRICK_HEIGHT + 0.45, cz]);
    commitFreeBricks((prev) => prev.filter((b) => b.id !== selId));
    setSelectedBrickId(null);
  };

  const nudgeSelectedBrick = (dx: number, dz: number) => {
    const selId = selectedBrickIdRef.current;
    if (!selId) return;
    const target = freeBricksRef.current.find((b) => b.id === selId);
    if (!target) return;
    const [nx, nz] = clampBrickAnchor(
      target.shape,
      target.x + dx,
      target.z + dz,
      target.rot,
      activeBoardSizeRef.current
    );
    if (nx === target.x && nz === target.z) return;
    const others = freeBricksRef.current.filter((b) => b.id !== target.id);
    const ny = findStackY(others, target.shape, nx, nz, target.rot);
    if (ny >= 10) return;
    playBrickSnap();
    commitFreeBricks((prev) =>
      prev.map((b) => (b.id === target.id ? { ...b, x: nx, y: ny, z: nz } : b))
    );
  };

  const handleSelectColor = (hex: string) => {
    playTap();
    setSelectedColor(hex);
    if (mode === 'free' && selectedBrickId) {
      const target = freeBricks.find((b) => b.id === selectedBrickId);
      if (target && target.color !== hex) {
        commitFreeBricks((prev) =>
          prev.map((b) => (b.id === selectedBrickId ? { ...b, color: hex } : b))
        );
        const { cx, cz } = getBrickCenter(target.shape, target.x, target.z, target.rot);
        spawnBurstRef.current?.([cx, target.y * BRICK_HEIGHT + 0.5, cz]);
        return;
      }
    }
    if (freeTool === 'erase') setFreeTool('build');
  };

  // Desktop keyboard shortcuts in Free Build: R rotate, Ctrl/Cmd+Z undo, Del remove, Esc deselect, Arrows nudge!
  const keyActionsRef = useRef({
    rotateSelectedOrNext,
    deleteSelectedBrick,
    nudgeSelectedBrick,
    undoFreeBricks,
    redoFreeBricks,
  });
  useEffect(() => {
    keyActionsRef.current = {
      rotateSelectedOrNext,
      deleteSelectedBrick,
      nudgeSelectedBrick,
      undoFreeBricks,
      redoFreeBricks,
    };
  });

  useEffect(() => {
    if (mode !== 'free') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) keyActionsRef.current.redoFreeBricks();
        else keyActionsRef.current.undoFreeBricks();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        keyActionsRef.current.redoFreeBricks();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        keyActionsRef.current.rotateSelectedOrNext(e.shiftKey ? -90 : 90);
      } else if (e.key === 'Escape' && selectedBrickIdRef.current) {
        e.preventDefault();
        setSelectedBrickId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedBrickIdRef.current) {
        e.preventDefault();
        keyActionsRef.current.deleteSelectedBrick();
      } else if (selectedBrickIdRef.current && e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') keyActionsRef.current.nudgeSelectedBrick(-1, 0);
        if (e.key === 'ArrowRight') keyActionsRef.current.nudgeSelectedBrick(1, 0);
        if (e.key === 'ArrowUp') keyActionsRef.current.nudgeSelectedBrick(0, -1);
        if (e.key === 'ArrowDown') keyActionsRef.current.nudgeSelectedBrick(0, 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  useEffect(() => {
    syncSceneBricksRef.current?.(renderSpecs);
  }, [renderSpecs]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    const initTheme = getBoardThemeMeta(activeBoardThemeRef.current);
    scene.background = new THREE.Color(initTheme.skyColor);
    scene.fog = new THREE.FogExp2(initTheme.skyColor, 0.011);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    camera.position.set(8.8, 8.2, 10.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 5.5;
    controls.maxDistance = 34;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.target.set(0.5, 1.5, 0.5);

    // Bright studio sunlight + sky bounce + crisp rim light
    const hemi = new THREE.HemisphereLight('#FFFDF7', '#9AD6A0', 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF6DC', 1.45);
    sun.position.set(11, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    const fill = new THREE.DirectionalLight('#93C5FD', 0.45);
    fill.position.set(-10, 8, -10);
    scene.add(fill);

    // Decorative soft clouds floating in studio sky
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95 });
    [[-12, 8.5, -14, 1.3], [14, 9.5, -12, 1.4], [0, 11, -18, 1.5]].forEach(([cx, cy, cz, sc]) => {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(sc);
      [[0, 0, 0, 0.8], [-0.7, -0.1, 0, 0.58], [0.72, -0.08, 0, 0.6]].forEach(([px, py, pz, r]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
        s.position.set(px, py, pz);
        cg.add(s);
      });
      scene.add(cg);
    });

    // Build dynamic resizable & themed Stud Baseplate
    let baseplate = buildBrickBaseplate(activeBoardSizeRef.current, activeBoardThemeRef.current);
    scene.add(baseplate.group);

    const applyBoardLightingAndBounds = (size: BoardSize, themeId: BoardThemeId) => {
      const theme = getBoardThemeMeta(themeId);
      scene.background = new THREE.Color(theme.skyColor);
      scene.fog = new THREE.FogExp2(theme.skyColor, size >= 20 ? 0.0085 : 0.011);
      hemi.groundColor.set(theme.hemiGround);
      sun.color.set(theme.sunColor);
      sun.intensity = theme.sunIntensity;
      cloudMat.color.set(theme.cloudColor);

      const shadowHalf = size * 0.7 + 2.6;
      sun.shadow.camera.left = -shadowHalf;
      sun.shadow.camera.right = shadowHalf;
      sun.shadow.camera.top = shadowHalf;
      sun.shadow.camera.bottom = -shadowHalf;
      sun.shadow.camera.far = size >= 20 ? 64 : 52;
      sun.shadow.camera.updateProjectionMatrix();

      controls.maxDistance = size >= 20 ? 48 : size >= 16 ? 40 : 34;
    };
    applyBoardLightingAndBounds(activeBoardSizeRef.current, activeBoardThemeRef.current);

    // Dynamic Bricks Container + Selection Halo + Hover Placement Ghost + Active Drag Preview Layer
    const bricksContainer = new THREE.Group();
    scene.add(bricksContainer);

    const selectionHaloContainer = new THREE.Group();
    scene.add(selectionHaloContainer);

    const hoverGhostContainer = new THREE.Group();
    scene.add(hoverGhostContainer);
    let hoverGhostKey = '';
    let lastMouseClient: { x: number; y: number } | null = null;

    const dragPreviewContainer = new THREE.Group();
    scene.add(dragPreviewContainer);
    let dragHoverGroup: THREE.Group | null = null;
    let hiddenBrickId: string | null = null;
    let recentDragDropId: string | null = null;

    const clearSelectionHalo = () => {
      while (selectionHaloContainer.children.length > 0) {
        const ch = selectionHaloContainer.children[0];
        ch.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (mesh.isMesh && mesh.userData.disposeGeo) {
            mesh.geometry.dispose();
          }
        });
        selectionHaloContainer.remove(ch);
      }
    };

    const clearHoverGhost = () => {
      if (hoverGhostContainer.children.length === 0) return;
      while (hoverGhostContainer.children.length > 0) {
        hoverGhostContainer.remove(hoverGhostContainer.children[0]);
      }
      hoverGhostKey = '';
    };
    clearHoverGhostRef.current = clearHoverGhost;

    const clearDragPreview = () => {
      while (dragPreviewContainer.children.length > 0) {
        dragPreviewContainer.remove(dragPreviewContainer.children[0]);
      }
      dragHoverGroup = null;
    };

    const renderDragPreview = (
      shape: BrickShapeId,
      color: string,
      rot: BrickRotation,
      gx: number,
      gy: number,
      gz: number,
      valid: boolean
    ) => {
      clearDragPreview();
      const baseHoverY = gy * BRICK_HEIGHT + 0.62;
      const lifted = buildBrickObject({
        shape,
        x: gx,
        y: gy,
        z: gz,
        color,
        rot,
        highlight: true,
      });
      lifted.position.y = baseHoverY;
      lifted.userData.baseHoverY = baseHoverY;
      dragPreviewContainer.add(lifted);
      dragHoverGroup = lifted;

      if (valid) {
        const pad = buildDropFootprintGroup(shape, gx, gy, gz, rot);
        dragPreviewContainer.add(pad);
      }
    };

    interface ActiveBrickEntry {
      spec: RenderBrickSpec;
      group: THREE.Group;
      basePos: THREE.Vector3;
      dropProgress: number; // 0..1 spring drop from sky!
    }

    const activeMap = new Map<string, ActiveBrickEntry>();
    let clickableMeshes: THREE.Object3D[] = [];

    const rebuildClickables = () => {
      clickableMeshes = [];
      activeMap.forEach((entry) => {
        entry.group.traverse((ch) => {
          if ((ch as THREE.Mesh).isMesh) {
            clickableMeshes.push(ch);
          }
        });
      });
    };

    const setPlacedBrickVisible = (brickId: string, visible: boolean) => {
      activeMap.forEach((entry) => {
        if (entry.spec.brickId === brickId) {
          entry.group.visible = visible;
        }
      });
    };

    const syncBricks = (specs: RenderBrickSpec[]) => {
      const nextKeys = new Set(specs.map((s) => s.key));
      const prevBrickIds = new Set<string>();
      activeMap.forEach((entry) => {
        if (entry.spec.brickId) prevBrickIds.add(entry.spec.brickId);
      });

      // Remove stale bricks
      for (const [key, entry] of activeMap.entries()) {
        if (!nextKeys.has(key)) {
          bricksContainer.remove(entry.group);
          activeMap.delete(key);
        }
      }

      let selectedSpec: RenderBrickSpec | null = null;

      // Add newly appearing bricks (brand-new bricks drop in; in-place rotate/select/recolor swap seamlessly!)
      for (const spec of specs) {
        if (spec.selected) selectedSpec = spec;
        if (!activeMap.has(spec.key)) {
          const obj = buildBrickObject({
            shape: spec.shape,
            x: spec.x,
            y: spec.y,
            z: spec.z,
            color: spec.color,
            rot: spec.rot,
            ghost: spec.ghost,
            selected: spec.selected,
            userData: {
              brickKey: spec.key,
              isGhost: Boolean(spec.ghost),
              ghostIdx: spec.ghostIdx,
              brickId: spec.brickId,
              gridX: spec.x,
              gridY: spec.y,
              gridZ: spec.z,
            },
          });
          const basePos = obj.position.clone();
          const isJustDragged = Boolean(spec.brickId && spec.brickId === recentDragDropId);
          if (isJustDragged) {
            recentDragDropId = null;
          }
          const existedBefore = Boolean(spec.brickId && prevBrickIds.has(spec.brickId));
          const dropProgress = spec.ghost
            ? 1
            : isJustDragged
              ? 0.56
              : existedBefore
                ? 1
                : 0;
          if (!spec.ghost && dropProgress < 1) {
            obj.position.y = basePos.y + (isJustDragged ? 0.55 : 2.8);
          }
          if (spec.brickId && spec.brickId === hiddenBrickId) {
            obj.visible = false;
          }
          bricksContainer.add(obj);
          activeMap.set(spec.key, { spec, group: obj, basePos, dropProgress });
        }
      }

      // Update rotating 3D compass selection halo around the selected brick
      clearSelectionHalo();
      if (selectedSpec && selectedSpec.brickId !== hiddenBrickId) {
        const halo = buildSelectionHaloGroup(
          selectedSpec.shape,
          selectedSpec.x,
          selectedSpec.y,
          selectedSpec.z,
          selectedSpec.rot
        );
        selectionHaloContainer.add(halo);
      }

      rebuildClickables();
    };

    syncSceneBricksRef.current = syncBricks;
    syncBricks(renderSpecs);

    // Golden Star-Sparkle Snap Burst Particles
    interface Sparkle {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
    }
    const sparkles: Sparkle[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.13, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
    spawnBurstRef.current = (pos: [number, number, number]) => {
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(sparkGeo, sparkMat);
        m.position.set(pos[0], pos[1], pos[2]);
        scene.add(m);
        const a = (i / 10) * Math.PI * 2;
        sparkles.push({
          mesh: m,
          vel: new THREE.Vector3(Math.cos(a) * 0.065, 0.07 + Math.random() * 0.04, Math.sin(a) * 0.065),
          life: 1.0,
        });
      }
    };

    // Camera goal smooth lerp (for preset angles & zoom buttons)
    let cameraGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    controls.addEventListener('start', () => {
      cameraGoal = null;
    });

    cameraPresetRef.current = (preset: CameraPreset) => {
      const scale = activeBoardSizeRef.current / 12;
      const target = new THREE.Vector3(0.5, 1.5, 0.5);
      if (preset === 'front') {
        cameraGoal = { pos: new THREE.Vector3(0.5, 4.4 * scale, 12.2 * scale), target };
      } else if (preset === 'side') {
        cameraGoal = { pos: new THREE.Vector3(12.2 * scale, 4.4 * scale, 0.5), target };
      } else if (preset === 'top') {
        cameraGoal = { pos: new THREE.Vector3(0.5, 14.5 * scale, 2.2 * scale), target };
      } else {
        cameraGoal = { pos: new THREE.Vector3(8.8 * scale, 8.2 * scale, 10.6 * scale), target };
      }
    };

    updateBoardSceneRef.current = (
      size: BoardSize,
      themeId: BoardThemeId,
      refocusCamera = false
    ) => {
      scene.remove(baseplate.group);
      baseplate.dispose();
      baseplate = buildBrickBaseplate(size, themeId);
      scene.add(baseplate.group);
      applyBoardLightingAndBounds(size, themeId);
      clearHoverGhost();
      if (refocusCamera) {
        const scale = size / 12;
        cameraGoal = {
          pos: new THREE.Vector3(8.8 * scale, 8.2 * scale, 10.6 * scale),
          target: new THREE.Vector3(0.5, 1.5, 0.5),
        };
      }
    };

    zoomCameraRef.current = (factor: number) => {
      cameraGoal = null;
      const offset = camera.position.clone().sub(controls.target);
      const len = offset.length();
      const maxZoom = activeBoardSizeRef.current >= 20 ? 44 : activeBoardSizeRef.current >= 16 ? 34 : 26;
      const nextLen = Math.max(5.5, Math.min(maxZoom, len * factor));
      offset.setLength(nextLen);
      camera.position.copy(controls.target).add(offset);
    };

    // --- Unified Tap, Long-Press Drag & Palette Drag vs 360° Orbit ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const planeHitVec = new THREE.Vector3();

    const computeDragTarget = (
      clientX: number,
      clientY: number,
      shape: BrickShapeId,
      rot: BrickRotation,
      excludeBrickId?: string
    ): { x: number; y: number; z: number; valid: boolean } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      let hitPt: THREE.Vector3 | null = null;
      const candidateMeshes = excludeBrickId
        ? clickableMeshes.filter((m) => m.userData.brickId !== excludeBrickId)
        : clickableMeshes;
      const brickHits = raycaster.intersectObjects(candidateMeshes, false);
      if (brickHits.length > 0) {
        hitPt = brickHits[0].point.clone();
        if (brickHits[0].face) {
          const worldNorm = brickHits[0].face.normal
            .clone()
            .transformDirection(brickHits[0].object.matrixWorld);
          hitPt.addScaledVector(worldNorm, 0.2);
        }
      } else {
        const baseHits = raycaster.intersectObject(baseplate.hitPlane, false);
        if (baseHits.length > 0) {
          hitPt = baseHits[0].point;
        } else if (raycaster.ray.intersectPlane(groundPlane, planeHitVec)) {
          hitPt = planeHitVec;
        }
      }

      if (!hitPt) return null;
      const [gx, gz] = clampBrickCentered(shape, hitPt.x, hitPt.z, rot, activeBoardSizeRef.current);
      const otherBricks = excludeBrickId
        ? freeBricksRef.current.filter((b) => b.id !== excludeBrickId)
        : freeBricksRef.current;
      const stackY = findStackY(otherBricks, shape, gx, gz, rot);
      return { x: gx, y: Math.min(stackY, 9), z: gz, valid: stackY < 10 };
    };

    const activePointers = new Set<number>();
    let downPt: { x: number; y: number; pointerId: number } | null = null;
    let pendingDirectDrag: {
      pointerId: number;
      startX: number;
      startY: number;
      piece: BrickPiece;
    } | null = null;
    let pendingHold: {
      timer: number;
      pointerId: number;
      startX: number;
      startY: number;
      piece: BrickPiece;
    } | null = null;

    let canvasDrag: {
      pointerId: number;
      piece: BrickPiece;
      targetX: number;
      targetY: number;
      targetZ: number;
      valid: boolean;
    } | null = null;

    let paletteDrag: {
      shape: BrickShapeId;
      color: string;
      rot: BrickRotation;
      overCanvas: boolean;
      targetX: number;
      targetY: number;
      targetZ: number;
      valid: boolean;
    } | null = null;

    const cancelPendingHold = () => {
      if (pendingHold) {
        window.clearTimeout(pendingHold.timer);
        pendingHold = null;
        setHoldRing(null);
      }
    };

    const abortCanvasDrag = () => {
      if (!canvasDrag) return;
      const pieceId = canvasDrag.piece.id;
      canvasDrag = null;
      hiddenBrickId = null;
      clearDragPreview();
      setPlacedBrickVisible(pieceId, true);
      selectionHaloContainer.visible = true;
      controls.enabled = true;
      setActiveDragLabel(null);
    };

    const beginCanvasDrag = (pointerId: number, piece: BrickPiece) => {
      cancelPendingHold();
      pendingDirectDrag = null;
      clearHoverGhost();
      downPt = null;
      controls.enabled = false;
      hiddenBrickId = piece.id;
      setPlacedBrickVisible(piece.id, false);
      selectionHaloContainer.visible = false;
      canvasDrag = {
        pointerId,
        piece,
        targetX: piece.x,
        targetY: piece.y,
        targetZ: piece.z,
        valid: true,
      };
      renderDragPreview(piece.shape, piece.color, piece.rot, piece.x, piece.y, piece.z, true);
      setActiveDragLabel(`✋ 拖动中：移动「${getShapeName(piece.shape)}」，松手落位`);
      playTap();
      try {
        navigator.vibrate?.(18);
      } catch {
        // ignore unsupported vibrate
      }
    };

    paletteDragRef.current = {
      start(shape: BrickShapeId) {
        cancelPendingHold();
        pendingDirectDrag = null;
        abortCanvasDrag();
        clearHoverGhost();
        controls.enabled = false;
        selectionHaloContainer.visible = false;
        paletteDrag = {
          shape,
          color: selectedColorRef.current,
          rot: brickRotRef.current,
          overCanvas: false,
          targetX: 0,
          targetY: 0,
          targetZ: 0,
          valid: false,
        };
        clearDragPreview();
      },
      move(clientX: number, clientY: number) {
        if (!paletteDrag) return false;
        const rect = renderer.domElement.getBoundingClientRect();
        const inside =
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom;
        if (!inside) {
          if (paletteDrag.overCanvas) {
            paletteDrag.overCanvas = false;
            clearDragPreview();
            setActiveDragLabel(`✋ 拖到上方 3D 底板上松手摆放「${getShapeName(paletteDrag.shape)}」`);
          }
          return false;
        }
        const res = computeDragTarget(clientX, clientY, paletteDrag.shape, paletteDrag.rot);
        if (!res) return false;
        const changed =
          !paletteDrag.overCanvas ||
          res.x !== paletteDrag.targetX ||
          res.y !== paletteDrag.targetY ||
          res.z !== paletteDrag.targetZ ||
          res.valid !== paletteDrag.valid;
        paletteDrag.overCanvas = true;
        paletteDrag.targetX = res.x;
        paletteDrag.targetY = res.y;
        paletteDrag.targetZ = res.z;
        paletteDrag.valid = res.valid;
        if (changed) {
          renderDragPreview(
            paletteDrag.shape,
            paletteDrag.color,
            paletteDrag.rot,
            res.x,
            res.y,
            res.z,
            res.valid
          );
          setActiveDragLabel(
            res.valid
              ? `✋ 拖动中：移动「${getShapeName(paletteDrag.shape)}」到目标格子，松手落位`
              : '⚠️ 这里已叠满 10 层，移到旁边松手'
          );
        }
        return true;
      },
      end(clientX: number, clientY: number) {
        if (!paletteDrag) return false;
        this.move(clientX, clientY);
        const pd = paletteDrag;
        paletteDrag = null;
        clearDragPreview();
        selectionHaloContainer.visible = true;
        controls.enabled = true;
        setActiveDragLabel(null);

        if (pd.overCanvas && pd.valid) {
          const newId = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          recentDragDropId = newId;
          const newBrick: BrickPiece = {
            id: newId,
            x: pd.targetX,
            y: pd.targetY,
            z: pd.targetZ,
            shape: pd.shape,
            color: pd.color,
            rot: pd.rot,
          };
          playBrickSnap();
          commitFreeBricksRef.current((prev) => [...prev, newBrick].slice(-MAX_FREE_BRICKS));
          setSelectedBrickId(newId);
          const { cx, cz } = getBrickCenter(pd.shape, pd.targetX, pd.targetZ, pd.rot);
          spawnBurstRef.current?.([cx, pd.targetY * BRICK_HEIGHT + 0.45, cz]);
          return true;
        }
        return false;
      },
      cancel() {
        paletteDrag = null;
        clearDragPreview();
        selectionHaloContainer.visible = true;
        controls.enabled = true;
        setActiveDragLabel(null);
      },
    };

    const handleTap = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const curMode = modeRef.current;

      // 1. Guided Step Mode -> tapping any glowing ghost brick snaps it into place!
      if (curMode === 'guided') {
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const ghostHit = hits.find((h) => h.object.userData.isGhost);
        if (ghostHit && typeof ghostHit.object.userData.ghostIdx === 'number') {
          snapGuidedRef.current(ghostHit.object.userData.ghostIdx);
        }
        return;
      }

      // 2. Free Self-Build Mode -> Select placed brick to rotate/recolor/stack, or tap baseplate to build!
      if (curMode === 'free') {
        const brickHits = raycaster.intersectObjects(clickableMeshes, false);

        // Erase tool: delete tapped brick immediately
        if (freeToolRef.current === 'erase') {
          if (brickHits.length > 0) {
            const bid = brickHits[0].object.userData.brickId as string | undefined;
            if (bid) {
              playTap();
              const pt = brickHits[0].point;
              spawnBurstRef.current?.([pt.x, pt.y, pt.z]);
              commitFreeBricksRef.current((prev) => prev.filter((b) => b.id !== bid));
              if (selectedBrickIdRef.current === bid) setSelectedBrickId(null);
            }
          }
          return;
        }

        // Tapping an ALREADY-PLACED brick selects it (never blindly spawns another brick on top!)
        if (brickHits.length > 0) {
          const bid = brickHits[0].object.userData.brickId as string | undefined;
          if (bid) {
            playTap();
            const isSame = selectedBrickIdRef.current === bid;
            if (isSame) {
              setSelectedBrickId(null);
            } else {
              setSelectedBrickId(bid);
              const piece = freeBricksRef.current.find((b) => b.id === bid);
              if (piece) setBrickRot(piece.rot);
            }
            return;
          }
        }

        // Select/Edit tool: tapping empty baseplate or sky simply deselects (zero accidental bricks!)
        if (freeToolRef.current === 'select') {
          if (selectedBrickIdRef.current) {
            playTap();
            setSelectedBrickId(null);
          }
          return;
        }

        // Build tool: tapping empty green baseplate places the chosen brick centered at tap & auto-selects it!
        const baseHits = raycaster.intersectObject(baseplate.hitPlane, false);
        if (baseHits.length > 0) {
          const hitPt = baseHits[0].point;
          const shape = selectedShapeRef.current;
          const rot = brickRotRef.current;
          const [gx, gz] = clampBrickCentered(shape, hitPt.x, hitPt.z, rot, activeBoardSizeRef.current);
          const curBricks = freeBricksRef.current;
          const stackY = findStackY(curBricks, shape, gx, gz, rot);
          if (stackY >= 10) {
            playTryAgain();
            flashBanner('这里已经叠了 10 层高啦，换旁边一块继续搭吧！');
            return;
          }
          const newId = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const newBrick: BrickPiece = {
            id: newId,
            x: gx,
            y: stackY,
            z: gz,
            shape,
            color: selectedColorRef.current,
            rot,
          };
          playBrickSnap();
          commitFreeBricksRef.current((prev) => [...prev, newBrick].slice(-MAX_FREE_BRICKS));
          setSelectedBrickId(newId);
          const { cx, cz } = getBrickCenter(shape, gx, gz, rot);
          spawnBurstRef.current?.([cx, stackY * BRICK_HEIGHT + 0.45, cz]);
        } else if (selectedBrickIdRef.current) {
          // Tapped empty sky outside baseplate -> deselect cleanly
          setSelectedBrickId(null);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.add(e.pointerId);
      // Multi-touch (pinch zoom) cancels hold/drag cleanly
      if (activePointers.size > 1) {
        cancelPendingHold();
        if (pendingDirectDrag) {
          pendingDirectDrag = null;
          controls.enabled = true;
        }
        abortCanvasDrag();
        downPt = null;
        return;
      }

      downPt = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };

      // Direct drag on selected brick (or any brick in 'select' mode) & long-press drag on unselected bricks!
      if (modeRef.current === 'free' && freeToolRef.current !== 'erase') {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        const brickId = hits[0]?.object.userData.brickId as string | undefined;
        if (brickId) {
          const piece = freeBricksRef.current.find((b) => b.id === brickId);
          if (piece) {
            const isDirectDraggable =
              freeToolRef.current === 'select' || piece.id === selectedBrickIdRef.current;
            if (isDirectDraggable) {
              // Lock camera briefly so sliding this brick moves it immediately (while short tap still selects/toggles!)
              controls.enabled = false;
              pendingDirectDrag = {
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                piece,
              };
            } else {
              // Long-press any unselected brick in build mode (260ms) to lift & drag!
              setHoldRing({ x: e.clientX - rect.left, y: e.clientY - rect.top });
              const pointerId = e.pointerId;
              const timer = window.setTimeout(() => {
                if (!pendingHold || pendingHold.pointerId !== pointerId) return;
                beginCanvasDrag(pointerId, piece);
              }, 260);
              pendingHold = { timer, pointerId, startX: e.clientX, startY: e.clientY, piece };
            }
          }
        }
      }
    };

    const updateHoverGhostAt = (clientX: number, clientY: number) => {
      if (
        modeRef.current !== 'free' ||
        activePointers.size > 0 ||
        canvasDrag ||
        paletteDrag
      ) {
        clearHoverGhost();
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        clearHoverGhost();
        return;
      }
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const brickHits = raycaster.intersectObjects(clickableMeshes, false);
      if (brickHits.length > 0) {
        clearHoverGhost();
        renderer.domElement.style.cursor = freeToolRef.current === 'erase' ? 'not-allowed' : 'pointer';
        return;
      }

      if (freeToolRef.current !== 'build') {
        clearHoverGhost();
        renderer.domElement.style.cursor = 'grab';
        return;
      }

      const baseHits = raycaster.intersectObject(baseplate.hitPlane, false);
      if (baseHits.length > 0) {
        const hitPt = baseHits[0].point;
        const shape = selectedShapeRef.current;
        const color = selectedColorRef.current;
        const rot = brickRotRef.current;
        const [gx, gz] = clampBrickCentered(shape, hitPt.x, hitPt.z, rot, activeBoardSizeRef.current);
        const stackY = findStackY(freeBricksRef.current, shape, gx, gz, rot);
        if (stackY < 10) {
          const key = `${shape}|${color}|${rot}|${gx},${stackY},${gz}`;
          if (key !== hoverGhostKey) {
            clearHoverGhost();
            hoverGhostKey = key;
            const ghostObj = buildBrickObject({
              shape,
              x: gx,
              y: stackY,
              z: gz,
              color,
              rot,
              ghost: true,
            });
            hoverGhostContainer.add(ghostObj);
          }
          renderer.domElement.style.cursor = 'crosshair';
          return;
        }
      }
      clearHoverGhost();
      renderer.domElement.style.cursor = 'grab';
    };

    refreshHoverGhostRef.current = () => {
      if (lastMouseClient) {
        updateHoverGhostAt(lastMouseClient.x, lastMouseClient.y);
      } else {
        clearHoverGhost();
      }
    };

    const onCanvasHoverMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        clearHoverGhost();
        return;
      }
      lastMouseClient = { x: e.clientX, y: e.clientY };
      updateHoverGhostAt(e.clientX, e.clientY);
    };

    const onCanvasPointerLeave = () => {
      lastMouseClient = null;
      clearHoverGhost();
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (pendingDirectDrag && e.pointerId === pendingDirectDrag.pointerId) {
        if (Math.hypot(e.clientX - pendingDirectDrag.startX, e.clientY - pendingDirectDrag.startY) > 7) {
          beginCanvasDrag(pendingDirectDrag.pointerId, pendingDirectDrag.piece);
        }
        return;
      }

      if (pendingHold && e.pointerId === pendingHold.pointerId) {
        if (Math.hypot(e.clientX - pendingHold.startX, e.clientY - pendingHold.startY) > 10) {
          // User started orbiting 3D camera — cancel long-press immediately!
          cancelPendingHold();
        }
        return;
      }

      if (canvasDrag && e.pointerId === canvasDrag.pointerId) {
        const res = computeDragTarget(
          e.clientX,
          e.clientY,
          canvasDrag.piece.shape,
          canvasDrag.piece.rot,
          canvasDrag.piece.id
        );
        if (
          res &&
          (res.x !== canvasDrag.targetX ||
            res.y !== canvasDrag.targetY ||
            res.z !== canvasDrag.targetZ ||
            res.valid !== canvasDrag.valid)
        ) {
          canvasDrag.targetX = res.x;
          canvasDrag.targetY = res.y;
          canvasDrag.targetZ = res.z;
          canvasDrag.valid = res.valid;
          renderDragPreview(
            canvasDrag.piece.shape,
            canvasDrag.piece.color,
            canvasDrag.piece.rot,
            res.x,
            res.y,
            res.z,
            res.valid
          );
          setActiveDragLabel(
            res.valid
              ? `✋ 拖动中：移动「${getShapeName(canvasDrag.piece.shape)}」，松手落位`
              : '⚠️ 这里已叠满 10 层，移到旁边松手'
          );
        }
      }
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (pendingHold && e.pointerId === pendingHold.pointerId) {
        cancelPendingHold();
      }
      if (pendingDirectDrag && e.pointerId === pendingDirectDrag.pointerId) {
        pendingDirectDrag = null;
        controls.enabled = true;
      }

      if (canvasDrag && e.pointerId === canvasDrag.pointerId) {
        const drag = canvasDrag;
        canvasDrag = null;
        clearDragPreview();
        selectionHaloContainer.visible = true;
        controls.enabled = true;
        setActiveDragLabel(null);
        hiddenBrickId = null;

        const moved =
          drag.targetX !== drag.piece.x ||
          drag.targetY !== drag.piece.y ||
          drag.targetZ !== drag.piece.z;

        if (e.type === 'pointerup' && drag.valid && moved) {
          recentDragDropId = drag.piece.id;
          commitFreeBricksRef.current((prev) =>
            prev.map((b) =>
              b.id === drag.piece.id
                ? { ...b, x: drag.targetX, y: drag.targetY, z: drag.targetZ }
                : b
            )
          );
          setSelectedBrickId(drag.piece.id);
          playBrickSnap();
          const { cx, cz } = getBrickCenter(
            drag.piece.shape,
            drag.targetX,
            drag.targetZ,
            drag.piece.rot
          );
          spawnBurstRef.current?.([cx, drag.targetY * BRICK_HEIGHT + 0.45, cz]);
        } else {
          setPlacedBrickVisible(drag.piece.id, true);
          if (e.type === 'pointerup') {
            setSelectedBrickId(drag.piece.id);
            playTap();
          }
        }
        downPt = null;
        return;
      }

      if (downPt && e.pointerId === downPt.pointerId) {
        const d = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
        downPt = null;
        if (e.type === 'pointerup' && d <= 9) {
          handleTap(e.clientX, e.clientY);
        }
      }
    };

    const onTouchMovePrevent = (e: TouchEvent) => {
      if (canvasDrag || pendingHold || pendingDirectDrag || paletteDrag) {
        e.preventDefault();
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onCanvasHoverMove);
    renderer.domElement.addEventListener('pointerleave', onCanvasPointerLeave);
    renderer.domElement.addEventListener('touchmove', onTouchMovePrevent, { passive: false });
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);

    captureSnapshotRef.current = (highRes = false) => {
      try {
        const prevHalo = selectionHaloContainer.visible;
        const prevGhost = hoverGhostContainer.visible;
        selectionHaloContainer.visible = false;
        hoverGhostContainer.visible = false;
        renderer.render(scene, camera);
        let dataUrl: string;
        if (highRes) {
          dataUrl = renderer.domElement.toDataURL('image/png');
        } else {
          const thumbCanvas = document.createElement('canvas');
          thumbCanvas.width = 320;
          thumbCanvas.height = 240;
          const tctx = thumbCanvas.getContext('2d');
          if (tctx) {
            const srcW = renderer.domElement.width;
            const srcH = renderer.domElement.height;
            const sc = Math.max(320 / srcW, 240 / srcH);
            const dw = srcW * sc;
            const dh = srcH * sc;
            tctx.drawImage(renderer.domElement, (320 - dw) / 2, (240 - dh) / 2, dw, dh);
            dataUrl = thumbCanvas.toDataURL('image/jpeg', 0.82);
          } else {
            dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.78);
          }
        }
        selectionHaloContainer.visible = prevHalo;
        hoverGhostContainer.visible = prevGhost;
        renderer.render(scene, camera);
        return dataUrl;
      } catch {
        return null;
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // 60fps Animation Loop (spring drops, exploded 3D breakdown, ghost pulse, auto turntable!)
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 2.0;

      if (cameraGoal) {
        camera.position.lerp(cameraGoal.pos, dt * 5.2);
        controls.target.lerp(cameraGoal.target, dt * 5.2);
        if (camera.position.distanceTo(cameraGoal.pos) < 0.08) {
          cameraGoal = null;
        }
      }

      const exp = explodeRef.current;

      // Auto-framing for 3D Exploded View so tall 6-layer castles never clip off the top on mobile!
      if (!cameraGoal) {
        const topLayer = maxLayerYRef.current;
        const desiredTargetY = 1.5 + topLayer * exp * 0.44;
        controls.target.y = THREE.MathUtils.lerp(controls.target.y, desiredTargetY, Math.min(1, dt * 4.5));
        if (exp > 0.04) {
          const offset = camera.position.clone().sub(controls.target);
          const dist = offset.length();
          const boardScale = activeBoardSizeRef.current / 12;
          const minSafeDist = 12.2 * boardScale + topLayer * exp * 1.65;
          if (dist < minSafeDist) {
            offset.setLength(THREE.MathUtils.lerp(dist, minSafeDist, Math.min(1, dt * 4.5)));
            camera.position.copy(controls.target).add(offset);
          }
        }
      }

      // Animate every brick: spring drop-in, exploded layer spread, ghost breathing glow!
      activeMap.forEach((entry) => {
        if (entry.dropProgress < 1) {
          entry.dropProgress = Math.min(1, entry.dropProgress + dt * 3.6);
        }
        // Elastic ease-out drop height
        const p = entry.dropProgress;
        const dropOffset = p < 1 ? Math.pow(1 - p, 2.2) * 2.8 : 0;

        const targetX = entry.basePos.x + entry.basePos.x * exp * 0.48;
        const targetY = entry.basePos.y + entry.spec.y * exp * 0.92 + dropOffset;
        const targetZ = entry.basePos.z + entry.basePos.z * exp * 0.48;

        entry.group.position.x = THREE.MathUtils.lerp(entry.group.position.x, targetX, Math.min(1, dt * 12));
        entry.group.position.y =
          p < 1 ? targetY : THREE.MathUtils.lerp(entry.group.position.y, targetY, Math.min(1, dt * 12));
        entry.group.position.z = THREE.MathUtils.lerp(entry.group.position.z, targetZ, Math.min(1, dt * 12));

        if (entry.spec.ghost) {
          const pulse = 0.36 + Math.sin(t * 4.5 + entry.spec.x + entry.spec.z) * 0.16;
          entry.group.traverse((ch) => {
            const mesh = ch as THREE.Mesh;
            if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).transparent) {
              (mesh.material as THREE.MeshStandardMaterial).opacity = pulse;
            }
          });
        }
      });

      // Slowly rotate 3D compass selection halo around selected brick!
      if (selectionHaloContainer.visible && selectionHaloContainer.children.length > 0) {
        const halo = selectionHaloContainer.children[0];
        halo.rotation.y = t * 0.9;
        const sc = 1 + Math.sin(t * 4.2) * 0.03;
        halo.scale.set(sc, 1, sc);
      }

      // Gentle floating bob for lifted dragged 3D brick!
      if (dragHoverGroup && typeof dragHoverGroup.userData.baseHoverY === 'number') {
        dragHoverGroup.position.y = dragHoverGroup.userData.baseHoverY + Math.sin(t * 7.2) * 0.055;
      }

      // Update star-burst particles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.mesh.position.add(sp.vel);
        sp.vel.y -= 0.0028;
        sp.life -= dt * 1.9;
        sp.mesh.rotation.y += 0.2;
        sp.mesh.scale.setScalar(Math.max(0.01, sp.life));
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          sparkles.splice(i, 1);
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      cancelPendingHold();
      clearSelectionHalo();
      clearHoverGhost();
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onCanvasHoverMove);
      renderer.domElement.removeEventListener('pointerleave', onCanvasPointerLeave);
      renderer.domElement.removeEventListener('touchmove', onTouchMovePrevent);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
      clearHoverGhostRef.current = null;
      refreshHoverGhostRef.current = null;
      captureSnapshotRef.current = null;
      updateBoardSceneRef.current = null;
      paletteDragRef.current = null;
      baseplate.dispose();
      controls.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Long-Press (~220ms) or Drag Upward From Any 3D Shape Card Onto the 3D Canvas ---
  const handleShapePointerDown = (
    shape: BrickShapeId,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    paletteDragCleanupRef.current?.();

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const isTouch = e.pointerType === 'touch';
    let dragStarted = false;
    let finished = false;

    const startPaletteDrag = (curX: number, curY: number) => {
      if (dragStarted || finished) return;
      dragStarted = true;
      suppressShapeClickRef.current = true;
      setFreeTool('build');
      setSelectedShape(shape);
      playTap();
      try {
        navigator.vibrate?.(16);
      } catch {
        // ignore unsupported vibrate
      }
      paletteDragRef.current?.start(shape);
      const over = paletteDragRef.current?.move(curX, curY) ?? false;
      setPaletteDragCursor({
        shape,
        x: curX,
        y: curY - (isTouch ? 44 : 0),
        overCanvas: over,
      });
      if (!over) {
        setActiveDragLabel(`✋ 拖到上方 3D 底板上松手摆放「${getShapeName(shape)}」`);
      }
    };

    const holdTimer = window.setTimeout(() => {
      startPaletteDrag(startX, startY);
    }, 220);

    const onTouchMoveLock = (te: TouchEvent) => {
      if (dragStarted) te.preventDefault();
    };

    const cleanup = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(holdTimer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('touchmove', onTouchMoveLock);
      if (paletteDragCleanupRef.current === cleanup) {
        paletteDragCleanupRef.current = null;
      }
    };

    const onMove = (me: PointerEvent) => {
      if (me.pointerId !== pointerId) return;
      const dx = me.clientX - startX;
      const dy = me.clientY - startY;
      if (!dragStarted) {
        if (dy < -16) {
          window.clearTimeout(holdTimer);
          startPaletteDrag(me.clientX, me.clientY);
          return;
        }
        if (Math.hypot(dx, dy) > 16) {
          cleanup();
        }
        return;
      }
      const over = paletteDragRef.current?.move(me.clientX, me.clientY) ?? false;
      setPaletteDragCursor({
        shape,
        x: me.clientX,
        y: me.clientY - (isTouch ? 44 : 0),
        overCanvas: over,
      });
    };

    const onUp = (ue: PointerEvent) => {
      if (ue.pointerId !== pointerId) return;
      cleanup();
      if (dragStarted) {
        paletteDragRef.current?.end(ue.clientX, ue.clientY);
        setPaletteDragCursor(null);
        window.setTimeout(() => {
          suppressShapeClickRef.current = false;
        }, 80);
      }
    };

    const onCancel = (ce: PointerEvent) => {
      if (ce.pointerId !== pointerId) return;
      cleanup();
      if (dragStarted) {
        paletteDragRef.current?.cancel();
        setPaletteDragCursor(null);
        suppressShapeClickRef.current = false;
      }
    };

    paletteDragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('touchmove', onTouchMoveLock, { passive: false });
  };

  const totalBpBricks = countBlueprintBricks(blueprint);
  const completedInCurrentStep = bpFinished ? currentStepObj.bricks.length : placedInStep.length;
  const activeDemoStep = blueprint.steps[demoCurrentStepIdx] || blueprint.steps[0];

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-28 sm:pb-16 space-y-4">
      {/* Page Header & 3-Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF4E6] border border-[#F5D3A0] text-[#B85408] text-xs font-extrabold">
            <Blocks className="w-3.5 h-3.5" />
            <span>3D 立体空间建构 · 已拼成 {completedBlueprints.length}/{BRICK_BLUEPRINTS.length} 款模型</span>
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-black text-[#1F2D3A]">
            🧱 积木工坊岛
          </h1>
          <p className="text-sm text-[#526475] mt-0.5">
            360° 自由旋转观察、步骤拆解学搭、动态动画演示与无限自由创造！
          </p>
        </div>

        {/* 3 Big Mode Switcher Pills */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#FAF6EC] p-1.5 rounded-2xl border border-[#E6DFD1] shrink-0">
          {[
            { id: 'guided' as const, label: '步骤学搭', icon: <BookOpen className="w-4 h-4" /> },
            { id: 'demo' as const, label: '动态示例', icon: <Play className="w-4 h-4" /> },
            { id: 'free' as const, label: '自由搭建', icon: <Hammer className="w-4 h-4" /> },
          ].map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                  active
                    ? 'bg-[#248F5F] text-white shadow-sm'
                    : 'text-[#526475] hover:bg-white/80'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Blueprint Picker Strip (Guided & Dynamic Demo Modes) */}
      {mode !== 'free' && (
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1.5 px-1.5 -mx-1.5">
          {BRICK_BLUEPRINTS.map((bp) => {
            const active = bp.id === blueprint.id;
            const done = completedBlueprints.includes(bp.id);
            return (
              <button
                key={bp.id}
                ref={(el) => {
                  bpBtnRefs.current[bp.id] = el;
                }}
                type="button"
                onClick={() => selectBlueprint(bp, true)}
                className={`btn-tactile shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-2xl border-2 text-left cursor-pointer transition ${
                  active
                    ? 'bg-white border-[#248F5F] shadow-sm ring-2 ring-[#248F5F]/20'
                    : 'bg-[#FFFDF7] border-[#E6DFD1] hover:border-[#248F5F]/50'
                }`}
              >
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-xl shrink-0"
                  style={{ backgroundColor: bp.bg }}
                >
                  {bp.emoji}
                </span>
                <div>
                  <div className="flex items-center gap-1 text-xs sm:text-sm font-black text-[#1F2D3A] whitespace-nowrap">
                    <span>{bp.name}</span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#248F5F]" />}
                  </div>
                  <div className="text-[11px] font-bold text-[#64748B] whitespace-nowrap">
                    {'★'.repeat(bp.stars)} {bp.difficulty} · {bp.steps.length} 步
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Main 3D Interactive Studio Stage */}
      <div className="rounded-[2rem] overflow-hidden border-2 border-white shadow-xl bg-[#E3F4FF]">
        <div
          className="relative w-full h-[335px] sm:h-[430px] select-none touch-none overflow-hidden"
          style={{ WebkitTouchCallout: 'none' }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Subtle Long-Press Hold Ring Indicator */}
          {holdRing && (
            <div
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
              style={{ left: holdRing.x, top: holdRing.y }}
            >
              <div className="w-12 h-12 rounded-full border-[3px] border-[#F59E0B] bg-[#FEF08A]/35 animate-ping" />
            </div>
          )}

          {/* Active Drag Status Pill */}
          {activeDragLabel && (
            <div className="pointer-events-none absolute top-13 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-[#E06D14] text-white text-xs sm:text-sm font-black shadow-lg whitespace-nowrap border-2 border-[#FEF08A]">
              {activeDragLabel}
            </div>
          )}

          {/* Top-Left Live Status Badge */}
          <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[65%]">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1F2D3A]/85 backdrop-blur-xs text-white text-xs font-extrabold shadow-xs">
              {mode === 'guided' && `📖 ${blueprint.emoji} ${blueprint.name} · 第 ${guidedStepIdx + 1}/${blueprint.steps.length} 步`}
              {mode === 'demo' && `🎬 ${blueprint.emoji} ${blueprint.name} · ${demoCount}/${totalBpBricks} 块`}
              {mode === 'free' &&
                `🛠️ 自由工坊 · ${freeBoardSize}×${freeBoardSize} · ${freeBricks.length} 块`}
            </span>
            {explodeLevel > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E06D14] text-white text-[11px] font-black shadow-xs">
                💥 拆解 {explodeLevel}%
              </span>
            )}
          </div>

          {/* Top-Right 3D Camera Rotation & Zoom Controls (Kid-Friendly 36px+ Touch Targets) */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playTap();
                setAutoRotate((r) => !r);
              }}
              title="360° 自动展示台旋转"
              className={`btn-tactile h-9 inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 rounded-full text-xs font-extrabold border shadow-xs cursor-pointer ${
                autoRotate
                  ? 'bg-[#248F5F] text-white border-[#248F5F]'
                  : 'bg-[#FFFDF7]/94 text-[#1F2D3A] border-[#E6DFD1]'
              }`}
            >
              <RotateCw className={`w-4 h-4 ${autoRotate ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{autoRotate ? '旋转中' : '3D自转'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTap();
                zoomCameraRef.current?.(0.84);
              }}
              title="放大观察"
              aria-label="放大观察"
              className="btn-tactile w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#FFFDF7]/94 text-[#1F2D3A] border border-[#E6DFD1] shadow-xs cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                zoomCameraRef.current?.(1.18);
              }}
              title="拉远全景"
              aria-label="拉远全景"
              className="btn-tactile w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#FFFDF7]/94 text-[#1F2D3A] border border-[#E6DFD1] shadow-xs cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>

          {/* Floating Selected-Brick Direct Action Bar (Rotate 90°, Duplicate, Stack on Top, Delete, Done) */}
          {mode === 'free' && selectedBrick && !activeDragLabel && (
            <div className="absolute bottom-2.5 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 flex items-center justify-between sm:justify-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-2xl bg-[#FFFDF7]/96 backdrop-blur-sm border-2 border-[#0EA5E9] shadow-xl animate-pop-in">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: selectedBrick.color }}
                />
                <span className="text-xs font-black text-[#1F2D3A] whitespace-nowrap truncate">
                  {BRICK_SHAPES.find((s) => s.id === selectedBrick.shape)?.shortName || selectedBrick.shape}
                  <span className="hidden sm:inline text-[#0284C7] ml-0.5 tabular-nums">{selectedBrick.rot}°</span>
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => rotateSelectedOrNext(90)}
                  className="btn-tactile h-8 inline-flex items-center gap-1 px-2 sm:px-3 rounded-full bg-[#2B59C3] hover:bg-[#1E449E] text-white text-xs font-black shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>旋转</span>
                </button>
                <button
                  type="button"
                  onClick={duplicateSelectedBrick}
                  title="复制一块同样积木"
                  className="btn-tactile h-8 inline-flex items-center gap-1 px-2 sm:px-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-black shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>复制</span>
                </button>
                <button
                  type="button"
                  onClick={stackOnSelectedBrick}
                  className="btn-tactile h-8 inline-flex items-center gap-1 px-2 sm:px-2.5 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-xs font-black shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>叠放</span>
                </button>
                <button
                  type="button"
                  onClick={deleteSelectedBrick}
                  title="删除选中积木"
                  aria-label="删除选中积木"
                  className="btn-tactile w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSelectedBrickId(null);
                  }}
                  title="取消选中"
                  aria-label="取消选中"
                  className="btn-tactile w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#F1F5F9] text-[#475569] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Left 3D Camera Angle Quick Presets (Enlarged Touch Targets) */}
          {!(mode === 'free' && selectedBrick && !activeDragLabel) && (
            <div className="absolute bottom-2.5 left-2.5 z-20 flex items-center gap-1 bg-[#FFFDF7]/94 backdrop-blur-xs border border-[#E6DFD1] rounded-full p-1 shadow-xs">
              {(
                [
                  ['iso', '立体'],
                  ['front', '正面'],
                  ['side', '侧面'],
                  ['top', '俯视'],
                ] as [CameraPreset, string][]
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    playTap();
                    setAutoRotate(false);
                    cameraPresetRef.current?.(preset);
                  }}
                  className="px-2.5 py-1.5 rounded-full text-xs font-extrabold text-[#334656] hover:bg-[#ECF9F2] hover:text-[#1C754D] cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Bottom-Right Touch Gesture Hint */}
          {!(mode === 'free' && selectedBrick && !activeDragLabel) && (
            <div className="pointer-events-none hidden sm:inline-flex absolute bottom-2.5 right-2.5 z-20 items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF7]/88 border border-[#E6DFD1] text-[11px] font-bold text-[#526475]">
              {mode === 'guided' && '🖐️ 拖动 3D 旋转 · 直接点发光虚影拼积木'}
              {mode === 'demo' && '🖐️ 拖动 360° 观察 · 下方拖动爆炸滑块拆解层次'}
              {mode === 'free' && '🖐️ 点场上积木选中旋转/换色/拖移 · 点空底板摆放 · 快捷键 R 旋转'}
            </div>
          )}

          {/* Floating Feedback Toast */}
          {saveToast && (
            <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-[#1F2D3A]/92 text-[#FDE68A] text-xs sm:text-sm font-extrabold shadow-lg whitespace-nowrap animate-pop-in">
              {saveToast}
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* CONTROL DOCK 1: GUIDED STEP-BY-STEP ASSEMBLY                      */}
        {/* ================================================================= */}
        {mode === 'guided' && (
          <div className="bg-[#FFFDF7] p-4 sm:p-5 border-t border-[#E6DFD1] space-y-3.5">
            {/* Step Progress Dots */}
            <div className="flex items-center gap-1.5">
              {blueprint.steps.map((st, idx) => {
                const done = bpFinished || idx < guidedStepIdx;
                const active = !bpFinished && idx === guidedStepIdx;
                return (
                  <button
                    key={st.title}
                    type="button"
                    onClick={() => goGuidedStep(idx)}
                    title={st.title}
                    className={`h-2.5 flex-1 rounded-full transition-all cursor-pointer ${
                      done
                        ? 'bg-[#248F5F]'
                        : active
                          ? 'bg-[#F59E0B] ring-2 ring-[#FDE68A]'
                          : 'bg-[#E6DFD1]'
                    }`}
                  />
                );
              })}
            </div>

            {/* Step Title + Voice Narration + Parts Checklist */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-black text-[#1F2D3A]">
                    {bpFinished ? `🎉 太棒啦！「${blueprint.name}」全部完工！` : currentStepObj.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      speakZh(
                        bpFinished
                          ? blueprint.completeSpeech
                          : `${currentStepObj.title}。${currentStepObj.tip}`
                      );
                    }}
                    className="p-1.5 rounded-full bg-[#FFF4E6] text-[#E06D14] cursor-pointer shrink-0"
                    aria-label="听步骤语音提示"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-[#526475] font-semibold">
                  <PinyinText
                    text={
                      bpFinished
                        ? '快拖动画面 360° 欣赏你的作品，或点「动态拆解」看看内部结构吧！'
                        : `${currentStepObj.tip}（本步已拼 ${completedInCurrentStep}/${currentStepObj.bricks.length} 块）`
                    }
                  />
                </p>

                {/* Real 3D LEGO-Manual Parts Tray + Easy/Challenge Toggle */}
                {!bpFinished && (
                  <div className="space-y-2 pt-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#64748B]">
                        {guidedChallenge
                          ? '🧠 找件挑战：先点选下面对应 3D 零件，再点上方发光虚影拼合'
                          : '📦 本步 3D 零件清单：'}
                      </span>
                      <div className="inline-flex bg-[#F3EFE6] p-0.5 rounded-full border border-[#E6DFD1]">
                        <button
                          type="button"
                          onClick={() => {
                            playTap();
                            setGuidedChallenge(false);
                            setPickedPartKey(null);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                            !guidedChallenge ? 'bg-[#248F5F] text-white shadow-2xs' : 'text-[#526475]'
                          }`}
                        >
                          轻松跟拼
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playTap();
                            setGuidedChallenge(true);
                            setPickedPartKey(null);
                            flashBanner('🧠 开启找件挑战！先选对下方 3D 零件再点虚影！');
                          }}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                            guidedChallenge ? 'bg-[#E06D14] text-white shadow-2xs' : 'text-[#526475]'
                          }`}
                        >
                          找件挑战
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {currentStepPartsSummary.map((part) => {
                        const isDone = part.done >= part.count;
                        const isPicked = guidedChallenge && pickedPartKey === part.key && !isDone;
                        return (
                          <button
                            key={part.key}
                            type="button"
                            disabled={isDone}
                            onClick={() => {
                              if (isDone) return;
                              playTap();
                              if (guidedChallenge) {
                                setPickedPartKey((curr) => (curr === part.key ? null : part.key));
                              } else {
                                // In Easy mode, tapping a 3D part card snaps one of those bricks right away!
                                const idx = currentStepObj.bricks.findIndex(
                                  (b, i) => !placedInStep.includes(i) && `${b.shape}|${b.color}` === part.key
                                );
                                if (idx !== -1) snapGuidedBrick(idx, true);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-2xl text-xs font-extrabold border-2 transition cursor-pointer disabled:opacity-55 ${
                              isDone
                                ? 'bg-[#ECF9F2] border-[#248F5F]/40 text-[#1C754D] line-through'
                                : isPicked
                                  ? 'bg-[#FFF4E4] border-[#E06D14] text-[#9A4200] shadow-sm ring-2 ring-[#E06D14]/25'
                                  : 'bg-white border-[#E6DFD1] text-[#1F2D3A] hover:border-[#248F5F]/60'
                            }`}
                          >
                            <span className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#E5F3FF] to-[#F7FBFF] border border-[#D8EAFB] flex items-center justify-center shrink-0 overflow-hidden">
                              {part.thumb ? (
                                <img
                                  src={part.thumb}
                                  alt={getShapeName(part.shape)}
                                  draggable={false}
                                  className="w-7 h-7 object-contain drop-shadow-[0_2px_2px_rgba(15,23,42,0.2)]"
                                />
                              ) : (
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: part.color }}
                                />
                              )}
                            </span>
                            <span className="whitespace-nowrap">
                              {getColorName(part.color)}
                              {BRICK_SHAPES.find((s) => s.id === part.shape)?.shortName || part.shape}
                              <span className="ml-1 tabular-nums text-[#E06D14]">
                                {part.done}/{part.count}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => goGuidedStep(guidedStepIdx - 1)}
                  disabled={guidedStepIdx === 0 && !bpFinished}
                  className="btn-tactile px-3.5 py-2.5 rounded-full bg-white border border-[#E6DFD1] text-[#334656] text-xs font-extrabold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>上一步</span>
                </button>

                {!bpFinished ? (
                  <button
                    type="button"
                    onClick={() => snapGuidedBrick(undefined, true)}
                    className="btn-tactile flex-1 sm:flex-none px-5 py-2.5 rounded-full bg-[#E06D14] hover:bg-[#C45B0B] text-white text-sm font-black shadow-md cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{guidedChallenge ? '帮我拼一块' : '拼这一块'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('demo')}
                    className="btn-tactile flex-1 sm:flex-none px-5 py-2.5 rounded-full bg-[#248F5F] hover:bg-[#1C754D] text-white text-sm font-black shadow-md cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Layers className="w-4 h-4" />
                    <span>看爆炸拆解</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => goGuidedStep(guidedStepIdx + 1)}
                  disabled={guidedStepIdx >= blueprint.steps.length - 1}
                  className="btn-tactile px-3 py-2.5 rounded-full bg-white border border-[#E6DFD1] text-[#334656] text-xs font-extrabold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                >
                  <span>下一步</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* CONTROL DOCK 2: DYNAMIC ANIMATED DEMO + 3D EXPLODED BREAKDOWN     */}
        {/* ================================================================= */}
        {mode === 'demo' && (
          <div className="bg-[#FFFDF7] p-4 sm:p-5 border-t border-[#E6DFD1] space-y-4">
            {/* Playback Bar + Speed */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    if (demoCount >= totalBpBricks) {
                      setDemoCount(0);
                      setDemoPlaying(true);
                    } else {
                      setDemoPlaying((p) => !p);
                    }
                  }}
                  className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#248F5F] text-white text-xs sm:text-sm font-black shadow-sm cursor-pointer"
                >
                  {demoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>
                    {demoPlaying ? '暂停演示' : demoCount >= totalBpBricks ? '重头演示' : '继续演示'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setDemoCount(0);
                    setDemoPlaying(true);
                  }}
                  className="btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white border border-[#E6DFD1] text-[#334656] text-xs font-extrabold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重播</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setDemoPlaying(false);
                    setDemoCount(totalBpBricks);
                  }}
                  className="btn-tactile px-3 py-2 rounded-full bg-white border border-[#E6DFD1] text-[#334656] text-xs font-extrabold cursor-pointer"
                >
                  一键全拼
                </button>
              </div>

              {/* Speed Selector */}
              <div className="flex items-center gap-1 bg-[#FAF6EC] p-1 rounded-full border border-[#E6DFD1]">
                {(
                  [
                    [0.7, '慢速'],
                    [1, '标准'],
                    [2, '快速'],
                  ] as [0.7 | 1 | 2, string][]
                ).map(([sp, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      playTap();
                      setDemoSpeed(sp);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                      demoSpeed === sp ? 'bg-[#E06D14] text-white' : 'text-[#526475]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Progress Scrubber */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#526475]">
                <span>{demoCount === 0 ? '准备开始动态拼搭...' : activeDemoStep.title}</span>
                <span className="tabular-nums font-black text-[#1F2D3A]">
                  {demoCount} / {totalBpBricks} 块
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={totalBpBricks}
                value={demoCount}
                onChange={(e) => {
                  setDemoPlaying(false);
                  setDemoCount(Number(e.target.value));
                }}
                aria-label="动态示例进度条"
                className="w-full accent-[#248F5F] cursor-pointer"
              />
            </div>

            {/* Exploded 3D Breakdown Slider */}
            <div className="rounded-2xl bg-[#FFF4E6] border border-[#F5D3A0] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-black text-[#B85408] flex items-center gap-1.5 whitespace-nowrap">
                  <Layers className="w-4 h-4 shrink-0" />
                  💥 3D 爆炸拆解（透视每层）
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {[
                    [0, '合拢'],
                    [50, '半拆'],
                    [100, '全拆'],
                  ].map(([val, lbl]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        playTap();
                        if (demoCount === 0) {
                          setDemoPlaying(false);
                          setDemoCount(totalBpBricks);
                        }
                        setExplodeLevel(val as number);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
                        explodeLevel === val
                          ? 'bg-[#E06D14] text-white'
                          : 'bg-white text-[#B85408] border border-[#F5D3A0]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={explodeLevel}
                onChange={(e) => {
                  if (demoCount === 0) {
                    setDemoPlaying(false);
                    setDemoCount(totalBpBricks);
                  }
                  setExplodeLevel(Number(e.target.value));
                }}
                aria-label="3D 爆炸拆解程度"
                className="w-full accent-[#E06D14] cursor-pointer"
              />
            </div>

            {/* Quick Transitions */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={remixBlueprintInFreeMode}
                className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E6DFD1] text-[#1F2D3A] text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <Wand2 className="w-4 h-4 text-[#7C4DFF]" />
                <span>搬进自由工坊改装</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  selectBlueprint(blueprint, false);
                  switchMode('guided');
                }}
                className="btn-tactile inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E06D14] hover:bg-[#C45B0B] text-white text-xs sm:text-sm font-black shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>我来照着步骤搭！</span>
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* CONTROL DOCK 3: FREE SELF-BUILD TOOLKIT                           */}
        {/* ================================================================= */}
        {mode === 'free' && (
          <div className="bg-[#FFFDF7] p-4 sm:p-5 border-t border-[#E6DFD1] space-y-3.5">
            {/* Primary Tool Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setFreeTool('build');
                  }}
                  className={`btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer ${
                    freeTool === 'build'
                      ? 'bg-[#248F5F] text-white shadow-xs'
                      : 'bg-white border border-[#E6DFD1] text-[#526475]'
                  }`}
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>搭建</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setFreeTool('select');
                  }}
                  className={`btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer ${
                    freeTool === 'select'
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'bg-white border border-[#E6DFD1] text-[#526475]'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  <span>选/改</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setFreeTool('erase');
                    setSelectedBrickId(null);
                  }}
                  className={`btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs sm:text-sm font-black whitespace-nowrap cursor-pointer ${
                    freeTool === 'erase'
                      ? 'bg-[#EF4444] text-white shadow-xs'
                      : 'bg-white border border-[#E6DFD1] text-[#526475]'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>拆除</span>
                </button>
                <button
                  type="button"
                  onClick={() => rotateSelectedOrNext(90)}
                  className={`btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-black whitespace-nowrap cursor-pointer ${
                    selectedBrick
                      ? 'bg-[#2B59C3] text-white shadow-xs ring-2 ring-[#93C5FD]/60'
                      : 'bg-[#EEF4FF] border border-[#C7D8FA] text-[#2B59C3]'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>
                    {selectedBrick ? `转选中 ${selectedBrick.rot}°` : `转 ${brickRot}°`}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={undoFreeBricks}
                  disabled={historyPast.length === 0}
                  title="撤销上一步 (Ctrl/Cmd+Z)"
                  className="btn-tactile h-9 inline-flex items-center gap-1 px-3 rounded-full bg-white border border-[#E6DFD1] text-[#334656] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>撤销</span>
                </button>
                <button
                  type="button"
                  onClick={redoFreeBricks}
                  disabled={historyFuture.length === 0}
                  title="重做 (Ctrl/Cmd+Shift+Z)"
                  aria-label="重做"
                  className="btn-tactile w-9 h-9 inline-flex items-center justify-center rounded-full bg-white border border-[#E6DFD1] text-[#334656] disabled:opacity-35 cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleSaveCreation}
                  className="btn-tactile h-9 inline-flex items-center gap-1 px-3.5 rounded-full bg-[#E06D14] text-white text-xs font-black shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>保存作品</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPoster('我的 3D 积木作品', freeBricks.length)}
                  disabled={freeBricks.length === 0}
                  title="拍 3D 作品纪念照"
                  aria-label="拍纪念照"
                  className="btn-tactile w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#ECF9F2] border border-[#BFE6D0] text-[#1C754D] disabled:opacity-40 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (freeBricks.length === 0) return;
                    if (!clearArmed) {
                      playTap();
                      setClearArmed(true);
                      if (clearArmTimerRef.current) window.clearTimeout(clearArmTimerRef.current);
                      clearArmTimerRef.current = window.setTimeout(() => setClearArmed(false), 3200);
                      return;
                    }
                    playTap();
                    if (clearArmTimerRef.current) window.clearTimeout(clearArmTimerRef.current);
                    setClearArmed(false);
                    commitFreeBricks(() => []);
                    setSelectedBrickId(null);
                    setExplodeLevel(0);
                    flashBanner('🧹 底板已清空，随时可点「撤销」恢复哦！');
                  }}
                  disabled={freeBricks.length === 0}
                  className={`btn-tactile h-9 inline-flex items-center justify-center gap-1 rounded-full text-xs font-black disabled:opacity-40 cursor-pointer transition ${
                    clearArmed
                      ? 'px-3 bg-[#EF4444] text-white shadow-sm ring-2 ring-[#FCA5A5]'
                      : 'w-9 bg-white border border-[#E6DFD1] text-[#EF4444]'
                  }`}
                  title={clearArmed ? '再点一次确认清空' : '清空底板'}
                  aria-label={clearArmed ? '确认清空底板' : '清空底板'}
                >
                  <Trash2 className="w-4 h-4" />
                  {clearArmed && <span>确认清空?</span>}
                </button>
              </div>
            </div>

            {/* Directional Micro-Nudge Row when a Brick is Selected (great for placing chimneys on wide roofs!) */}
            {selectedBrick && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#EEF8FF] border border-[#BAE6FD]">
                <span className="text-xs font-black text-[#0369A1]">
                  🎯 精调选中积木位置（也可直接拖动或换色）：
                </span>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      [-1, 0, '左移一格', <ArrowLeft key="l" className="w-4 h-4" />],
                      [0, -1, '后移一格', <ArrowUp key="u" className="w-4 h-4" />],
                      [0, 1, '前移一格', <ArrowDown key="d" className="w-4 h-4" />],
                      [1, 0, '右移一格', <ArrowRight key="r" className="w-4 h-4" />],
                    ] as [number, number, string, React.ReactNode][]
                  ).map(([dx, dz, label, icon]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => nudgeSelectedBrick(dx, dz)}
                      aria-label={label}
                      title={label}
                      className="btn-tactile w-9 h-9 rounded-xl bg-white border border-[#BAE6FD] text-[#0284C7] hover:bg-[#E0F2FE] inline-flex items-center justify-center shadow-2xs cursor-pointer"
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 8 Real 3D Isometric Brick Shapes Picker (Tap or Long-Press & Drag onto Board!) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#64748B]">
                <span>
                  {selectedBrick
                    ? '✨ 已选中场上积木：点画布下方「旋转/叠放」，直接拖动它换位，或点色盘立即换色！'
                    : freeTool === 'select'
                      ? '👆 选/改模式：轻点积木选中旋转，直接按住拖动移位（点空白处不会误放积木）'
                      : '选立体形状（轻点空底板放置 · 点已有积木选中旋转/编辑 · 长按拖放）'}
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {BRICK_SHAPES.map((sh) => {
                  const active = selectedShape === sh.id && freeTool === 'build';
                  const thumb = shapeThumbs[sh.id];
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onPointerDown={(e) => handleShapePointerDown(sh.id, e)}
                      onContextMenu={(e) => e.preventDefault()}
                      style={{ WebkitTouchCallout: 'none' }}
                      onClick={() => {
                        if (suppressShapeClickRef.current) return;
                        playTap();
                        setFreeTool('build');
                        setSelectedShape(sh.id);
                        setSelectedBrickId(null);
                      }}
                      className={`btn-tactile touch-none select-none flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl border-2 cursor-grab active:cursor-grabbing transition ${
                        active
                          ? 'bg-[#ECF9F2] border-[#248F5F] shadow-sm ring-2 ring-[#248F5F]/25'
                          : 'bg-white border-[#EDE6D6] hover:border-[#248F5F]/45'
                      }`}
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-b from-[#E5F3FF] to-[#F7FBFF] border border-[#D8EAFB]/80 flex items-center justify-center overflow-hidden pointer-events-none">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={sh.name}
                            draggable={false}
                            className="w-10 h-10 sm:w-11 sm:h-11 object-contain drop-shadow-[0_3px_4px_rgba(15,23,42,0.22)] select-none pointer-events-none"
                          />
                        ) : (
                          <span className="text-lg leading-none">{sh.emoji}</span>
                        )}
                      </div>
                      <span className="mt-1 text-[11px] font-extrabold text-[#1F2D3A] whitespace-nowrap pointer-events-none">
                        {sh.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10 Vivid Colors Swatches */}
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-2.5 px-2 -mx-1">
              <span className="text-[11px] font-extrabold text-[#64748B] shrink-0">
                {selectedBrick ? '换色：' : '配色：'}
              </span>
              {BRICK_COLORS.map((col) => {
                const active = (selectedBrick ? selectedBrick.color : selectedColor) === col.hex;
                return (
                  <button
                    key={col.hex}
                    type="button"
                    onClick={() => handleSelectColor(col.hex)}
                    title={selectedBrick ? `给选中积木换${col.name}` : col.name}
                    aria-label={`选择${col.name}`}
                    className={`w-9 h-9 rounded-full shrink-0 border-2 transition cursor-pointer ${
                      active
                        ? 'scale-110 ring-2 ring-[#248F5F] ring-offset-2 border-white shadow-md'
                        : 'border-black/15 hover:scale-105'
                    }`}
                    style={{ backgroundColor: col.hex }}
                  />
                );
              })}
            </div>

            {/* Resizable Baseplate Size (12×12 / 16×16 / 20×20) & Scene Theme Picker */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-[#F8F5EE] border border-[#E6DFD1]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-[#334656] shrink-0">🗺️ 底板大小</span>
                <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-[#E6DFD1]">
                  {BOARD_SIZE_OPTIONS.map((opt) => {
                    const active = freeBoardSize === opt.size;
                    return (
                      <button
                        key={opt.size}
                        type="button"
                        onClick={() => handleChangeBoardSize(opt.size)}
                        title={opt.desc}
                        className={`px-2.5 py-1 rounded-full text-xs font-black whitespace-nowrap cursor-pointer transition ${
                          active
                            ? 'bg-[#248F5F] text-white shadow-2xs'
                            : 'text-[#526475] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-black text-[#334656] shrink-0">🎨 场景</span>
                {BOARD_THEMES.map((th) => {
                  const active = freeBoardTheme === th.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => handleChangeBoardTheme(th.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer border transition ${
                        active
                          ? 'bg-[#1F2D3A] text-white border-[#1F2D3A] shadow-2xs'
                          : 'bg-white text-[#526475] border-[#E6DFD1] hover:border-[#248F5F]/50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/60 shrink-0"
                        style={{ backgroundColor: th.swatch }}
                      />
                      <span>
                        {th.emoji} {th.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Mini Exploded Breakdown for Your Own Creation! */}
            <div className="flex items-center gap-3 pt-1 border-t border-[#EDE6D6]">
              <span className="text-xs font-extrabold text-[#B85408] shrink-0">💥 作品拆解透视</span>
              <input
                type="range"
                min={0}
                max={100}
                value={explodeLevel}
                onChange={(e) => setExplodeLevel(Number(e.target.value))}
                aria-label="自定义作品爆炸拆解"
                className="flex-1 accent-[#E06D14] cursor-pointer"
              />
              <span className="text-xs font-black text-[#526475] w-9 text-right tabular-nums">
                {explodeLevel}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Saved Custom Creations Gallery (Real 3D Snapshots + Rename + Keepsake Poster!) */}
      {mode === 'free' && savedCreations.length > 0 && (
        <section className="bg-white rounded-[1.75rem] p-4 sm:p-5 border border-[#E6DFD1] space-y-3">
          <h2 className="text-base sm:text-lg font-black text-[#1F2D3A]">
            🏆 我的 3D 积木展柜（{savedCreations.length} 件）
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {savedCreations.map((cre) => {
              const isRenaming = editingCreationId === cre.id;
              return (
                <div
                  key={cre.id}
                  className="rounded-2xl bg-[#FFFDF7] border border-[#EDE6D6] overflow-hidden flex flex-col justify-between shadow-2xs"
                >
                  {/* Real 3D Creation Snapshot */}
                  <div className="relative w-full aspect-[4/3] bg-gradient-to-b from-[#E3F4FF] to-[#F4FAFF] flex items-center justify-center overflow-hidden">
                    {cre.thumbnail ? (
                      <img
                        src={cre.thumbnail}
                        alt={cre.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-4xl">{cre.emoji}</span>
                    )}
                    <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-[#1F2D3A]/80 text-white text-[10px] font-black">
                      {cre.boardSize && cre.boardSize > 12 ? `${cre.boardSize}×${cre.boardSize} · ` : ''}
                      {cre.bricks.length} 块
                    </span>
                  </div>

                  <div className="p-2.5 space-y-2">
                    {isRenaming ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editingCreationName}
                          onChange={(e) => setEditingCreationName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const nextName = editingCreationName.trim() || cre.name;
                              setSavedCreations((prev) =>
                                prev.map((c) => (c.id === cre.id ? { ...c, name: nextName } : c))
                              );
                              setEditingCreationId(null);
                            }
                          }}
                          maxLength={16}
                          autoFocus
                          className="w-full min-w-0 px-2 py-1 rounded-lg bg-white border border-[#248F5F] text-xs font-bold text-[#1F2D3A] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextName = editingCreationName.trim() || cre.name;
                            setSavedCreations((prev) =>
                              prev.map((c) => (c.id === cre.id ? { ...c, name: nextName } : c))
                            );
                            setEditingCreationId(null);
                            playTap();
                          }}
                          className="p-1.5 rounded-lg bg-[#248F5F] text-white cursor-pointer shrink-0"
                          aria-label="保存名称"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1">
                        <div className="text-xs sm:text-sm font-black text-[#1F2D3A] truncate">
                          {cre.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTap();
                            setEditingCreationId(cre.id);
                            setEditingCreationName(cre.name);
                          }}
                          title="修改作品名称"
                          aria-label="修改作品名称"
                          className="p-1 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          const neededSize = cre.boardSize || getMinBoardSizeForBricks(cre.bricks);
                          setFreeBoardSize(neededSize);
                          if (cre.boardTheme) setFreeBoardTheme(cre.boardTheme);
                          commitFreeBricks(() => cre.bricks);
                          setSelectedBrickId(null);
                          setExplodeLevel(0);
                          flashBanner(`✨ 已载入「${cre.name}」！`);
                        }}
                        className="flex-1 py-1.5 rounded-xl bg-[#ECF9F2] text-[#1C754D] text-xs font-extrabold cursor-pointer"
                      >
                        载入编辑
                      </button>
                      {cre.thumbnail && (
                        <button
                          type="button"
                          onClick={() => handleDownloadPoster(cre.name, cre.bricks.length, cre.thumbnail)}
                          className="p-1.5 rounded-xl bg-[#EEF4FF] text-[#2B59C3] cursor-pointer"
                          title="下载纪念照"
                          aria-label="下载纪念照"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          playTap();
                          setSavedCreations((prev) => prev.filter((c) => c.id !== cre.id));
                        }}
                        className="p-1.5 rounded-xl bg-[#FEE2E2] text-[#DC2626] cursor-pointer"
                        aria-label="删除作品"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {/* Floating 3D Brick Ghost Cursor While Dragging From Shape Palette Toward the 3D Stage */}
      {paletteDragCursor && !paletteDragCursor.overCanvas && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: paletteDragCursor.x, top: paletteDragCursor.y }}
        >
          <div className="w-16 h-16 rounded-2xl bg-[#FFFDF7]/95 border-[3px] border-[#E06D14] shadow-2xl flex items-center justify-center ring-4 ring-[#FEF08A]/70">
            {shapeThumbs[paletteDragCursor.shape] ? (
              <img
                src={shapeThumbs[paletteDragCursor.shape]}
                alt=""
                draggable={false}
                className="w-14 h-14 object-contain drop-shadow-[0_4px_6px_rgba(15,23,42,0.28)]"
              />
            ) : (
              <span className="text-2xl">🧱</span>
            )}
          </div>
          <span className="mt-1 px-2.5 py-0.5 rounded-full bg-[#1F2D3A]/90 text-[#FDE68A] text-[10px] font-black whitespace-nowrap shadow-md">
            拖到上方底板松手
          </span>
        </div>
      )}
    </div>
  );
};
