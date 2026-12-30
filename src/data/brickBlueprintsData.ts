export type BrickShapeId =
  | '1x1'
  | '2x1'
  | '2x2'
  | '3x1'
  | 'slope'
  | 'arch'
  | 'cylinder'
  | 'cone';

export type BrickRotation = 0 | 90 | 180 | 270;

export interface BrickPiece {
  id: string;
  x: number; // grid cell X (-5..6)
  y: number; // vertical layer (0..10)
  z: number; // grid cell Z (-5..6)
  shape: BrickShapeId;
  color: string;
  rot: BrickRotation;
}

export interface BlueprintBrick {
  x: number;
  y: number;
  z: number;
  shape: BrickShapeId;
  color: string;
  rot?: BrickRotation;
}

export interface BlueprintStep {
  title: string;
  tip: string;
  bricks: BlueprintBrick[];
}

export interface BrickBlueprint {
  id: string;
  name: string;
  emoji: string;
  difficulty: '入门' | '进阶' | '挑战';
  stars: number;
  accent: string;
  bg: string;
  desc: string;
  introSpeech: string;
  completeSpeech: string;
  steps: BlueprintStep[];
}

export type BoardSize = 12 | 16 | 20;
export type BoardThemeId = 'meadow' | 'beach' | 'space';

export interface SavedBrickCreation {
  id: string;
  name: string;
  emoji: string;
  bricks: BrickPiece[];
  createdAt: number;
  thumbnail?: string;
  boardSize?: BoardSize;
  boardTheme?: BoardThemeId;
}

export const BRICK_UNIT = 1.0;
export const BRICK_HEIGHT = 0.78;
export const BOARD_MIN = -5;
export const BOARD_MAX = 6; // Default 12×12 stud baseplate (-5..6)
export const MAX_FREE_BRICKS = 300;

export interface BoardSizeOption {
  size: BoardSize;
  label: string;
  shortLabel: string;
  desc: string;
}

export const BOARD_SIZE_OPTIONS: BoardSizeOption[] = [
  { size: 12, label: '12×12 标准', shortLabel: '12×12', desc: '144 格 · 轻松好点' },
  { size: 16, label: '16×16 宽敞', shortLabel: '16×16', desc: '256 格 · 城堡花园' },
  { size: 20, label: '20×20 超大', shortLabel: '20×20', desc: '400 格 · 积木小镇' },
];

export interface BoardThemeMeta {
  id: BoardThemeId;
  name: string;
  emoji: string;
  swatch: string;
  rimColor: string;
  slabColor: string;
  studColor: string;
  gridMajor: string;
  gridMinor: string;
  skyColor: string;
  hemiGround: string;
  sunColor: string;
  sunIntensity: number;
  cloudColor: string;
}

export const BOARD_THEMES: BoardThemeMeta[] = [
  {
    id: 'meadow',
    name: '草坪',
    emoji: '🌿',
    swatch: '#78CA69',
    rimColor: '#E8D5B5',
    slabColor: '#78CA69',
    studColor: '#86D678',
    gridMajor: '#58A84C',
    gridMinor: '#67B85B',
    skyColor: '#E3F4FF',
    hemiGround: '#9AD6A0',
    sunColor: '#FFF6DC',
    sunIntensity: 1.45,
    cloudColor: '#FFFFFF',
  },
  {
    id: 'beach',
    name: '沙滩',
    emoji: '🏖️',
    swatch: '#F3CF7A',
    rimColor: '#56B8E6',
    slabColor: '#F3CF7A',
    studColor: '#F8DA90',
    gridMajor: '#D4AC4E',
    gridMinor: '#E2BE68',
    skyColor: '#DCF3FF',
    hemiGround: '#F2D48E',
    sunColor: '#FFF8E2',
    sunIntensity: 1.5,
    cloudColor: '#FFFFFF',
  },
  {
    id: 'space',
    name: '星空',
    emoji: '🌌',
    swatch: '#2E3B6E',
    rimColor: '#192242',
    slabColor: '#2E3B6E',
    studColor: '#3E4F91',
    gridMajor: '#5D72BD',
    gridMinor: '#4A5DA3',
    skyColor: '#121B3A',
    hemiGround: '#3E528C',
    sunColor: '#E8F1FF',
    sunIntensity: 1.58,
    cloudColor: '#84A8F8',
  },
];

