import * as THREE from 'three';
import {
  ARCHIPELAGO_ISLANDS,
  BLOCK_GRID,
  CHEST_COORDS,
  SEA_BRIDGES,
  STAR_COORDS,
  WORLD_BOUNDARY,
  getSurfaceState,
  type BlockTypeId,
  type PlacedBlock,
} from '../data/islandQuestsData';

function createGrassTexture(base = '#78CA69', light = '#8DD878', dark = '#66B859'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  const patches = [
    [light, 40],
    [dark, 34],
  ] as const;
  for (const [col, count] of patches) {
    ctx.fillStyle = col;
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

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
  archipelagoGroup: THREE.Group;
  playerGroup: THREE.Group;
  walkPlane: THREE.Mesh;
  targetRing: THREE.Mesh;
  interactiveTargets: THREE.Object3D[];
  collectibleStars: { mesh: THREE.Mesh; collected: boolean; basePos: [number, number]; baseY: number }[];
  chestVisuals: { lidPivot: THREE.Group; gem: THREE.Mesh; opened: boolean; pos: [number, number] }[];
  rebuildPlacedBlocks: (blocks: PlacedBlock[]) => void;
  spawnBurst: (pos: [number, number, number]) => void;
  spawnTrailPuff: (x: number, y: number, z: number, isOcean: boolean) => void;
  updateWorld: (params: {
    dt: number;
    t: number;
    night: boolean;
    inWalk: boolean;
    isMoving: boolean;
    isSailing: boolean;
    sprinting: boolean;
    playerYOffset: number;
    boostWindmill: number;
    boostBalloon: number;
    boostCarousel: number;
    cheerSpin: number;
  }) => void;
  dispose: () => void;
}

export function buildArchipelagoWorld(
  scene: THREE.Scene,
  initialOpenedChests: boolean[],
  initialBlocks: PlacedBlock[],
  shadowSize = 1024
): IslandWorldHandle {
  const daySky = new THREE.Color('#BFE6FF');
  const nightSky = new THREE.Color('#0B152F');
  scene.background = daySky.clone();
  scene.fog = new THREE.FogExp2('#BFE6FF', 0.0082);

  // --- Lighting ---
  const hemiLight = new THREE.HemisphereLight('#FFFDF7', '#5AA865', 1.02);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#FFF4D4', 1.6);
  sunLight.position.set(22, 34, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.camera.left = -34;
  sunLight.shadow.camera.right = 34;
  sunLight.shadow.camera.top = 34;
  sunLight.shadow.camera.bottom = -34;
  sunLight.shadow.bias = -0.001;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#8CC8FF', 0.5);
  rimLight.position.set(-18, 12, -18);
  scene.add(rimLight);

  // --- Shared Textures & Materials ---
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

  // --- Vast Sparkling Turquoise Ocean ---
  const oceanGeo = new THREE.PlaneGeometry(210, 210, 40, 40);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPos = oceanGeo.attributes.position;
  const oceanBaseY = new Float32Array(oceanPos.count);
  for (let i = 0; i < oceanPos.count; i++) {
    oceanBaseY[i] = oceanPos.getY(i);
  }
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#3FB9DC',
    roughness: 0.22,
    metalness: 0.14,
    transparent: true,
    opacity: 0.93,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -0.95;
  ocean.receiveShadow = true;
  scene.add(ocean);

  // --- Rainbow Arch (Day) & Glowing Moon (Night) ---
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(0, 0.5, -34);
  const rbColors = ['#F87171', '#FB923C', '#FACC15', '#4ADE80', '#60A5FA', '#A78BFA'];
  const rbMats: THREE.MeshBasicMaterial[] = [];
  rbColors.forEach((col, i) => {
    const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42 });
    rbMats.push(m);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(26 - i * 0.52, 0.22, 8, 56, Math.PI), m);
    rainbowGroup.add(arc);
  });
  scene.add(rainbowGroup);

  const moonMat = new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0 });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 20), moonMat);
  moonMesh.position.set(24, 22, -34);
  scene.add(moonMesh);

  // Root Archipelago Container
  const archipelagoGroup = new THREE.Group();
  scene.add(archipelagoGroup);

  const foamMat = new THREE.MeshBasicMaterial({
    color: '#E8FAFF',
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });
  const lampGlobeMat = glowMat('#FEF08A', '#F59E0B', 0.85);
  glowingWindows.push(lampGlobeMat);

  // =========================================================================
  // 1. BUILD ALL 6 INDEPENDENT THEMED ISLANDS + SHORELINE FOAM RINGS
  // =========================================================================
  ARCHIPELAGO_ISLANDS.forEach((isl) => {
    const baseG = new THREE.Group();
    baseG.position.set(isl.cx, 0, isl.cz);

    const cliff = new THREE.Mesh(
      new THREE.CylinderGeometry(isl.radius, isl.radius * 0.58, 2.3, 24),
      mat(isl.cliffColor, 0.92)
    );
    cliff.position.y = -0.95;
    cliff.receiveShadow = true;
    cliff.castShadow = true;
    baseG.add(cliff);

    const topMat =
      isl.id === 'english'
        ? mat(isl.topColor, 0.9)
        : new THREE.MeshStandardMaterial({ color: isl.topColor, map: grassTex, roughness: 0.88 });
    const topDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(isl.radius + 0.16, isl.radius, 0.52, 36),
      topMat
    );
    topDisk.position.y = 0.09;
    topDisk.receiveShadow = true;
    baseG.add(topDisk);

    // Sparkling white foam ring hugging each island's shoreline
    const foam = new THREE.Mesh(
      new THREE.RingGeometry(isl.radius + 0.05, isl.radius + 0.85, 42),
      foamMat
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = -0.88;
    baseG.add(foam);

    // 2 Warm Lampposts on each island
    [0.8, 3.9].forEach((a) => {
      const lx = Math.cos(a) * (isl.radius - 1.6);
      const lz = Math.sin(a) * (isl.radius - 1.6);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.25, 8), mat('#475569'));
      post.position.set(lx, 0.96, lz);
      post.castShadow = true;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), lampGlobeMat);
      globe.position.set(lx, 1.62, lz);
      baseG.add(post, globe);
    });

    archipelagoGroup.add(baseG);
  });

  // =========================================================================
  // 2. BUILD 3 ARCHED CROSS-SEA BRIDGES (Walkable with Guardrails & Lanterns!)
  // =========================================================================
  SEA_BRIDGES.forEach((b) => {
    const [x1, z1] = b.from;
    const [x2, z2] = b.to;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const steps = 14;
    const deckMat = mat(b.deckColor, 0.85);
    const railMat = mat(b.railColor, 0.72);

    const bridgeG = new THREE.Group();
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const px = x1 + dx * frac;
      const pz = z1 + dz * frac;
      const py = 0.34 + Math.sin(frac * Math.PI) * b.archHeight;

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(b.width, 0.14, dist / steps + 0.14),
        deckMat
      );
      plank.position.set(px, py, pz);
      plank.rotation.y = yaw;
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridgeG.add(plank);

      // Side guardrail posts + continuous side rail beams + glowing lanterns
      [-b.width * 0.46, b.width * 0.46].forEach((sideOffset) => {
        const rx = px + Math.cos(yaw) * sideOffset;
        const rz = pz - Math.sin(yaw) * sideOffset;

        // Continuous handrail segment bridging between steps
        const railSeg = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.11, dist / steps + 0.16),
          railMat
        );
        railSeg.position.set(rx, py + 0.62, rz);
        railSeg.rotation.y = yaw;
        bridgeG.add(railSeg);

        if (i % 2 === 0) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.65, 6), railMat);
          post.position.set(rx, py + 0.36, rz);
          bridgeG.add(post);

          if (i === 0 || i === steps || i === steps / 2) {
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), lampGlobeMat);
            bulb.position.set(rx, py + 0.76, rz);
            bridgeG.add(bulb);
          }
          // Support pillar down into sea under middle sections
          if (i === 4 || i === 10) {
            const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, py + 1.1, 8), woodMat);
            pil.position.set(rx, (py - 1.1) / 2, rz);
            bridgeG.add(pil);
          }
        }
      });
    }
    archipelagoGroup.add(bridgeG);
  });

  // =========================================================================
  // 3. WOODEN BOAT DOCKS & FLOATING SEA BUOYS (For Sailing to Story & English Islands!)
  // =========================================================================
  const makeDock = (x: number, z: number, rotY: number) => {
    const dg = new THREE.Group();
    dg.position.set(x, -0.1, z);
    dg.rotation.y = rotY;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 2.8), woodMat);
    deck.position.y = 0.2;
    deck.castShadow = true;
    [-0.65, 0.65].forEach((px) => {
      [-1.0, 1.1].forEach((pz) => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.4, 8), woodMat);
        pil.position.set(px, -0.25, pz);
        dg.add(pil);
      });
    });
    const dockLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lampGlobeMat);
    dockLamp.position.set(0.65, 0.7, 1.1);
    dg.add(deck, dockLamp);
    archipelagoGroup.add(dg);
  };
  // Docks facing each other across the East & Southeast sea channels!
  makeDock(7.2, -3.5, Math.PI / 3);      // Pet Island -> Story Island Dock
  makeDock(11.0, -6.5, -Math.PI * 0.66); // Story Island West Dock
  makeDock(6.8, 4.4, Math.PI * 0.35);    // Pet Island -> English Island Dock
  makeDock(10.6, 7.6, -Math.PI * 0.65);  // English Island NW Dock

  // Two animated Ferry Sailboats cruising the eastern sea channels (Pet <-> Story & Pet <-> English)
  interface FerryBoatAnim {
    group: THREE.Group;
    from: [number, number];
    to: [number, number];
    phase: number;
    speed: number;
  }
  const ferryBoats: FerryBoatAnim[] = [];
  const makeFerryBoat = (
    from: [number, number],
    to: [number, number],
    sailCol: string,
    trimCol: string,
    phase: number,
    speed: number
  ) => {
    const fg = new THREE.Group();
    const fhull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 1.55), woodMat);
    fhull.position.y = 0.06;
    fhull.castShadow = true;
    const fbow = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.6, 4), woodMat);
    fbow.rotation.x = Math.PI / 2;
    fbow.rotation.y = Math.PI / 4;
    fbow.position.set(0, 0.07, 1.0);
    const ftrim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.6), mat(trimCol));
    ftrim.position.y = 0.22;
    const fmast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.75, 8), woodMat);
    fmast.position.set(0, 0.98, 0.2);
    const fsail = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.32, 3), mat(sailCol, 0.55));
    fsail.position.set(0, 1.2, 0.36);
    fsail.rotation.y = Math.PI / 2;
    fg.add(fhull, fbow, ftrim, fmast, fsail);
    archipelagoGroup.add(fg);
    registerClickable(fg, 'egg:ferry');
    ferryBoats.push({ group: fg, from, to, phase, speed });
  };
  makeFerryBoat([7.6, -3.7], [10.6, -6.2], '#FFFDF7', '#248F5F', 0.1, 0.22);
  makeFerryBoat([7.2, 4.7], [10.3, 7.3], '#FEF08A', '#2B72B8', 2.4, 0.2);
  makeFerryBoat([17.6, -2.5], [17.2, 3.6], '#FBCFE8', '#EC4899', 4.1, 0.18);

  // Floating Ocean Navigation Buoys marking the boat channels
  const seaBuoys: THREE.Group[] = [];
  [[9.8, -4.8], [9.5, 5.5], [17.4, 0.8]].forEach(([bx, bz]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, -0.82, bz);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.45, 10), mat('#EF4444'));
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.25, 10), mat('#FFFFFF'));
    b2.position.y = 0.32;
    const bTop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), lampGlobeMat);
    bTop.position.y = 0.56;
    bg.add(b1, b2, bTop);
    archipelagoGroup.add(bg);
    seaBuoys.push(bg);
  });

  // =========================================================================
  // 4. ISLAND #1: 萌宠主岛 (0, 0) — Treehouse, Carrot Patch, Fountain & Signpost
  // =========================================================================
  const petGroup = new THREE.Group();
  petGroup.position.set(0.0, 0.35, 1.2);
  archipelagoGroup.add(petGroup);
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

  const carrotMat = mat('#F97316');
  const carrotLeafMat = mat('#22C55E');
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 8), carrotMat);
    c.rotation.x = Math.PI;
    c.position.set(0.8 + i * 0.24, 0.14, 1.05);
    const cl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), carrotLeafMat);
    cl.position.set(0.8 + i * 0.24, 0.28, 1.05);
    petGroup.add(c, cl);
  }
  const fenceMat = mat('#FFFDF7', 0.85);
  for (let i = 0; i < 6; i++) {
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.05), fenceMat);
    picket.position.set(0.68 + i * 0.25, 0.2, 1.38);
    petGroup.add(picket);
  }
  const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.04), fenceMat);
  fenceRail.position.set(1.3, 0.24, 1.38);
  petGroup.add(fenceRail);
  registerClickable(petGroup, 'landmark:pet');

  // Wishing Fountain on Central Pet Island (0, 0.35, -2.5)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0.35, -2.5);
  const fPool = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.3, 22), mat('#E5DEC9'));
  fPool.position.y = 0.15;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 22), mat('#38BDF8', 0.2));
  fWater.position.y = 0.27;
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 12), mat('#EFEAE0'));
  fPillar.position.y = 0.68;
  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.26, 0.2, 16), mat('#E5DEC9'));
  fBowl.position.y = 1.12;
  fountainGroup.add(fPool, fWater, fPillar, fBowl);
  const fountainDrops: THREE.Mesh[] = [];
  const dropMat = mat('#BAE6FD', 0.2);
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), dropMat);
    fountainGroup.add(d);
    fountainDrops.push(d);
  }
  archipelagoGroup.add(fountainGroup);
  registerClickable(fountainGroup, 'egg:fountain');

  // =========================================================================
  // 5. ISLAND #2: 趣味汉字岛 (-17.0, -11.0) — Pavilion, Brush, Bamboo & Duck Pond
  // =========================================================================
  const hanziGroup = new THREE.Group();
  hanziGroup.position.set(-16.2, 0.35, -12.0);
  archipelagoGroup.add(hanziGroup);
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.26, 8), mat('#D8D0C0'));
  pavBase.position.y = 0.13;
  pavBase.castShadow = true;
  hanziGroup.add(pavBase);
  const pillarMat = mat('#A54A2A');
  [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), pillarMat);
    p.position.set(x, 0.78, z);
    p.castShadow = true;
    hanziGroup.add(p);
  });
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(1.68, 0.88, 8), mat('#D95D39'));
  pavRoof.position.y = 1.72;
  pavRoof.castShadow = true;
  const pavTopKnob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), mat('#F5B041', 0.3, 0.5));
  pavTopKnob.position.y = 2.22;
  hanziGroup.add(pavRoof, pavTopKnob);
  const brushGroup = new THREE.Group();
  brushGroup.position.set(1.4, 1.3, -0.6);
  brushGroup.rotation.z = -0.25;
  const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 1.65, 10), woodMat);
  const brushTip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 10), mat('#1F2D3A'));
  brushTip.position.y = 1.02;
  brushGroup.add(brushHandle, brushTip);
  hanziGroup.add(brushGroup);
  const bambooMat = mat('#3B9D5A');
  [[-1.6, -0.6, 2.2], [-1.3, -1.2, 2.6], [-1.8, 0.3, 1.9], [-0.5, -1.6, 2.3], [1.8, -1.8, 2.1]].forEach(
    ([bx, bz, bh]) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, bh, 8), bambooMat);
      stalk.position.set(bx, bh / 2, bz);
      stalk.castShadow = true;
      hanziGroup.add(stalk);
    }
  );
  registerClickable(hanziGroup, 'landmark:hanzi');

  // Lilypad Duck Pond on Hanzi Island (-19.8, -8.8)
  const pondGroup = new THREE.Group();
  pondGroup.position.set(-19.8, 0.28, -8.8);
  const pondWater = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.14, 24), mat('#38BDF8', 0.2));
  pondWater.position.y = 0.05;
  pondGroup.add(pondWater);
  [[-0.95, 0.65], [0.95, -0.7], [0.7, 0.85]].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 12), mat('#22C55E'));
    pad.position.set(lx, 0.14, lz);
    const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), mat('#F472B6'));
    lotus.position.set(lx, 0.22, lz);
    pondGroup.add(pad, lotus);
  });
  const pondFish = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), mat('#FB923C'));
  pondFish.scale.set(1.5, 0.8, 0.6);
  pondFish.position.set(-0.5, 0.2, -0.95);
  pondGroup.add(pondFish);
  const duckPivot = new THREE.Group();
  [0.5, 2.7, 4.8].forEach((ang) => {
    const dg = new THREE.Group();
    const r = 1.25;
    dg.position.set(Math.cos(ang) * r, 0.18, Math.sin(ang) * r);
    dg.rotation.y = -ang;
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mat('#FACC15'));
    dBody.scale.set(1.2, 0.85, 0.9);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), mat('#FDE047'));
    dHead.position.set(0.1, 0.13, 0);
    const dBeak = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.09, 6), mat('#F97316'));
    dBeak.rotation.z = -Math.PI / 2;
    dBeak.position.set(0.2, 0.12, 0);
    dg.add(dBody, dHead, dBeak);
    duckPivot.add(dg);
  });
  pondGroup.add(duckPivot);
  archipelagoGroup.add(pondGroup);

  // =========================================================================
  // 6. ISLAND #3: 奇幻百科岛 (0, -21.5) — Observatory + Snowman Igloo + Dinosaur Valley!
  // =========================================================================
  const encyGroup = new THREE.Group();
  encyGroup.position.set(0.0, 0.42, -21.5);
  archipelagoGroup.add(encyGroup);
  const obsBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 1.25, 20), mat('#FFF5E4'));
  obsBody.position.y = 0.62;
  obsBody.castShadow = true;
  const obsBand = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.18, 20), mat('#D96B52'));
  obsBand.position.y = 1.18;
  const obsDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    mat('#F6EFE2', 0.5)
  );
  obsDome.position.y = 1.25;
  obsDome.castShadow = true;
  const telescope = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.4, 12), mat('#EAB308', 0.35, 0.55));
  telescope.position.set(0.58, 1.98, 0.25);
  telescope.rotation.z = -0.68;
  telescope.castShadow = true;
  const saturnOrbit = new THREE.Group();
  saturnOrbit.position.y = 2.9;
  const saturnPlanet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), glowMat('#F59E0B', '#D97706', 0.5));
  saturnPlanet.position.x = 1.2;
  const saturnRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), glowMat('#FDE68A', '#F59E0B', 0.6));
  saturnRing.rotation.x = Math.PI / 2.4;
  saturnPlanet.add(saturnRing);
  saturnOrbit.add(saturnPlanet);
  encyGroup.add(obsBody, obsBand, obsDome, telescope, saturnOrbit);
  registerClickable(encyGroup, 'landmark:encyclopedia');

  // West Half of Encyclopedia Island: Snow Patch + Igloo + Snowman
  const snowPatch = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.12, 20), mat('#F0F9FF', 0.85));
  snowPatch.position.set(-3.8, 0.36, -22.2);
  archipelagoGroup.add(snowPatch);
  const snowGroup = new THREE.Group();
  snowGroup.position.set(-4.2, 0.4, -22.2);
  const igloo = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat('#E0F2FE', 0.6)
  );
  igloo.castShadow = true;
  const iglooDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.55, 12), mat('#BAE6FD'));
  iglooDoor.rotation.x = Math.PI / 2;
  iglooDoor.position.set(0, 0.28, 1.05);
  const snowmanGroup = new THREE.Group();
  snowmanGroup.position.set(1.55, 0, 0.75);
  const smB = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), mat('#FFFFFF'));
  smB.position.y = 0.38;
  const smH = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mat('#FFFFFF'));
  smH.position.y = 0.9;
  const smScarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 14), mat('#EF4444'));
  smScarf.rotation.x = Math.PI / 2;
  smScarf.position.y = 0.68;
  const smNose = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.22, 6), mat('#F97316'));
  smNose.rotation.x = Math.PI / 2;
  smNose.position.set(0, 0.9, 0.32);
  snowmanGroup.add(smB, smH, smScarf, smNose);
  snowGroup.add(igloo, iglooDoor, snowmanGroup);
  archipelagoGroup.add(snowGroup);
  registerClickable(snowGroup, 'egg:snow');

  // East Half of Encyclopedia Island: Dinosaur Valley!
  const dinoGroup = new THREE.Group();
  dinoGroup.position.set(4.2, 0.35, -22.2);
  const dinoBody = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 14), mat('#4ADE80'));
  dinoBody.scale.set(1.3, 0.9, 0.85);
  dinoBody.position.y = 0.8;
  dinoBody.castShadow = true;
  const dinoNeckPivot = new THREE.Group();
  dinoNeckPivot.position.set(0.6, 1.0, 0);
  const dinoNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.55, 10), mat('#4ADE80'));
  dinoNeck.position.set(0.28, 0.68, 0);
  dinoNeck.rotation.z = -0.32;
  const dinoHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mat('#22C55E'));
  dinoHead.position.set(0.58, 1.38, 0);
  dinoNeckPivot.add(dinoNeck, dinoHead);
  [[-0.48, -0.3], [-0.48, 0.3], [0.44, -0.3], [0.44, 0.3]].forEach(([lx, lz]) => {
    const dLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.72, 8), mat('#22C55E'));
    dLeg.position.set(lx, 0.34, lz);
    dinoGroup.add(dLeg);
  });
  const triBody = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), mat('#FB923C'));
  triBody.position.set(-1.35, 0.48, 1.05);
  const triFrill = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 12), mat('#EA580C'));
  triFrill.rotation.z = Math.PI / 2;
  triFrill.position.set(-0.98, 0.62, 1.05);
  const egg1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mat('#FEF08A'));
  egg1.scale.set(0.85, 1.2, 0.85);
  egg1.position.set(-0.5, 0.26, 1.45);
  dinoGroup.add(dinoBody, dinoNeckPivot, triBody, triFrill, egg1);
  archipelagoGroup.add(dinoGroup);
  registerClickable(dinoGroup, 'egg:dino');

  // =========================================================================
  // 7. ISLAND #4: 思维数学岛 (-17.0, 11.2) — Windmill Castle, Train, Ferris Wheel & Carousel!
  // =========================================================================
  const mathGroup = new THREE.Group();
  mathGroup.position.set(-16.2, 0.35, 10.2);
  archipelagoGroup.add(mathGroup);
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

  // Ferris Wheel on Math Island (-20.8, 12.6)
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(-20.8, 0.35, 12.6);
  ferrisGroup.rotation.y = Math.PI / 4;
  const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.0, 8), mat('#F472B6'));
  legA.position.set(-0.65, 1.4, 0);
  legA.rotation.z = -0.22;
  const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.0, 8), mat('#F472B6'));
  legB.position.set(0.65, 1.4, 0);
  legB.rotation.z = 0.22;
  ferrisGroup.add(legA, legB);
  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.set(0, 2.75, 0);
  ferrisWheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 8, 30), mat('#FEF08A')));
  const cabinCols = ['#FB7185', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA', '#F97316'];
  const ferrisCabins: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.5, 6), mat('#FFFDF7'));
    spoke.rotation.z = ang;
    ferrisWheel.add(spoke);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.4), mat(cabinCols[i]));
    cabin.position.set(Math.cos(ang) * 1.75, Math.sin(ang) * 1.75, 0);
    ferrisWheel.add(cabin);
    ferrisCabins.push(cabin);
  }
  ferrisGroup.add(ferrisWheel);
  archipelagoGroup.add(ferrisGroup);
  registerClickable(ferrisGroup, 'egg:ferris');

  // Spinning Carousel on Math Island (-15.4, 15.6)
  const carouselGroup = new THREE.Group();
  carouselGroup.position.set(-15.4, 0.35, 15.6);
  const carBase = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.24, 18), mat('#FFF4E6'));
  carBase.position.y = 0.12;
  const carPole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.9, 12), mat('#F59E0B'));
  carPole.position.y = 1.05;
  const carSpin = new THREE.Group();
  const carRoof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.76, 12), mat('#EC4899'));
  carRoof.position.y = 2.25;
  carSpin.add(carRoof);
  const horseCols = ['#FFFFFF', '#FDE047', '#38BDF8', '#C084FC'];
  const carHorses: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.7, 6), mat('#FDE68A'));
    rod.position.set(Math.cos(a) * 0.92, 1.05, Math.sin(a) * 0.92);
    const horse = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.48), mat(horseCols[i]));
    horse.position.set(Math.cos(a) * 0.92, 0.82, Math.sin(a) * 0.92);
    horse.rotation.y = -a;
    carSpin.add(rod, horse);
    carHorses.push(horse);
  }
  carouselGroup.add(carBase, carPole, carSpin);
  archipelagoGroup.add(carouselGroup);
  registerClickable(carouselGroup, 'egg:carousel');

  // =========================================================================
  // 8. ISLAND #5: 互动故事岛 (18.0, -10.5) — Giant Mushroom Cottage, Sakura Woods & Campfire!
  // =========================================================================
  const storyGroup = new THREE.Group();
  storyGroup.position.set(17.5, 0.35, -10.2);
  archipelagoGroup.add(storyGroup);
  const mushStem = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.08, 1.28, 18), mat('#FFF2DC'));
  mushStem.position.y = 0.64;
  mushStem.castShadow = true;
  const mushCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mat('#DF4E38')
  );
  mushCap.position.y = 1.12;
  mushCap.castShadow = true;
  storyGroup.add(mushStem, mushCap);
  const dotMat = mat('#FFFDF7');
  [[0.8, 1.98, 0.8], [-0.85, 1.9, 0.7], [0.12, 2.38, 0.62], [1.0, 1.68, -0.55], [-0.68, 2.08, -0.75]].forEach(
    ([dx, dy, dz]) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), dotMat);
      dot.position.set(dx, dy, dz);
      storyGroup.add(dot);
    }
  );
  const storyWinMat = glowMat('#FDE047', '#F59E0B', 0.85);
  glowingWindows.push(storyWinMat);
  const storyWin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.1), storyWinMat);
  storyWin.position.set(0.55, 0.66, 0.95);
  const storyDoor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.68, 0.1), woodMat);
  storyDoor.position.set(-0.2, 0.34, 0.98);
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.65, 8), mat('#B5ADA0'));
  chimney.position.set(0.68, 2.3, -0.22);
  storyGroup.add(storyWin, storyDoor, chimney);
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 + i * 0.05, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.65 })
    );
    puff.position.set(0.68, 2.7 + i * 0.42, -0.22);
    storyGroup.add(puff);
    smokePuffs.push(puff);
  }
  registerClickable(storyGroup, 'landmark:story');

  // 5 Pink Sakura Cherry Blossom Trees on Story Island
  const sakuraMat = mat('#F9A8D4', 0.82);
  [[14.2, -7.8, 1.0], [15.5, -14.2, 1.1], [21.5, -7.2, 0.95], [19.8, -14.8, 1.05], [13.5, -11.5, 0.9]].forEach(
    ([sx, sz, sc]) => {
      const sg = new THREE.Group();
      sg.position.set(sx, 0.35, sz);
      sg.scale.setScalar(sc);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 8), woodMat);
      tr.position.y = 0.55;
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 12), sakuraMat);
      p1.position.set(0, 1.45, 0);
      p1.castShadow = true;
      const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), mat('#FBCFE8', 0.82));
      p2.position.set(0.45, 1.25, 0.25);
      sg.add(tr, p1, p2);
      archipelagoGroup.add(sg);
    }
  );

  // Starry Campfire on Story Island (21.2, -12.4)
  const campGroup = new THREE.Group();
  campGroup.position.set(21.2, 0.35, -12.4);
  const tent1 = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.35, 4), mat('#F97316'));
  tent1.position.set(-0.75, 0.68, -0.75);
  tent1.rotation.y = 0.4;
  const tent2 = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.15, 4), mat('#38BDF8'));
  tent2.position.set(0.95, 0.58, -0.45);
  tent2.rotation.y = -0.5;
  const fireLog1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.8, 6), woodMat);
  fireLog1.rotation.z = Math.PI / 2;
  fireLog1.position.set(0, 0.09, 0.5);
  const fireLog2 = fireLog1.clone();
  fireLog2.rotation.y = Math.PI / 2;
  const fireFlameMat = glowMat('#FB923C', '#EF4444', 1.65);
  glowingWindows.push(fireFlameMat);
  const fireFlame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.68, 8), fireFlameMat);
  fireFlame.position.set(0, 0.4, 0.5);
  campGroup.add(tent1, tent2, fireLog1, fireLog2, fireFlame);
  archipelagoGroup.add(campGroup);
  registerClickable(campGroup, 'egg:camp');

  // =========================================================================
  // 9. ISLAND #6: 快乐英语岛 (17.0, 11.8) — Lighthouse, Balloons, Palms, Sandcastle & Dolphins!
  // =========================================================================
  const engGroup = new THREE.Group();
  engGroup.position.set(17.2, 0.35, 11.5);
  archipelagoGroup.add(engGroup);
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
    new THREE.ConeGeometry(0.95, 4.8, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  beamCone.rotation.z = -Math.PI / 2;
  beamCone.position.x = 2.45;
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
  const balloon1 = makeBalloon('#EC4899', -1.5, 2.8, -0.5, 1.05);
  const balloon2 = makeBalloon('#38BDF8', 1.4, 3.2, 0.6, 0.9);
  const balloon3 = makeBalloon('#A855F7', 0.1, 3.6, -1.4, 0.85);
  balloonGroup.add(balloon1, balloon2, balloon3);
  engGroup.add(balloonGroup);

  // Tropical Beach Umbrellas, Sandcastle, Palm Trees & 2 Leaping Dolphins!
  [[-3.2, 2.2, '#F43F5E'], [2.8, 2.8, '#38BDF8']].forEach(([ux, uz, col]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.45, 8), mat('#FFFFFF'));
    pole.position.set(ux as number, 0.72, uz as number);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.45, 12), mat(col as string));
    top.position.set(ux as number, 1.48, uz as number);
    engGroup.add(pole, top);
  });
  const castleBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 0.95), mat('#E9C46A'));
  castleBase.position.set(-0.5, 0.25, 3.8);
  const castleTop = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.52, 8), mat('#E76F51'));
  castleTop.position.set(-0.5, 0.72, 3.8);
  engGroup.add(castleBase, castleTop);

  [[-3.8, -2.6], [3.6, -2.4]].forEach(([px, pz]) => {
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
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
    engGroup.add(pg);
  });

  const dolphinPivot1 = new THREE.Group();
  dolphinPivot1.position.set(-2.2, -1.25, 8.8);
  const d1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.95, 6, 10), mat('#0284C7', 0.3));
  d1.rotation.z = Math.PI / 2;
  d1.position.set(0, 1.65, 0);
  dolphinPivot1.add(d1);

  const dolphinPivot2 = new THREE.Group();
  dolphinPivot2.position.set(1.6, -1.25, 9.2);
  const d2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.78, 6, 10), mat('#38BDF8', 0.3));
  d2.rotation.z = Math.PI / 2;
  d2.position.set(0, 1.45, 0);
  dolphinPivot2.add(d2);
  engGroup.add(dolphinPivot1, dolphinPivot2);

  registerClickable(engGroup, 'landmark:english');
  registerClickable(balloonGroup, 'egg:balloon');
  registerClickable(dolphinPivot1, 'egg:dolphin');
  registerClickable(dolphinPivot2, 'egg:dolphin');

  // =========================================================================
  // 9B. ISLAND #7: 积木工坊岛 (0, 20.8) — Giant Studded Brick Arch, Towers & Spinning Mini Rocket!
  // =========================================================================
  const blocksIslandGroup = new THREE.Group();
  blocksIslandGroup.position.set(0.0, 0.35, 20.8);
  archipelagoGroup.add(blocksIslandGroup);

  // Helper to build a cute studded oversized LEGO brick on the island
  const addGiantStudBrick = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string
  ) => {
    const bm = mat(color, 0.42);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bm);
    box.position.set(x, y + h / 2, z);
    box.castShadow = true;
    box.receiveShadow = true;
    parent.add(box);
    const nx = Math.max(1, Math.round(w));
    const nz = Math.max(1, Math.round(d));
    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        const sx = x - w / 2 + (ix + 0.5) * (w / nx);
        const sz = z - d / 2 + (iz + 0.5) * (d / nz);
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), bm);
        stud.position.set(sx, y + h + 0.06, sz);
        parent.add(stud);
      }
    }
  };

  // Colorful Brick Gate & Stepped Rainbow Towers
  addGiantStudBrick(blocksIslandGroup, -1.5, 0, -0.4, 1.0, 1.4, 1.0, '#EF4444');
  addGiantStudBrick(blocksIslandGroup, 1.5, 0, -0.4, 1.0, 1.4, 1.0, '#3B82F6');
  addGiantStudBrick(blocksIslandGroup, 0, 1.4, -0.4, 4.0, 0.72, 1.0, '#FACC15');
  addGiantStudBrick(blocksIslandGroup, -1.5, 2.12, -0.4, 1.0, 0.8, 1.0, '#22C55E');
  addGiantStudBrick(blocksIslandGroup, 1.5, 2.12, -0.4, 1.0, 0.8, 1.0, '#A855F7');

  // Giant scattered play bricks on the grass
  addGiantStudBrick(blocksIslandGroup, -3.5, 0, 1.8, 1.6, 0.75, 0.85, '#F97316');
  addGiantStudBrick(blocksIslandGroup, -3.4, 0.75, 1.8, 0.8, 0.7, 0.8, '#FACC15');
  addGiantStudBrick(blocksIslandGroup, 3.4, 0, 1.6, 1.6, 0.75, 0.85, '#F472B6');
  addGiantStudBrick(blocksIslandGroup, 3.4, 0.75, 1.6, 0.8, 0.7, 0.8, '#38BDF8');

  // Rotating 3D Brick Turntable Showcase Pedestal right in the plaza!
  const brickTurntableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.5, 0.28, 22),
    mat('#FFFDF7', 0.5)
  );
  brickTurntableBase.position.set(0, 0.14, 1.9);
  brickTurntableBase.receiveShadow = true;
  blocksIslandGroup.add(brickTurntableBase);

  const brickShowcasePivot = new THREE.Group();
  brickShowcasePivot.position.set(0, 0.28, 1.9);
  const miniRocketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.15, 14), mat('#FFFDF7', 0.4));
  miniRocketBody.position.y = 0.65;
  miniRocketBody.castShadow = true;
  const miniRocketRing = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 14), mat('#3B82F6', 0.4));
  miniRocketRing.position.y = 0.9;
  const miniRocketNose = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.62, 14), mat('#EF4444', 0.4));
  miniRocketNose.position.y = 1.52;
  const miniRocketFlame = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.28, 12), mat('#F97316', 0.4));
  miniRocketFlame.position.y = 0.14;
  brickShowcasePivot.add(miniRocketBody, miniRocketRing, miniRocketNose, miniRocketFlame);
  blocksIslandGroup.add(brickShowcasePivot);

  registerClickable(blocksIslandGroup, 'landmark:blocks');
  registerClickable(brickShowcasePivot, 'egg:blocks');

  // --- Clouds, Butterflies, Soaring Birds, Starfield & Fireflies ---
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95 });
  [[-22, 9, -18, 1.8], [24, 10, -16, 1.9], [-24, 8.5, 18, 1.6], [24, 9, 17, 1.7], [0, 11, -30, 2.0]].forEach(
    ([cx, cy, cz, sc]) => {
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
    }
  );

  const butterflies: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cz: number; phase: number }[] = [];
  [[0, 3.6, '#F472B6'], [-17, -11, '#FACC15'], [18, -10.5, '#FB7185'], [-17, 11.2, '#38BDF8'], [17, 11.8, '#C084FC']].forEach(
    ([cx, cz, col], idx) => {
      const bg = new THREE.Group();
      const wm = mat(col as string, 0.5);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.11), wm);
      wingL.position.x = -0.08;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.11), wm);
      wingR.position.x = 0.08;
      bg.add(wingL, wingR);
      bg.position.set(cx as number, 1.1, cz as number);
      archipelagoGroup.add(bg);
      butterflies.push({ group: bg, wingL, wingR, cx: cx as number, cz: cz as number, phase: idx * 1.7 });
    }
  );

  const birdsPivot = new THREE.Group();
  birdsPivot.position.y = 10.5;
  const birdWings: { l: THREE.Mesh; r: THREE.Mesh; phase: number }[] = [];
  [0, 2.1, 4.2].forEach((ang, idx) => {
    const bg = new THREE.Group();
    const rad = 16 + idx * 3.0;
    bg.position.set(Math.cos(ang) * rad, idx * 0.8, Math.sin(ang) * rad);
    bg.rotation.y = -ang;
    const bBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 6), mat('#FFFFFF'));
    bBody.rotation.x = Math.PI / 2;
    const bWingL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.18), mat('#E0F2FE'));
    bWingL.position.x = -0.26;
    const bWingR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.18), mat('#E0F2FE'));
    bWingR.position.x = 0.26;
    bg.add(bBody, bWingL, bWingR);
    birdsPivot.add(bg);
    birdWings.push({ l: bWingL, r: bWingR, phase: idx * 1.6 });
  });
  scene.add(birdsPivot);

  const starCount = 360;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 46 + Math.random() * 38;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.48;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = 6 + r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: '#FEF08A', size: 0.46, transparent: true, opacity: 0 });
  const starsPoints = new THREE.Points(starGeo, starMat);
  scene.add(starsPoints);

  const fireflyCount = 42;
  const ffPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 24.0;
    ffPos[i * 3] = Math.cos(a) * r;
    ffPos[i * 3 + 1] = 0.9 + Math.random() * 2.4;
    ffPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ color: '#FDE047', size: 0.28, transparent: true, opacity: 0 });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  archipelagoGroup.add(fireflies);

  // =========================================================================
  // 10. 3D WALKABLE DUO + DYNAMIC AMPHIBIOUS SAILBOAT! (ONLY Child + Bunny!)
  // =========================================================================
  const playerGroup = new THREE.Group();
  playerGroup.position.set(0, 0.36, 4.4);
  playerGroup.rotation.y = Math.PI;
  archipelagoGroup.add(playerGroup);

  const duoShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    new THREE.MeshBasicMaterial({ color: '#1F2D3A', transparent: true, opacity: 0.22 })
  );
  duoShadow.rotation.x = -Math.PI / 2;
  duoShadow.position.y = 0.02;
  playerGroup.add(duoShadow);

  // Dynamic 3D Wooden Sailboat (smoothly pops up underneath Boy & Bunny when sailing on the ocean!)
  const boatHullGroup = new THREE.Group();
  boatHullGroup.position.y = 0.05;
  boatHullGroup.scale.setScalar(0.001);
  const bHull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 1.85), woodMat);
  bHull.position.y = 0.06;
  bHull.castShadow = true;
  const bBow = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.72, 4), woodMat);
  bBow.rotation.x = Math.PI / 2;
  bBow.rotation.y = Math.PI / 4;
  bBow.position.set(0, 0.08, 1.2);
  const bTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.9), mat('#E06D14'));
  bTrim.position.y = 0.24;
  const bMast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.05, 8), woodMat);
  bMast.position.set(0, 1.15, 0.35);
  const bSail = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.45, 3), mat('#FFFDF7', 0.6));
  bSail.position.set(0, 1.38, 0.52);
  bSail.rotation.y = Math.PI / 2;
  const bFlag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.36), mat('#F43F5E'));
  bFlag.position.set(0, 2.15, 0.18);
  boatHullGroup.add(bHull, bBow, bTrim, bMast, bSail, bFlag);
  playerGroup.add(boatHullGroup);

  // Boy + Bunny Rider Sub-Group (lifts slightly when sitting inside the sailboat!)
  const ridersGroup = new THREE.Group();
  playerGroup.add(ridersGroup);

  // 1. Little Boy in Bright Yellow Puffer Jacket + Orange Backpack
  const boyGroup = new THREE.Group();
  const boyTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.38, 12), mat('#FACC15', 0.58));
  boyTorso.position.y = 0.44;
  boyTorso.castShadow = true;
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 0.15), mat('#E06D14', 0.7));
  backpack.position.set(0, 0.46, -0.22);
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
  ridersGroup.add(boyGroup);

  // 2. Companion Bunny Rongrong hopping beside him!
  const compBunny = new THREE.Group();
  compBunny.position.set(0.46, 0.18, 0.12);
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
  ridersGroup.add(compBunny);

  // Target Ring & Full-World Raycast Plane (covers both islands & ocean for tap-to-walk / tap-to-sail!)
  const targetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.5, 24),
    new THREE.MeshBasicMaterial({ color: '#4ADE80', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.4;
  targetRing.visible = false;
  archipelagoGroup.add(targetRing);

  const walkPlane = new THREE.Mesh(
    new THREE.CylinderGeometry(WORLD_BOUNDARY + 1.5, WORLD_BOUNDARY + 1.5, 0.05, 48),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  walkPlane.position.y = 0.0;
  archipelagoGroup.add(walkPlane);

  // 30 Collectible Golden Stars (automatically positioned at exact island/bridge/ocean height!)
  const collectibleStars: { mesh: THREE.Mesh; collected: boolean; basePos: [number, number]; baseY: number }[] = [];
  const starColGeo = new THREE.OctahedronGeometry(0.29, 0);
  const starColMat = glowMat('#FDE047', '#F59E0B', 1.15);
  STAR_COORDS.forEach(([sx, sz]) => {
    const surf = getSurfaceState(sx, sz);
    const baseY = surf.y + 0.68;
    const sm = new THREE.Mesh(starColGeo, starColMat);
    sm.position.set(sx, baseY, sz);
    sm.castShadow = true;
    archipelagoGroup.add(sm);
    collectibleStars.push({ mesh: sm, collected: false, basePos: [sx, sz], baseY });
  });

  // 12 Glowing 3D Knowledge Treasure Chests (2 per island!)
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
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), chestGoldMat);
    lock.position.set(0, 0.02, 0.59);
    lidPivot.add(lid, lock);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), chestGemMat);
    gem.position.y = 1.15;
    cg.add(base, trim, lidPivot, gem);
    archipelagoGroup.add(cg);
    registerClickable(cg, `chest:${idx}`);
    const isOpened = Boolean(initialOpenedChests[idx]);
    chestVisuals.push({ lidPivot, gem, opened: isOpened, pos: [cx, cz] });
    if (isOpened) {
      lidPivot.rotation.x = -1.15;
      gem.visible = false;
    }
  });

  // 8-Type Voxel Block Builder Group (works on all 6 islands!)
  const blocksGroup = new THREE.Group();
  archipelagoGroup.add(blocksGroup);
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

  // Star Burst + Footstep Dust + Ocean Boat Wake Ripples!
  interface ParticleItem {
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    gravity: number;
    expand?: boolean;
  }
  const particles: ParticleItem[] = [];
  const burstGeo = new THREE.OctahedronGeometry(0.16, 0);
  const burstMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
  const dustGeo = new THREE.SphereGeometry(0.1, 6, 6);
  const dustMat = new THREE.MeshBasicMaterial({ color: '#FFFDF7', transparent: true, opacity: 0.72 });
  const wakeGeo = new THREE.RingGeometry(0.28, 0.44, 16);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: '#E8FAFF',
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
  });

  const spawnBurst = (pos: [number, number, number]) => {
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(burstGeo, burstMat);
      m.position.set(pos[0], pos[1] + 1.3, pos[2]);
      scene.add(m);
      const angle = (i / 14) * Math.PI * 2;
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(angle) * 0.07, 0.08 + Math.random() * 0.055, Math.sin(angle) * 0.07),
        life: 1.0,
        gravity: 0.0025,
      });
    }
  };

  const spawnTrailPuff = (x: number, y: number, z: number, isOcean: boolean) => {
    if (isOcean) {
      const m = new THREE.Mesh(wakeGeo, wakeMat);
      m.position.set(x, -0.86, z);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(0, 0, 0),
        life: 0.85,
        gravity: 0,
        expand: true,
      });
    } else {
      const m = new THREE.Mesh(dustGeo, dustMat);
      m.position.set(x + (Math.random() - 0.5) * 0.22, y + 0.08, z + (Math.random() - 0.5) * 0.22);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.015, 0.025, (Math.random() - 0.5) * 0.015),
        life: 0.55,
        gravity: 0,
      });
    }
  };

  const updateWorld: IslandWorldHandle['updateWorld'] = ({
    dt,
    t,
    night,
    isMoving,
    isSailing,
    sprinting,
    playerYOffset,
    boostWindmill,
    boostBalloon,
    boostCarousel,
    cheerSpin,
  }) => {
    // Ocean waves
    for (let i = 0; i < oceanPos.count; i++) {
      const x = oceanPos.getX(i);
      const z = oceanPos.getZ(i);
      oceanPos.setY(
        i,
        oceanBaseY[i] + Math.sin(x * 0.22 + t * 1.5) * 0.11 + Math.cos(z * 0.22 + t * 1.2) * 0.11
      );
    }
    oceanPos.needsUpdate = true;

    // Animated Sea Channel Ferry Boats gliding between islands
    ferryBoats.forEach((fb) => {
      const wave = Math.sin(t * fb.speed + fb.phase);
      const frac = 0.5 + 0.5 * wave;
      const fx = fb.from[0] + (fb.to[0] - fb.from[0]) * frac;
      const fz = fb.from[1] + (fb.to[1] - fb.from[1]) * frac;
      fb.group.position.set(fx, -0.82 + Math.sin(t * 2.4 + fb.phase) * 0.06, fz);
      const dir = Math.cos(t * fb.speed + fb.phase) >= 0 ? 1 : -1;
      const dx = (fb.to[0] - fb.from[0]) * dir;
      const dz = (fb.to[1] - fb.from[1]) * dir;
      fb.group.rotation.y = Math.atan2(dx, dz);
      fb.group.rotation.z = Math.sin(t * 2.1 + fb.phase) * 0.08;
    });

    // Buoys bobbing in the sea channels
    seaBuoys.forEach((b, i) => {
      b.position.y = -0.82 + Math.sin(t * 2.2 + i * 1.4) * 0.08;
      b.rotation.z = Math.sin(t * 1.7 + i) * 0.12;
    });

    // Wildlife & Scenic Animations
    butterflies.forEach((bf) => {
      bf.group.position.x = bf.cx + Math.cos(t * 0.9 + bf.phase) * 1.1;
      bf.group.position.z = bf.cz + Math.sin(t * 1.1 + bf.phase) * 0.95;
      bf.group.position.y = 1.05 + Math.sin(t * 3.2 + bf.phase) * 0.22;
      bf.group.rotation.y = -t * 0.9 - bf.phase;
      const flap = Math.sin(t * 18 + bf.phase) * 0.7;
      bf.wingL.rotation.z = flap;
      bf.wingR.rotation.z = -flap;
    });

    fountainDrops.forEach((drop, idx) => {
      const phase = (t * 1.4 + idx / 8) % 1;
      const ang = (idx / 8) * Math.PI * 2 + t * 0.4;
      const r = phase * 0.8;
      drop.position.set(Math.cos(ang) * r, 1.25 + Math.sin(phase * Math.PI) * 0.72, Math.sin(ang) * r);
    });
    ferrisWheel.rotation.z = t * 0.48;
    ferrisCabins.forEach((cab) => {
      cab.rotation.z = -t * 0.48;
    });
    carSpin.rotation.y += dt * (0.9 + boostCarousel * 4.5);
    carHorses.forEach((h, i) => {
      h.position.y = 0.82 + Math.sin(t * 3.2 + i * 1.5) * 0.16;
    });
    fireFlame.scale.set(
      1 + Math.sin(t * 14) * 0.15,
      1 + Math.cos(t * 18) * 0.22,
      1 + Math.sin(t * 12) * 0.15
    );
    pondFish.position.y = 0.14 + Math.max(0, Math.sin(t * 2.4)) * 0.7;
    pondFish.rotation.z = Math.cos(t * 2.4) * 0.5;
    duckPivot.rotation.y = t * 0.5;
    dinoNeckPivot.rotation.z = Math.sin(t * 1.3) * 0.18;
    snowmanGroup.rotation.y = Math.sin(t * 1.2) * 0.25;
    dolphinPivot1.rotation.z = -t * 1.45;
    dolphinPivot2.rotation.z = -t * 1.45 - 1.8;
    birdsPivot.rotation.y = -t * 0.22;
    birdWings.forEach((bw) => {
      const fl = Math.sin(t * 7.5 + bw.phase) * 0.45;
      bw.l.rotation.z = fl;
      bw.r.rotation.z = -fl;
    });

    saturnOrbit.rotation.y = t * 0.9;
    brickShowcasePivot.rotation.y = t * 1.15;
    brushGroup.position.y = 1.3 + Math.sin(t * 2.2) * 0.14;
    windmillHub.rotation.z -= dt * (1.2 + boostWindmill * 7.5);
    trainPivot.rotation.y = t * 0.78;
    beamPivot.rotation.y = t * 0.85;
    const bBoost = boostBalloon * 1.1;
    balloon1.position.y = 2.8 + Math.sin(t * 1.7) * 0.2 + bBoost;
    balloon2.position.y = 3.2 + Math.cos(t * 1.5) * 0.22 + bBoost;
    balloon3.position.y = 3.6 + Math.sin(t * 1.3 + 1) * 0.18 + bBoost;

    smokePuffs.forEach((puff, idx) => {
      const phase = (t * 0.6 + idx * 0.33) % 1;
      puff.position.y = 2.65 + phase * 1.25;
      puff.scale.setScalar(0.7 + phase * 0.85);
      (puff.material as THREE.MeshStandardMaterial).opacity = (1 - phase) * 0.65;
    });

    clouds.forEach((c, idx) => {
      c.position.x += Math.sin(t * 0.16 + idx) * 0.006;
      c.position.y += Math.cos(t * 0.35 + idx) * 0.003;
    });

    // Day / Night transitions
    const targetSky = night ? nightSky : daySky;
    (scene.background as THREE.Color).lerp(targetSky, dt * 3.2);
    (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, night ? 0.42 : 1.6, dt * 3.2);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, night ? 0.52 : 1.02, dt * 3.2);
    starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, night ? 0.96 : 0, dt * 3.0);
    ffMat.opacity = THREE.MathUtils.lerp(ffMat.opacity, night ? 0.94 : 0, dt * 3.0);
    moonMat.opacity = THREE.MathUtils.lerp(moonMat.opacity, night ? 0.96 : 0, dt * 3.0);
    rbMats.forEach((m) => {
      m.opacity = THREE.MathUtils.lerp(m.opacity, night ? 0 : 0.42, dt * 3.0);
    });
    starsPoints.rotation.y = t * 0.02;
    fireflies.rotation.y = t * 0.1;
    glowingWindows.forEach((wm) => {
      wm.emissiveIntensity = THREE.MathUtils.lerp(wm.emissiveIntensity, night ? 2.2 : 0.5, dt * 3.0);
    });
    (beamCone.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.lerp(
      (beamCone.material as THREE.MeshBasicMaterial).opacity,
      night ? 0.44 : 0.14,
      dt * 3.0
    );

    // Smooth Amphibious Sailboat Pop-In & Sway!
    const targetBoatScale = isSailing ? 1.0 : 0.001;
    const nextBoatScale = THREE.MathUtils.lerp(boatHullGroup.scale.x, targetBoatScale, dt * 10);
    boatHullGroup.scale.setScalar(nextBoatScale);
    boatHullGroup.visible = nextBoatScale > 0.02;
    if (isSailing) {
      boatHullGroup.rotation.z = Math.sin(t * 2.6) * 0.08;
      bSail.rotation.y = Math.PI / 2 + Math.sin(t * 3.0) * 0.14;
      bFlag.rotation.y = Math.sin(t * 7.0) * 0.25;
      ridersGroup.position.y = THREE.MathUtils.lerp(ridersGroup.position.y, 0.24, dt * 10);
      duoShadow.visible = false;
    } else {
      ridersGroup.position.y = THREE.MathUtils.lerp(ridersGroup.position.y, 0, dt * 10);
      duoShadow.visible = true;
    }

    // Boy + Bunny Walk/Sail Animation
    if (isMoving && !isSailing) {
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
      compBunny.position.y = 0.18 + Math.abs(Math.sin(t * 3.5)) * (isSailing ? 0.08 : 0.12);
    }
    if (cheerSpin > 0) {
      compBunny.rotation.y += dt * 12;
    }
    duoShadow.position.y = 0.02 - playerYOffset;
    duoShadow.scale.setScalar(Math.max(0.55, 1 - playerYOffset * 0.3));

    if (targetRing.visible) {
      targetRing.scale.setScalar(1 + Math.sin(t * 7) * 0.14);
    }

    // Update particles (star bursts, footstep dust, expanding boat wake rings)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.mesh.position.addScaledVector(p.vel, dt * 60);
      p.vel.y -= p.gravity * dt * 60;
      p.life -= dt * 1.25;
      if (p.expand) {
        const s = 1 + (0.85 - p.life) * 2.8;
        p.mesh.scale.setScalar(Math.max(0.1, s));
      } else {
        p.mesh.rotation.y += dt * 9;
        p.mesh.scale.setScalar(Math.max(0.01, p.life));
      }
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
      }
    }
  };

  const dispose = () => {
    sunLight.shadow.dispose();
    grassTex.dispose();
    woodTex.dispose();
  };

  return {
    archipelagoGroup,
    playerGroup,
    walkPlane,
    targetRing,
    interactiveTargets,
    collectibleStars,
    chestVisuals,
    rebuildPlacedBlocks,
    spawnBurst,
    spawnTrailPuff,
    updateWorld,
    dispose,
  };
}
