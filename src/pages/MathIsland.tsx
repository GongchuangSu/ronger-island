import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Dices,
  Eraser,
  Lightbulb,
  Pencil,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  BALANCE_PROBLEMS,
  LOGIC_PROBLEMS,
  PATTERN_PROBLEMS,
  SUDOKU_ICONS,
  generateCalcProblem,
  generateRandomBalance,
  generateRandomPattern,
  type BalanceProblem,
  type CalcProblem,
  type CalcTier,
  type PatternProblem,
} from '../data/mathData';
import {
  generateSudoku,
  type GeneratedSudoku,
  type SudokuDifficulty,
  type SudokuSize,
} from '../utils/sudokuGenerator';
import { useApp } from '../store/AppContext';
import { RongrongGuide } from '../components/RongrongGuide';
import { PinyinText } from '../components/PinyinText';
import { FocusCamp } from '../components/FocusCamp';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh } from '../utils/speech';

type MathSubTab = 'sudoku' | 'balance' | 'pattern' | 'logic' | 'calc' | 'focus';

const SUDOKU_PRESETS: { size: SudokuSize; difficulty: SudokuDifficulty; label: string }[] = [
  { size: 4, difficulty: '启蒙', label: '4×4 启蒙' },
  { size: 4, difficulty: '进阶', label: '4×4 进阶' },
  { size: 6, difficulty: '进阶', label: '6×6 进阶' },
  { size: 6, difficulty: '高手', label: '6×6 高手' },
  { size: 9, difficulty: '高手', label: '9×9 挑战' },
  { size: 9, difficulty: '大师', label: '9×9 大师' },
];