export function getBoardBounds(size: BoardSize = 12): {
  min: number;
  max: number;
  count: number;
  center: number;
} {
  // Keeps exact geometric center = 0.5 across 12, 16, and 20 so existing bricks never drift!
  const min = 1 - size / 2;
  const max = size / 2;
  return { min, max, count: size, center: (min + max) / 2 };
}

export function getBoardThemeMeta(themeId: BoardThemeId = 'meadow'): BoardThemeMeta {
  return BOARD_THEMES.find((t) => t.id === themeId) || BOARD_THEMES[0];
}

export interface BrickShapeMeta {
  id: BrickShapeId;
  name: string;
  shortName: string;
  emoji: string;
  rotatable: boolean;
}

export const BRICK_SHAPES: BrickShapeMeta[] = [
  { id: '1x1', name: '1×1 方块', shortName: '1×1', emoji: '🟧', rotatable: false },
  { id: '2x1', name: '2×1 长砖', shortName: '2×1', emoji: '▬', rotatable: true },
  { id: '2x2', name: '2×2 大方砖', shortName: '2×2', emoji: '🟩', rotatable: false },
  { id: '3x1', name: '3×1 桥梁砖', shortName: '3×1', emoji: '🧱', rotatable: true },
  { id: 'slope', name: '斜坡屋顶', shortName: '斜坡', emoji: '📐', rotatable: true },
  { id: 'arch', name: '3×1 拱门', shortName: '拱门', emoji: '🌉', rotatable: true },
  { id: 'cylinder', name: '圆柱塔砖', shortName: '圆柱', emoji: '🛢️', rotatable: false },
  { id: 'cone', name: '尖顶圆锥', shortName: '尖顶', emoji: '🔺', rotatable: false },
];

export interface BrickColorMeta {
  hex: string;
  name: string;
}

export const BRICK_COLORS: BrickColorMeta[] = [
  { hex: '#EF4444', name: '活力红' },
  { hex: '#F97316', name: '暖阳橙' },
  { hex: '#FACC15', name: '柠檬黄' },
  { hex: '#22C55E', name: '草坪绿' },
  { hex: '#3B82F6', name: '天空蓝' },
  { hex: '#A855F7', name: '梦幻紫' },
  { hex: '#F472B6', name: '樱花粉' },
  { hex: '#FFFDF7', name: '奶霜白' },
  { hex: '#B46936', name: '橡木棕' },
  { hex: '#334155', name: '酷炫灰' },
];

/** Compute all (gx, gz) grid cells occupied by a brick at (x, z) with rotation rot */
export function getBrickCells(
  shape: BrickShapeId,
  x: number,
  z: number,
  rot: BrickRotation = 0
): [number, number][] {
  const vertical = rot === 90 || rot === 270;
  switch (shape) {
    case '2x1':
      return vertical ? [[x, z], [x, z + 1]] : [[x, z], [x + 1, z]];
    case '3x1':
    case 'arch':
      return vertical
        ? [[x, z], [x, z + 1], [x, z + 2]]
        : [[x, z], [x + 1, z], [x + 2, z]];
    case '2x2':
      return [
        [x, z],
        [x + 1, z],
        [x, z + 1],
        [x + 1, z + 1],
      ];
    default:
      return [[x, z]];
  }
}

/** Exact world-space centroid of a brick's occupied footprint */
export function getBrickCenter(
  shape: BrickShapeId,
  x: number,
  z: number,
  rot: BrickRotation = 0
): { cx: number; cz: number } {
  const cells = getBrickCells(shape, x, z, rot);
  let sx = 0;
  let sz = 0;
  for (const [cx, cz] of cells) {
    sx += cx;
    sz += cz;
  }
  return { cx: sx / cells.length, cz: sz / cells.length };
}

/** Check if every occupied cell of a brick fits inside the current baseplate */
export function isBrickWithinBoard(
  shape: BrickShapeId,
  x: number,
  z: number,
  rot: BrickRotation = 0,
  boardSize: BoardSize = 12
): boolean {
  const { min, max } = getBoardBounds(boardSize);
  const cells = getBrickCells(shape, x, z, rot);
  return cells.every(([cx, cz]) => cx >= min && cx <= max && cz >= min && cz <= max);
}

