import * as THREE from 'three';
import {
  BLOCK_GRID,
  CHEST_COORDS,
  ISLAND_RADIUS,
  STAR_COORDS,
  WALK_RADIUS,
  type BlockTypeId,
  type PlacedBlock,
} from '../data/islandQuestsData';

/** Procedural sunlit storybook grass canvas texture (zero network cost) */
function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#78CA69';
  ctx.fillRect(0, 0, 256, 256);

  const patches = [
    ['#8AD673', 44],
    ['#68BA5B', 38],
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
  ctx.fillStyle = '#53A34A';
  for (let i = 0; i < 180; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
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

export interface IslandWorldHandle {
  islandGroup: THREE.Group;
  playerGroup: THREE.Group;
  walkPlane: THREE.Mesh;
  targetRing: THREE.Mesh;
  interactiveTargets: THREE.Object3D[];
  collectibleStars: { mesh: THREE.Mesh; collected: boolean; basePos: [number, number] }[];
  chestVisuals: { lidPivot: THREE.Group; gem: THREE.Mesh; opened: boolean; pos: [number, number] }[];
  rebuildPlacedBlocks: (blocks: PlacedBlock[]) => void;
  spawnBurst: (pos: [number, number, number]) => void;
  spawnFootstepDust: (x: number, z: number) => void;
  updateWorld: (params: {
    dt: number;
    t: number;
    night: boolean;
    inWalk: boolean;
    isMoving: boolean;
    sprinting: boolean;
    playerYOffset: number;
    boostWindmill: number;
    boostBalloon: number;
    boostCarousel: number;
    cheerSpin: number;
  }) => void;
  dispose: () => void;
}

export function buildGrandIslandWorld(
  scene: THREE.Scene,
  initialOpenedChests: boolean[],
  initialBlocks: PlacedBlock[]
): IslandWorldHandle {
  const daySky = new THREE.Color('#C5E8FF');
  const nightSky = new THREE.Color('#0B152F');
  scene.background = daySky.clone();
  scene.fog = new THREE.FogExp2('#C5E8FF', 0.011);

  // --- Lights ---
  const hemiLight = new THREE.HemisphereLight('#FFFDF7', '#5CA85E', 1.0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#FFF4D4', 1.6);
  sunLight.position.set(18, 28, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 85;
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 26;
  sunLight.shadow.camera.bottom = -26;
  sunLight.shadow.bias = -0.001;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#8CC8FF', 0.5);
  rimLight.position.set(-14, 10, -14);
  scene.add(rimLight);

  // --- Materials & Procedural Textures ---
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

  const glowingWindows: THREE.MeshStandardMaterial[] = [];
  const interactiveTargets: THREE.Object3D[] = [];
  const registerClickable = (obj: THREE.Object3D, tag: string) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.clickTag = tag;
        interactiveTargets.push(child);
      }
    });
  };

  // --- Ocean Surface ---
  const oceanGeo = new THREE.PlaneGeometry(160, 160, 34, 34);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPos = oceanGeo.attributes.position;
  const oceanBaseY = new Float32Array(oceanPos.count);
  for (let i = 0; i < oceanPos.count; i++) {
    oceanBaseY[i] = oceanPos.getY(i);
  }
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#4AC0DF',
    roughness: 0.25,
    metalness: 0.12,
    transparent: true,
    opacity: 0.92,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -1.38;
  ocean.receiveShadow = true;
  scene.add(ocean);

  const foamRing = new THREE.Mesh(
    new THREE.RingGeometry(ISLAND_RADIUS - 0.15, ISLAND_RADIUS + 1.15, 72),
    new THREE.MeshBasicMaterial({
      color: '#E8FAFF',
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    })
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.y = -1.28;
  scene.add(foamRing);

  // Outer Decorative Satellite Islets in the surrounding sea
  [
    [-29, -18, 3.2],
    [30, -14, 2.8],
    [27, 22, 3.0],
    [-28, 19, 2.6],
  ].forEach(([ix, iz, ir]) => {
    const ig = new THREE.Group();
    ig.position.set(ix, -0.9, iz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(ir, ir * 0.75, 1.3, 14), mat('#C58D62'));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(ir + 0.15, ir, 0.3, 14), mat('#78CA69'));
    top.position.y = 0.72;
    const pine = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.0, 8), mat('#3F9D52'));
    pine.position.y = 1.85;
    ig.add(base, top, pine);
    scene.add(ig);
  });

  // --- Rainbow Arch (Day) & Moon (Night) ---
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(0, 0.5, -24.5);
  const rbColors = ['#F87171', '#FB923C', '#FACC15', '#4ADE80', '#60A5FA', '#A78BFA'];
  const rbMats: THREE.MeshBasicMaterial[] = [];
  rbColors.forEach((col, i) => {
    const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42 });
    rbMats.push(m);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(19.5 - i * 0.42, 0.18, 8, 52, Math.PI), m);
    rainbowGroup.add(arc);
  });
  scene.add(rainbowGroup);

  const moonMat = new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0 });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 20), moonMat);
  moonMesh.position.set(20, 19, -28);
  scene.add(moonMesh);

  // --- Grand Multi-Biome Floating Island (Radius = 22.0!) ---
  const islandGroup = new THREE.Group();
  scene.add(islandGroup);

  const cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_RADIUS, 11.5, 3.0, 32),
    mat('#C58D62', 0.92)
  );
  cliff.position.y = -1.35;
  cliff.receiveShadow = true;
  cliff.castShadow = true;
  islandGroup.add(cliff);

  const rockTip = new THREE.Mesh(new THREE.ConeGeometry(11.5, 3.2, 20), mat('#A8744E', 0.95));
  rockTip.rotation.x = Math.PI;
  rockTip.position.y = -4.45;
  islandGroup.add(rockTip);

  const grassTopMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.88 });
  const grassTop = new THREE.Mesh(
    new THREE.CylinderGeometry(ISLAND_RADIUS + 0.25, ISLAND_RADIUS, 0.58, 60),
    grassTopMat
  );
  grassTop.position.y = 0.08;
  grassTop.receiveShadow = true;
  islandGroup.add(grassTop);

  // BIOME 1: Northern Snow-Dusted Peak & Observatory Hill (z < -10)
  const snowHill = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 7.8, 0.65, 28), mat('#F1F8FF', 0.88));
  snowHill.position.set(-2.5, 0.42, -14.2);
  snowHill.receiveShadow = true;
  islandGroup.add(snowHill);

  const obsHill = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 0.72, 24), grassTopMat);
  obsHill.position.set(0, 0.44, -13.6);
  obsHill.receiveShadow = true;
  islandGroup.add(obsHill);

  // BIOME 2: Southern Golden Tropical Beach & Eastern Lighthouse Cove
  const southBeach = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.0, 0.32, 32), mat('#F7E2A5', 0.9));
  southBeach.position.set(0, 0.16, 16.4);
  southBeach.receiveShadow = true;
  islandGroup.add(southBeach);

  const eastBeach = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.34, 24), mat('#F6DF9F', 0.9));
  eastBeach.position.set(12.2, 0.16, 8.8);
  eastBeach.receiveShadow = true;
  islandGroup.add(eastBeach);

  // Wooden Harbor Pier extending into the sea
  const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.05), woodMat);
  pier.position.set(16.2, -0.3, 11.4);
  pier.rotation.y = -0.45;
  pier.castShadow = true;
  islandGroup.add(pier);

  // Grand Cobblestone Road Network (Inner Ring + Outer Scenic Ring + 4 Cardinal Boulevards)
  const stoneMat = mat('#F0D59B', 0.88);
  const pathPoints: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pathPoints.push([Math.cos(a) * 6.2, Math.sin(a) * 6.2]);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    pathPoints.push([Math.cos(a) * 12.6, Math.sin(a) * 12.6]);
  }
  for (let d = -12.0; d <= 15.0; d += 1.25) {
    if (Math.abs(d - 2.0) > 1.2 && Math.abs(d + 2.2) > 1.3) pathPoints.push([0, d]);
  }
  for (let d = -14.0; d <= 14.0; d += 1.25) {
    if (Math.abs(d) > 1.4 && Math.abs(d + 6.8) > 2.2) pathPoints.push([d, 0]);
  }
  pathPoints.forEach(([px, pz]) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.07, 10), stoneMat);
    stone.position.set(px, 0.36, pz);
    stone.receiveShadow = true;
    islandGroup.add(stone);
  });

  // 12 Warm Glowing Storybook Lampposts along the roads
  const lampGlobeMat = glowMat('#FEF08A', '#F59E0B', 0.85);
  glowingWindows.push(lampGlobeMat);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.25;
    const rad = i % 2 === 0 ? 7.1 : 13.4;
    const lx = Math.cos(a) * rad;
    const lz = Math.sin(a) * rad;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.25, 8), mat('#475569'));
    post.position.set(lx, 0.96, lz);
    post.castShadow = true;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), lampGlobeMat);
    globe.position.set(lx, 1.62, lz);
    islandGroup.add(post, globe);
  }

  // Wooden Crossroads Signpost near central plaza
  const signGroup = new THREE.Group();
  signGroup.position.set(1.8, 0.35, -0.3);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.15, 8), woodMat);
  signPost.position.y = 0.56;
  const sb1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.17, 0.05), mat('#F5D3A0'));
  sb1.position.set(0.2, 0.95, 0);
  sb1.rotation.y = 0.25;
  const sb2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.17, 0.05), mat('#E9C46A'));
  sb2.position.set(-0.16, 0.72, 0);
  sb2.rotation.y = -0.35;
  signGroup.add(signPost, sb1, sb2);
  islandGroup.add(signGroup);

  // 28 Wildflowers dotting the meadows
  const flowerColors = ['#FFFFFF', '#FDE047', '#FB7185', '#C084FC', '#38BDF8'];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
    const r = 3.2 + (i % 5) * 3.4;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 5), mat('#2E8B57'));
    stem.position.set(fx, 0.43, fz);
    const petal = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 8),
      mat(flowerColors[i % flowerColors.length], 0.6)
    );
    petal.position.set(fx, 0.54, fz);
    islandGroup.add(stem, petal);
  }

  // Rim Pine Trees framing the island
  [
    [-17.2, -3.0, 1.05], [-16.0, 6.5, 0.95], [-11.5, -15.5, 1.1],
    [16.5, -9.0, 1.0], [17.8, 4.0, 1.0], [-10.5, 14.5, 0.95],
    [-4.5, -17.5, 1.15], [11.5, -15.2, 1.05],
  ].forEach(([tx, tz, sc]) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0.35, tz);
    tg.scale.setScalar(sc);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 8), woodMat);
    tr.position.y = 0.35;
    const isSnow = tz < -11;
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.95, 9), mat(isSnow ? '#E2F1FF' : '#3F9D52'));
    c1.position.y = 0.95;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.78, 9), mat(isSnow ? '#FFFFFF' : '#56B864'));
    c2.position.y = 1.48;
    c2.castShadow = true;
    tg.add(tr, c1, c2);
    islandGroup.add(tg);
  });

  // =========================================================================
  // 6 CORE LEARNING LANDMARKS
  // =========================================================================

  // 1. 趣味汉字岛 (-11.8, 0.35, -7.8)
  const hanziGroup = new THREE.Group();
  hanziGroup.position.set(-11.8, 0.35, -7.8);
  islandGroup.add(hanziGroup);
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 0.25, 8), mat('#D8D0C0'));
  pavBase.position.y = 0.12;
  pavBase.castShadow = true;
  hanziGroup.add(pavBase);
  const pillarMat = mat('#A54A2A');
  [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8), pillarMat);
    p.position.set(x, 0.75, z);
    p.castShadow = true;
    hanziGroup.add(p);
  });
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.85, 8), mat('#D95D39'));
  pavRoof.position.y = 1.65;
  pavRoof.castShadow = true;
  const pavTopKnob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), mat('#F5B041', 0.3, 0.5));
  pavTopKnob.position.y = 2.15;
  hanziGroup.add(pavRoof, pavTopKnob);
  const brushGroup = new THREE.Group();
  brushGroup.position.set(1.25, 1.25, -0.5);
  brushGroup.rotation.z = -0.25;
  const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 1.55, 10), woodMat);
  const brushTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 10), mat('#1F2D3A'));
  brushTip.position.y = 0.98;
  brushGroup.add(brushHandle, brushTip);
  hanziGroup.add(brushGroup);
  const bambooMat = mat('#3B9D5A');
  [[-1.35, -0.45, 2.0], [-1.1, -1.0, 2.3], [-1.5, 0.25, 1.7], [-0.5, -1.35, 2.1]].forEach(([bx, bz, bh]) => {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, bh, 8), bambooMat);
    stalk.position.set(bx, bh / 2, bz);
    stalk.castShadow = true;
    hanziGroup.add(stalk);
  });
  registerClickable(hanziGroup, 'landmark:hanzi');

  // 2. 奇幻百科馆 (0.0, 0.78, -13.6)
  const encyGroup = new THREE.Group();
  encyGroup.position.set(0.0, 0.78, -13.6);
  islandGroup.add(encyGroup);
  const obsBody = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.2, 20), mat('#FFF5E4'));
  obsBody.position.y = 0.6;
  obsBody.castShadow = true;
  const obsBand = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.18, 20), mat('#D96B52'));
  obsBand.position.y = 1.14;
  const obsDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    mat('#F6EFE2', 0.5)
  );
  obsDome.position.y = 1.2;
  obsDome.castShadow = true;
  const telescope = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 1.35, 12), mat('#EAB308', 0.35, 0.55));
  telescope.position.set(0.55, 1.9, 0.25);
  telescope.rotation.z = -0.68;
  telescope.castShadow = true;
  const saturnOrbit = new THREE.Group();
  saturnOrbit.position.y = 2.75;
  const saturnPlanet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), glowMat('#F59E0B', '#D97706', 0.5));
  saturnPlanet.position.x = 1.15;
  const saturnRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 24), glowMat('#FDE68A', '#F59E0B', 0.6));
  saturnRing.rotation.x = Math.PI / 2.4;
  saturnPlanet.add(saturnRing);
  saturnOrbit.add(saturnPlanet);
  encyGroup.add(obsBody, obsBand, obsDome, telescope, saturnOrbit);
  registerClickable(encyGroup, 'landmark:encyclopedia');

  // 3. 互动故事屋 (11.8, 0.35, -7.6)
  const storyGroup = new THREE.Group();
  storyGroup.position.set(11.8, 0.35, -7.6);
  islandGroup.add(storyGroup);
  const mushStem = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.25, 18), mat('#FFF2DC'));
  mushStem.position.y = 0.62;
  mushStem.castShadow = true;
  const mushCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mat('#DF4E38')
  );
  mushCap.position.y = 1.08;
  mushCap.castShadow = true;
  storyGroup.add(mushStem, mushCap);
  const dotMat = mat('#FFFDF7');
  [[0.78, 1.92, 0.78], [-0.82, 1.85, 0.68], [0.12, 2.32, 0.6], [0.98, 1.65, -0.52], [-0.65, 2.02, -0.72]].forEach(
    ([dx, dy, dz]) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), dotMat);
      dot.position.set(dx, dy, dz);
      storyGroup.add(dot);
    }
  );
  const storyWinMat = glowMat('#FDE047', '#F59E0B', 0.85);
  glowingWindows.push(storyWinMat);
  const storyWin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.1), storyWinMat);
  storyWin.position.set(0.52, 0.65, 0.92);
  const storyDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.1), woodMat);
  storyDoor.position.set(-0.2, 0.33, 0.96);
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.65, 8), mat('#B5ADA0'));
  chimney.position.set(0.65, 2.25, -0.22);
  storyGroup.add(storyWin, storyDoor, chimney);
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 + i * 0.05, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.65 })
    );
    puff.position.set(0.65, 2.65 + i * 0.42, -0.22);
    storyGroup.add(puff);
    smokePuffs.push(puff);
  }
  registerClickable(storyGroup, 'landmark:story');

  // 4. 思维数学岛 (-11.6, 0.35, 8.2)
  const mathGroup = new THREE.Group();
  mathGroup.position.set(-11.6, 0.35, 8.2);
  islandGroup.add(mathGroup);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 1.0, 2.1, 14), mat('#F7EBDA'));
  tower.position.y = 1.05;
  tower.castShadow = true;
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.85, 14), mat('#D95D39'));
  towerRoof.position.y = 2.48;
  towerRoof.castShadow = true;
  mathGroup.add(tower, towerRoof);

  const windmillHub = new THREE.Group();
  windmillHub.position.set(0, 1.78, 0.92);
  const hubPin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 10), mat('#7A4424'));
  hubPin.rotation.x = Math.PI / 2;
  windmillHub.add(hubPin);
  const bladeMat = mat('#F4C37D');
  for (let i = 0; i < 4; i++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.z = (i * Math.PI) / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.06), bladeMat);
    blade.position.y = 0.6;
    blade.castShadow = true;
    bladeWrap.add(blade);
    windmillHub.add(bladeWrap);
  }
  mathGroup.add(windmillHub);

  const track = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.06, 6, 36), mat('#8D6E63'));
  track.rotation.x = Math.PI / 2;
  track.position.y = 0.05;
  mathGroup.add(track);
  const trainPivot = new THREE.Group();
  const trainEngine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.52), mat('#2563EB'));
  trainEngine.position.set(1.65, 0.2, 0);
  trainEngine.castShadow = true;
  const trainCar1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.42), mat('#F59E0B'));
  trainCar1.position.set(1.56, 0.18, -0.54);
  trainCar1.rotation.y = 0.32;
  const trainCar2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.42), mat('#10B981'));
  trainCar2.position.set(1.32, 0.18, -1.02);
  trainCar2.rotation.y = 0.64;
  trainPivot.add(trainEngine, trainCar1, trainCar2);
  mathGroup.add(trainPivot);
  registerClickable(mathGroup, 'landmark:math');
  registerClickable(windmillHub, 'egg:windmill');

  // 5. 萌宠树屋 (0.0, 0.35, 2.0)
  const petGroup = new THREE.Group();
  petGroup.position.set(0.0, 0.35, 2.0);
  islandGroup.add(petGroup);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.58, 1.75, 12), woodMat);
  trunk.position.y = 0.88;
  trunk.castShadow = true;
  petGroup.add(trunk);
  const foliageMat = mat('#4FA853');
  [[0, 2.25, 0, 1.25], [-0.82, 1.92, 0.32, 0.85], [0.85, 1.95, -0.22, 0.88], [0.1, 2.75, -0.25, 0.78]].forEach(
    ([fx, fy, fz, fr]) => {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(fr, 14, 14), foliageMat);
      leaf.position.set(fx, fy, fz);
      leaf.castShadow = true;
      petGroup.add(leaf);
    }
  );
  const treeHouse = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.86), woodMat);
  treeHouse.position.set(0.28, 1.72, 0.64);
  treeHouse.castShadow = true;
  const thRoof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.48, 4), mat('#A84A2C'));
  thRoof.rotation.y = Math.PI / 4;
  thRoof.position.set(0.28, 2.32, 0.64);
  const thWinMat = glowMat('#FEF08A', '#F59E0B', 0.9);
  glowingWindows.push(thWinMat);
  const thWin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.08), thWinMat);
  thWin.position.set(0.28, 1.75, 1.07);
  petGroup.add(treeHouse, thRoof, thWin);

  // Carrot Patch + White Picket Fence
  const carrotMat = mat('#F97316');
  const carrotLeafMat = mat('#22C55E');
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 8), carrotMat);
    c.rotation.x = Math.PI;
    c.position.set(0.75 + i * 0.24, 0.14, 1.05);
    const cl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), carrotLeafMat);
    cl.position.set(0.75 + i * 0.24, 0.28, 1.05);
    petGroup.add(c, cl);
  }
  const fenceMat = mat('#FFFDF7', 0.85);
  for (let i = 0; i < 6; i++) {
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.05), fenceMat);
    picket.position.set(0.62 + i * 0.25, 0.2, 1.38);
    petGroup.add(picket);
  }
  const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.04), fenceMat);
  fenceRail.position.set(1.24, 0.24, 1.38);
  petGroup.add(fenceRail);
  registerClickable(petGroup, 'landmark:pet');

  // 6. 快乐英语角 (12.0, 0.28, 8.6)
  const engGroup = new THREE.Group();
  engGroup.position.set(12.0, 0.28, 8.6);
  islandGroup.add(engGroup);
  [[0.36, '#FFFFFF', 0.48, 0.54], [0.84, '#DC2626', 0.44, 0.48], [1.32, '#FFFFFF', 0.38, 0.44], [1.8, '#DC2626', 0.34, 0.38]].forEach(
    ([y, col, rt, rb]) => {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rt as number, rb as number, 0.48, 14), mat(col as string));
      seg.position.y = y as number;
      seg.castShadow = true;
      engGroup.add(seg);
    }
  );
  const lhLampMat = glowMat('#FEF08A', '#F59E0B', 1.25);
  glowingWindows.push(lhLampMat);
  const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12), lhLampMat);
  lhLamp.position.y = 2.22;
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.4, 12), mat('#DC2626'));
  lhCap.position.y = 2.58;
  engGroup.add(lhLamp, lhCap);
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 2.22;
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 4.4, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  beamCone.rotation.z = -Math.PI / 2;
  beamCone.position.x = 2.25;
  beamPivot.add(beamCone);
  engGroup.add(beamPivot);

  const balloonGroup = new THREE.Group();
  const makeBalloon = (color: string, bx: number, by: number, bz: number, scale = 1) => {
    const b = new THREE.Group();
    b.position.set(bx, by, bz);
    b.scale.setScalar(scale);
    const env = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), mat(color, 0.6));
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 20), mat('#FEF08A'));
    stripe.rotation.x = Math.PI / 2;
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.24), woodMat);
    basket.position.y = -0.74;
    b.add(env, stripe, basket);
    return b;
  };
  const balloon1 = makeBalloon('#EC4899', -1.2, 2.7, -0.4, 1.05);
  const balloon2 = makeBalloon('#38BDF8', 1.2, 3.1, 0.5, 0.9);
  const balloon3 = makeBalloon('#A855F7', 0.1, 3.5, -1.2, 0.85);
  balloonGroup.add(balloon1, balloon2, balloon3);
  engGroup.add(balloonGroup);

  const boatGroup = new THREE.Group();
  boatGroup.position.set(2.4, -1.42, 2.6);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 1.05), woodMat);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 3), mat('#FFFDF7'));
  sail.position.set(0, 0.64, 0);
  boatGroup.add(hull, sail);
  engGroup.add(boatGroup);
  registerClickable(engGroup, 'landmark:english');
  registerClickable(balloonGroup, 'egg:balloon');

  // =========================================================================
  // 9 RICH INTERACTIVE SCENIC ATTRACTIONS ACROSS ALL 5 BIOMES!
  // =========================================================================

  // 1. ⛲ Wishing Fountain Plaza (0, 0.35, -2.2)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.35, -2.2);
  const fPool = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.3, 22), mat('#E5DEC9'));
  fPool.position.y = 0.15;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 22), mat('#38BDF8', 0.2));
  fWater.position.y = 0.27;
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.05, 12), mat('#EFEAE0'));
  fPillar.position.y = 0.7;
  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.28, 0.22, 16), mat('#E5DEC9'));
  fBowl.position.y = 1.15;
  fountainGroup.add(fPool, fWater, fPillar, fBowl);
  const fountainDrops: THREE.Mesh[] = [];
  const dropMat = mat('#BAE6FD', 0.2);
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), dropMat);
    fountainGroup.add(d);
    fountainDrops.push(d);
  }
  islandGroup.add(fountainGroup);
  registerClickable(fountainGroup, 'egg:fountain');

  // 2. 🦆 Lilypad Pond + Wooden Arch Bridge + Swimming Yellow Ducks + Jumping Fish (-6.8, 0.28, -0.4)
  const pondGroup = new THREE.Group();
  pondGroup.position.set(-6.8, 0.28, -0.4);
  const pondWater = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, 0.14, 28), mat('#38BDF8', 0.2));
  pondWater.position.y = 0.05;
  pondGroup.add(pondWater);
  [[-1.15, 0.75], [1.1, -0.8], [0.85, 0.95], [-0.9, -1.0]].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 12), mat('#22C55E'));
    pad.position.set(lx, 0.14, lz);
    const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mat('#F472B6'));
    lotus.position.set(lx, 0.23, lz);
    pondGroup.add(pad, lotus);
  });
  for (let i = -4; i <= 4; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 1.05), woodMat);
    plank.position.set(i * 0.48, 0.44 - Math.abs(i) * 0.06, 0);
    plank.castShadow = true;
    pondGroup.add(plank);
  }
  const pondFish = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), mat('#FB923C'));
  pondFish.scale.set(1.5, 0.8, 0.6);
  pondFish.position.set(-0.6, 0.2, -1.1);
  pondGroup.add(pondFish);
  const duckPivot = new THREE.Group();
  [0.5, 2.7, 4.8].forEach((ang) => {
    const dg = new THREE.Group();
    const r = 1.45;
    dg.position.set(Math.cos(ang) * r, 0.18, Math.sin(ang) * r);
    dg.rotation.y = -ang;
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), mat('#FACC15'));
    dBody.scale.set(1.2, 0.85, 0.9);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), mat('#FDE047'));
    dHead.position.set(0.11, 0.14, 0);
    const dBeak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 6), mat('#F97316'));
    dBeak.rotation.z = -Math.PI / 2;
    dBeak.position.set(0.21, 0.13, 0);
    dg.add(dBody, dHead, dBeak);
    duckPivot.add(dg);
  });
  pondGroup.add(duckPivot);
  islandGroup.add(pondGroup);

  // 3. 🎡 Giant Pastel Ferris Wheel (-15.6, 0.35, 0.2)
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(-15.6, 0.35, 0.2);
  ferrisGroup.rotation.y = Math.PI / 3;
  const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.1, 8), mat('#F472B6'));
  legA.position.set(-0.68, 1.45, 0);
  legA.rotation.z = -0.22;
  const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.1, 8), mat('#F472B6'));
  legB.position.set(0.68, 1.45, 0);
  legB.rotation.z = 0.22;
  ferrisGroup.add(legA, legB);
  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.set(0, 2.85, 0);
  ferrisWheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.085, 8, 32), mat('#FEF08A')));
  const cabinCols = ['#FB7185', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA', '#F97316'];
  const ferrisCabins: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.7, 6), mat('#FFFDF7'));
    spoke.rotation.z = ang;
    ferrisWheel.add(spoke);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.42), mat(cabinCols[i]));
    cabin.position.set(Math.cos(ang) * 1.85, Math.sin(ang) * 1.85, 0);
    cabin.castShadow = true;
    ferrisWheel.add(cabin);
    ferrisCabins.push(cabin);
  }
  ferrisGroup.add(ferrisWheel);
  islandGroup.add(ferrisGroup);
  registerClickable(ferrisGroup, 'egg:ferris');

  // 4. 🎠 Spinning Pastel Carousel / Merry-Go-Round (-14.2, 0.35, -5.2)
  const carouselGroup = new THREE.Group();
  carouselGroup.position.set(-14.2, 0.35, -5.2);
  const carBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.25, 18), mat('#FFF4E6'));
  carBase.position.y = 0.12;
  const carPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.0, 12), mat('#F59E0B'));
  carPole.position.y = 1.1;
  const carSpin = new THREE.Group();
  const carRoof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.8, 12), mat('#EC4899'));
  carRoof.position.y = 2.35;
  carRoof.castShadow = true;
  carSpin.add(carRoof);
  const horseCols = ['#FFFFFF', '#FDE047', '#38BDF8', '#C084FC'];
  const carHorses: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), mat('#FDE68A'));
    rod.position.set(Math.cos(a) * 1.0, 1.1, Math.sin(a) * 1.0);
    const horse = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.52), mat(horseCols[i]));
    horse.position.set(Math.cos(a) * 1.0, 0.85, Math.sin(a) * 1.0);
    horse.rotation.y = -a;
    carSpin.add(rod, horse);
    carHorses.push(horse);
  }
  carouselGroup.add(carBase, carPole, carSpin);
  islandGroup.add(carouselGroup);
  registerClickable(carouselGroup, 'egg:carousel');

  // 5. 🌸 Eastern Cherry Blossom Grove (5 Pink Sakura Trees + Falling Petals!)
  const sakuraMat = mat('#F9A8D4', 0.82);
  [
    [10.2, -5.2, 1.0],
    [13.8, -5.0, 1.15],
    [9.4, -8.8, 0.95],
    [14.2, -9.8, 1.05],
    [12.2, -3.2, 0.9],
  ].forEach(([sx, sz, sc]) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0.35, sz);
    sg.scale.setScalar(sc);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 8), woodMat);
    tr.position.y = 0.55;
    tr.castShadow = true;
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 12), sakuraMat);
    p1.position.set(0, 1.45, 0);
    p1.castShadow = true;
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), mat('#FBCFE8', 0.82));
    p2.position.set(0.45, 1.25, 0.25);
    sg.add(tr, p1, p2);
    islandGroup.add(sg);
  });

  // 6. 🏕️ Starry Camping Ground & Flickering Campfire (15.2, 0.35, 0.6)
  const campGroup = new THREE.Group();
  campGroup.position.set(15.2, 0.35, 0.6);
  const tent1 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.45, 4), mat('#F97316'));
  tent1.position.set(-0.9, 0.72, -0.9);
  tent1.rotation.y = 0.4;
  tent1.castShadow = true;
  const tent2 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.25, 4), mat('#38BDF8'));
  tent2.position.set(1.05, 0.62, -0.5);
  tent2.rotation.y = -0.5;
  tent2.castShadow = true;
  const fireLog1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 6), woodMat);
  fireLog1.rotation.z = Math.PI / 2;
  fireLog1.position.set(0, 0.09, 0.55);
  const fireLog2 = fireLog1.clone();
  fireLog2.rotation.y = Math.PI / 2;
  const fireFlameMat = glowMat('#FB923C', '#EF4444', 1.65);
  glowingWindows.push(fireFlameMat);
  const fireFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 8), fireFlameMat);
  fireFlame.position.set(0, 0.42, 0.55);
  campGroup.add(tent1, tent2, fireLog1, fireLog2, fireFlame);
  islandGroup.add(campGroup);
  registerClickable(campGroup, 'egg:camp');

  // 7. 🦕 Friendly Dinosaur Garden (6.8, 0.35, -13.4) — Brachiosaurus + Triceratops + Dino Eggs!
  const dinoGroup = new THREE.Group();
  dinoGroup.position.set(6.8, 0.35, -13.4);
  const dinoBody = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 14), mat('#4ADE80'));
  dinoBody.scale.set(1.3, 0.9, 0.85);
  dinoBody.position.y = 0.85;
  dinoBody.castShadow = true;
  const dinoNeckPivot = new THREE.Group();
  dinoNeckPivot.position.set(0.65, 1.05, 0);
  const dinoNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.65, 10), mat('#4ADE80'));
  dinoNeck.position.set(0.3, 0.72, 0);
  dinoNeck.rotation.z = -0.32;
  const dinoHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), mat('#22C55E'));
  dinoHead.position.set(0.62, 1.48, 0);
  dinoNeckPivot.add(dinoNeck, dinoHead);
  [[-0.5, -0.32], [-0.5, 0.32], [0.46, -0.32], [0.46, 0.32]].forEach(([lx, lz]) => {
    const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.75, 8), mat('#22C55E'));
    dLeg.position.set(lx, 0.36, lz);
    dinoGroup.add(dLeg);
  });
  // Cute Orange Baby Triceratops nearby!
  const triBody = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), mat('#FB923C'));
  triBody.position.set(-1.6, 0.5, 0.9);
  const triFrill = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12), mat('#EA580C'));
  triFrill.rotation.z = Math.PI / 2;
  triFrill.position.set(-1.2, 0.65, 0.9);
  const egg1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), mat('#FEF08A'));
  egg1.scale.set(0.85, 1.2, 0.85);
  egg1.position.set(-0.9, 0.28, 1.4);
  const egg2 = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), mat('#FBCFE8'));
  egg2.scale.set(0.85, 1.2, 0.85);
  egg2.position.set(-0.5, 0.24, 1.65);
  dinoGroup.add(dinoBody, dinoNeckPivot, triBody, triFrill, egg1, egg2);
  islandGroup.add(dinoGroup);
  registerClickable(dinoGroup, 'egg:dino');

  // 8. ⛄ Northern Snowman & Ice Igloo (-6.8, 0.72, -14.0)
  const snowGroup = new THREE.Group();
  snowGroup.position.set(-6.8, 0.68, -14.0);
  const igloo = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat('#E0F2FE', 0.6)
  );
  igloo.castShadow = true;
  const iglooDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 12), mat('#BAE6FD'));
  iglooDoor.rotation.x = Math.PI / 2;
  iglooDoor.position.set(0, 0.3, 1.15);
  // Cute Snowman with carrot nose & red scarf!
  const snowmanGroup = new THREE.Group();
  snowmanGroup.position.set(1.85, 0, 0.65);
  const smB = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), mat('#FFFFFF'));
  smB.position.y = 0.4;
  const smH = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), mat('#FFFFFF'));
  smH.position.y = 0.96;
  const smScarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 14), mat('#EF4444'));
  smScarf.rotation.x = Math.PI / 2;
  smScarf.position.y = 0.72;
  const smNose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 6), mat('#F97316'));
  smNose.rotation.x = Math.PI / 2;
  smNose.position.set(0, 0.96, 0.34);
  snowmanGroup.add(smB, smH, smScarf, smNose);
  snowGroup.add(igloo, iglooDoor, snowmanGroup);
  islandGroup.add(snowGroup);
  registerClickable(snowGroup, 'egg:snow');

  // 9. 🏖️ Southern Tropical Dolphin Bay & Palm Trees (0, 0.22, 16.5)
  const beachGroup = new THREE.Group();
  beachGroup.position.set(0, 0.22, 16.5);
  [[-2.2, -0.4, '#F43F5E'], [2.4, -0.6, '#38BDF8']].forEach(([ux, uz, col]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 8), mat('#FFFFFF'));
    pole.position.set(ux as number, 0.72, uz as number);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.48, 12), mat(col as string));
    top.position.set(ux as number, 1.5, uz as number);
    top.castShadow = true;
    beachGroup.add(pole, top);
  });
  const castleBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.95), mat('#E9C46A'));
  castleBase.position.set(0.2, 0.25, -0.5);
  const castleTop = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.52, 8), mat('#E76F51'));
  castleTop.position.set(0.2, 0.72, -0.5);
  beachGroup.add(castleBase, castleTop);
  // 2 Tropical Palm Trees
  [[-4.2, -1.6], [4.4, -1.4]].forEach(([px, pz]) => {
    const pg = new THREE.Group();
    pg.position.set(px, 0.1, pz);
    const pt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.2, 8), woodMat);
    pt.position.y = 1.1;
    pt.rotation.z = px < 0 ? -0.14 : 0.14;
    pg.add(pt);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.34), mat('#22C55E'));
      frond.position.set(Math.cos(a) * 0.55, 2.15, Math.sin(a) * 0.55);
      frond.rotation.y = -a;
      frond.rotation.z = -0.35;
      pg.add(frond);
    }
    beachGroup.add(pg);
  });
  // 2 Leaping Blue Dolphins!
  const dolphinPivot1 = new THREE.Group();
  dolphinPivot1.position.set(-1.6, -1.35, 6.8);
  const d1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.95, 6, 10), mat('#0284C7', 0.3));
  d1.rotation.z = Math.PI / 2;
  d1.position.set(0, 1.65, 0);
  dolphinPivot1.add(d1);

  const dolphinPivot2 = new THREE.Group();
  dolphinPivot2.position.set(1.8, -1.35, 7.2);
  const d2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.78, 6, 10), mat('#38BDF8', 0.3));
  d2.rotation.z = Math.PI / 2;
  d2.position.set(0, 1.45, 0);
  dolphinPivot2.add(d2);

  beachGroup.add(dolphinPivot1, dolphinPivot2);
  islandGroup.add(beachGroup);
  registerClickable(beachGroup, 'egg:dolphin');

  // --- Clouds, Butterflies, Soaring Birds, Starfield & Fireflies ---
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95 });
  [
    [-16, 7.2, -12, 1.5], [16, 7.8, -11, 1.6], [-15, 6.6, 13, 1.35],
    [15, 7.0, 12, 1.4], [0, 8.6, -18, 1.7], [0, 7.5, 19, 1.3],
  ].forEach(([cx, cy, cz, sc]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    [[0, 0, 0, 0.75], [-0.65, -0.1, 0.1, 0.55], [0.68, -0.08, -0.05, 0.58]].forEach(([px, py, pz, r]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
      s.position.set(px, py, pz);
      cg.add(s);
    });
    scene.add(cg);
    clouds.push(cg);
  });

  const butterflies: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cz: number; phase: number }[] = [];
  [[-2.2, 0.6, '#F472B6'], [3.5, -0.5, '#FACC15'], [-1.2, 6.8, '#38BDF8'], [10.5, -5.5, '#FB7185'], [-8.2, 4.5, '#C084FC']].forEach(
    ([cx, cz, col], idx) => {
      const bg = new THREE.Group();
      const wm = mat(col as string, 0.5);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.11), wm);
      wingL.position.x = -0.075;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.11), wm);
      wingR.position.x = 0.075;
      bg.add(wingL, wingR);
      bg.position.set(cx as number, 1.0, cz as number);
      islandGroup.add(bg);
      butterflies.push({ group: bg, wingL, wingR, cx: cx as number, cz: cz as number, phase: idx * 1.7 });
    }
  );

  const birdsPivot = new THREE.Group();
  birdsPivot.position.y = 8.4;
  const birdWings: { l: THREE.Mesh; r: THREE.Mesh; phase: number }[] = [];
  [0, 2.1, 4.2].forEach((ang, idx) => {
    const bg = new THREE.Group();
    const rad = 11.5 + idx * 2.2;
    bg.position.set(Math.cos(ang) * rad, idx * 0.7, Math.sin(ang) * rad);
    bg.rotation.y = -ang;
    const bBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 4, 6), mat('#FFFFFF'));
    bBody.rotation.x = Math.PI / 2;
    const bWingL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.16), mat('#E0F2FE'));
    bWingL.position.x = -0.24;
    const bWingR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.16), mat('#E0F2FE'));
    bWingR.position.x = 0.24;
    bg.add(bBody, bWingL, bWingR);
    birdsPivot.add(bg);
    birdWings.push({ l: bWingL, r: bWingR, phase: idx * 1.6 });
  });
  scene.add(birdsPivot);

  // Night Starfield & Fireflies
  const starCount = 340;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 34 + Math.random() * 32;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.48;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = 5 + r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: '#FEF08A', size: 0.42, transparent: true, opacity: 0 });
  const starsPoints = new THREE.Points(starGeo, starMat);
  scene.add(starsPoints);

  const fireflyCount = 36;
  const ffPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 18.0;
    ffPos[i * 3] = Math.cos(a) * r;
    ffPos[i * 3 + 1] = 0.9 + Math.random() * 2.2;
    ffPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ color: '#FDE047', size: 0.26, transparent: true, opacity: 0 });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  islandGroup.add(fireflies);

  // =========================================================================
  // 3D WALKABLE DUO: ONLY LITTLE BOY (Yellow Jacket + Backpack) + BUNNY RONGRONG!
  // (No adult character!)
  // =========================================================================
  const playerGroup = new THREE.Group();
  playerGroup.position.set(0, 0.35, 5.2);
  playerGroup.rotation.y = Math.PI;
  islandGroup.add(playerGroup);

  const duoShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    new THREE.MeshBasicMaterial({ color: '#1F2D3A', transparent: true, opacity: 0.22 })
  );
  duoShadow.rotation.x = -Math.PI / 2;
  duoShadow.position.y = 0.02;
  playerGroup.add(duoShadow);

  // 1. Little Boy in Bright Yellow Puffer Jacket + Orange Explorer Backpack + Cute Face
  const boyGroup = new THREE.Group();
  const boyTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.38, 12), mat('#FACC15', 0.58));
  boyTorso.position.y = 0.44;
  boyTorso.castShadow = true;
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 0.15), mat('#E06D14', 0.7));
  backpack.position.set(0, 0.46, -0.22);
  backpack.castShadow = true;
  const bpFlap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.16), mat('#F59E0B', 0.7));
  bpFlap.position.set(0, 0.56, -0.22);
  const boyHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), mat('#FFE0C2', 0.7));
  boyHead.position.y = 0.78;
  boyHead.castShadow = true;
  const boyHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mat('#1F2937', 0.85)
  );
  boyHair.position.y = 0.8;
  const eyeMat = mat('#111827', 0.2);
  const cheekMat = mat('#FDA4AF', 0.7);
  const bEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eyeMat);
  bEyeL.position.set(-0.068, 0.78, 0.185);
  const bEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), eyeMat);
  bEyeR.position.set(0.068, 0.78, 0.185);
  const bCheekL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), cheekMat);
  bCheekL.position.set(-0.115, 0.74, 0.158);
  const bCheekR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), cheekMat);
  bCheekR.position.set(0.115, 0.74, 0.158);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.17, 4, 8), mat('#1E3A5F'));
  legL.position.set(-0.085, 0.17, 0);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.17, 4, 8), mat('#1E3A5F'));
  legR.position.set(0.085, 0.17, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.19, 4, 8), mat('#FACC15'));
  armL.position.set(-0.24, 0.46, 0);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.19, 4, 8), mat('#FACC15'));
  armR.position.set(0.24, 0.46, 0);
  boyGroup.add(boyTorso, backpack, bpFlap, boyHead, boyHair, bEyeL, bEyeR, bCheekL, bCheekR, legL, legR, armL, armR);
  playerGroup.add(boyGroup);

  // 2. Companion Bunny Rongrong hopping joyfully right beside him!
  const compBunny = new THREE.Group();
  compBunny.position.set(0.52, 0.18, 0.18);
  const cbBody = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), mat('#FFFFFF', 0.6));
  const cbTail = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat('#FFFFFF', 0.7));
  cbTail.position.set(0, -0.02, -0.17);
  const cbHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), mat('#FFFFFF', 0.6));
  cbHead.position.y = 0.24;
  const cbScarf = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 6, 12), mat('#4BA368'));
  cbScarf.rotation.x = Math.PI / 2;
  cbScarf.position.y = 0.13;
  const cbEarL = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.18, 4, 6), mat('#FFFFFF'));
  cbEarL.position.set(-0.065, 0.46, 0);
  const cbEarR = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.18, 4, 6), mat('#FFFFFF'));
  cbEarR.position.set(0.065, 0.46, 0);
  compBunny.add(cbBody, cbTail, cbHead, cbScarf, cbEarL, cbEarR);
  playerGroup.add(compBunny);

  // Tap-to-Walk Glowing Target Ring & Walkable Ground Plane
  const targetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.44, 24),
    new THREE.MeshBasicMaterial({ color: '#4ADE80', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.39;
  targetRing.visible = false;
  islandGroup.add(targetRing);

  const walkPlane = new THREE.Mesh(
    new THREE.CylinderGeometry(WALK_RADIUS + 0.8, WALK_RADIUS + 0.8, 0.05, 60),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  walkPlane.position.y = 0.35;
  islandGroup.add(walkPlane);

  // 24 Collectible Floating 3D Golden Stars
  const collectibleStars: { mesh: THREE.Mesh; collected: boolean; basePos: [number, number] }[] = [];
  const starColGeo = new THREE.OctahedronGeometry(0.27, 0);
  const starColMat = glowMat('#FDE047', '#F59E0B', 1.15);
  STAR_COORDS.forEach(([sx, sz]) => {
    const sm = new THREE.Mesh(starColGeo, starColMat);
    sm.position.set(sx, 0.96, sz);
    sm.castShadow = true;
    islandGroup.add(sm);
    collectibleStars.push({ mesh: sm, collected: false, basePos: [sx, sz] });
  });

  // 10 Glowing 3D Knowledge Treasure Chests
  const chestVisuals: { lidPivot: THREE.Group; gem: THREE.Mesh; opened: boolean; pos: [number, number] }[] = [];
  const chestWoodMat = mat('#A45A2A', 0.78);
  const chestGoldMat = mat('#FACC15', 0.32, 0.55);
  const chestGemMat = glowMat('#38BDF8', '#0284C7', 1.35);

  CHEST_COORDS.forEach(([cx, cz], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0.35, cz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.46, 0.58), chestWoodMat);
    base.position.y = 0.23;
    base.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.11, 0.62), chestGoldMat);
    trim.position.y = 0.42;
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.46, -0.29);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.6), chestWoodMat);
    lid.position.set(0, 0.11, 0.29);
    lid.castShadow = true;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), chestGoldMat);
    lock.position.set(0, 0.02, 0.59);
    lidPivot.add(lid, lock);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), chestGemMat);
    gem.position.y = 1.15;
    cg.add(base, trim, lidPivot, gem);
    islandGroup.add(cg);
    registerClickable(cg, `chest:${idx}`);
    const isOpened = Boolean(initialOpenedChests[idx]);
    chestVisuals.push({ lidPivot, gem, opened: isOpened, pos: [cx, cz] });
    if (isOpened) {
      lidPivot.rotation.x = -1.15;
      gem.visible = false;
    }
  });

  // 8-Type Voxel Block Builder Group
  const blocksGroup = new THREE.Group();
  islandGroup.add(blocksGroup);
  const blockGeo = new THREE.BoxGeometry(BLOCK_GRID - 0.03, BLOCK_GRID - 0.03, BLOCK_GRID - 0.03);
  const blockMaterials: Record<BlockTypeId, THREE.MeshStandardMaterial> = {
    wood: woodMat,
    brick: mat('#DF5A42', 0.82),
    stone: mat('#94A3B8', 0.85),
    leaf: mat('#4FA853', 0.85),
    flower: mat('#F472B6', 0.65),
    sunflower: mat('#FACC15', 0.55),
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
  rebuildPlacedBlocks(initialBlocks);

  // Star Burst & Footstep Dust Particle System
  interface ParticleItem {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    gravity: number;
  }
  const particles: ParticleItem[] = [];
  const burstGeo = new THREE.OctahedronGeometry(0.15, 0);
  const burstMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
  const dustGeo = new THREE.SphereGeometry(0.1, 6, 6);
  const dustMat = new THREE.MeshBasicMaterial({ color: '#FFFDF7', transparent: true, opacity: 0.72 });

  const spawnBurst = (pos: [number, number, number]) => {
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(burstGeo, burstMat);
      m.position.set(pos[0], pos[1] + 1.3, pos[2]);
      scene.add(m);
      const angle = (i / 14) * Math.PI * 2;
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(angle) * 0.065, 0.08 + Math.random() * 0.055, Math.sin(angle) * 0.065),
        life: 1.0,
        gravity: 0.0025,
      });
    }
  };

  const spawnFootstepDust = (x: number, z: number) => {
    const m = new THREE.Mesh(dustGeo, dustMat);
    m.position.set(x + (Math.random() - 0.5) * 0.22, 0.44, z + (Math.random() - 0.5) * 0.22);
    scene.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.015, 0.025, (Math.random() - 0.5) * 0.015),
      life: 0.55,
      gravity: 0,
    });
  };

  const updateWorld: IslandWorldHandle['updateWorld'] = ({
    dt,
    t,
    night,
    inWalk,
    isMoving,
    sprinting,
    playerYOffset,
    boostWindmill,
    boostBalloon,
    boostCarousel,
    cheerSpin,
  }) => {
    islandGroup.position.y = inWalk ? Math.sin(t * 0.9) * 0.025 : Math.sin(t * 1.1) * 0.12;

    // Ocean waves
    for (let i = 0; i < oceanPos.count; i++) {
      const x = oceanPos.getX(i);
      const z = oceanPos.getZ(i);
      oceanPos.setY(
        i,
        oceanBaseY[i] + Math.sin(x * 0.25 + t * 1.5) * 0.1 + Math.cos(z * 0.25 + t * 1.2) * 0.1
      );
    }
    oceanPos.needsUpdate = true;

    // Wildlife & Scenic Animations
    butterflies.forEach((bf) => {
      bf.group.position.x = bf.cx + Math.cos(t * 0.9 + bf.phase) * 0.85;
      bf.group.position.z = bf.cz + Math.sin(t * 1.1 + bf.phase) * 0.72;
      bf.group.position.y = 0.98 + Math.sin(t * 3.2 + bf.phase) * 0.2;
      bf.group.rotation.y = -t * 0.9 - bf.phase;
      const flap = Math.sin(t * 18 + bf.phase) * 0.7;
      bf.wingL.rotation.z = flap;
      bf.wingR.rotation.z = -flap;
    });

    fountainDrops.forEach((drop, idx) => {
      const phase = (t * 1.4 + idx / 8) % 1;
      const ang = (idx / 8) * Math.PI * 2 + t * 0.4;
      const r = phase * 0.85;
      drop.position.set(Math.cos(ang) * r, 1.3 + Math.sin(phase * Math.PI) * 0.75, Math.sin(ang) * r);
    });
    ferrisWheel.rotation.z = t * 0.48;
    ferrisCabins.forEach((cab) => {
      cab.rotation.z = -t * 0.48;
    });
    carSpin.rotation.y += dt * (0.9 + boostCarousel * 4.5);
    carHorses.forEach((h, i) => {
      h.position.y = 0.85 + Math.sin(t * 3.2 + i * 1.5) * 0.16;
    });
    fireFlame.scale.set(
      1 + Math.sin(t * 14) * 0.15,
      1 + Math.cos(t * 18) * 0.22,
      1 + Math.sin(t * 12) * 0.15
    );
    pondFish.position.y = 0.14 + Math.max(0, Math.sin(t * 2.4)) * 0.75;
    pondFish.rotation.z = Math.cos(t * 2.4) * 0.5;
    duckPivot.rotation.y = t * 0.5;
    dinoNeckPivot.rotation.z = Math.sin(t * 1.3) * 0.18;
    snowmanGroup.rotation.y = Math.sin(t * 1.2) * 0.25;
    dolphinPivot1.rotation.z = -t * 1.45;
    dolphinPivot2.rotation.z = -t * 1.45 - 1.8;
    birdsPivot.rotation.y = -t * 0.24;
    birdWings.forEach((bw) => {
      const fl = Math.sin(t * 7.5 + bw.phase) * 0.45;
      bw.l.rotation.z = fl;
      bw.r.rotation.z = -fl;
    });

    // Landmark animations
    saturnOrbit.rotation.y = t * 0.9;
    brushGroup.position.y = 1.25 + Math.sin(t * 2.2) * 0.14;
    windmillHub.rotation.z -= dt * (1.2 + boostWindmill * 7.5);
    trainPivot.rotation.y = t * 0.78;
    beamPivot.rotation.y = t * 0.85;
    const bBoost = boostBalloon * 1.1;
    balloon1.position.y = 2.7 + Math.sin(t * 1.7) * 0.2 + bBoost;
    balloon2.position.y = 3.1 + Math.cos(t * 1.5) * 0.22 + bBoost;
    balloon3.position.y = 3.5 + Math.sin(t * 1.3 + 1) * 0.18 + bBoost;
    boatGroup.position.y = -1.42 + Math.sin(t * 2.1) * 0.08;
    boatGroup.rotation.z = Math.sin(t * 1.8) * 0.06;

    smokePuffs.forEach((puff, idx) => {
      const phase = (t * 0.6 + idx * 0.33) % 1;
      puff.position.y = 2.6 + phase * 1.25;
      puff.scale.setScalar(0.7 + phase * 0.85);
      (puff.material as THREE.MeshStandardMaterial).opacity = (1 - phase) * 0.65;
    });

    clouds.forEach((c, idx) => {
      c.position.x += Math.sin(t * 0.18 + idx) * 0.005;
      c.position.y += Math.cos(t * 0.4 + idx) * 0.003;
    });

    // Day / Night transitions
    const targetSky = night ? nightSky : daySky;
    (scene.background as THREE.Color).lerp(targetSky, dt * 3.2);
    (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, night ? 0.4 : 1.6, dt * 3.2);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, night ? 0.5 : 1.0, dt * 3.2);
    starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, night ? 0.96 : 0, dt * 3.0);
    ffMat.opacity = THREE.MathUtils.lerp(ffMat.opacity, night ? 0.94 : 0, dt * 3.0);
    moonMat.opacity = THREE.MathUtils.lerp(moonMat.opacity, night ? 0.96 : 0, dt * 3.0);
    rbMats.forEach((m) => {
      m.opacity = THREE.MathUtils.lerp(m.opacity, night ? 0 : 0.42, dt * 3.0);
    });
    starsPoints.rotation.y = t * 0.02;
    fireflies.rotation.y = t * 0.12;
    glowingWindows.forEach((wm) => {
      wm.emissiveIntensity = THREE.MathUtils.lerp(wm.emissiveIntensity, night ? 2.2 : 0.5, dt * 3.0);
    });
    (beamCone.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.lerp(
      (beamCone.material as THREE.MeshBasicMaterial).opacity,
      night ? 0.44 : 0.14,
      dt * 3.0
    );

    // Boy + Bunny Walk Animation
    if (isMoving) {
      const freq = sprinting ? 16 : 12;
      const swing = Math.sin(t * freq) * 0.7;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.85;
      armR.rotation.x = swing * 0.85;
      compBunny.position.y = 0.18 + Math.abs(Math.sin(t * (sprinting ? 12 : 9))) * 0.28;
    } else {
      legL.rotation.x *= 0.85;
      legR.rotation.x *= 0.85;
      armL.rotation.x *= 0.85;
      armR.rotation.x *= 0.85;
      compBunny.position.y = 0.18 + Math.abs(Math.sin(t * 3.5)) * 0.11;
    }
    if (cheerSpin > 0) {
      compBunny.rotation.y += dt * 12;
    }
    duoShadow.position.y = 0.02 - playerYOffset;
    duoShadow.scale.setScalar(Math.max(0.55, 1 - playerYOffset * 0.3));

    if (targetRing.visible) {
      targetRing.scale.setScalar(1 + Math.sin(t * 7) * 0.14);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.mesh.position.add(p.vel);
      p.vel.y -= p.gravity;
      p.mesh.rotation.y += 0.15;
      p.life -= dt * 1.3;
      p.mesh.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }
  };

  const dispose = () => {
    grassTex.dispose();
    woodTex.dispose();
  };

  return {
    islandGroup,
    playerGroup,
    walkPlane,
    targetRing,
    interactiveTargets,
    collectibleStars,
    chestVisuals,
    rebuildPlacedBlocks,
    spawnBurst,
    spawnFootstepDust,
    updateWorld,
    dispose,
  };
}
