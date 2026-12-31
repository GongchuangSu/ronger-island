import * as THREE from 'three';
import {
  BRICK_HEIGHT,
  BRICK_SHAPES,
  BRICK_UNIT,
  getBoardBounds,
  getBoardThemeMeta,
  getBrickCells,
  getBrickCenter,
  type BoardSize,
  type BoardThemeId,
  type BrickRotation,
  type BrickShapeId,
} from '../data/brickBlueprintsData';

// Shared reusable geometries for buttery-smooth 60fps rendering on phones
const STUD_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14);
const BOX_1x1 = new THREE.BoxGeometry(0.95, BRICK_HEIGHT, 0.95);
const BOX_2x1 = new THREE.BoxGeometry(1.95, BRICK_HEIGHT, 0.95);
const BOX_2x2 = new THREE.BoxGeometry(1.95, BRICK_HEIGHT, 1.95);
const BOX_3x1 = new THREE.BoxGeometry(2.95, BRICK_HEIGHT, 0.95);
const CYL_GEO = new THREE.CylinderGeometry(0.45, 0.45, BRICK_HEIGHT, 18);
const CONE_GEO = new THREE.ConeGeometry(0.46, BRICK_HEIGHT * 1.15, 18);

// Custom 1x1 roof slope wedge geometry (slopes down toward +Z when rot = 0)
function createSlopeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // 2D cross-section in X-Y (extruded along Z, then rotated so slope descends toward +Z)
  shape.moveTo(-0.475, 0);
  shape.lineTo(0.475, 0);
  shape.lineTo(0.475, 0.18);
  shape.lineTo(-0.18, BRICK_HEIGHT);
  shape.lineTo(-0.475, BRICK_HEIGHT);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.95,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.475);
  // Rotate -90 deg around Y so +X (low front edge) maps to +Z!
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
const SLOPE_GEO = createSlopeGeometry();

// Custom 3x1 arch geometry (two side pillars + curved archway cutout + top lintel!)
function createArchGeometry(): THREE.ExtrudeGeometry {
  const w = 2.95;
  const h = BRICK_HEIGHT;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(-0.62, 0);
  // Semicircular cutout opening in the middle
  shape.absarc(0, 0.08, 0.62, Math.PI, 0, true);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h);
  shape.lineTo(-w / 2, h);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.95,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.475);
  geo.computeVertexNormals();
  return geo;
}
const ARCH_GEO = createArchGeometry();

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function getSolidMaterial(color: string): THREE.MeshStandardMaterial {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.34,
      metalness: 0.06,
    });
    matCache.set(color, m);
  }
  return m;
}

export function createGhostMaterial(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.44,
    roughness: 0.25,
    depthWrite: false,
  });
}

const edgeGeoCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();
function getEdgesGeometry(geo: THREE.BufferGeometry): THREE.EdgesGeometry {
  let e = edgeGeoCache.get(geo);
  if (!e) {
    e = new THREE.EdgesGeometry(geo, 25);
    edgeGeoCache.set(geo, e);
  }
  return e;
}
const GHOST_EDGE_MAT = new THREE.LineBasicMaterial({
  color: '#FEF08A',
  transparent: true,
  opacity: 0.92,
});
const HIGHLIGHT_EDGE_MAT = new THREE.LineBasicMaterial({
  color: '#FDE047',
  transparent: true,
  opacity: 0.95,
});
const SELECTED_EDGE_MAT = new THREE.LineBasicMaterial({
  color: '#0EA5E9',
  transparent: true,
  opacity: 0.96,
});

