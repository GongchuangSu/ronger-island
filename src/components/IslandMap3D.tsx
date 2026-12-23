import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowRight,
  Compass,
  Map as MapIcon,
  Moon,
  Plane,
  RotateCcw,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import type { TabId } from '../types';
import { useApp } from '../store/AppContext';
import { HANZI_LIST } from '../data/hanziData';
import { BUILTIN_STORIES } from '../data/storyData';
import { ENGLISH_WORDS } from '../data/englishData';
import { ENCYCLOPEDIA_ENTRIES } from '../data/encyclopediaData';
import { BALANCE_PROBLEMS, LOGIC_PROBLEMS, PATTERN_PROBLEMS } from '../data/mathData';
import { assetUrl } from '../utils/asset';
import { playCelebration, playSuccess, playTap } from '../utils/sound';
import { speakZh } from '../utils/speech';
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

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

export const IslandMap3D: React.FC<IslandMap3DProps> = ({ onEnterIsland }) => {
  const { state, awardStars } = useApp();
  const [webglOk] = useState<boolean>(() => isWebGLAvailable());
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [isNight, setIsNight] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [easterEggMsg, setEasterEggMsg] = useState<string | null>(null);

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
        pos: [-3.5, 0.35, -1.9],
        labelHeight: 2.7,
        cameraOffset: [-6.8, 5.2, 4.2],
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
        pos: [0.0, 0.45, -3.1],
        labelHeight: 3.1,
        cameraOffset: [0.6, 5.8, 4.5],
        accent: '#2B59C3',
        bg: '#EEF4FF',
        desc: '参考中国与世界百科全书，含八大行星、月相滑块、磁铁实验与恐龙大熊猫！',
        speech: '到达星空天文台奇幻百科馆！看看头顶旋转的土星，一起探索中国和世界百科吧！',
        progressText: `${(state.learnedEncyclopediaIds || []).length}/${ENCYCLOPEDIA_ENTRIES.length} 词条`,
        isQuestTarget: false,
      },
      {
        id: 'story',
        name: '互动故事屋',
        shortName: '故事屋',
        emoji: '🍄',
        pos: [3.5, 0.35, -1.7],
        labelHeight: 2.8,
        cameraOffset: [6.8, 5.2, 4.2],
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
        pos: [-3.3, 0.35, 2.2],
        labelHeight: 3.0,
        cameraOffset: [-6.5, 5.5, 7.8],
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
        pos: [0.0, 0.35, 1.8],
        labelHeight: 3.1,
        cameraOffset: [0.2, 5.4, 8.2],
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
        pos: [3.4, 0.25, 2.2],
        labelHeight: 3.2,
        cameraOffset: [6.8, 5.4, 7.6],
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
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const avatarOverlayRef = useRef<HTMLDivElement | null>(null);
  const isNightRef = useRef(isNight);
  const isFlyingRef = useRef(isFlying);
  const selectedIdRef = useRef(selectedId);
  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const spawnBurstRef = useRef<((pos: [number, number, number]) => void) | null>(null);
  const boostWindmillRef = useRef(0);
  const boostBalloonRef = useRef(0);
  const lastEggAtRef = useRef(0);

  useEffect(() => {
    isNightRef.current = isNight;
  }, [isNight]);

  useEffect(() => {
    isFlyingRef.current = isFlying;
  }, [isFlying]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const triggerEasterEgg = (msg: string, withStar = true) => {
    const now = Date.now();
    playSuccess();
    setEasterEggMsg(msg);
    window.setTimeout(() => {
      setEasterEggMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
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

  const resetCamera = () => {
    playTap();
    setIsFlying(false);
    const isNarrow = (mountRef.current?.clientWidth || 600) < 520;
    cameraGoalRef.current = {
      pos: isNarrow ? new THREE.Vector3(0, 11.6, 16.0) : new THREE.Vector3(0, 9.4, 12.6),
      target: new THREE.Vector3(0, 0.2, 0.2),
    };
  };

  // --- Three.js Scene Lifecycle ---
  useEffect(() => {
    if (!webglOk || viewMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 300;

    const scene = new THREE.Scene();
    const daySky = new THREE.Color('#CBEBFF');
    const nightSky = new THREE.Color('#0E1833');
    scene.background = daySky.clone();
    scene.fog = new THREE.FogExp2('#CBEBFF', 0.018);

    const isNarrow = width < 520;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    if (isNarrow) {
      camera.position.set(0, 11.6, 16.0);
    } else {
      camera.position.set(0, 9.4, 12.6);
    }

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
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6.2;
    controls.maxDistance = 24;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI / 2.28;
    controls.target.set(0, 0.3, 0.2);

    // Stop auto camera lerp if user starts dragging manually
    const onControlStart = () => {
      cameraGoalRef.current = null;
      setIsFlying(false);
    };
    controls.addEventListener('start', onControlStart);

    // --- Lights ---
    const hemiLight = new THREE.HemisphereLight('#FFFDF7', '#5AA360', 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF5D6', 1.55);
    sunLight.position.set(9, 14, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 35;
    sunLight.shadow.camera.left = -9;
    sunLight.shadow.camera.right = 9;
    sunLight.shadow.camera.top = 9;
    sunLight.shadow.camera.bottom = -9;
    sunLight.shadow.bias = -0.001;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#8CC8FF', 0.45);
    rimLight.position.set(-8, 6, -9);
    scene.add(rimLight);

    // Helper for stylized matte storybook materials
    const mat = (color: string, roughness = 0.78, metalness = 0.05) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });

    const glowMat = (color: string, emissive: string, intensity = 0.9) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: intensity,
        roughness: 0.4,
      });

    // --- Ocean Surface ---
    const oceanGeo = new THREE.PlaneGeometry(90, 90, 28, 28);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanPos = oceanGeo.attributes.position;
    const oceanBaseY = new Float32Array(oceanPos.count);
    for (let i = 0; i < oceanPos.count; i++) {
      oceanBaseY[i] = oceanPos.getY(i);
    }
    const oceanMat = new THREE.MeshStandardMaterial({
      color: '#54C1DF',
      roughness: 0.28,
      metalness: 0.1,
      transparent: true,
      opacity: 0.92,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.y = -1.35;
    ocean.receiveShadow = true;
    scene.add(ocean);

    // Subtle foam ring around island
    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 6.15, 48),
      new THREE.MeshBasicMaterial({ color: '#E8FAFF', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = -1.28;
    scene.add(foamRing);

    // --- Floating Island Base ---
    const islandGroup = new THREE.Group();
    scene.add(islandGroup);

    // Rocky cliff underside
    const cliff = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 3.0, 2.2, 16), mat('#C48E65', 0.92));
    cliff.position.y = -0.95;
    cliff.receiveShadow = true;
    cliff.castShadow = true;
    islandGroup.add(cliff);

    // Lower tip rock
    const rockTip = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.5, 12), mat('#A87550', 0.95));
    rockTip.rotation.x = Math.PI;
    rockTip.position.y = -2.7;
    islandGroup.add(rockTip);

    // Lush emerald grass top
    const grassTop = new THREE.Mesh(new THREE.CylinderGeometry(5.95, 5.75, 0.52, 32), mat('#78CA69', 0.85));
    grassTop.position.y = 0.08;
    grassTop.receiveShadow = true;
    islandGroup.add(grassTop);

    // Gentle hillock under observatory
    const northHill = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, 0.55, 20), mat('#6EC060', 0.85));
    northHill.position.set(0, 0.35, -3.1);
    northHill.receiveShadow = true;
    islandGroup.add(northHill);

    // Sandy beach cove near English Harbor
    const beach = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.32, 20), mat('#F5DC9C', 0.9));
    beach.position.set(3.4, 0.16, 2.3);
    beach.receiveShadow = true;
    islandGroup.add(beach);

    // Golden cobblestone path dots connecting the 6 zones
    const stoneMat = mat('#EED296', 0.88);
    const pathPoints: [number, number][] = [
      [-2.5, -1.2], [-1.6, -1.9], [-0.8, -2.4],
      [0.9, -2.4], [1.8, -1.9], [2.6, -1.3],
      [-2.3, 0.2], [-1.3, 0.4], [0, 0.3], [1.3, 0.4], [2.4, 0.2],
      [-2.4, 1.4], [-1.4, 1.7], [1.4, 1.7], [2.3, 1.5],
      [0, -1.2], [0, -0.3], [0, 0.8],
    ];
    pathPoints.forEach(([px, pz]) => {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 10), stoneMat);
      stone.position.set(px, 0.35, pz);
      stone.receiveShadow = true;
      islandGroup.add(stone);
    });

    // Collectible/Clickable Meshes registry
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
    hanziGroup.position.set(-3.5, 0.35, -1.9);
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

    // Floating Calligraphy Brush monument
    const brushGroup = new THREE.Group();
    brushGroup.position.set(1.05, 1.1, -0.45);
    brushGroup.rotation.z = -0.25;
    const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 1.35, 10), mat('#B97745'));
    const brushTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 10), mat('#1F2D3A'));
    brushTip.position.y = 0.85;
    brushGroup.add(brushHandle, brushTip);
    hanziGroup.add(brushGroup);

    // Bamboo stalks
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
    encyGroup.position.set(0.0, 0.62, -3.1);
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

    // Orbiting mini Saturn above observatory!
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
    storyGroup.position.set(3.5, 0.35, -1.7);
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

    // White polka dots on mushroom cap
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

    const storyDoor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.1), mat('#9A5B32'));
    storyDoor.position.set(-0.18, 0.28, 0.82);
    storyGroup.add(storyDoor);

    // Chimney + rising smoke puffs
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
    mathGroup.position.set(-3.3, 0.35, 2.2);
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

    // Spinning Windmill Blades (clickable easter egg!)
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

    // Miniature Circular Railway + Chugging Train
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
    // LANDMARK 5: 萌宠树屋（大橡树 + 树屋 + 蹦跳小兔子绒绒 + 胡萝卜菜园）
    // =========================================================================
    const petGroup = new THREE.Group();
    petGroup.position.set(0.0, 0.35, 1.8);
    islandGroup.add(petGroup);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.54, 1.55, 12), mat('#8B5A2B'));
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

    // Cozy Wooden Treehouse perched on tree
    const treeHouse = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.78), mat('#C68B59'));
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

    // Cute 3D Bouncing White Bunny Rongrong!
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

    // Mini Carrot Patch
    const carrotMat = mat('#F97316');
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 8), carrotMat);
      c.rotation.x = Math.PI;
      c.position.set(0.75 + i * 0.22, 0.12, 0.95);
      petGroup.add(c);
    }
    registerClickable(petGroup, 'landmark:pet');

    // =========================================================================
    // LANDMARK 6: 快乐英语角（红白灯塔 + 旋转灯束 + 热气球 + 小帆船）
    // =========================================================================
    const engGroup = new THREE.Group();
    engGroup.position.set(3.4, 0.28, 2.2);
    islandGroup.add(engGroup);

    // Striped Lighthouse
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

    // Rotating Lighthouse Beam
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

    // 2 Floating Colorful Hot-Air Balloons (clickable easter egg!)
    const balloonGroup = new THREE.Group();
    const makeBalloon = (color: string, bx: number, by: number, bz: number, scale = 1) => {
      const b = new THREE.Group();
      b.position.set(bx, by, bz);
      b.scale.setScalar(scale);
      const env = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), mat(color, 0.6));
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 8, 20), mat('#FEF08A'));
      stripe.rotation.x = Math.PI / 2;
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), mat('#A16207'));
      basket.position.y = -0.66;
      b.add(env, stripe, basket);
      return b;
    };
    const balloon1 = makeBalloon('#EC4899', -0.95, 2.35, -0.35, 1.0);
    const balloon2 = makeBalloon('#38BDF8', 0.95, 2.65, 0.45, 0.82);
    balloonGroup.add(balloon1, balloon2);
    engGroup.add(balloonGroup);

    // Little Sailboat bobbing in the harbor water
    const boatGroup = new THREE.Group();
    boatGroup.position.set(1.25, -1.45, 1.45);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.85), mat('#B45309'));
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 3), mat('#FFFDF7'));
    sail.position.set(0, 0.52, 0);
    boatGroup.add(hull, sail);
    engGroup.add(boatGroup);

    registerClickable(engGroup, 'landmark:english');
    registerClickable(balloonGroup, 'egg:balloon');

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
    const starCount = 220;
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
    const starMat = new THREE.PointsMaterial({ color: '#FEF08A', size: 0.32, transparent: true, opacity: 0 });
    const starsPoints = new THREE.Points(starGeo, starMat);
    scene.add(starsPoints);

    // --- 3D Golden Star Burst Particles on Click ---
    interface StarBurstItem {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
    }
    const burstItems: StarBurstItem[] = [];
    const burstGeo = new THREE.OctahedronGeometry(0.14, 0);
    const burstMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });

    spawnBurstRef.current = (pos: [number, number, number]) => {
      for (let i = 0; i < 12; i++) {
        const m = new THREE.Mesh(burstGeo, burstMat);
        m.position.set(pos[0], pos[1] + 1.5, pos[2]);
        scene.add(m);
        const angle = (i / 12) * Math.PI * 2;
        burstItems.push({
          mesh: m,
          vel: new THREE.Vector3(Math.cos(angle) * 0.055, 0.07 + Math.random() * 0.05, Math.sin(angle) * 0.055),
          life: 1.0,
        });
      }
    };

    // --- Raycasting for direct 3D landmark & easter egg taps ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downPt) return;
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      downPt = null;
      if (dist > 8) return; // Was a drag, not a tap

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(interactiveTargets, false);
      if (hits.length === 0) return;

      const tag = String(hits[0].object.userData.clickTag || '');
      if (tag === 'egg:windmill') {
        boostWindmillRef.current = 1.0;
        spawnBurstRef.current?.([-3.3, 0.8, 2.2]);
        triggerEasterEgg('💨 呼呼！你帮数学岛的大风车加速啦！（彩蛋 +1 星）');
        return;
      }
      if (tag === 'egg:balloon') {
        boostBalloonRef.current = 1.0;
        spawnBurstRef.current?.([3.4, 2.4, 2.2]);
        triggerEasterEgg('🎈 哇！彩虹热气球飞得更高啦！（彩蛋 +1 星）');
        return;
      }
      if (tag.startsWith('landmark:')) {
        const lmId = tag.replace('landmark:', '') as TabId;
        const lm = landmarks.find((l) => l.id === lmId);
        if (!lm) return;
        playTap();
        if (selectedIdRef.current === lm.id) {
          onEnterIsland(lm.id);
        } else {
          focusLandmark(lm, true);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // --- Resize Observer ---
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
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

      // Gentle island float
      islandGroup.position.y = Math.sin(t * 1.1) * 0.1;

      // Subtle ocean waves
      for (let i = 0; i < oceanPos.count; i++) {
        const x = oceanPos.getX(i);
        const z = oceanPos.getZ(i);
        oceanPos.setY(i, oceanBaseY[i] + Math.sin(x * 0.35 + t * 1.6) * 0.08 + Math.cos(z * 0.35 + t * 1.3) * 0.08);
      }
      oceanPos.needsUpdate = true;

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

      // Chimney smoke puffs
      smokePuffs.forEach((puff, idx) => {
        const phase = (t * 0.6 + idx * 0.33) % 1;
        puff.position.y = 2.25 + phase * 1.15;
        puff.scale.setScalar(0.7 + phase * 0.8);
        (puff.material as THREE.MeshStandardMaterial).opacity = (1 - phase) * 0.65;
      });

      // Drifting clouds
      clouds.forEach((c, idx) => {
        c.position.x += Math.sin(t * 0.2 + idx) * 0.003;
        c.position.y += Math.cos(t * 0.45 + idx) * 0.002;
      });

      // Day / Night smooth transition
      const night = isNightRef.current;
      const targetSky = night ? nightSky : daySky;
      (scene.background as THREE.Color).lerp(targetSky, dt * 3.2);
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, night ? 0.35 : 1.55, dt * 3.2);
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, night ? 0.42 : 0.95, dt * 3.2);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, night ? 0.95 : 0, dt * 3.0);
      starsPoints.rotation.y = t * 0.02;
      glowingWindows.forEach((wm) => {
        wm.emissiveIntensity = THREE.MathUtils.lerp(wm.emissiveIntensity, night ? 2.1 : 0.5, dt * 3.0);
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

      // Smooth flyover or camera goal lerp
      if (isFlyingRef.current) {
        const angle = t * 0.38;
        camera.position.lerp(new THREE.Vector3(Math.sin(angle) * 12.2, 7.6 + Math.sin(t * 0.7) * 0.8, Math.cos(angle) * 12.2), dt * 2.5);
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

      // Project 3D landmark positions into 2D overlay labels (zero React re-renders!)
      const cw = renderer.domElement.clientWidth;
      const ch = renderer.domElement.clientHeight;
      landmarks.forEach((lm) => {
        const el = labelRefs.current[lm.id];
        if (!el) return;
        projVec.set(lm.pos[0], lm.pos[1] + lm.labelHeight + islandGroup.position.y, lm.pos[2]);
        projVec.project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        const visible = projVec.z < 1 && sx > -40 && sx < cw + 40 && sy > -30 && sy < ch + 30;
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
        el.style.opacity = visible ? '1' : '0';
      });

      // Project Father-Son Explorer Avatar right above the currently selected landmark
      const avEl = avatarOverlayRef.current;
      if (avEl) {
        const cur = landmarks.find((l) => l.id === selectedIdRef.current) || landmarks[0];
        projVec.set(cur.pos[0], cur.pos[1] + cur.labelHeight + 1.05 + islandGroup.position.y, cur.pos[2]);
        projVec.project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        avEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk, viewMode]);

  // Fallback to 2D Illustrated Map if WebGL is unavailable or user toggles 2D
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

  return (
    <div className="rounded-[2rem] overflow-hidden shadow-xl border-2 border-white/90 bg-[#CFEBFF]">
      {/* 3D WebGL Interactive Stage */}
      <div className="relative w-full h-[360px] sm:h-[460px] select-none overflow-hidden touch-none">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Bottom-Left Compact Hint Pill (never overlaps top controls or north landmarks) */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF7]/88 backdrop-blur-sm border border-[#E6DFD1] text-[#1F2D3A] text-[10px] sm:text-xs font-extrabold shadow-xs">
          <span>🖐️ 360° 旋转缩放 · 点建筑或风车热气球彩蛋</span>
        </div>

        {/* Top-Right 3D Interactive Controls */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playTap();
              const next = !isNight;
              setIsNight(next);
              speakZh(next ? '哇！星星和月亮出来啦，奇幻岛变成童话夜景啦！' : '早安！太阳公公升起来啦！');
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

        {/* Easter Egg Floating Toast */}
        {easterEggMsg && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-[#1F2D3A]/92 text-[#FDE68A] text-xs sm:text-sm font-extrabold shadow-lg whitespace-nowrap animate-pop-in">
            {easterEggMsg}
          </div>
        )}

        {/* 3D-Projected Father-Son & Rongrong Explorer Avatar */}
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
                if (selectedId === lm.id) {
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

      {/* Selected Landmark Action Dock */}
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
    </div>
  );
};