function cloneBoard(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function getConflicts(puzzle: GeneratedSudoku, board: number[][]): Set<string> {
  const conflicts = new Set<string>();
  const n = puzzle.size;

  for (let i = 0; i < n; i++) {
    const rowSeen = new Map<number, [number, number][]>();
    const colSeen = new Map<number, [number, number][]>();
    for (let j = 0; j < n; j++) {
      const rv = board[i][j];
      if (rv !== 0) {
        const list = rowSeen.get(rv) || [];
        list.push([i, j]);
        rowSeen.set(rv, list);
      }
      const cv = board[j][i];
      if (cv !== 0) {
        const list = colSeen.get(cv) || [];
        list.push([j, i]);
        colSeen.set(cv, list);
      }
    }
    rowSeen.forEach((coords) => {
      if (coords.length > 1) coords.forEach(([r, c]) => conflicts.add(`${r}-${c}`));
    });
    colSeen.forEach((coords) => {
      if (coords.length > 1) coords.forEach(([r, c]) => conflicts.add(`${r}-${c}`));
    });
  }

  for (let br = 0; br < n; br += puzzle.boxRows) {
    for (let bc = 0; bc < n; bc += puzzle.boxCols) {
      const boxSeen = new Map<number, [number, number][]>();
      for (let r = br; r < br + puzzle.boxRows; r++) {
        for (let c = bc; c < bc + puzzle.boxCols; c++) {
          const val = board[r][c];
          if (val !== 0) {
            const list = boxSeen.get(val) || [];
            list.push([r, c]);
            boxSeen.set(val, list);
          }
        }
      }
      boxSeen.forEach((coords) => {
        if (coords.length > 1) coords.forEach(([r, c]) => conflicts.add(`${r}-${c}`));
      });
    }
  }

  return conflicts;
}

export const MathIsland: React.FC = () => {
  const { state, recordSudokuComplete, recordMathSolved, awardStars } = useApp();
  const [subTab, setSubTab] = useState<MathSubTab>('sudoku');

  // --- INFINITE SUDOKU STATE (4x4 / 6x6 / 9x9 + Pencil Notes) ---
  const [presetIdx, setPresetIdx] = useState(0);
  const [puzzle, setPuzzle] = useState<GeneratedSudoku>(() => generateSudoku(4, '启蒙'));
  const [sudokuSkin, setSudokuSkin] = useState<'emoji' | 'number'>('emoji');
  const [board, setBoard] = useState<number[][]>(() => cloneBoard(puzzle.initial));
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [pencilMode, setPencilMode] = useState(false);
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [hintStepCell, setHintStepCell] = useState<[number, number] | null>(null);
  const [sudokuMsg, setSudokuMsg] = useState(
    '先点一个空白格子，再从下面选图案放进去，每行、每列和每个小房子都不能重复哦！'
  );
  const [sudokuSolved, setSudokuSolved] = useState(false);

  const conflicts = useMemo(() => getConflicts(puzzle, board), [puzzle, board]);
  const effectiveSkin = puzzle.size === 9 ? 'number' : sudokuSkin;
  const highlightedValue =
    selectedCell && board[selectedCell[0]]?.[selectedCell[1]] !== 0
      ? board[selectedCell[0]][selectedCell[1]]
      : null;

  const startSudokuPreset = (idx: number) => {
    playTap();
    const preset = SUDOKU_PRESETS[idx];
    const nextPuzzle = generateSudoku(preset.size, preset.difficulty);
    setPresetIdx(idx);
    setPuzzle(nextPuzzle);
    setBoard(cloneBoard(nextPuzzle.initial));
    setNotes({});
    setSelectedCell(null);
    setHintStepCell(null);
    setSudokuSolved(false);
    setPencilMode(false);
    setSudokuMsg(`新的一局「${nextPuzzle.title}」来啦！点一个空格子开始推理吧。`);
  };

  const resetCurrentSudoku = () => {
    playTap();
    setBoard(cloneBoard(puzzle.initial));
    setNotes({});
    setSelectedCell(null);
    setHintStepCell(null);
    setSudokuSolved(false);
    setSudokuMsg('已清空本局重来，再试一次吧！');
  };

  const handleCellClick = (r: number, c: number) => {
    playTap();
    setSelectedCell([r, c]);
    setHintStepCell(null);
    if (puzzle.initial[r][c] !== 0) {
      const val = board[r][c];
      const label = effectiveSkin === 'emoji' ? SUDOKU_ICONS[val]?.name || val : `数字 ${val}`;
      setSudokuMsg(`已高亮全部「${label}」，看看哪个小房子还缺它！`);
    }
  };

  const handlePlaceValue = (val: number) => {
    if (sudokuSolved) return;
    if (!selectedCell) {
      playTryAgain();
      setSudokuMsg('请先点击棋盘上的一个白色空格子哦！');
      return;
    }
    const [r, c] = selectedCell;
    if (puzzle.initial[r][c] !== 0) {
      playTryAgain();
      setSudokuMsg('这是题目固定的线索格，点白色空格子来填哦！');
      return;
    }

    const cellKey = `${r}-${c}`;

    // Pencil notes mode (candidate drafting for 6x6 / 9x9 higher-tier play)
    if (pencilMode && val !== 0) {
      playTap();
      setNotes((prev) => {
        const curr = prev[cellKey] || [];
        const nextList = curr.includes(val)
          ? curr.filter((x) => x !== val)
          : [...curr, val].sort((a, b) => a - b);
        return { ...prev, [cellKey]: nextList };
      });
      setSudokuMsg('已用铅笔做好候选小记号，关闭铅笔即可正式填入！');
      return;
    }

    const next = cloneBoard(board);
    next[r][c] = val;
    setBoard(next);
    if (val !== 0) {
      setNotes((prev) => {
        const copy = { ...prev };
        delete copy[cellKey];
        return copy;
      });
    }

    if (val === 0) {
      playTap();
      setNotes((prev) => {
        const copy = { ...prev };
        delete copy[cellKey];
        return copy;
      });
      setSudokuMsg('已经擦掉啦，换一个试试吧！');
      return;
    }

    const nextConflicts = getConflicts(puzzle, next);
    if (nextConflicts.has(cellKey)) {
      playTryAgain();
      const label = effectiveSkin === 'emoji' ? SUDOKU_ICONS[val]?.name || val : `数字 ${val}`;
      const msg = `呀，同一行、同一列或小房子里已经有「${label}」啦，换一个试试吧！`;
      setSudokuMsg(msg);
      return;
    }

    playSuccess();

    const allFilled = next.every((row) => row.every((cell) => cell !== 0));
    if (allFilled && nextConflicts.size === 0) {
      setSudokuSolved(true);
      setHintStepCell(null);
      playCelebration();
      const rewardLabel = puzzle.size === 9 ? '9×9 大师数独' : puzzle.title;
      setSudokuMsg(`你一步步排除干扰、坚持思考，成功解开了${rewardLabel}！点“随机换新局”继续挑战吧！`);
      recordSudokuComplete(rewardLabel);
    } else {
      setHintStepCell(null);
      setSudokuMsg('推理得真仔细！你的排除法用得越来越熟练了，继续看下一个空格子吧！');
    }
  };

  const handleSudokuHint = () => {
    if (sudokuSolved) return;
    playTap();
    let target: [number, number] | null = null;
    if (
      selectedCell &&
      puzzle.initial[selectedCell[0]][selectedCell[1]] === 0 &&
      board[selectedCell[0]][selectedCell[1]] !== puzzle.solution[selectedCell[0]][selectedCell[1]]
    ) {
      target = selectedCell;
    } else {
      outer: for (let r = 0; r < puzzle.size; r++) {
        for (let c = 0; c < puzzle.size; c++) {
          if (board[r][c] !== puzzle.solution[r][c]) {
            target = [r, c];
            break outer;
          }
        }
      }
    }
    if (!target) return;

    const [r, c] = target;
    // 2-step Scaffolding: 1st click highlights the cell & gives an elimination guiding question;
    // 2nd click on the same target cell reveals the answer.
    const isSecondStep = hintStepCell && hintStepCell[0] === r && hintStepCell[1] === c;
    if (!isSecondStep) {
      setSelectedCell([r, c]);
      setHintStepCell([r, c]);
      const seen = new Set<number>();
      for (let i = 0; i < puzzle.size; i++) {
        if (board[r][i] !== 0) seen.add(board[r][i]);
        if (board[i][c] !== 0) seen.add(board[i][c]);
      }
      const br = Math.floor(r / puzzle.boxRows) * puzzle.boxRows;
      const bc = Math.floor(c / puzzle.boxCols) * puzzle.boxCols;
      for (let rr = br; rr < br + puzzle.boxRows; rr++) {
        for (let cc = bc; cc < bc + puzzle.boxCols; cc++) {
          if (board[rr][cc] !== 0) seen.add(board[rr][cc]);
        }
      }
      const seenLabels = Array.from(seen)
        .sort((a, b) => a - b)
        .map((v) => (effectiveSkin === 'emoji' ? SUDOKU_ICONS[v]?.name || v : v))
        .join('、');
      const guideMsg = `💡 阶梯提示（第1步）：请看第 ${r + 1} 行第 ${c + 1} 列！它的同行、同列和小房子里已经有「${seenLabels || '一些线索'}」了，排除它们想想还缺谁？再点一次“提示”绒绒就帮你填上！`;
      setSudokuMsg(guideMsg);
      speakZh(`请看看第${r + 1}行第${c + 1}列，把同行同列已经有的排除掉，想想还缺哪一个呀？`);
      return;
    }

    const correctVal = puzzle.solution[r][c];
    const next = cloneBoard(board);
    next[r][c] = correctVal;
    setBoard(next);
    setSelectedCell([r, c]);
    setHintStepCell(null);

    const label = effectiveSkin === 'emoji' ? SUDOKU_ICONS[correctVal]?.name || correctVal : `数字 ${correctVal}`;
    setSudokuMsg(`绒绒帮你填好了第 ${r + 1} 行第 ${c + 1} 列的「${label}」，接下来自己试试看下一个格子吧！`);

    const nextConflicts = getConflicts(puzzle, next);
    if (next.every((row) => row.every((cell) => cell !== 0)) && nextConflicts.size === 0) {
      setSudokuSolved(true);
      playCelebration();
      recordSudokuComplete(puzzle.title);
    }
  };

  // --- BALANCE (等量代换 + 无限随机) ---
  const [balIdx, setBalIdx] = useState(0);
  const [customBal, setCustomBal] = useState<BalanceProblem | null>(null);
  const [balSolved, setBalSolved] = useState(false);
  const [balHintOpen, setBalHintOpen] = useState(false);
  const [balFeedback, setBalFeedback] = useState('');
  const balProblem = customBal || BALANCE_PROBLEMS[balIdx];

  const handleBalancePick = (val: number) => {
    if (balSolved) return;
    if (val === balProblem.answer) {
      playSuccess();
      setBalSolved(true);
      setBalFeedback(balProblem.explanation);
      speakZh(`答对啦！${balProblem.explanation}`);
      recordMathSolved(balProblem.id, 2);
    } else {
      playTryAgain();
      setBalHintOpen(true);
      setBalFeedback(`差一点点哦！小提示：${balProblem.hint}`);
      speakZh(balProblem.hint);
    }
  };

  const goBalance = (nextIdx: number) => {
    playTap();
    setCustomBal(null);
    setBalIdx(nextIdx);
    setBalSolved(false);
    setBalHintOpen(false);
    setBalFeedback('');
    speakZh(BALANCE_PROBLEMS[nextIdx].questionSpeech);
  };

  const nextRandomBalance = () => {
    playTap();
    const p = generateRandomBalance();
    setCustomBal(p);
    setBalSolved(false);
    setBalHintOpen(false);
    setBalFeedback('');
  };

  // --- PATTERN TRAIN (规律小火车 + 无限随机) ---
  const [patIdx, setPatIdx] = useState(0);
  const [customPat, setCustomPat] = useState<PatternProblem | null>(null);
  const [patSolved, setPatSolved] = useState(false);
  const [patHintOpen, setPatHintOpen] = useState(false);
  const [patFeedback, setPatFeedback] = useState('');
  const patProblem = customPat || PATTERN_PROBLEMS[patIdx];

  const handlePatternPick = (opt: string) => {
    if (patSolved) return;
    if (opt === patProblem.answer) {
      playSuccess();
      setPatSolved(true);
      setPatFeedback(patProblem.explanation);
      speakZh(`呜呜呜！小火车出发啦！${patProblem.explanation}`);
      recordMathSolved(patProblem.id, 2);
    } else {
      playTryAgain();
      setPatHintOpen(true);
      setPatFeedback(`不对哦！绒绒提示：${patProblem.hint}`);
      speakZh(patProblem.hint);
    }
  };

  const goPattern = (nextIdx: number) => {
    playTap();
    setCustomPat(null);
    setPatIdx(nextIdx);
    setPatSolved(false);
    setPatHintOpen(false);
    setPatFeedback('');
  };

  const nextRandomPattern = () => {
    playTap();
    setCustomPat(generateRandomPattern());
    setPatSolved(false);
    setPatHintOpen(false);
    setPatFeedback('');
  };

  // --- LOGIC THEATER (排队 / 移多补少 / 间隔 / 鸡兔同笼 / 年龄 / 巧算) ---
  const [logIdx, setLogIdx] = useState(0);
  const [logSolved, setLogSolved] = useState(false);
  const [logHintOpen, setLogHintOpen] = useState(false);
  const [logFeedback, setLogFeedback] = useState('');
  const logProblem = LOGIC_PROBLEMS[logIdx];

  const handleLogicPick = (val: number) => {
    if (logSolved) return;
    if (val === logProblem.answer) {
      playSuccess();
      setLogSolved(true);
      setLogFeedback(logProblem.explanation);
      speakZh(`太聪明啦！${logProblem.explanation}`);
      recordMathSolved(logProblem.id, 3);
    } else {
      playTryAgain();
      setLogHintOpen(true);
      setLogFeedback(`差一点点哦！看看图画提示：${logProblem.hint}`);
      speakZh(logProblem.hint);
    }
  };

  const goLogic = (nextIdx: number) => {
    playTap();
    setLogIdx(nextIdx);
    setLogSolved(false);
    setLogHintOpen(false);
    setLogFeedback('');
    speakZh(LOGIC_PROBLEMS[nextIdx].story);
  };

  // --- CLEVER CALCULATION (⚡ 巧算大闯关 · 无限动态出题) ---
  const [calcTier, setCalcTier] = useState<CalcTier>('basic20');
  const [calcProblem, setCalcProblem] = useState<CalcProblem>(() => generateCalcProblem('basic20'));
  const [calcStreak, setCalcStreak] = useState(0);
  const [calcSolved, setCalcSolved] = useState(false);
  const [calcHintOpen, setCalcHintOpen] = useState(false);
  const [calcFeedback, setCalcFeedback] = useState('');

  const switchCalcTier = (tier: CalcTier) => {
    playTap();
    setCalcTier(tier);
    setCalcProblem(generateCalcProblem(tier));
    setCalcSolved(false);
    setCalcHintOpen(false);
    setCalcFeedback('');
  };

  const handleCalcPick = (val: string) => {
    if (calcSolved) return;
    if (val === calcProblem.answer) {
      playSuccess();
      setCalcSolved(true);
      const nextStreak = calcStreak + 1;
      setCalcStreak(nextStreak);
      setCalcFeedback(calcProblem.explanation);
      if (nextStreak % 3 === 0) {
        awardStars(3, `巧算连对 ${nextStreak} 题！`);
      }
    } else {
      playTryAgain();
      setCalcStreak(0);
      setCalcHintOpen(true);
      setCalcFeedback(`再算一次看看！${calcProblem.hint}`);
    }
  };

  const nextCalc = () => {
    playTap();
    setCalcProblem(generateCalcProblem(calcTier));
    setCalcSolved(false);
    setCalcHintOpen(false);
    setCalcFeedback('');
  };

  const totalOlympiadCount =
    BALANCE_PROBLEMS.length + PATTERN_PROBLEMS.length + LOGIC_PROBLEMS.length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 pb-28">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5 sm:mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1F2D3A]">思维数学岛</h1>
          <p className="mt-1 text-base sm:text-[17px] text-[#526475]">
            4×4 / 6×6 / 9×9 无限数独 + 五大奥数阶梯训练（已通关 {state.completedSudoku} 局数独，攻克{' '}
            {state.solvedMathIds.length}/{totalOlympiadCount} 关）。
          </p>
        </div>

        {/* 6-Mode Switcher (clean 3x2 grid on mobile, single row on lg) */}
        <div className="grid grid-cols-3 sm:inline-flex gap-1 bg-[#EFEAE0] p-1.5 rounded-2xl w-full sm:w-auto">
          {[
            { id: 'sudoku', label: '🧩 无限数独' },
            { id: 'balance', label: '⚖️ 魔法天平' },
            { id: 'pattern', label: '🚂 规律火车' },
            { id: 'logic', label: '🌳 奥数剧场' },
            { id: 'calc', label: '⚡ 巧算闯关' },
            { id: 'focus', label: '🎯 专注力' },
          ].map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playTap();
                  setSubTab(t.id as MathSubTab);
                }}
                className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                  active ? 'bg-[#D95D39] text-white shadow-xs' : 'text-[#4A5B6B] hover:text-[#1F2D3A]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TAB 1: INFINITE 4x4 / 6x6 / 9x9 SUDOKU ================= */}
      {subTab === 'sudoku' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Desktop Left Sidebar */}
          <div className="order-2 lg:order-1 lg:col-span-4 space-y-5">
            <div className="hidden lg:block bg-white rounded-[1.75rem] p-5 border border-[#E6DFD1] shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-lg font-extrabold text-[#1F2D3A]">数独难度阶梯</h2>
                {puzzle.size !== 9 && (
                  <div className="inline-flex bg-[#F3EFE6] p-1 rounded-xl">
                    {[
                      { id: 'emoji', label: '🥕 图案' },
                      { id: 'number', label: '123 数字' },
                    ].map((sk) => (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => {
                          playTap();
                          setSudokuSkin(sk.id as 'emoji' | 'number');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                          sudokuSkin === sk.id ? 'bg-[#1F2D3A] text-white' : 'text-[#526475]'
                        }`}
                      >
                        {sk.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SUDOKU_PRESETS.map((p, idx) => {
                  const active = idx === presetIdx;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => startSudokuPreset(idx)}
                      className={`btn-tactile px-3.5 py-3 rounded-2xl border text-center cursor-pointer font-extrabold text-sm ${
                        active
                          ? 'bg-[#FFF3EC] border-[#D95D39] text-[#B04120]'
                          : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#334656] hover:border-[#D95D39]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => startSudokuPreset(presetIdx)}
                className="btn-tactile mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#248F5F] hover:bg-[#1C754D] text-white font-extrabold text-sm cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>随机生成全新一局（无限题库）</span>
              </button>
            </div>

            <div className="bg-[#FFF4E6] rounded-[1.75rem] p-5 border border-[#F3D7B6]">
              <p className="font-extrabold text-base text-[#1F2D3A]">🐰 绒绒高阶数独秘籍</p>
              <p className="mt-1.5 text-sm text-[#4A5B6B] leading-relaxed">
                1. 点任意已填{effectiveSkin === 'emoji' ? '图案' : '数字'}，棋盘会自动高亮相同项方便排除！
                <br />
                2. 玩 6×6 或 9×9 时可点「✏️ 笔记」在空格里先标出候选数再推理！
              </p>
            </div>
          </div>

          {/* Interactive Sudoku Board (FIRST on mobile!) */}
          <div className="order-1 lg:order-2 lg:col-span-8 bg-white rounded-[2rem] p-4 sm:p-7 border border-[#E6DFD1] shadow-sm flex flex-col items-center">
            {/* Compact Mobile Level & Controls Bar */}
            <div className="lg:hidden w-full mb-3.5 space-y-2.5">
              <div className="no-scrollbar flex gap-2 overflow-x-auto py-1 px-0.5">
                {SUDOKU_PRESETS.map((p, idx) => {
                  const active = idx === presetIdx;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => startSudokuPreset(idx)}
                      className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-extrabold border cursor-pointer ${
                        active
                          ? 'bg-[#D95D39] text-white border-[#D95D39]'
                          : 'bg-[#FFFDF7] text-[#334656] border-[#E6DFD1]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {puzzle.size !== 9 && (
                    <div className="inline-flex bg-[#F3EFE6] p-1 rounded-xl">
                      {[
                        { id: 'emoji', label: '🥕 图案' },
                        { id: 'number', label: '123' },
                      ].map((sk) => (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() => {
                            playTap();
                            setSudokuSkin(sk.id as 'emoji' | 'number');
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                            sudokuSkin === sk.id ? 'bg-[#1F2D3A] text-white' : 'text-[#526475]'
                          }`}
                        >
                          {sk.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => startSudokuPreset(presetIdx)}
                    className="btn-tactile inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#ECF9F2] text-[#1C754D] font-extrabold text-xs border border-[#BFE6D0] cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>换新局</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setPencilMode(!pencilMode);
                    }}
                    className={`btn-tactile inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-bold text-xs border cursor-pointer ${
                      pencilMode
                        ? 'bg-[#2B72B8] text-white border-[#2B72B8]'
                        : 'bg-white text-[#334656] border-[#E6DFD1]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>笔记</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSudokuHint}
                    disabled={sudokuSolved}
                    className="btn-tactile inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-xs border border-[#F5D3A0] cursor-pointer disabled:opacity-50"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>提示</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetCurrentSudoku}
                    className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F3EFE6] text-[#334656] font-bold text-xs cursor-pointer"
                    aria-label="重玩本局"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop Board Top Controls */}
            <div className="hidden lg:flex w-full flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-xl font-extrabold text-[#1F2D3A]">{puzzle.title}</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setPencilMode(!pencilMode);
                  }}
                  className={`btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-bold text-sm border cursor-pointer ${
                    pencilMode
                      ? 'bg-[#2B72B8] text-white border-[#2B72B8]'
                      : 'bg-white text-[#334656] border-[#E6DFD1]'
                  }`}
                >
                  <Pencil className="w-4 h-4" />
                  <span>{pencilMode ? '笔记模式中' : '铅笔笔记'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSudokuHint}
                  disabled={sudokuSolved}
                  className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer disabled:opacity-50"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>绒绒提示</span>
                </button>
                <button
                  type="button"
                  onClick={resetCurrentSudoku}
                  className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F3EFE6] text-[#334656] font-bold text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重玩</span>
                </button>
              </div>
            </div>

            {/* Uniform Nested-Box Sudoku Grid (4x4, 6x6, AND 9x9!) */}
            <div
              className="grid bg-[#23303D] p-[3px] gap-[3px] rounded-2xl shadow-inner select-none overflow-hidden"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size / puzzle.boxCols}, minmax(0, 1fr))`,
                width: '100%',
                maxWidth: puzzle.size === 4 ? '352px' : puzzle.size === 6 ? '410px' : '468px',
              }}
            >
              {Array.from({ length: puzzle.size / puzzle.boxRows }, (_, boxR) =>
                Array.from({ length: puzzle.size / puzzle.boxCols }, (_, boxC) => (
                  <div
                    key={`box-${boxR}-${boxC}`}
                    className="grid bg-[#CBD5E1] gap-[1px]"
                    style={{
                      gridTemplateColumns: `repeat(${puzzle.boxCols}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: puzzle.boxRows }, (_, innerR) =>
                      Array.from({ length: puzzle.boxCols }, (_, innerC) => {
                        const r = boxR * puzzle.boxRows + innerR;
                        const c = boxC * puzzle.boxCols + innerC;
                        const val = board[r][c];
                        const isGiven = puzzle.initial[r][c] !== 0;
                        const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                        const isSameVal =
                          highlightedValue !== null && val === highlightedValue && !isSelected;
                        const isConflict = conflicts.has(`${r}-${c}`);
                        const cellNotes = notes[`${r}-${c}`] || [];

                        return (
                          <button
                            key={`${r}-${c}`}
                            type="button"
                            onClick={() => handleCellClick(r, c)}
                            className={`aspect-square w-full flex items-center justify-center font-extrabold cursor-pointer transition-colors duration-150 p-0.5 ${
                              puzzle.size === 4
                                ? 'text-4xl sm:text-5xl'
                                : puzzle.size === 6
                                  ? 'text-2xl sm:text-3xl'
                                  : 'text-lg sm:text-2xl'
                            } ${
                              isConflict
                                ? 'bg-[#FFE5E5] text-[#C94440] animate-gentle-shake'
                                : isSelected
                                  ? 'bg-[#DDF3E8] text-[#1C754D] ring-3 ring-inset ring-[#248F5F]'
                                  : isSameVal
                                    ? 'bg-[#FFF0D6] text-[#B85408]'
                                    : isGiven
                                      ? 'bg-[#F6F1E7] text-[#1F2D3A]'
                                      : 'bg-white text-[#D95D39] hover:bg-[#FFF8F2]'
                            }`}
                          >
                            {val !== 0 ? (
                              effectiveSkin === 'emoji' ? (
                                SUDOKU_ICONS[val]?.emoji
                              ) : (
                                val
                              )
                            ) : cellNotes.length > 0 ? (
                              <span className="grid grid-cols-3 gap-0 text-[9px] sm:text-[10px] leading-none font-bold text-[#2B72B8] w-full text-center">
                                {cellNotes.slice(0, 9).map((nv) => (
                                  <span key={nv}>
                                    {effectiveSkin === 'emoji' ? SUDOKU_ICONS[nv]?.emoji : nv}
                                  </span>
                                ))}
                              </span>
                            ) : (
                              ''
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Interactive Rongrong Companion Cheer Bar */}
            <div className="mt-4 w-full max-w-md">
              <RongrongGuide
                mood={sudokuSolved ? 'cheer' : conflicts.size > 0 ? 'encourage' : 'idle'}
                message={sudokuMsg}
              />
            </div>

            {/* Tactile Picker Pad (adapts cleanly to 4, 6, or 9 symbols!) */}
            {!sudokuSolved ? (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 max-w-md">
                {Array.from({ length: puzzle.size }, (_, idx) => idx + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handlePlaceValue(num)}
                    className={`btn-tactile rounded-2xl bg-[#FFFDF7] hover:bg-[#ECF9F2] border-2 flex items-center justify-center cursor-pointer shadow-xs ${
                      pencilMode ? 'border-[#93C5FD]' : 'border-[#E6DFD1] hover:border-[#248F5F]'
                    } ${
                      puzzle.size === 9
                        ? 'w-11 h-12 sm:w-12 sm:h-13 text-xl font-extrabold'
                        : 'w-14 h-14 sm:w-15 sm:h-15'
                    }`}
                  >
                    <span
                      className={
                        effectiveSkin === 'emoji'
                          ? 'text-3xl leading-none'
                          : 'text-xl sm:text-2xl font-extrabold text-[#1F2D3A]'
                      }
                    >
                      {effectiveSkin === 'emoji' ? SUDOKU_ICONS[num]?.emoji : num}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handlePlaceValue(0)}
                  className={`btn-tactile rounded-2xl bg-[#F3EFE6] hover:bg-[#E6DFD1] text-[#526475] flex items-center justify-center cursor-pointer ${
                    puzzle.size === 9 ? 'w-11 h-12 sm:w-12 sm:h-13' : 'w-14 h-14 sm:w-15 sm:h-15'
                  }`}
                  title="擦除格子"
                  aria-label="擦除格子"
                >
                  <Eraser className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap justify-center gap-3 animate-pop-in">
                <button
                  type="button"
                  onClick={() => startSudokuPreset(presetIdx)}
                  className="btn-tactile inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-base cursor-pointer"
                >
                  <Dices className="w-5 h-5" />
                  <span>再来一局全新的</span>
                </button>
                {presetIdx + 1 < SUDOKU_PRESETS.length && (
                  <button
                    type="button"
                    onClick={() => startSudokuPreset(presetIdx + 1)}
                    className="btn-tactile inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#FFF4E4] text-[#B85408] border border-[#F5D3A0] font-extrabold text-base cursor-pointer"
                  >
                    <span>升级挑战 {SUDOKU_PRESETS[presetIdx + 1].label}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: MAGIC BALANCE (12 关 + 无限随机) ================= */}
      {subTab === 'balance' && (
        <div className="max-w-3xl mx-auto bg-white rounded-[2rem] p-5 sm:p-9 border border-[#E6DFD1] shadow-sm animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <p className="text-sm font-extrabold text-[#D95D39] tabular-nums">
                {customBal
                  ? '无限随机等量代换'
                  : `等量代换奥数 · ${balIdx + 1} / ${BALANCE_PROBLEMS.length}`}
              </p>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A] mt-0.5">{balProblem.level}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={nextRandomBalance}
                className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#ECF9F2] text-[#1C754D] font-bold text-sm border border-[#BFE6D0] cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>随机出题</span>
              </button>
              <button
                type="button"
                onClick={() => speakZh(balProblem.questionSpeech)}
                className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>听题</span>
              </button>
            </div>
          </div>

          <div className="space-y-3 bg-[#FFF8F2] p-4 sm:p-6 rounded-3xl border border-[#F5D8C4]">
            {balProblem.clues.map((clue, i) => (
              <div
                key={i}
                className="flex items-center justify-center gap-4 bg-white rounded-2xl py-3.5 px-4 border border-[#EFEAE0] text-2xl sm:text-4xl font-extrabold text-[#1F2D3A]"
              >
                <span>{clue.left}</span>
                <span className="text-[#D95D39] text-2xl">=</span>
                <span>{clue.right}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm font-bold text-[#526475]">开动小脑筋算一算：</p>
            <div className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#1F2D3A]">
              {balProblem.question}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 max-w-lg mx-auto">
            {balProblem.options.map((opt) => {
              const isCorrectSolved = balSolved && opt.value === balProblem.answer;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleBalancePick(opt.value)}
                  className={`btn-tactile py-5 rounded-3xl border-2 text-xl sm:text-2xl font-extrabold cursor-pointer ${
                    isCorrectSolved
                      ? 'bg-[#ECF9F2] border-[#248F5F] text-[#1C754D]'
                      : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#1F2D3A] hover:border-[#D95D39]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            {!balSolved && !balHintOpen && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setBalHintOpen(true);
                  speakZh(balProblem.hint);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B85408] hover:underline cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                <span>想不出来？听听绒绒的思路小提示</span>
              </button>
            )}

            {balHintOpen && !balSolved && (
              <p className="text-center text-[17px] font-bold text-[#B85408] bg-[#FFF4E4] px-5 py-3 rounded-2xl">
                💡 <PinyinText text={balProblem.hint} />
              </p>
            )}

            {balFeedback && balSolved && (
              <div className="w-full text-center space-y-4 animate-pop-in">
                <p className="text-[17px] font-extrabold text-[#1C754D] bg-[#ECF9F2] px-5 py-3.5 rounded-2xl">
                  🎉 <PinyinText text={balFeedback} />
                </p>
                <button
                  type="button"
                  onClick={() =>
                    customBal
                      ? nextRandomBalance()
                      : goBalance((balIdx + 1) % BALANCE_PROBLEMS.length)
                  }
                  className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>{customBal ? '再来一道随机题' : '下一关天平挑战'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-7 pt-5 border-t border-[#EFEAE0] flex flex-wrap justify-center gap-2">
            {BALANCE_PROBLEMS.map((p, i) => {
              const done = state.solvedMathIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goBalance(i)}
                  className={`w-9 h-9 rounded-full text-sm font-extrabold cursor-pointer transition-colors ${
                    !customBal && i === balIdx
                      ? 'bg-[#D95D39] text-white'
                      : done
                        ? 'bg-[#ECF9F2] text-[#1C754D] border border-[#BFE6D0]'
                        : 'bg-[#F3EFE6] text-[#526475]'
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 3: PATTERN TRAIN (14 关 + 无限随机) ================= */}
      {subTab === 'pattern' && (
        <div className="max-w-4xl mx-auto bg-white rounded-[2rem] p-5 sm:p-9 border border-[#E6DFD1] shadow-sm animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <p className="text-sm font-extrabold text-[#2B72B8] tabular-nums">
                {customPat
                  ? '无限随机数列'
                  : `找规律奥数 · ${patIdx + 1} / ${PATTERN_PROBLEMS.length}`}
              </p>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A] mt-0.5">{patProblem.level}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={nextRandomPattern}
                className="btn-tactile inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#ECF9F2] text-[#1C754D] font-bold text-sm border border-[#BFE6D0] cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>随机出题</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setPatHintOpen(true);
                  speakZh(patProblem.hint);
                }}
                className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                <span>小提示</span>
              </button>
            </div>
          </div>

          <div className="bg-[#EBF6FF] rounded-3xl p-3.5 sm:p-7 border border-[#C3E0FA]">
            <div className="flex items-center justify-center gap-1 sm:gap-3 flex-wrap sm:flex-nowrap mx-auto">
              <div className="text-3xl sm:text-5xl mr-0.5 sm:mr-1" aria-hidden="true">
                🚂
              </div>
              {patProblem.sequence.map((item, idx) => {
                const isMissing = item === null;
                return (
                  <React.Fragment key={idx}>
                    <div
                      className={`w-11 h-11 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl flex items-center justify-center border-2 font-extrabold shadow-xs ${
                        isMissing
                          ? patSolved
                            ? 'bg-[#ECF9F2] border-[#248F5F] text-[#1C754D] animate-pop-in'
                            : 'bg-[#FFF4E4] border-dashed border-[#D95D39] text-[#D95D39]'
                          : 'bg-white border-[#C3E0FA] text-[#1F2D3A]'
                      } ${patProblem.kind === 'emoji' ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-3xl tabular-nums'}`}
                    >
                      {isMissing ? (patSolved ? patProblem.answer : '?') : item}
                    </div>
                    {idx < patProblem.sequence.length - 1 && (
                      <span className="text-[#7FA9D6] font-extrabold text-xs sm:text-base">-</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-center text-[17px] font-bold text-[#334656]">
            选出正确的车厢，让规律小火车开动吧！
          </p>

          <div className="mt-4 grid grid-cols-3 gap-4 max-w-md mx-auto">
            {patProblem.options.map((opt) => {
              const isCorrectSolved = patSolved && opt === patProblem.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handlePatternPick(opt)}
                  className={`btn-tactile py-5 rounded-3xl border-2 font-extrabold cursor-pointer ${
                    patProblem.kind === 'emoji' ? 'text-4xl' : 'text-3xl tabular-nums'
                  } ${
                    isCorrectSolved
                      ? 'bg-[#ECF9F2] border-[#248F5F] text-[#1C754D]'
                      : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#1F2D3A] hover:border-[#2B72B8]'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            {patHintOpen && !patSolved && (
              <p className="text-center text-[17px] font-bold text-[#B85408] bg-[#FFF4E4] px-5 py-3 rounded-2xl">
                💡 <PinyinText text={patProblem.hint} />
              </p>
            )}

            {patFeedback && patSolved && (
              <div className="w-full text-center space-y-4 animate-pop-in">
                <p className="text-[17px] font-extrabold text-[#1C754D] bg-[#ECF9F2] px-5 py-3.5 rounded-2xl">
                  🚂 <PinyinText text={patFeedback} />
                </p>
                <button
                  type="button"
                  onClick={() =>
                    customPat
                      ? nextRandomPattern()
                      : goPattern((patIdx + 1) % PATTERN_PROBLEMS.length)
                  }
                  className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>{customPat ? '再来一道随机数列' : '开往下一站'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-7 pt-5 border-t border-[#EFEAE0] flex flex-wrap justify-center gap-2">
            {PATTERN_PROBLEMS.map((p, i) => {
              const done = state.solvedMathIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goPattern(i)}
                  className={`w-9 h-9 rounded-full text-sm font-extrabold cursor-pointer transition-colors ${
                    !customPat && i === patIdx
                      ? 'bg-[#2B72B8] text-white'
                      : done
                        ? 'bg-[#ECF9F2] text-[#1C754D] border border-[#BFE6D0]'
                        : 'bg-[#F3EFE6] text-[#526475]'
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 4: LOGIC THEATER (12 关经典奥数名题) ================= */}
      {subTab === 'logic' && (
        <div className="max-w-3xl mx-auto bg-white rounded-[2rem] p-5 sm:p-9 border border-[#E6DFD1] shadow-sm animate-pop-in">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-sm font-extrabold text-[#248F5F] tabular-nums">
                {logProblem.tag} · {logIdx + 1} / {LOGIC_PROBLEMS.length}
              </p>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A] mt-0.5">{logProblem.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => speakZh(logProblem.story)}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#ECF9F2] text-[#1C754D] font-bold text-sm border border-[#BFE6D0] cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>读题目</span>
            </button>
          </div>

          <p className="text-xl font-bold text-[#1F2D3A]">
            <PinyinText text={logProblem.story} />
          </p>

          <div className="mt-5 bg-[#FFF9EB] rounded-3xl p-4 sm:p-6 border border-[#F3D7B6] text-center space-y-2.5">
            {logProblem.visualLines.map((line, i) => (
              <div key={i} className="text-xl sm:text-3xl font-bold text-[#1F2D3A] tracking-wide">
                {line}
              </div>
            ))}
          </div>

          <div
            className={`mt-6 grid gap-3.5 max-w-lg mx-auto ${
              logProblem.options.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
            }`}
          >
            {logProblem.options.map((opt) => {
              const isCorrectSolved = logSolved && opt.value === logProblem.answer;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleLogicPick(opt.value)}
                  className={`btn-tactile py-5 rounded-3xl border-2 text-lg sm:text-xl font-extrabold cursor-pointer ${
                    isCorrectSolved
                      ? 'bg-[#ECF9F2] border-[#248F5F] text-[#1C754D]'
                      : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#1F2D3A] hover:border-[#248F5F]'
                  }`}
                >
                  <PinyinText text={opt.label} />
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            {!logSolved && !logHintOpen && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setLogHintOpen(true);
                  speakZh(logProblem.hint);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B85408] hover:underline cursor-pointer"
              >
                <Brain className="w-4 h-4" />
                <span>点我看绒绒的画图小提示</span>
              </button>
            )}

            {logHintOpen && !logSolved && (
              <p className="text-center text-[17px] font-bold text-[#B85408] bg-[#FFF4E4] px-5 py-3 rounded-2xl">
                💡 <PinyinText text={logProblem.hint} />
              </p>
            )}

            {logFeedback && logSolved && (
              <div className="w-full text-center space-y-4 animate-pop-in">
                <p className="text-[17px] font-extrabold text-[#1C754D] bg-[#ECF9F2] px-5 py-3.5 rounded-2xl">
                  <Sparkles className="w-5 h-5 inline mr-1.5 -mt-0.5" />
                  <PinyinText text={logFeedback} />
                </p>
                <button
                  type="button"
                  onClick={() => goLogic((logIdx + 1) % LOGIC_PROBLEMS.length)}
                  className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>{logIdx + 1 < LOGIC_PROBLEMS.length ? '挑战下一道奥数题' : '回到第 1 题'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-7 pt-5 border-t border-[#EFEAE0] flex flex-wrap justify-center gap-2">
            {LOGIC_PROBLEMS.map((p, i) => {
              const done = state.solvedMathIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goLogic(i)}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full text-sm font-extrabold cursor-pointer transition-colors ${
                    i === logIdx
                      ? 'bg-[#248F5F] text-white'
                      : done
                        ? 'bg-[#ECF9F2] text-[#1C754D] border border-[#BFE6D0]'
                        : 'bg-[#F3EFE6] text-[#526475]'
                  }`}
                >
                  {done && i !== logIdx ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 5: INFINITE CLEVER CALCULATION (⚡ 巧算大闯关) ================= */}
      {subTab === 'calc' && (
        <div className="max-w-2xl mx-auto bg-white rounded-[2rem] p-5 sm:p-9 border border-[#E6DFD1] shadow-sm text-center animate-pop-in">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="inline-flex bg-[#F3EFE6] p-1 rounded-2xl">
              {[
                { id: 'basic20', label: '20以内进退位' },
                { id: 'make10', label: '凑十巧算' },
                { id: 'fillSign', label: '填 + / - 符号' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchCalcTier(t.id as CalcTier)}
                  className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer ${
                    calcTier === t.id ? 'bg-[#E06D14] text-white' : 'text-[#526475]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#248F5F] tabular-nums">
              <Zap className="w-4 h-4 fill-current" />
              连对 {calcStreak} 题
            </span>
          </div>

          <div className="py-7 px-4 rounded-3xl bg-[#FFF8F2] border border-[#F5D8C4]">
            <p className="text-4xl sm:text-5xl font-extrabold text-[#1F2D3A] tabular-nums tracking-wide">
              {calcProblem.expression}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3.5 max-w-md mx-auto">
            {calcProblem.options.map((opt) => {
              const isCorrectSolved = calcSolved && opt.value === calcProblem.answer;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleCalcPick(opt.value)}
                  className={`btn-tactile py-5 rounded-3xl border-2 text-2xl font-extrabold cursor-pointer tabular-nums ${
                    isCorrectSolved
                      ? 'bg-[#ECF9F2] border-[#248F5F] text-[#1C754D]'
                      : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#1F2D3A] hover:border-[#E06D14]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            {!calcSolved && !calcHintOpen && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setCalcHintOpen(true);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#B85408] hover:underline cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                <span>看巧算小妙招</span>
              </button>
            )}

            {calcHintOpen && !calcSolved && (
              <p className="text-center text-[17px] font-bold text-[#B85408] bg-[#FFF4E4] px-5 py-3 rounded-2xl">
                💡 <PinyinText text={calcProblem.hint} />
              </p>
            )}

            {calcSolved && (
              <div className="w-full space-y-4 animate-pop-in">
                <p className="text-[17px] font-extrabold text-[#1C754D] bg-[#ECF9F2] px-5 py-3.5 rounded-2xl">
                  ⚡ <PinyinText text={calcFeedback} />
                </p>
                <button
                  type="button"
                  onClick={nextCalc}
                  className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>下一题（无限挑战）</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 6: FOCUS & WORKING MEMORY CAMP ================= */}
      {subTab === 'focus' && <FocusCamp />}
    </div>
  );
};