/** Determine the smallest board size that comfortably fits all provided bricks */
export function getMinBoardSizeForBricks(bricks: BrickPiece[]): BoardSize {
  for (const size of [12, 16, 20] as BoardSize[]) {
    if (bricks.every((b) => isBrickWithinBoard(b.shape, b.x, b.z, b.rot, size))) {
      return size;
    }
  }
  return 20;
}

/** Clamp anchor (x, z) so the entire brick stays on the current stud baseplate */
export function clampBrickAnchor(
  shape: BrickShapeId,
  x: number,
  z: number,
  rot: BrickRotation = 0,
  boardSize: BoardSize = 12
): [number, number] {
  const { min, max } = getBoardBounds(boardSize);
  const vertical = rot === 90 || rot === 270;
  let maxX = max;
  let maxZ = max;
  if (shape === '2x1') {
    if (vertical) maxZ = max - 1;
    else maxX = max - 1;
  } else if (shape === '3x1' || shape === 'arch') {
    if (vertical) maxZ = max - 2;
    else maxX = max - 2;
  } else if (shape === '2x2') {
    maxX = max - 1;
    maxZ = max - 1;
  }
  return [
    Math.max(min, Math.min(maxX, Math.round(x))),
    Math.max(min, Math.min(maxZ, Math.round(z))),
  ];
}

/** Find the lowest non-overlapping Y layer when stacking a new brick onto existing bricks */
export function findStackY(
  existing: BrickPiece[],
  shape: BrickShapeId,
  x: number,
  z: number,
  rot: BrickRotation = 0
): number {
  const newCells = new Set(getBrickCells(shape, x, z, rot).map(([cx, cz]) => `${cx},${cz}`));
  let highestY = -1;
  for (const b of existing) {
    const bCells = getBrickCells(b.shape, b.x, b.z, b.rot);
    for (const [cx, cz] of bCells) {
      if (newCells.has(`${cx},${cz}`)) {
        if (b.y > highestY) highestY = b.y;
      }
    }
  }
  return highestY + 1;
}

/** Compute centered anchor (x, z) so a brick's geometric center lands right at world (wx, wz) */
export function clampBrickCentered(
  shape: BrickShapeId,
  wx: number,
  wz: number,
  rot: BrickRotation = 0,
  boardSize: BoardSize = 12
): [number, number] {
  const { cx: dx, cz: dz } = getBrickCenter(shape, 0, 0, rot);
  return clampBrickAnchor(shape, wx - dx, wz - dz, rot, boardSize);
}

/**
 * Compute rotated placement for an already-placed brick:
 * - Pivots around center (3x1 / arch) or anchor stud (2x1) with zero drift over 4 turns
 * - Preserves current layer Y when collision-free & supported, otherwise snaps cleanly above obstacles
 */
export function computeRotatedBrickPlacement(
  allBricks: BrickPiece[],
  brick: BrickPiece,
  deltaDeg: 90 | -90 = 90,
  boardSize: BoardSize = 12
): { x: number; y: number; z: number; rot: BrickRotation; ok: boolean } {
  const nextRot = ((((brick.rot + deltaDeg) % 360) + 360) % 360) as BrickRotation;
  let nx = brick.x;
  let nz = brick.z;

  if (brick.shape === '3x1' || brick.shape === 'arch') {
    const curCenter = getBrickCenter(brick.shape, brick.x, brick.z, brick.rot);
    const nextOffset = getBrickCenter(brick.shape, 0, 0, nextRot);
    [nx, nz] = clampBrickAnchor(
      brick.shape,
      curCenter.cx - nextOffset.cx,
      curCenter.cz - nextOffset.cz,
      nextRot,
      boardSize
    );
  } else {
    [nx, nz] = clampBrickAnchor(brick.shape, brick.x, brick.z, nextRot, boardSize);
  }

  const others = allBricks.filter((b) => b.id !== brick.id);
  const nextCells = new Set(getBrickCells(brick.shape, nx, nz, nextRot).map(([cx, cz]) => `${cx},${cz}`));

  let collidesAtSameY = false;
  let hasSupportBelow = brick.y === 0;
  for (const o of others) {
    if (o.y !== brick.y && o.y !== brick.y - 1) continue;
    const oCells = getBrickCells(o.shape, o.x, o.z, o.rot);
    for (const [cx, cz] of oCells) {
      if (nextCells.has(`${cx},${cz}`)) {
        if (o.y === brick.y) collidesAtSameY = true;
        if (o.y === brick.y - 1) hasSupportBelow = true;
      }
    }
  }

  if (!collidesAtSameY && hasSupportBelow) {
    return { x: nx, y: brick.y, z: nz, rot: nextRot, ok: true };
  }

  const stackY = findStackY(others, brick.shape, nx, nz, nextRot);
  if (stackY >= 10) {
    return { x: brick.x, y: brick.y, z: brick.z, rot: brick.rot, ok: false };
  }
  return { x: nx, y: stackY, z: nz, rot: nextRot, ok: true };
}

