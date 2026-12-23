import type { EnglishWord, HanziItem } from '../types';
import { generateSudoku, type SudokuSize } from './sudokuGenerator';

function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openPrintWindow(title: string, bodyHtml: string) {
  const win = window.open('', '_blank', 'width=900,height=1100');
  if (!win) {
    window.alert('浏览器拦截了打印预览弹窗，请允许弹出窗口后再点一次打印哦！');
    return;
  }
  const safeTitle = escapeHtml(title);
  win.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 18px;
      font-family: 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
      color: #1F2D3A;
      background: #FFFFFF;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 16px;
      margin-bottom: 16px;
      background: #FFF4E6;
      border: 1px solid #F3D7B6;
      border-radius: 12px;
    }
    .toolbar button {
      background: #248F5F;
      color: #fff;
      border: none;
      padding: 9px 18px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
    }
    .sheet-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 2px solid #23303D;
      padding-bottom: 8px;
      margin-bottom: 16px;
    }
    .sheet-header h1 { margin: 0; font-size: 20px; }
    .sheet-header .meta { font-size: 13px; color: #526475; }
    .hanzi-font { font-family: 'Kaiti SC', 'STKaiti', 'KaiTi', 'BiauKai', serif; }
    @media print {
      .toolbar { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>绒耳奇幻岛 · A4 离线打印教具</strong>（可直接连接打印机，或在打印窗口选“存储为 PDF”）</span>
    <button onclick="window.print()">🖨️ 立即打印 / 存为 PDF</button>
  </div>
  ${bodyHtml}
</body>
</html>`);
  win.document.close();
}

export function printHanziWorksheet(chars: HanziItem[], childName: string) {
  const safeChildName = escapeHtml(childName || '小探险家');
  const list = chars.slice(0, 8);
  const rowsHtml = list
    .map((item) => {
      const safeChar = escapeHtml(item.char);
      const traceCells = Array.from({ length: 6 }, (_, i) => {
        const isModel = i === 0;
        const isTrace = i === 1 || i === 2;
        return `
          <div style="
            width: 58px; height: 58px; border: 1.5px solid #D97706; position: relative;
            display: flex; align-items: center; justify-content: center;
            background-image:
              linear-gradient(to right, transparent 49%, rgba(217,119,6,0.28) 49%, rgba(217,119,6,0.28) 51%, transparent 51%),
              linear-gradient(to bottom, transparent 49%, rgba(217,119,6,0.28) 49%, rgba(217,119,6,0.28) 51%, transparent 51%);
          ">
            <span class="hanzi-font" style="font-size: 40px; line-height: 1; color: ${
              isModel ? '#1F2D3A' : isTrace ? '#CBD5E1' : 'transparent'
            };">${safeChar}</span>
          </div>`;
      }).join('');

      return `
        <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 14px; page-break-inside: avoid;">
          <div style="width: 150px; flex-shrink: 0;">
            <div style="font-size: 13px; font-weight: 700; color: #D95D39;">${escapeHtml(item.pinyin)} · ${Number(item.strokeCount) || 0}画</div>
            <div style="font-size: 15px; font-weight: 800; margin-top: 2px;">${escapeHtml(item.visualEmoji)} ${escapeHtml(item.words.slice(0, 2).join(' / '))}</div>
            <div style="font-size: 11px; color: #526475; margin-top: 2px;">${escapeHtml(item.meaning)}</div>
          </div>
          <div style="display: flex; gap: 8px;">${traceCells}</div>
        </div>`;
    })
    .join('');

  const today = escapeHtml(new Date().toLocaleDateString('zh-CN'));
  openPrintWindow(
    '绒耳奇幻岛 · A4 汉字田字格描红纸',
    `
    <div class="sheet-header">
      <h1>🐰 绒耳奇幻岛 · 汉字田字格描红练字纸</h1>
      <div class="meta">小探险家：${safeChildName} &nbsp;|&nbsp; 日期：${today}</div>
    </div>
    <p style="font-size: 12px; color: #526475; margin: 0 0 14px;">
      使用建议：先用手指按笔顺描一遍第 1 格范字，再用铅笔描第 2–3 格浅灰字模，最后独立书写 3 遍，写完找爸爸妈妈画一颗大红星！
    </p>
    ${rowsHtml}
  `
  );
}

export function printSudokuSheet(size: SudokuSize, childName: string) {
  const difficulty = size === 4 ? '启蒙' : size === 6 ? '进阶' : '高手';
  const count = size === 9 ? 2 : 4;
  const puzzles = Array.from({ length: count }, () => generateSudoku(size, difficulty));

  const renderGrid = (grid: number[][], boxRows: number, boxCols: number, cellPx: number, fontPx: number) => {
    const outerCols = size / boxCols;
    const outerRows = size / boxRows;
    let boxesHtml = '';
    for (let br = 0; br < outerRows; br++) {
      for (let bc = 0; bc < outerCols; bc++) {
        let cellsHtml = '';
        for (let ir = 0; ir < boxRows; ir++) {
          for (let ic = 0; ic < boxCols; ic++) {
            const val = grid[br * boxRows + ir][bc * boxCols + ic];
            cellsHtml += `<div style="width:${cellPx}px;height:${cellPx}px;background:${
              val ? '#F4F1EA' : '#FFFFFF'
            };display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${fontPx}px;color:#1F2D3A;">${
              val || ''
            }</div>`;
          }
        }
        boxesHtml += `<div style="display:grid;grid-template-columns:repeat(${boxCols},${cellPx}px);gap:1px;background:#94A3B8;">${cellsHtml}</div>`;
      }
    }
    return `<div style="display:inline-grid;grid-template-columns:repeat(${outerCols},auto);gap:2.5px;background:#1F2D3A;padding:2.5px;border-radius:8px;">${boxesHtml}</div>`;
  };

  const cellPx = size === 4 ? 46 : size === 6 ? 34 : 28;
  const fontPx = size === 4 ? 22 : size === 6 ? 17 : 15;

  const cardsHtml = puzzles
    .map(
      (p, idx) => `
      <div style="text-align:center; padding: 12px; border: 1px dashed #CBD5E1; border-radius: 14px; page-break-inside: avoid;">
        <div style="font-weight:800; font-size:15px; margin-bottom:10px;">第 ${idx + 1} 关 · ${p.title}</div>
        ${renderGrid(p.initial, p.boxRows, p.boxCols, cellPx, fontPx)}
      </div>`
    )
    .join('');

  const answersHtml = puzzles
    .map(
      (p, idx) => `
      <div style="font-size:11px; color:#64748B;">
        <strong>第${idx + 1}关答案：</strong>
        ${p.solution.map((r) => r.join('')).join(' / ')}
      </div>`
    )
    .join('');

  const safeChildName = escapeHtml(childName || '小探险家');
  const today = escapeHtml(new Date().toLocaleDateString('zh-CN'));
  openPrintWindow(
    `绒耳奇幻岛 · A4 ${size}×${size} 数独闯关单`,
    `
    <div class="sheet-header">
      <h1>🧩 绒耳奇幻岛 · ${size}×${size} 纸质数独闯关单</h1>
      <div class="meta">小探险家：${safeChildName} &nbsp;|&nbsp; 日期：${today}</div>
    </div>
    <p style="font-size:12px; color:#526475; margin:0 0 14px;">
      规则：填入数字 1 到 ${size}，保证每一横行、每一竖列以及每一个粗线小房子里数字都不重复。
    </p>
    <div style="display:grid; grid-template-columns: repeat(${size === 9 ? 1 : 2}, 1fr); gap: 18px; justify-items: center;">
      ${cardsHtml}
    </div>
    <div style="margin-top: 24px; padding-top: 10px; border-top: 1px dotted #CBD5E1; transform: rotate(180deg);">
      <div style="font-size:11px; font-weight:700; color:#475569; margin-bottom:4px;">家长核对参考答案（倒置防偷看）</div>
      ${answersHtml}
    </div>
  `
  );
}

export function printFlashcards(words: EnglishWord[], childName: string) {
  const safeChildName = escapeHtml(childName || '小探险家');
  const list = words.slice(0, 8);
  const cardsHtml = list
    .map(
      (w) => `
      <div style="border: 1.5px dashed #94A3B8; border-radius: 16px; padding: 18px 14px; text-align: center; page-break-inside: avoid;">
        <div style="font-size: 46px; line-height: 1.1;">${escapeHtml(w.emoji)}</div>
        <div style="font-size: 24px; font-weight: 800; color: #1D5B99; margin-top: 8px;">${escapeHtml(w.word)}</div>
        <div style="font-size: 16px; font-weight: 700; color: #1F2D3A; margin-top: 4px;">${escapeHtml(w.zh)}</div>
        <div style="font-size: 12px; color: #526475; margin-top: 6px;">${escapeHtml(w.sentence)}</div>
      </div>`
    )
    .join('');

  openPrintWindow(
    '绒耳奇幻岛 · A4 可裁剪双语闪卡',
    `
    <div class="sheet-header">
      <h1>✂️ 绒耳奇幻岛 · 可裁剪中英双语单词卡</h1>
      <div class="meta">小探险家：${safeChildName}</div>
    </div>
    <p style="font-size:12px; color:#526475; margin:0 0 14px;">沿虚线剪下来，和孩子一起玩“抢卡片”“贴在家中对应物品上”的离线小游戏！</p>
    <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap: 14px;">
      ${cardsHtml}
    </div>
  `
  );
}
