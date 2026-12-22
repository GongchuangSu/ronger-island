import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Eraser,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  BALANCE_PROBLEMS,
  LOGIC_PROBLEMS,
  PATTERN_PROBLEMS,
  SUDOKU_ICONS,
  SUDOKU_PUZZLES,
  type SudokuPuzzle,
} from '../data/mathData';
import { useApp } from '../store/AppContext';
import { RongrongGuide } from '../components/RongrongGuide';
import { PinyinText } from '../components/PinyinText';
import { playCelebration, playSuccess, playTap, playTryAgain } from '../utils/sound';
import { speakZh } from '../utils/speech';

type MathSubTab = 'sudoku' | 'balance' | 'pattern' | 'logic';

function cloneBoard(grid: number[][]): number[][] {
  return grid.map((row) => [...row]);
}

function getConflicts(puzzle: SudokuPuzzle, board: number[][]): Set<string> {
  const conflicts = new Set<string>();
  const n = puzzle.size;

  // Row & column checks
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

  // Box checks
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
  const { state, recordSudokuComplete, recordMathSolved } = useApp();
  const [subTab, setSubTab] = useState<MathSubTab>('sudoku');

  // --- SUDOKU STATE ---
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = SUDOKU_PUZZLES[puzzleIdx];
  const [sudokuSkin, setSudokuSkin] = useState<'emoji' | 'number'>('emoji');
  const [board, setBoard] = useState<number[][]>(() => cloneBoard(SUDOKU_PUZZLES[0].initial));
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [sudokuMsg, setSudokuMsg] = useState('先点一个空白格子，再从下面选图案放进去，每行、每列和每个小房子都不能重复哦！');
  const [sudokuSolved, setSudokuSolved] = useState(false);

  const conflicts = useMemo(() => getConflicts(puzzle, board), [puzzle, board]);

  const loadPuzzle = (idx: number) => {
    playTap();
    const target = SUDOKU_PUZZLES[idx];
    setPuzzleIdx(idx);
    setBoard(cloneBoard(target.initial));
    setSelectedCell(null);
    setSudokuSolved(false);
    setSudokuMsg(`挑战${target.title}！点一个空格子开始吧。`);
    if (target.size === 6 && sudokuSkin === 'emoji') {
      // Both emoji and number work for 6x6 too! Keep user preference
    }
  };

  const handleCellClick = (r: number, c: number) => {
    if (sudokuSolved) return;
    if (puzzle.initial[r][c] !== 0) {
      playTap();
      setSudokuMsg('这是题目送给你的固定线索，点白色空格子来填哦！');
      return;
    }
    playTap();
    setSelectedCell([r, c]);
  };

  const handlePlaceValue = (val: number) => {
    if (sudokuSolved) return;
    if (!selectedCell) {
      playTryAgain();
      setSudokuMsg('请先点击棋盘上的一个白色空格子哦！');
      return;
    }
    const [r, c] = selectedCell;
    const next = cloneBoard(board);
    next[r][c] = val;
    setBoard(next);

    const nextConflicts = getConflicts(puzzle, next);
    if (val === 0) {
      playTap();
      setSudokuMsg('已经擦掉啦，换一个试试吧！');
      return;
    }

    if (nextConflicts.has(`${r}-${c}`)) {
      playTryAgain();
      const label = sudokuSkin === 'emoji' ? SUDOKU_ICONS[val].name : `数字 ${val}`;
      const msg = `呀，同一行、同一列或小房子里已经有「${label}」啦，换一个试试吧！`;
      setSudokuMsg(msg);
      speakZh(msg);
      return;
    }

    playSuccess();

    // Check if complete with zero conflicts
    const allFilled = next.every((row) => row.every((cell) => cell !== 0));
    if (allFilled && nextConflicts.size === 0) {
      setSudokuSolved(true);
      playCelebration();
      const doneMsg = `太厉害啦！你成功解开了${puzzle.title}，绒绒送你 5 颗小星星！`;
      setSudokuMsg(doneMsg);
      speakZh(doneMsg);
      recordSudokuComplete(puzzle.title);
    } else {
      setSudokuMsg('放得真准！继续找下一个空格子吧！');
    }
  };

  const handleSudokuHint = () => {
    if (sudokuSolved) return;
    playTap();
    // Prefer selected empty/wrong cell, otherwise find first empty or wrong cell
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
    const correctVal = puzzle.solution[r][c];
    const next = cloneBoard(board);
    next[r][c] = correctVal;
    setBoard(next);
    setSelectedCell([r, c]);

    const label = sudokuSkin === 'emoji' ? SUDOKU_ICONS[correctVal].name : `数字 ${correctVal}`;
    const msg = `绒绒悄悄帮你填好了第 ${r + 1} 行第 ${c + 1} 列的「${label}」！`;
    setSudokuMsg(msg);
    speakZh(msg);

    const nextConflicts = getConflicts(puzzle, next);
    if (next.every((row) => row.every((cell) => cell !== 0)) && nextConflicts.size === 0) {
      setSudokuSolved(true);
      playCelebration();
      recordSudokuComplete(puzzle.title);
    }
  };

  // --- BALANCE (等量代换) STATE ---
  const [balIdx, setBalIdx] = useState(0);
  const [balSolved, setBalSolved] = useState(false);
  const [balHintOpen, setBalHintOpen] = useState(false);
  const [balFeedback, setBalFeedback] = useState('');
  const balProblem = BALANCE_PROBLEMS[balIdx];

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
      speakZh(`再想一想哦，${balProblem.hint}`);
    }
  };

  const goBalance = (nextIdx: number) => {
    playTap();
    setBalIdx(nextIdx);
    setBalSolved(false);
    setBalHintOpen(false);
    setBalFeedback('');
    speakZh(BALANCE_PROBLEMS[nextIdx].questionSpeech);
  };

  // --- PATTERN TRAIN (规律小火车) STATE ---
  const [patIdx, setPatIdx] = useState(0);
  const [patSolved, setPatSolved] = useState(false);
  const [patHintOpen, setPatHintOpen] = useState(false);
  const [patFeedback, setPatFeedback] = useState('');
  const patProblem = PATTERN_PROBLEMS[patIdx];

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
      speakZh(`再仔细看看规律哦，${patProblem.hint}`);
    }
  };

  const goPattern = (nextIdx: number) => {
    playTap();
    setPatIdx(nextIdx);
    setPatSolved(false);
    setPatHintOpen(false);
    setPatFeedback('');
  };

  // --- LOGIC THEATER (排队/移多补少/间隔思维) STATE ---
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
      speakZh(`再数一数图画吧，${logProblem.hint}`);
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

  const totalOlympiadCount =
    BALANCE_PROBLEMS.length + PATTERN_PROBLEMS.length + LOGIC_PROBLEMS.length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#1F2D3A]">思维数学岛</h1>
          <p className="mt-1 text-[17px] text-[#526475]">
            萌趣数独与一年级奥数思维启蒙（已通关 {state.completedSudoku} 局数独，攻克{' '}
            {state.solvedMathIds.length}/{totalOlympiadCount} 道思维题）。
          </p>
        </div>

        {/* Connected Mode Switcher (2x2 full-visibility grid on mobile, single row on sm+) */}
        <div className="grid grid-cols-2 sm:inline-flex gap-1 bg-[#EFEAE0] p-1.5 rounded-2xl w-full sm:w-auto">
          {[
            { id: 'sudoku', label: '🧩 萌趣数独' },
            { id: 'balance', label: '⚖️ 魔法天平' },
            { id: 'pattern', label: '🚂 规律火车' },
            { id: 'logic', label: '🌳 思维剧场' },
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
                className={`px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl text-sm font-extrabold whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                  active ? 'bg-[#D95D39] text-white shadow-xs' : 'text-[#4A5B6B] hover:text-[#1F2D3A]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TAB 1: KIDS SUDOKU ================= */}
      {subTab === 'sudoku' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Desktop Left Sidebar (on mobile, moves below board so Sudoku opens immediately above the fold!) */}
          <div className="order-2 lg:order-1 lg:col-span-4 space-y-5">
            <div className="hidden lg:block bg-white rounded-[1.75rem] p-5 border border-[#E6DFD1] shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-lg font-extrabold text-[#1F2D3A]">选择数独关卡</h2>
                {/* Skin Toggle: Emoji vs Numbers */}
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
              </div>

              <div className="space-y-2">
                {SUDOKU_PUZZLES.map((p, idx) => {
                  const active = idx === puzzleIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => loadPuzzle(idx)}
                      className={`btn-tactile w-full px-4 py-3 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#FFF3EC] border-[#D95D39] text-[#1F2D3A]'
                          : 'bg-[#FFFDF7] border-[#E6DFD1] text-[#334656] hover:border-[#D95D39]'
                      }`}
                    >
                      <span className="font-extrabold text-sm">{p.title}</span>
                      <span className="text-xs font-bold text-[#B85408]">{p.difficulty}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#FFF4E6] rounded-[1.75rem] p-5 border border-[#F3D7B6]">
              <p className="font-extrabold text-base text-[#1F2D3A]">🐰 绒绒教你玩数独</p>
              <p className="mt-1.5 text-sm text-[#4A5B6B] leading-relaxed">
                每一横排、每一竖排，还有粗线框起来的每个小房子里，每种{sudokuSkin === 'emoji' ? '图案' : '数字'}都只能出现一次哦！
              </p>
            </div>
          </div>

          {/* Interactive Sudoku Board (FIRST on mobile!) */}
          <div className="order-1 lg:order-2 lg:col-span-8 bg-white rounded-[2rem] p-4 sm:p-8 border border-[#E6DFD1] shadow-sm flex flex-col items-center">
            {/* Compact Mobile Level & Skin Bar right above the board */}
            <div className="lg:hidden w-full mb-4 space-y-2.5">
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {SUDOKU_PUZZLES.map((p, idx) => {
                  const active = idx === puzzleIdx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => loadPuzzle(idx)}
                      className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-extrabold border cursor-pointer ${
                        active
                          ? 'bg-[#D95D39] text-white border-[#D95D39]'
                          : 'bg-[#FFFDF7] text-[#334656] border-[#E6DFD1]'
                      }`}
                    >
                      {p.title}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2">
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                        sudokuSkin === sk.id ? 'bg-[#1F2D3A] text-white' : 'text-[#526475]'
                      }`}
                    >
                      {sk.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSudokuHint}
                    disabled={sudokuSolved}
                    className="btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-xs border border-[#F5D3A0] cursor-pointer disabled:opacity-50"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>提示</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPuzzle(puzzleIdx)}
                    className="btn-tactile inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#F3EFE6] text-[#334656] font-bold text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重玩</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="hidden lg:flex w-full flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-xl font-extrabold text-[#1F2D3A]">{puzzle.title}</h2>
              <div className="flex items-center gap-2">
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
                  onClick={() => loadPuzzle(puzzleIdx)}
                  className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F3EFE6] text-[#334656] font-bold text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重玩</span>
                </button>
              </div>
            </div>

            {/* Uniform Nested-Box Sudoku Grid (exact 3px box borders & 1px inner lines, identical cell sizes) */}
            <div
              className="grid bg-[#23303D] p-[3px] gap-[3px] rounded-2xl shadow-inner select-none overflow-hidden"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size / puzzle.boxCols}, minmax(0, 1fr))`,
                width: '100%',
                maxWidth: puzzle.size === 4 ? '352px' : '420px',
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
                        const isConflict = conflicts.has(`${r}-${c}`);

                        return (
                          <button
                            key={`${r}-${c}`}
                            type="button"
                            onClick={() => handleCellClick(r, c)}
                            className={`aspect-square w-full flex items-center justify-center font-extrabold cursor-pointer transition-colors duration-150 ${
                              puzzle.size === 4 ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
                            } ${
                              isConflict
                                ? 'bg-[#FFE5E5] text-[#C94440] animate-gentle-shake'
                                : isSelected
                                  ? 'bg-[#DDF3E8] text-[#1C754D] ring-3 ring-inset ring-[#248F5F]'
                                  : isGiven
                                    ? 'bg-[#F6F1E7] text-[#1F2D3A]'
                                    : 'bg-white text-[#D95D39] hover:bg-[#FFF8F2]'
                            }`}
                          >
                            {val === 0
                              ? ''
                              : sudokuSkin === 'emoji'
                                ? SUDOKU_ICONS[val].emoji
                                : val}
                          </button>
                        );
                      })
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Interactive Rongrong Companion Cheer Bar */}
            <div className="mt-5 w-full max-w-md">
              <RongrongGuide
                mood={sudokuSolved ? 'cheer' : conflicts.size > 0 ? 'encourage' : 'idle'}
                message={sudokuMsg}
              />
            </div>

            {/* Tactile Picker Pad */}
            {!sudokuSolved ? (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {Array.from({ length: puzzle.size }, (_, idx) => idx + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handlePlaceValue(num)}
                    className="btn-tactile w-15 h-15 sm:w-16 sm:h-16 rounded-2xl bg-[#FFFDF7] hover:bg-[#ECF9F2] border-2 border-[#E6DFD1] hover:border-[#248F5F] flex flex-col items-center justify-center cursor-pointer shadow-xs"
                  >
                    <span className={sudokuSkin === 'emoji' ? 'text-3xl leading-none' : 'text-2xl font-extrabold text-[#1F2D3A]'}>
                      {sudokuSkin === 'emoji' ? SUDOKU_ICONS[num].emoji : num}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handlePlaceValue(0)}
                  className="btn-tactile w-15 h-15 sm:w-16 sm:h-16 rounded-2xl bg-[#F3EFE6] hover:bg-[#E6DFD1] text-[#526475] flex flex-col items-center justify-center cursor-pointer"
                  title="擦除格子"
                  aria-label="擦除格子"
                >
                  <Eraser className="w-6 h-6" />
                </button>
              </div>
            ) : (
              <div className="mt-5 flex gap-3 animate-pop-in">
                {puzzleIdx + 1 < SUDOKU_PUZZLES.length && (
                  <button
                    type="button"
                    onClick={() => loadPuzzle(puzzleIdx + 1)}
                    className="btn-tactile inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                  >
                    <span>挑战下一关数独</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: MAGIC BALANCE (等量代换) ================= */}
      {subTab === 'balance' && (
        <div className="max-w-3xl mx-auto bg-white rounded-[2rem] p-6 sm:p-9 border border-[#E6DFD1] shadow-sm animate-pop-in">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <p className="text-sm font-extrabold text-[#D95D39] tabular-nums">
                等量代换奥数 · {balIdx + 1} / {BALANCE_PROBLEMS.length}
              </p>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A] mt-0.5">{balProblem.level}</h2>
            </div>
            <button
              type="button"
              onClick={() => speakZh(balProblem.questionSpeech)}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>听题</span>
            </button>
          </div>

          {/* Visual Balance Clues */}
          <div className="space-y-3 bg-[#FFF8F2] p-5 sm:p-6 rounded-3xl border border-[#F5D8C4]">
            {balProblem.clues.map((clue, i) => (
              <div
                key={i}
                className="flex items-center justify-center gap-4 bg-white rounded-2xl py-4 px-5 border border-[#EFEAE0] text-3xl sm:text-4xl font-extrabold text-[#1F2D3A]"
              >
                <span>{clue.left}</span>
                <span className="text-[#D95D39] text-2xl">=</span>
                <span>{clue.right}</span>
              </div>
            ))}
          </div>

          {/* Question Banner */}
          <div className="mt-6 text-center">
            <p className="text-sm font-bold text-[#526475]">开动小脑筋算一算：</p>
            <div className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#1F2D3A]">
              {balProblem.question}
            </div>
          </div>

          {/* Options */}
          <div className="mt-6 grid grid-cols-3 gap-3.5 max-w-lg mx-auto">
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

          {/* Hint & Feedback */}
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
                  onClick={() => goBalance((balIdx + 1) % BALANCE_PROBLEMS.length)}
                  className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>{balIdx + 1 < BALANCE_PROBLEMS.length ? '下一关天平挑战' : '再玩一遍巩固'}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Quick Level Jump Dots */}
          <div className="mt-7 pt-5 border-t border-[#EFEAE0] flex flex-wrap justify-center gap-2">
            {BALANCE_PROBLEMS.map((p, i) => {
              const done = state.solvedMathIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => goBalance(i)}
                  className={`w-9 h-9 rounded-full text-sm font-extrabold cursor-pointer transition-colors ${
                    i === balIdx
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

      {/* ================= TAB 3: PATTERN TRAIN (规律小火车) ================= */}
      {subTab === 'pattern' && (
        <div className="max-w-4xl mx-auto bg-white rounded-[2rem] p-6 sm:p-9 border border-[#E6DFD1] shadow-sm animate-pop-in">
          <div className="flex items-center justify-between gap-3 mb-6">
            <div>
              <p className="text-sm font-extrabold text-[#2B72B8] tabular-nums">
                找规律奥数 · {patIdx + 1} / {PATTERN_PROBLEMS.length}
              </p>
              <h2 className="text-2xl font-extrabold text-[#1F2D3A] mt-0.5">{patProblem.level}</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                setPatHintOpen(true);
                speakZh(patProblem.hint);
              }}
              className="btn-tactile inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF4E4] text-[#B85408] font-bold text-sm border border-[#F5D3A0] cursor-pointer shrink-0"
            >
              <Lightbulb className="w-4 h-4" />
              <span>小提示</span>
            </button>
          </div>

          {/* Train Track Stage — fits cleanly on mobile without awkward horizontal dragging */}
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
                  onClick={() => goPattern((patIdx + 1) % PATTERN_PROBLEMS.length)}
                  className="btn-tactile inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[#248F5F] text-white font-extrabold text-[17px] cursor-pointer"
                >
                  <span>{patIdx + 1 < PATTERN_PROBLEMS.length ? '开往下一站' : '重温第一站'}</span>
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
                    i === patIdx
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

      {/* ================= TAB 4: LOGIC THEATER (排队/移多补少/间隔思维) ================= */}
      {subTab === 'logic' && (
        <div className="max-w-3xl mx-auto bg-white rounded-[2rem] p-6 sm:p-9 border border-[#E6DFD1] shadow-sm animate-pop-in">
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

          {/* Visualized Scene Diagram */}
          <div className="mt-5 bg-[#FFF9EB] rounded-3xl p-5 sm:p-6 border border-[#F3D7B6] text-center space-y-2.5">
            {logProblem.visualLines.map((line, i) => (
              <div key={i} className="text-2xl sm:text-3xl font-bold text-[#1F2D3A] tracking-wide">
                {line}
              </div>
            ))}
          </div>

          {/* Options */}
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
                  className={`btn-tactile py-5 rounded-3xl border-2 text-xl font-extrabold cursor-pointer ${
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
                  <span>{logIdx + 1 < LOGIC_PROBLEMS.length ? '挑战下一道思维题' : '回到第 1 题'}</span>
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
    </div>
  );
};