/** Build a single 3D studded LEGO-like brick Group positioned cleanly at grid (x, y, z) */
export function buildBrickObject(params: {
  shape: BrickShapeId;
  x: number;
  y: number;
  z: number;
  color: string;
  rot?: BrickRotation;
  ghost?: boolean;
  highlight?: boolean;
  selected?: boolean;
  userData?: Record<string, unknown>;
}): THREE.Group {
  const {
    shape,
    x,
    y,
    z,
    color,
    rot = 0,
    ghost = false,
    highlight = false,
    selected = false,
    userData,
  } = params;
  const g = new THREE.Group();
  const mat = ghost ? createGhostMaterial(color) : getSolidMaterial(color);

  const vertical = rot === 90 || rot === 270;
  const { cx, cz } = getBrickCenter(shape, x, z, rot);

  // Main brick body centered at local (0, BRICK_HEIGHT/2, 0)
  let bodyMesh: THREE.Mesh;
  if (shape === '1x1') {
    bodyMesh = new THREE.Mesh(BOX_1x1, mat);
    bodyMesh.position.y = BRICK_HEIGHT / 2;
  } else if (shape === '2x1') {
    bodyMesh = new THREE.Mesh(BOX_2x1, mat);
    bodyMesh.position.y = BRICK_HEIGHT / 2;
    if (vertical) bodyMesh.rotation.y = Math.PI / 2;
  } else if (shape === '2x2') {
    bodyMesh = new THREE.Mesh(BOX_2x2, mat);
    bodyMesh.position.y = BRICK_HEIGHT / 2;
  } else if (shape === '3x1') {
    bodyMesh = new THREE.Mesh(BOX_3x1, mat);
    bodyMesh.position.y = BRICK_HEIGHT / 2;
    if (vertical) bodyMesh.rotation.y = Math.PI / 2;
  } else if (shape === 'arch') {
    bodyMesh = new THREE.Mesh(ARCH_GEO, mat);
    if (vertical) bodyMesh.rotation.y = Math.PI / 2;
  } else if (shape === 'slope') {
    bodyMesh = new THREE.Mesh(SLOPE_GEO, mat);
    // rot: 0 -> +Z, 90 -> +X, 180 -> -Z, 270 -> -X
    bodyMesh.rotation.y = (rot * Math.PI) / 180;
  } else if (shape === 'cylinder') {
    bodyMesh = new THREE.Mesh(CYL_GEO, mat);
    bodyMesh.position.y = BRICK_HEIGHT / 2;
  } else {
    // cone
    bodyMesh = new THREE.Mesh(CONE_GEO, mat);
    bodyMesh.position.y = (BRICK_HEIGHT * 1.15) / 2;
  }

  bodyMesh.castShadow = !ghost;
  bodyMesh.receiveShadow = !ghost;
  g.add(bodyMesh);
  // Only ghost materials are unique to the brick. Studs share the same instance.
  if (ghost) g.userData.ghostMaterial = mat;

  // Add iconic LEGO raised studs on top for flat-topped shapes!
  if (shape !== 'cone' && shape !== 'slope') {
    const cells = getBrickCells(shape, x, z, rot);
    for (const [cellX, cellZ] of cells) {
      const stud = new THREE.Mesh(STUD_GEO, mat);
      stud.position.set(cellX - cx, BRICK_HEIGHT + 0.06, cellZ - cz);
      stud.castShadow = !ghost;
      stud.receiveShadow = !ghost;
      g.add(stud);
    }
  }

  // Wireframe glow edges on ghost bricks, dragged bricks, & selected bricks!
  if (ghost || highlight || selected) {
    const edges = new THREE.LineSegments(
      getEdgesGeometry(bodyMesh.geometry),
      ghost ? GHOST_EDGE_MAT : selected ? SELECTED_EDGE_MAT : HIGHLIGHT_EDGE_MAT
    );
    edges.position.copy(bodyMesh.position);
    edges.rotation.copy(bodyMesh.rotation);
    if (highlight || selected) edges.scale.setScalar(1.03);
    g.add(edges);
  }

  g.position.set(cx * BRICK_UNIT, y * BRICK_HEIGHT, cz * BRICK_UNIT);
  if (userData) {
    g.userData = { ...g.userData, ...userData };
    g.traverse((ch) => {
      ch.userData = { ...ch.userData, ...userData };
    });
  }
  return g;
}