export function getShapeName(id: BrickShapeId): string {
  return BRICK_SHAPES.find((s) => s.id === id)?.name || id;
}

export function getColorName(hex: string): string {
  return BRICK_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name || '彩色';
}

export function countBlueprintBricks(bp: BrickBlueprint): number {
  return bp.steps.reduce((sum, st) => sum + st.bricks.length, 0);
}

/** 6 Curated Kid-Friendly 3D Brick Models with Step-by-Step Assembly Breakdowns */
export const BRICK_BLUEPRINTS: BrickBlueprint[] = [
  {
    id: 'bp-cottage',
    name: '绒绒小红屋',
    emoji: '🏠',
    difficulty: '入门',
    stars: 1,
    accent: '#E06D14',
    bg: '#FFF4E6',
    desc: '暖心橙色拱门、蓝色小窗户、红色斜坡屋顶和小烟囱！',
    introSpeech: '我们来一起搭可爱的绒绒小红屋吧！一共四步，跟着发光虚影一块一块拼！',
    completeSpeech: '哇！绒绒小红屋搭好啦！有拱门、有小窗还有冒烟的小烟囱，太棒啦！',
    steps: [
      {
        title: '第 1 步 · 铺好地基与橙色拱门',
        tip: '先把白色后墙、两侧墙块和正面的橙色拱门稳稳摆在底板上。',
        bricks: [
          { x: -1, y: 0, z: -1, shape: '3x1', color: '#FFFDF7', rot: 0 },
          { x: -1, y: 0, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: 1, y: 0, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: -1, y: 0, z: 1, shape: 'arch', color: '#F97316', rot: 0 },
        ],
      },
      {
        title: '第 2 步 · 砌高白墙与蓝色小窗',
        tip: '在第一层上面搭上第二层白墙，左右各嵌一块天空蓝小窗户！',
        bricks: [
          { x: -1, y: 1, z: -1, shape: '3x1', color: '#FFFDF7', rot: 0 },
          { x: -1, y: 1, z: 0, shape: '1x1', color: '#3B82F6', rot: 0 },
          { x: 1, y: 1, z: 0, shape: '1x1', color: '#3B82F6', rot: 0 },
          { x: -1, y: 1, z: 1, shape: '3x1', color: '#FFFDF7', rot: 0 },
        ],
      },
      {
        title: '第 3 步 · 盖上红色斜坡屋顶',
        tip: '中间放一根 3×1 红砖，前后两排扣上对称的红色斜坡屋顶砖！',
        bricks: [
          { x: -1, y: 2, z: 0, shape: '3x1', color: '#EF4444', rot: 0 },
          { x: -1, y: 2, z: 1, shape: 'slope', color: '#EF4444', rot: 0 },
          { x: 0, y: 2, z: 1, shape: 'slope', color: '#EF4444', rot: 0 },
          { x: 1, y: 2, z: 1, shape: 'slope', color: '#EF4444', rot: 0 },
          { x: -1, y: 2, z: -1, shape: 'slope', color: '#EF4444', rot: 180 },
          { x: 0, y: 2, z: -1, shape: 'slope', color: '#EF4444', rot: 180 },
          { x: 1, y: 2, z: -1, shape: 'slope', color: '#EF4444', rot: 180 },
        ],
      },
      {
        title: '第 4 步 · 装上金屋脊和小烟囱',
        tip: '在屋顶最高处放上柠檬黄屋脊，再竖起橡木色圆柱小烟囱和白烟！',
        bricks: [
          { x: -1, y: 3, z: 0, shape: '2x1', color: '#FACC15', rot: 0 },
          { x: 1, y: 3, z: 0, shape: 'cylinder', color: '#B46936', rot: 0 },
          { x: 1, y: 4, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
        ],
      },
    ],
  },
  {
    id: 'bp-rocket',
    name: '冲天小火箭',
    emoji: '🚀',
    difficulty: '入门',
    stars: 1,
    accent: '#2B59C3',
    bg: '#EEF4FF',
    desc: '十字对称尾翼、双侧助推器、蓝色宇宙舷窗和红色尖顶！',
    introSpeech: '准备发射！我们来搭一艘酷酷的冲天小火箭，四步就能飞向太空！',
    completeSpeech: '三二一，发射！你的冲天小火箭搭好啦，可以转一圈欣赏四个对称大尾翼！',
    steps: [
      {
        title: '第 1 步 · 组装喷射器与四片尾翼',
        tip: '正中间放橙色圆柱喷口，东南西北四个方向装上红色斜坡尾翼！',
        bricks: [
          { x: 0, y: 0, z: 0, shape: 'cylinder', color: '#F97316', rot: 0 },
          { x: -1, y: 0, z: 0, shape: 'slope', color: '#EF4444', rot: 270 },
          { x: 1, y: 0, z: 0, shape: 'slope', color: '#EF4444', rot: 90 },
          { x: 0, y: 0, z: 1, shape: 'slope', color: '#EF4444', rot: 0 },
          { x: 0, y: 0, z: -1, shape: 'slope', color: '#EF4444', rot: 180 },
        ],
      },
      {
        title: '第 2 步 · 搭高白色火箭主舱身',
        tip: '往上叠两节白色圆柱机身，左右各装一块白色辅助燃料舱。',
        bricks: [
          { x: 0, y: 1, z: 0, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
          { x: -1, y: 1, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: 1, y: 1, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: 0, y: 2, z: 0, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
        ],
      },
      {
        title: '第 3 步 · 装上蓝色舷窗与黄金小尖顶',
        tip: '给左右助推器戴上柠檬黄尖顶，中间装上天空蓝驾驶舱舷窗！',
        bricks: [
          { x: -1, y: 2, z: 0, shape: 'cone', color: '#FACC15', rot: 0 },
          { x: 1, y: 2, z: 0, shape: 'cone', color: '#FACC15', rot: 0 },
          { x: 0, y: 3, z: 0, shape: 'cylinder', color: '#3B82F6', rot: 0 },
        ],
      },
      {
        title: '第 4 步 · 扣上红白整流罩尖顶',
        tip: '最后叠一节白色鼻锥底座，再稳稳扣上活力红尖顶圆锥！',
        bricks: [
          { x: 0, y: 4, z: 0, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
          { x: 0, y: 5, z: 0, shape: 'cone', color: '#EF4444', rot: 0 },
        ],
      },
    ],
  },
  {
    id: 'bp-duck',
    name: '嘎嘎小黄鸭',
    emoji: '🦆',
    difficulty: '进阶',
    stars: 2,
    accent: '#D97706',
    bg: '#FEFCE8',
    desc: '橘色小鸭掌、圆滚滚黄身体、翅膀翘尾巴和可爱橘色扁嘴巴！',
    introSpeech: '嘎嘎嘎！今天我们来拼一只圆滚滚的立体小黄鸭，转一转看它的翅膀和扁嘴巴！',
    completeSpeech: '太可爱啦！嘎嘎小黄鸭搭好啦，快用手指旋转 360 度欣赏一下吧！',
    steps: [
      {
        title: '第 1 步 · 摆好两只橘色小鸭掌',
        tip: '左右对称隔开一格，放两块暖阳橙方块当小黄鸭的脚掌。',
        bricks: [
          { x: -1, y: 0, z: 0, shape: '1x1', color: '#F97316', rot: 0 },
          { x: 1, y: 0, z: 0, shape: '1x1', color: '#F97316', rot: 0 },
        ],
      },
      {
        title: '第 2 步 · 拼出圆滚滚的黄色身体',
        tip: '用三根竖放的柠檬黄 2×1 长砖并排铺出胖嘟嘟的身体，前面再加一小块胸脯！',
        bricks: [
          { x: -1, y: 1, z: -1, shape: '2x1', color: '#FACC15', rot: 90 },
          { x: 0, y: 1, z: -1, shape: '2x1', color: '#FACC15', rot: 90 },
          { x: 1, y: 1, z: -1, shape: '2x1', color: '#FACC15', rot: 90 },
          { x: 0, y: 1, z: 1, shape: '1x1', color: '#FACC15', rot: 0 },
        ],
      },
      {
        title: '第 3 步 · 装上小翅膀和翘尾巴',
        tip: '身体左右两边放斜坡砖当翅膀，背后放一块斜坡砖当翘起的小尾巴！',
        bricks: [
          { x: -1, y: 2, z: 0, shape: 'slope', color: '#FACC15', rot: 270 },
          { x: 1, y: 2, z: 0, shape: 'slope', color: '#FACC15', rot: 90 },
          { x: 0, y: 2, z: -1, shape: 'slope', color: '#FACC15', rot: 180 },
        ],
      },
      {
        title: '第 4 步 · 拼上小鸭头与橘色扁嘴巴',
        tip: '前面叠两块黄色砖做脖子和脑袋，前面装橘色扁嘴，头顶加小呆毛！',
        bricks: [
          { x: 0, y: 2, z: 1, shape: '1x1', color: '#FACC15', rot: 0 },
          { x: 0, y: 3, z: 1, shape: '1x1', color: '#FACC15', rot: 0 },
          { x: 0, y: 3, z: 2, shape: 'slope', color: '#F97316', rot: 0 },
          { x: 0, y: 4, z: 1, shape: 'cone', color: '#F97316', rot: 0 },
        ],
      },
    ],
  },
  {
    id: 'bp-train',
    name: '奇幻小火车',
    emoji: '🚂',
    difficulty: '进阶',
    stars: 2,
    accent: '#248F5F',
    bg: '#ECF9F2',
    desc: '蓝红撞色蒸汽火车头、大烟囱冒白烟，轨道旁还有两棵松树！',
    introSpeech: '呜呜呜！一起来组装奇幻蒸汽小火车，装上车轮、驾驶室和冒白烟的大烟囱！',
    completeSpeech: '呜呜呜，奇幻小火车出发啦！你真是一位超厉害的小小工程师！',
    steps: [
      {
        title: '第 1 步 · 摆好四个酷炫火车轮',
        tip: '沿着一条直线摆上四个酷炫灰圆柱，当小火车稳稳的铁轮子！',
        bricks: [
          { x: -3, y: 0, z: 0, shape: 'cylinder', color: '#334155', rot: 0 },
          { x: -1, y: 0, z: 0, shape: 'cylinder', color: '#334155', rot: 0 },
          { x: 1, y: 0, z: 0, shape: 'cylinder', color: '#334155', rot: 0 },
          { x: 2, y: 0, z: 0, shape: 'cylinder', color: '#334155', rot: 0 },
        ],
      },
      {
        title: '第 2 步 · 铺上蓝红拼接长底盘',
        tip: '在车轮上面连接两根 3×1 长桥梁砖，后半截蓝色、前半截红色！',
        bricks: [
          { x: -3, y: 1, z: 0, shape: '3x1', color: '#3B82F6', rot: 0 },
          { x: 0, y: 1, z: 0, shape: '3x1', color: '#EF4444', rot: 0 },
        ],
      },
      {
        title: '第 3 步 · 建起蓝色驾驶室与黄车顶',
        tip: '后方左右竖两根蓝色柱子留出车窗，盖上柠檬黄车顶和橙色汽笛！',
        bricks: [
          { x: -3, y: 2, z: 0, shape: '1x1', color: '#3B82F6', rot: 0 },
          { x: -1, y: 2, z: 0, shape: '1x1', color: '#3B82F6', rot: 0 },
          { x: -3, y: 3, z: 0, shape: '3x1', color: '#FACC15', rot: 0 },
          { x: -2, y: 4, z: 0, shape: '1x1', color: '#F97316', rot: 0 },
        ],
      },
      {
        title: '第 4 步 · 装上红锅炉与冒烟大烟囱',
        tip: '车头装红色锅炉、黄色车头灯斜坡，再竖起灰色大烟囱和一朵小白烟！',
        bricks: [
          { x: 0, y: 2, z: 0, shape: '2x1', color: '#EF4444', rot: 0 },
          { x: 2, y: 2, z: 0, shape: 'slope', color: '#FACC15', rot: 90 },
          { x: 1, y: 3, z: 0, shape: 'cylinder', color: '#334155', rot: 0 },
          { x: 1, y: 4, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
        ],
      },
      {
        title: '第 5 步 · 种上两棵铁道边小松树',
        tip: '在铁道后侧用橡木圆柱和草坪绿尖顶种两棵可爱的风景小松树！',
        bricks: [
          { x: -2, y: 0, z: -2, shape: 'cylinder', color: '#B46936', rot: 0 },
          { x: -2, y: 1, z: -2, shape: 'cone', color: '#22C55E', rot: 0 },
          { x: 2, y: 0, z: -2, shape: 'cylinder', color: '#B46936', rot: 0 },
          { x: 2, y: 1, z: -2, shape: 'cone', color: '#22C55E', rot: 0 },
        ],
      },
    ],
  },
  {
    id: 'bp-dino',
    name: '长颈小恐龙',
    emoji: '🦕',
    difficulty: '挑战',
    stars: 3,
    accent: '#16A34A',
    bg: '#F0FDF4',
    desc: '四条稳稳小短腿、橙黄背脊刺、高高长脖子和呆萌小恐龙头！',
    introSpeech: '吼呜！一起来拼一只超可爱的翠绿长颈小恐龙，五步学会空间立体搭建！',
    completeSpeech: '太厉害啦！长颈小恐龙活灵活现地站起来啦，快滑动爆炸滑块看看它的骨架吧！',
    steps: [
      {
        title: '第 1 步 · 站稳四条小短腿',
        tip: '四个角对称放上四块草坪绿方块，帮小恐龙站稳稳！',
        bricks: [
          { x: -1, y: 0, z: -1, shape: '1x1', color: '#22C55E', rot: 0 },
          { x: -1, y: 0, z: 1, shape: '1x1', color: '#22C55E', rot: 0 },
          { x: 1, y: 0, z: -1, shape: '1x1', color: '#22C55E', rot: 0 },
          { x: 1, y: 0, z: 1, shape: '1x1', color: '#22C55E', rot: 0 },
        ],
      },
      {
        title: '第 2 步 · 拼上宽宽的翠绿身体',
        tip: '用三根 3×1 绿色长砖并排搭在四条腿上，组成结实的恐龙肚皮！',
        bricks: [
          { x: -1, y: 1, z: -1, shape: '3x1', color: '#22C55E', rot: 0 },
          { x: -1, y: 1, z: 0, shape: '3x1', color: '#22C55E', rot: 0 },
          { x: -1, y: 1, z: 1, shape: '3x1', color: '#22C55E', rot: 0 },
        ],
      },
      {
        title: '第 3 步 · 装上长尾巴和彩色背脊',
        tip: '后面伸出长尾巴，背上点缀柠檬黄和暖阳橙两块帅气背脊刺！',
        bricks: [
          { x: -2, y: 1, z: 0, shape: '1x1', color: '#22C55E', rot: 0 },
          { x: -3, y: 1, z: 0, shape: 'slope', color: '#22C55E', rot: 270 },
          { x: -1, y: 2, z: 0, shape: '1x1', color: '#FACC15', rot: 0 },
          { x: 0, y: 2, z: 0, shape: '1x1', color: '#F97316', rot: 0 },
        ],
      },
      {
        title: '第 4 步 · 竖起高高的长脖子',
        tip: '在身体最前方向上连叠三块绿色方块，做出腕龙标志性的长脖子！',
        bricks: [
          { x: 1, y: 2, z: 0, shape: '1x1', color: '#22C55E', rot: 0 },
          { x: 1, y: 3, z: 0, shape: '1x1', color: '#22C55E', rot: 0 },
          { x: 1, y: 4, z: 0, shape: '1x1', color: '#22C55E', rot: 0 },
        ],
      },
      {
        title: '第 5 步 · 装上呆萌恐龙头与橙色头冠',
        tip: '脖子最前面接上绿色斜坡嘴巴，头顶戴上橘色圆锥小冠子！',
        bricks: [
          { x: 2, y: 4, z: 0, shape: 'slope', color: '#22C55E', rot: 90 },
          { x: 1, y: 5, z: 0, shape: 'cone', color: '#F97316', rot: 0 },
        ],
      },
    ],
  },
  {
    id: 'bp-castle',
    name: '彩虹童话城堡',
    emoji: '🏰',
    difficulty: '挑战',
    stars: 3,
    accent: '#7C4DFF',
    bg: '#F5F1FF',
    desc: '梦幻紫拱门、四座对称彩色观星塔、四色尖塔帽与金色皇冠主塔！',
    introSpeech: '终极建筑挑战来啦！分六步搭出梦幻的彩虹童话城堡，准备好了吗？',
    completeSpeech: '太震撼啦！你亲手建起了一座壮观的彩虹童话城堡，荣获积木建筑大师称号！',
    steps: [
      {
        title: '第 1 步 · 铺设紫色大门与城墙底座',
        tip: '正面正中放梦幻紫拱门，四个角与后墙用奶霜白积木稳稳围合！',
        bricks: [
          { x: -1, y: 0, z: 1, shape: 'arch', color: '#A855F7', rot: 0 },
          { x: -2, y: 0, z: 1, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: 2, y: 0, z: 1, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: -2, y: 0, z: -1, shape: '2x1', color: '#FFFDF7', rot: 0 },
          { x: 1, y: 0, z: -1, shape: '2x1', color: '#FFFDF7', rot: 0 },
        ],
      },
      {
        title: '第 2 步 · 围合左右城墙与正面城楼',
        tip: '补上左右两侧白墙、粉色后窗，再在紫色拱门上架起白色城楼！',
        bricks: [
          { x: 0, y: 0, z: -1, shape: '1x1', color: '#F472B6', rot: 0 },
          { x: -2, y: 0, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: 2, y: 0, z: 0, shape: '1x1', color: '#FFFDF7', rot: 0 },
          { x: -1, y: 1, z: 1, shape: '3x1', color: '#FFFDF7', rot: 0 },
        ],
      },
      {
        title: '第 3 步 · 建起蓝粉四座塔楼一层',
        tip: '城堡四个角立起四根彩色圆柱塔身，前面天空蓝、后面樱花粉！',
        bricks: [
          { x: -2, y: 1, z: 1, shape: 'cylinder', color: '#3B82F6', rot: 0 },
          { x: 2, y: 1, z: 1, shape: 'cylinder', color: '#3B82F6', rot: 0 },
          { x: -2, y: 1, z: -1, shape: 'cylinder', color: '#F472B6', rot: 0 },
          { x: 2, y: 1, z: -1, shape: 'cylinder', color: '#F472B6', rot: 0 },
        ],
      },
      {
        title: '第 4 步 · 加高四座白色观星高塔',
        tip: '继续在四座塔楼上各叠一节奶霜白圆柱，让城堡更加挺拔！',
        bricks: [
          { x: -2, y: 2, z: 1, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
          { x: 2, y: 2, z: 1, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
          { x: -2, y: 2, z: -1, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
          { x: 2, y: 2, z: -1, shape: 'cylinder', color: '#FFFDF7', rot: 0 },
        ],
      },
      {
        title: '第 5 步 · 戴上红橙绿蓝四色彩虹塔帽',
        tip: '给四座高塔分别扣上红、橙、绿、蓝四顶尖顶圆锥小帽！',
        bricks: [
          { x: -2, y: 3, z: 1, shape: 'cone', color: '#EF4444', rot: 0 },
          { x: 2, y: 3, z: 1, shape: 'cone', color: '#F97316', rot: 0 },
          { x: -2, y: 3, z: -1, shape: 'cone', color: '#22C55E', rot: 0 },
          { x: 2, y: 3, z: -1, shape: 'cone', color: '#3B82F6', rot: 0 },
        ],
      },
      {
        title: '第 6 步 · 装上金色中央皇冠尖塔',
        tip: '最后在城门正上方装上闪亮的柠檬黄主塔和金色尖顶皇冠！',
        bricks: [
          { x: 0, y: 2, z: 1, shape: '1x1', color: '#FACC15', rot: 0 },
          { x: 0, y: 3, z: 1, shape: 'cone', color: '#FACC15', rot: 0 },
        ],
      },
    ],
  },
];
