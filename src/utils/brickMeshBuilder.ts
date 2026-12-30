import * as THREE from 'three';
import {
  BOARD_MAX,
  BOARD_MIN,
  BRICK_HEIGHT,
  BRICK_UNIT,
  getBrickCells,
  getBrickCenter,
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

/** Build a single 3D studded LEGO-like brick Group positioned cleanly at grid (x, y, z) */
export function buildBrickObject(params: {
  shape: BrickShapeId;
  x: number;
  y: number;
  z: number;
  color: string;
  rot?: BrickRotation;
  ghost?: boolean;
  userData?: Record<string, unknown>;
}): THREE.Group {
  const { shape, x, y, z, color, rot = 0, ghost = false, userData } = params;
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

  // Wireframe glow edges on ghost bricks so kids immediately spot where to tap!
  if (ghost) {
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(bodyMesh.geometry, 25),
      new THREE.LineBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.92 })
    );
    edges.position.copy(bodyMesh.position);
    edges.rotation.copy(bodyMesh.rotation);
    g.add(edges);
  }

  g.position.set(cx * BRICK_UNIT, y * BRICK_HEIGHT, cz * BRICK_UNIT);
  if (userData) {
    g.userData = { ...userData };
    g.traverse((ch) => {
      ch.userData = { ...ch.userData, ...userData };
    });
  }
  return g;
}

/** Build the sunny 12×12 studded green/cream LEGO Baseplate + soft table rim */
export function buildBrickBaseplate(): {
  group: THREE.Group;
  hitPlane: THREE.Mesh;
} {
  const group = new THREE.Group();
  const count = BOARD_MAX - BOARD_MIN + 1; // 12
  const center = (BOARD_MIN + BOARD_MAX) / 2; // 0.5

  // Outer warm wooden table mat
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(count + 1.1, 0.42, count + 1.1),
    new THREE.MeshStandardMaterial({ color: '#E8D5B5', roughness: 0.78 })
  );
  rim.position.set(center, -0.26, center);
  rim.receiveShadow = true;
  group.add(rim);

  // Fresh mint-green LEGO baseplate slab
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(count + 0.16, 0.24, count + 0.16),
    new THREE.MeshStandardMaterial({ color: '#78CA69', roughness: 0.58 })
  );
  slab.position.set(center, -0.12, center);
  slab.receiveShadow = true;
  group.add(slab);

  // Instanced 144 raised studs across the baseplate (1 draw call!)
  const studMat = new THREE.MeshStandardMaterial({ color: '#86D678', roughness: 0.48 });
  const studInst = new THREE.InstancedMesh(STUD_GEO, studMat, count * count);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let gx = BOARD_MIN; gx <= BOARD_MAX; gx++) {
    for (let gz = BOARD_MIN; gz <= BOARD_MAX; gz++) {
      dummy.position.set(gx, 0.04, gz);
      dummy.updateMatrix();
      studInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  studInst.receiveShadow = true;
  group.add(studInst);

  // Crisp subtle grid lines on baseplate for easy spatial alignment
  const grid = new THREE.GridHelper(count, count, '#58A84C', '#67B85B');
  grid.position.set(center, 0.006, center);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.35;
  group.add(grid);

  // Invisible exact raycast ground plane at y = 0
  const hitPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(count, count),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitPlane.rotation.x = -Math.PI / 2;
  hitPlane.position.set(center, 0.01, center);
  group.add(hitPlane);

  return { group, hitPlane };
}