/** Build a resizable, themed studded LEGO Baseplate (12×12 / 16×16 / 20×20) + clean dispose() */
export function buildBrickBaseplate(
  boardSize: BoardSize = 12,
  themeId: BoardThemeId = 'meadow'
): {
  group: THREE.Group;
  hitPlane: THREE.Mesh;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const { min, max, count, center } = getBoardBounds(boardSize);
  const theme = getBoardThemeMeta(themeId);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // Outer table / ocean / cosmos rim
  const rimGeo = new THREE.BoxGeometry(count + 1.2, 0.42, count + 1.2);
  const rimMat = new THREE.MeshStandardMaterial({ color: theme.rimColor, roughness: 0.78 });
  disposableGeos.push(rimGeo);
  disposableMats.push(rimMat);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(center, -0.26, center);
  rim.receiveShadow = true;
  group.add(rim);

  // Main studded LEGO baseplate slab
  const slabGeo = new THREE.BoxGeometry(count + 0.16, 0.24, count + 0.16);
  const slabMat = new THREE.MeshStandardMaterial({ color: theme.slabColor, roughness: 0.56 });
  disposableGeos.push(slabGeo);
  disposableMats.push(slabMat);
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.position.set(center, -0.12, center);
  slab.receiveShadow = true;
  group.add(slab);

  // Instanced raised studs across the baseplate (1 single draw call even at 20×20 = 400 studs!)
  const studMat = new THREE.MeshStandardMaterial({ color: theme.studColor, roughness: 0.46 });
  disposableMats.push(studMat);
  const studInst = new THREE.InstancedMesh(STUD_GEO, studMat, count * count);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let gx = min; gx <= max; gx++) {
    for (let gz = min; gz <= max; gz++) {
      dummy.position.set(gx, 0.04, gz);
      dummy.updateMatrix();
      studInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  studInst.receiveShadow = true;
  group.add(studInst);

  // Crisp subtle grid lines on baseplate for easy spatial alignment
  const grid = new THREE.GridHelper(count, count, theme.gridMajor, theme.gridMinor);
  grid.position.set(center, 0.006, center);
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = themeId === 'space' ? 0.42 : 0.34;
    disposableMats.push(m);
  }
  disposableGeos.push(grid.geometry);
  group.add(grid);

  // Decorative subtle starlight ring for Space theme
  if (themeId === 'space') {
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: '#FDE68A' });
    disposableGeos.push(starGeo);
    disposableMats.push(starMat);
    const starInst = new THREE.InstancedMesh(starGeo, starMat, 28);
    const rBase = count * 0.68 + 3.2;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = rBase + ((i * 19) % 7) * 0.55;
      const y = 3.2 + ((i * 13) % 9) * 0.9;
      dummy.position.set(center + Math.cos(a) * r, y, center + Math.sin(a) * r);
      dummy.scale.setScalar(0.75 + ((i * 7) % 5) * 0.16);
      dummy.updateMatrix();
      starInst.setMatrixAt(i, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    group.add(starInst);
  }

  // Invisible exact raycast ground plane at y = 0
  const hitGeo = new THREE.PlaneGeometry(count, count);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposableGeos.push(hitGeo);
  disposableMats.push(hitMat);
  const hitPlane = new THREE.Mesh(hitGeo, hitMat);
  hitPlane.rotation.x = -Math.PI / 2;
  hitPlane.position.set(center, 0.01, center);
  group.add(hitPlane);

  const dispose = () => {
    for (const child of group.children) {
      if (child instanceof THREE.InstancedMesh) child.dispose();
    }
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
  };

  return { group, hitPlane, dispose };
}

/**
 * Reusable single offscreen WebGLRenderer that renders crisp 3D isometric
 * thumbnails of all 8 studded brick shapes in the currently chosen color & rotation.
 * Zero extra WebGL context churn; cached by `${color}|${rot}`!
 */
let thumbRenderer: THREE.WebGLRenderer | null = null;
let thumbShadowTex: THREE.CanvasTexture | null = null;
type Thumbnails = Partial<Record<BrickShapeId, string>>;
const thumbCache = new Map<string, Thumbnails>();

