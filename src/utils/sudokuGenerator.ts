// Fast, verified Sudoku generator for 4x4 (2x2), 6x6 (2x3), and 9x9 (3x3) boards
// Uses canonical valid templates + random row/col band permutations + symbol shuffling + unique-solution hole digging.

export type SudokuSize = 4 | 6 | 9;
export type SudokuDifficulty = '启蒙' | '进阶' | '高手' | '大师';

export interface GeneratedSudoku {
  id: string;
  title: string;
  size: SudokuSize;
  boxRows: number;
  boxCols: number;
  difficulty: SudokuDifficulty;
  initial: number[][];
  solution: number[][];
}

const BASE_4: number[][] = [
  [1, 2, 3, 4],
  [3, 4, 1, 2],
  [2, 1, 4, 3],
  [4, 3, 2, 1],
];

const BASE_6: number[][] = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 1, 5, 6, 4],
  [5, 6, 4, 2, 3, 1],
  [3, 1, 2, 6, 4, 5],
  [6, 4, 5, 3, 1, 2],
];

const BASE_9: number[][] = [
  [1, 2, 3, 4, 5, 6, 7, 8, 9],
  [4, 5, 6, 7, 8, 9, 1, 2, 3],
  [7, 8, 9, 1, 2, 3, 4, 5, 6],
  [2, 3, 1, 5, 6, 4, 8, 9, 7],
  [5, 6, 4, 8, 9, 7, 2, 3, 1],
  [8, 9, 7, 2, 3, 1, 5, 6, 4],
  [3, 1, 2, 6, 4, 5, 9, 7, 8],
  [6, 4, 5, 9, 7, 8, 3, 1, 2],
  [9, 7, 8, 3, 1, 2, 6, 4, 5],
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createRandomizedSolution(size: SudokuSize, boxRows: number, boxCols: number): number[][] {
  const base = size === 4 ? BASE_4 : size === 6 ? BASE_6 : BASE_9;

  // 1. Random symbol mapping 1..size
  const symbols = shuffle(Array.from({ length: size }, (_, i) => i + 1));
  let grid = base.map((row) => row.map((v) => symbols[v - 1]));

  // 2. Shuffle row bands and rows within each band
  const bandCountR = size / boxRows;
  const bandOrderR = shuffle(Array.from({ length: bandCountR }, (_, i) => i));
  const rowIndices: number[] = [];
  for (const b of bandOrderR) {
    const inner = shuffle(Array.from({ length: boxRows }, (_, i) => b * boxRows + i));
    rowIndices.push(...inner);
  }
  grid = rowIndices.map((r) => grid[r]);

  // 3. Shuffle col stacks and cols within each stack
  const bandCountC = size / boxCols;
  const bandOrderC = shuffle(Array.from({ length: bandCountC }, (_, i) => i));
  const colIndices: number[] = [];
  for (const b of bandOrderC) {
    const inner = shuffle(Array.from({ length: boxCols }, (_, i) => b * boxCols + i));
    colIndices.push(...inner);
  }
  grid = grid.map((row) => colIndices.map((c) => row[c]));

  return grid;
}

// Fast backtracking solver that stops as soon as >= 2 solutions are found
function countSolutions(
  board: number[][],
  size: number,
  boxRows: number,
  boxCols: number,
  limit = 2
): number {
  // Find empty cell with fewest candidates (MRV heuristic -> blazing fast even on 9x9)
  let bestR = -1;
  let bestC = -1;
  let bestCandidates: number[] | null = null;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c] !== 0) continue;
      const used = new Set<number>();
      for (let i = 0; i < size; i++) {
        if (board[r][i]) used.add(board[r][i]);
        if (board[i][c]) used.add(board[i][c]);
      }
      const br = Math.floor(r / boxRows) * boxRows;
      const bc = Math.floor(c / boxCols) * boxCols;
      for (let rr = br; rr < br + boxRows; rr++) {
        for (let cc = bc; cc < bc + boxCols; cc++) {
          if (board[rr][cc]) used.add(board[rr][cc]);
        }
      }
      const cands: number[] = [];
      for (let v = 1; v <= size; v++) {
        if (!used.has(v)) cands.push(v);
      }
      if (cands.length === 0) return 0;
      if (!bestCandidates || cands.length < bestCandidates.length) {
        bestR = r;
        bestC = c;
        bestCandidates = cands;
        if (cands.length === 1) break;
      }
    }
    if (bestCandidates?.length === 1) break;
  }

  if (bestR === -1) return 1; // Solved!

  let total = 0;
  for (const val of bestCandidates!) {
    board[bestR][bestC] = val;
    total += countSolutions(board, size, boxRows, boxCols, limit - total);
    board[bestR][bestC] = 0;
    if (total >= limit) return total;
  }
  return total;
}

export function generateSudoku(
  size: SudokuSize,
  difficulty: SudokuDifficulty
): GeneratedSudoku {
  const boxRows = size === 4 ? 2 : size === 6 ? 2 : 3;
  const boxCols = size === 4 ? 2 : size === 6 ? 3 : 3;

  const targetHoles =
    size === 4
      ? difficulty === '启蒙'
        ? 5
        : 8
      : size === 6
        ? difficulty === '进阶'
          ? 12
          : 17
        : difficulty === '高手'
          ? 34
          : 44;

  const solution = createRandomizedSolution(size, boxRows, boxCols);
  const puzzle = solution.map((r) => [...r]);

  const coords = shuffle(
    Array.from({ length: size * size }, (_, idx) => [Math.floor(idx / size), idx % size] as [number, number])
  );

  let removed = 0;
  for (const [r, c] of coords) {
    if (removed >= targetHoles) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    // Ensure unique solution
    const testBoard = puzzle.map((row) => [...row]);
    if (countSolutions(testBoard, size, boxRows, boxCols, 2) === 1) {
      removed += 1;
    } else {
      puzzle[r][c] = backup;
    }
  }

  const labelMap: Record<SudokuSize, string> = {
    4: '4×4 萌趣数独',
    6: '6×6 进阶数独',
    9: '9×9 大师数独',
  };

  return {
    id: `gen-${size}-${difficulty}-${Date.now()}`,
    title: `${labelMap[size]} · ${difficulty}`,
    size,
    boxRows,
    boxCols,
    difficulty,
    initial: puzzle,
    solution,
  };
}