// Shared materials and geometry can retain renderer callbacks after the canvas
// unmounts. Dispose GPU bindings; Three can re-upload the same geometry later.
export function releaseBrickResources() {
  for (const geo of [STUD_GEO, BOX_1x1, BOX_2x1, BOX_2x2, BOX_3x1, CYL_GEO, CONE_GEO,
    SLOPE_GEO, ARCH_GEO, DROP_PAD_GEO, DROP_PAD_EDGES_GEO, HALO_TICK_GEO]) {
    edgeGeoCache.get(geo)?.dispose();
    geo.dispose();
  }
  for (const mat of [GHOST_EDGE_MAT, HIGHLIGHT_EDGE_MAT, SELECTED_EDGE_MAT, DROP_PAD_MAT,
    DROP_BORDER_MAT, HALO_RING_MAT, HALO_TICK_MAT, ...matCache.values()]) mat.dispose();
  matCache.clear();
  thumbShadowTex?.dispose();
  thumbShadowTex = null;
  thumbRenderer?.dispose();
  thumbRenderer?.forceContextLoss();
  thumbRenderer = null;
}

function getSoftShadowTexture(): THREE.CanvasTexture | null {
  if (thumbShadowTex) return thumbShadowTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.10)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  thumbShadowTex = new THREE.CanvasTexture(c);
  return thumbShadowTex;
}

export function renderBrickShapeThumbnails(
  color: string,
  rot: BrickRotation = 0,
  only?: BrickShapeId
): Thumbnails {
  const cacheKey = `v2|${color.toLowerCase()}|${rot}`;
  const cached = thumbCache.get(cacheKey);
  if (cached) {
    thumbCache.delete(cacheKey);
    thumbCache.set(cacheKey, cached);
    if (only ? cached[only] : BRICK_SHAPES.every(s => cached[s.id])) return cached;
  }

  const result: Thumbnails = { ...cached };
  try {
    const W = 240;
    const H = 176;
    const aspect = W / H;

    if (!thumbRenderer) {
      thumbRenderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      thumbRenderer.setSize(W, H);
      thumbRenderer.setPixelRatio(1);
      thumbRenderer.setClearColor(0x000000, 0);
      thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      thumbRenderer.toneMappingExposure = 1.18;
    }

    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight('#FFFFFF', '#D6E0EC', 1.38);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFFBF0', 1.48);
    keyLight.position.set(4.5, 8.5, 5.5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight('#E0F2FE', 0.72);
    fillLight.position.set(-6, 4.5, 3);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight('#FFFFFF', 0.55);
    rimLight.position.set(-3, 5, -6);
    scene.add(rimLight);

    const fov = 30;
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 40);
    const camDir = new THREE.Vector3(0.76, 0.62, 0.92).normalize();
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const tanHalfH = tanHalfV * aspect;

    // Soft studio contact shadow underneath each brick
    const shadowTex = getSoftShadowTexture();
    const shadowMat = shadowTex
      ? new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
      : null;
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMesh = shadowMat ? new THREE.Mesh(shadowGeo, shadowMat) : null;
    if (shadowMesh) scene.add(shadowMesh);

    // Build basis vectors perpendicular to camera view direction for tight projection framing
    const worldUp = new THREE.Vector3(0, 1, 0);
    const camRight = new THREE.Vector3().crossVectors(worldUp, camDir).normalize();
    const camUp = new THREE.Vector3().crossVectors(camDir, camRight).normalize();

    for (const meta of BRICK_SHAPES) {
      if ((only && meta.id !== only) || result[meta.id]) continue;
      const obj = buildBrickObject({
        shape: meta.id,
        x: 0,
        y: 0,
        z: 0,
        color,
        rot,
      });

      const box = new THREE.Box3().setFromObject(obj);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      obj.position.sub(center);
      scene.add(obj);

      if (shadowMesh) {
        shadowMesh.position.set(0, -size.y * 0.5 - 0.04, 0);
        shadowMesh.scale.set(size.x * 1.45 + 0.35, 1, size.z * 1.45 + 0.35);
      }

      // Project all 8 corners of the centered bounding box onto camera Right/Up axes
      const hx = size.x * 0.5;
      const hy = size.y * 0.5;
      const hz = size.z * 0.5;
      let maxProjX = 0;
      let maxProjY = 0;
      const corner = new THREE.Vector3();
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            corner.set(sx * hx, sy * hy, sz * hz);
            maxProjX = Math.max(maxProjX, Math.abs(corner.dot(camRight)));
            maxProjY = Math.max(maxProjY, Math.abs(corner.dot(camUp)));
          }
        }
      }

      // Harmonious visual scale across tiny 1x1 bricks and wide 3x1 / arch bricks!
      const fitDistX = Math.max(maxProjX, 0.72) / tanHalfH;
      const fitDistY = Math.max(maxProjY, 0.64) / tanHalfV;
      const dist = Math.max(fitDistX, fitDistY) * 1.24 + Math.max(hx, hy, hz) * 0.32;

      camera.position.copy(camDir).multiplyScalar(dist);
      camera.lookAt(0, -0.05, 0);

      thumbRenderer.clear();
      thumbRenderer.render(scene, camera);
      result[meta.id] = thumbRenderer.domElement.toDataURL('image/png');
      scene.remove(obj);
    }

    shadowGeo.dispose();
    shadowMat?.dispose();

    if (!cached && thumbCache.size >= 8) {
      const firstKey = thumbCache.keys().next().value;
      if (firstKey) thumbCache.delete(firstKey);
    }
    thumbCache.set(cacheKey, result);
  } catch {
    // Graceful empty fallback if WebGL unavailable
  }
  return result;
}

const DROP_PAD_GEO = (() => {
  const g = new THREE.PlaneGeometry(0.92, 0.92);
  g.rotateX(-Math.PI / 2);
  return g;
})();
const DROP_PAD_EDGES_GEO = new THREE.EdgesGeometry(DROP_PAD_GEO);
const DROP_PAD_MAT = new THREE.MeshBasicMaterial({
  color: '#FACC15',
  transparent: true,
  opacity: 0.58,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const DROP_BORDER_MAT = new THREE.LineBasicMaterial({ color: '#EA580C' });

/** Build a glowing golden drop-footprint pad showing where a dragged 3D brick will snap */
export function buildDropFootprintGroup(
  shape: BrickShapeId,
  x: number,
  y: number,
  z: number,
  rot: BrickRotation
): THREE.Group {
  const g = new THREE.Group();
  const cells = getBrickCells(shape, x, z, rot);

  for (const [cx, cz] of cells) {
    const pad = new THREE.Mesh(DROP_PAD_GEO, DROP_PAD_MAT);
    pad.position.set(cx * BRICK_UNIT, y * BRICK_HEIGHT + 0.03, cz * BRICK_UNIT);
    g.add(pad);
    const edges = new THREE.LineSegments(DROP_PAD_EDGES_GEO, DROP_BORDER_MAT);
    edges.position.copy(pad.position);
    edges.position.y += 0.01;
    g.add(edges);
  }
  return g;
}

const HALO_RING_MAT = new THREE.MeshBasicMaterial({
  color: '#0EA5E9',
  transparent: true,
  opacity: 0.78,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const HALO_TICK_GEO = new THREE.ConeGeometry(0.14, 0.28, 3);
const HALO_TICK_MAT = new THREE.MeshBasicMaterial({
  color: '#F59E0B',
  transparent: true,
  opacity: 0.92,
});

/** Build a rotating 3D compass selection halo around a selected brick to visually invite rotation & editing */
export function buildSelectionHaloGroup(
  shape: BrickShapeId,
  x: number,
  y: number,
  z: number,
  rot: BrickRotation
): THREE.Group {
  const g = new THREE.Group();
  const { cx, cz } = getBrickCenter(shape, x, z, rot);
  const radius =
    shape === '3x1' || shape === 'arch'
      ? 1.72
      : shape === '2x2'
        ? 1.48
        : shape === '2x1'
          ? 1.28
          : 0.86;

  const ringGeo = new THREE.RingGeometry(radius - 0.09, radius, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, HALO_RING_MAT);
  ring.userData.disposeGeo = true;
  g.add(ring);

  // 4 little golden tangential rotation arrowheads around the compass ring!
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const arrow = new THREE.Mesh(HALO_TICK_GEO, HALO_TICK_MAT);
    arrow.position.set(Math.cos(angle) * radius, 0.05, Math.sin(angle) * radius);
    arrow.rotation.order = 'YXZ';
    arrow.rotation.x = Math.PI / 2;
    arrow.rotation.y = -angle;
    g.add(arrow);
  }

  g.position.set(cx * BRICK_UNIT, y * BRICK_HEIGHT + 0.05, cz * BRICK_UNIT);
  return g;
}
