#!/usr/bin/env node
/**
 * 绒耳奇幻岛 — 一键全自动手机端介绍视频录制与合成脚本
 *
 * 完整流水线：
 *   1. 读取 scripts/demo-storyboard.json 分镜与台词配置
 *   2. 调用 edge-tts (默认 zh-CN-YunxiaNeural 萌娃云夏) 生成并缓存各段语音，实测精确时长
 *   3. 纯 Node.js 合成温暖的 C 大调卡林巴琴立体声背景音乐
 *   4. 自动拉起本地 Vite 服务（或复用 --url），使用 playwright-core 驱动本机 Chrome 竖屏实录
 *      并通过 Chrome CDP Page.startScreencast 捕获 2x Retina 无损时间轴帧
 *   5. 按每段语音的精确时长自动裁剪拼接、做人声闪避混音 (sidechain ducking)，
 *      输出兼容微信 / iPhone / QuickTime 的 H.264 yuv420p + AAC 成品 MP4 + 抽帧校验图
 *
 * 用法：
 *   npm run demo:video
 *   npm run demo:video -- --url http://localhost:5188
 *   npm run demo:video -- --headed --out demo/custom.mp4
 */

import { daytimeZone } from './daytime.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// -------------------- CLI Arguments --------------------
const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const CUSTOM_URL = getArg('--url');
const CUSTOM_OUT = getArg('--out');
const STORYBOARD_PATH = path.resolve(ROOT, getArg('--storyboard', 'scripts/demo-storyboard.json'));
const HEADED = args.includes('--headed');
const SKIP_VERIFY = args.includes('--skip-verify-sheet');

// -------------------- Tool Discovery --------------------
function findExecutable(candidates, name) {
  for (const cand of candidates) {
    if (!cand) continue;
    if (cand.includes('/') && fs.existsSync(cand)) return cand;
    const dirs = (process.env.PATH || '').split(path.delimiter);
    for (const d of dirs) {
      const full = path.join(d, cand);
      if (fs.existsSync(full)) return full;
    }
  }
  throw new Error(
    `未找到 ${name}！请确认已安装，或通过环境变量指定路径（例如 EDGE_TTS_BIN / FFMPEG_BIN / CHROME_BIN）。`
  );
}

const FFMPEG = findExecutable([process.env.FFMPEG_BIN, '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg', 'ffmpeg'], 'ffmpeg');
const FFPROBE = findExecutable([process.env.FFPROBE_BIN, '/usr/local/bin/ffprobe', '/opt/homebrew/bin/ffprobe', 'ffprobe'], 'ffprobe');
const EDGE_TTS = findExecutable(
  [
    process.env.EDGE_TTS_BIN,
    path.join(ROOT, '.venv/bin/edge-tts'),
    '/Users/wps/.gemini/antigravity/brain/fb456f3d-0703-470d-b682-ca8670580c1a/scratch/tts_venv/bin/edge-tts',
    'edge-tts',
  ],
  'edge-tts（可用 pip install edge-tts 安装）'
);
const CHROME_BIN = findExecutable(
  [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    'google-chrome',
  ],
  'Google Chrome / Chromium'
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// -------------------- Helper: Find Free Local Port --------------------
function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

async function waitForHttp(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(300);
  }
  throw new Error(`等待本地服务启动超时: ${url}`);
}

// -------------------- Stage 1: TTS Voiceovers (Cached) --------------------
async function generateVoiceClips(storyboard, cacheDir) {
  const audioCacheDir = path.join(cacheDir, 'audio');
  fs.mkdirSync(audioCacheDir, { recursive: true });
  const { voice, rate, pitch } = storyboard.tts;
  const results = [];

  console.log(`\n🎙️  [1/4] 生成配音（${voice}，${storyboard.scenes.length} 段）...`);
  for (const sc of storyboard.scenes) {
    const hash = crypto
      .createHash('sha1')
      .update(`${voice}|${rate}|${pitch}|${sc.narration}`)
      .digest('hex')
      .slice(0, 12);
    const mp3 = path.join(audioCacheDir, `${sc.id}_${hash}.mp3`);
    const wav = path.join(audioCacheDir, `${sc.id}_${hash}.wav`);

    if (!fs.existsSync(wav)) {
      await execFileAsync(EDGE_TTS, [
        '--voice', voice,
        `--rate=${rate}`,
        `--pitch=${pitch}`,
        '--text', sc.narration,
        '--write-media', mp3,
      ]);
      await execFileAsync(FFMPEG, [
        '-y', '-i', mp3,
        '-af',
        'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB,areverse',
        '-ar', '44100', '-ac', '2', wav,
      ]);
    }

    const { stdout } = await execFileAsync(FFPROBE, [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      wav,
    ]);
    const voiceDur = parseFloat(stdout.trim());
    const targetDur = +(sc.leadSec + voiceDur + sc.tailSec).toFixed(3);
    console.log(`   ✓ ${sc.id.padEnd(16)} 语音 ${voiceDur.toFixed(2)}s → 镜头目标 ${targetDur.toFixed(2)}s`);
    results.push({ ...sc, wav, voiceDur, targetDur });
  }
  return results;
}

// -------------------- Stage 1b: Pure Node.js Kalimba BGM --------------------
function generateKalimbaBgmWav(outPath, totalSec) {
  const sr = 44100;
  const nSamples = Math.ceil(sr * totalSec);
  const bufL = new Float32Array(nSamples);
  const bufR = new Float32Array(nSamples);

  const bpm = 104.0;
  const beat = 60.0 / bpm;
  const [C4, D4, E4, F4, G4, A4, C5, D5, E5, G5, A5] = [
    261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0,
  ];

  const melody = [
    [0.0, E5, 0.22], [0.5, G5, 0.18], [1.0, A5, 0.22], [1.5, G5, 0.18],
    [2.0, E5, 0.22], [2.5, D5, 0.16], [3.0, C5, 0.24], [3.5, D5, 0.16],
    [4.0, E5, 0.22], [4.5, E5, 0.16], [5.0, G5, 0.24], [5.5, E5, 0.18],
    [6.0, D5, 0.24], [7.0, G4, 0.18],
    [8.0, A4, 0.22], [8.5, C5, 0.18], [9.0, D5, 0.22], [9.5, E5, 0.18],
    [10.0, G5, 0.24], [10.5, E5, 0.18], [11.0, D5, 0.22], [11.5, C5, 0.18],
    [12.0, D5, 0.22], [12.5, E5, 0.18], [13.0, G5, 0.22], [13.5, D5, 0.18],
    [14.0, C5, 0.26], [15.0, G4, 0.16],
  ];
  const bassChords = [
    [0.0, [C4, G4]], [2.0, [C4, E4]],
    [4.0, [G4 * 0.5, D4]], [6.0, [G4 * 0.5, G4]],
    [8.0, [A4 * 0.5, E4]], [10.0, [F4 * 0.5, C4]],
    [12.0, [G4 * 0.5, D4]], [14.0, [C4, G4]],
  ];

  const addPluck = (startS, freq, amp, decay, pan = 0) => {
    const i0 = Math.floor(startS * sr);
    const durN = Math.min(Math.floor(decay * 4.5 * sr), nSamples - i0);
    if (durN <= 0 || i0 < 0) return;
    const gl = amp * (0.5 - 0.35 * pan);
    const gr = amp * (0.5 + 0.35 * pan);
    const w = (2 * Math.PI * freq) / sr;
    for (let k = 0; k < durN; k++) {
      const t = k / sr;
      const env = (1 - Math.exp(-t / 0.006)) * Math.exp(-t / decay);
      const sig =
        (Math.sin(w * k) +
          0.22 * Math.sin(2 * w * k) * Math.exp(-t / 0.12) +
          0.06 * Math.sin(3 * w * k) * Math.exp(-t / 0.05)) *
        env;
      const idx = i0 + k;
      bufL[idx] += sig * gl;
      bufR[idx] += sig * gr;
    }
  };

  const loopSec = 16.0 * beat;
  const numLoops = Math.ceil(totalSec / loopSec) + 1;
  for (let lp = 0; lp < numLoops; lp++) {
    const base = lp * loopSec;
    for (const [bOff, freq, amp] of melody) {
      addPluck(base + bOff * beat, freq, amp, 0.34, Math.sin(bOff * 0.7) * 0.45);
    }
    for (const [bOff, freqs] of bassChords) {
      freqs.forEach((freq, fi) => {
        addPluck(base + bOff * beat + fi * 0.02, freq, 0.13, 0.65, fi === 0 ? -0.25 : 0.25);
      });
    }
  }

  // Write standard 16-bit stereo PCM WAV
  const dataBytes = nSamples * 4;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(2, 22); // stereo
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataBytes, 40);

  const pcm = Buffer.allocUnsafe(dataBytes);
  for (let i = 0; i < nSamples; i++) {
    const sl = Math.max(-0.95, Math.min(0.95, bufL[i]));
    const srV = Math.max(-0.95, Math.min(0.95, bufR[i]));
    pcm.writeInt16LE(Math.round(sl * 32767), i * 4);
    pcm.writeInt16LE(Math.round(srV * 32767), i * 4 + 2);
  }
  fs.writeFileSync(outPath, Buffer.concat([header, pcm]));
}

// -------------------- Stage 2: Automated Scene Choreography --------------------
async function clickBtnByText(page, text, opts = {}) {
  const { exact = false, scope = 'button' } = opts;
  return page.evaluate(
    ({ text, exact, scope }) => {
      const list = Array.from(document.querySelectorAll(scope));
      const found = list.find((el) => {
        const raw = (el.textContent || '').trim();
        return exact ? raw === text : raw.includes(text);
      });
      if (found) {
        found.click();
        return true;
      }
      return false;
    },
    { text, exact, scope }
  );
}

async function waitRemaining(sceneStartMs, targetDurSec) {
  const elapsed = Date.now() - sceneStartMs;
  const remain = Math.round(targetDurSec * 1000) - elapsed;
  if (remain > 0) await sleep(remain);
}

const SCENE_HANDLERS = {
  async '01_home'(page, dur) {
    const t0 = Date.now();
    await clickBtnByText(page, '奇幻岛', { exact: true, scope: 'nav button, header button' });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await sleep(2200);
    await page.evaluate(() => window.scrollTo({ top: 190, behavior: 'smooth' }));
    await sleep(900);
    await page.evaluate(() => document.querySelector('button[title="一键环岛飞行"]')?.click());
    await sleep(Math.round(dur * 340));
    await clickBtnByText(page, '夜景');
    await sleep(Math.round(dur * 280));
    await clickBtnByText(page, '白天');
    await page.evaluate(() => document.querySelector('button[title="一键环岛飞行"]')?.click());
    await waitRemaining(t0, dur);
  },

  async '02_roam'(page, dur) {
    const t0 = Date.now();
    await clickBtnByText(page, '登岛漫游');
    await sleep(1100);
    await page.evaluate(() => document.querySelector('button[title*="积木"]')?.click());
    await sleep(Math.round(dur * 450));
    await page.evaluate(() => document.querySelector('button[title*="故事"]')?.click());
    await waitRemaining(t0, dur - 0.35);
    await clickBtnByText(page, '退出');
    await waitRemaining(t0, dur);
  },

  async '03_brick_guided'(page, dur) {
    const t0 = Date.now();
    await clickBtnByText(page, '积木岛', { scope: 'nav button, header button, button' });
    await sleep(600);
    await page.evaluate(() => window.scrollTo({ top: 105, behavior: 'smooth' }));
    await sleep(800);
    await clickBtnByText(page, '冲天小火箭');
    await sleep(1100);
    for (let i = 0; i < 6; i++) {
      await clickBtnByText(page, '拼这一块');
      await sleep(1200);
      if ((Date.now() - t0) / 1000 > dur - 1.2) break;
    }
    await waitRemaining(t0, dur);
  },

  async '04_brick_demo'(page, dur) {
    const t0 = Date.now();
    await clickBtnByText(page, '动态示例');
    await sleep(500);
    await page.evaluate(() => window.scrollTo({ top: 170, behavior: 'smooth' }));
    await sleep(3400);
    await clickBtnByText(page, '一键全拼');
    await sleep(1100);
    await clickBtnByText(page, '半拆', { exact: true });
    await sleep(2100);
    await clickBtnByText(page, '全拆', { exact: true });
    await sleep(2400);
    await clickBtnByText(page, '合拢', { exact: true });
    await waitRemaining(t0, dur);
  },

  async '05_brick_rotate'(page, dur) {
    const t0 = Date.now();
    await page.evaluate(() => localStorage.removeItem('ronger_brick_free_autosave_v1'));
    await clickBtnByText(page, '自由搭建');
    await sleep(550);
    await page.evaluate(() => window.scrollTo({ top: 155, behavior: 'smooth' }));
    await sleep(800);

    // Showcase live 3D shape cards changing color & rotation
    await page.evaluate(() => document.querySelector('button[aria-label="选择天空蓝"]')?.click());
    await sleep(950);
    await page.evaluate(() => document.querySelector('button[aria-label="选择草坪绿"]')?.click());
    await sleep(950);
    await clickBtnByText(page, '转 ');
    await sleep(1000);

    // Tap placed 3x1 beam / arch on canvas using real mouse click -> 3D rotating compass halo!
    const canvasBox = await page.locator('canvas').first().boundingBox();
    if (canvasBox) {
      for (const [fx, fy] of [[0.45, 0.53], [0.54, 0.53], [0.47, 0.56], [0.5, 0.5]]) {
        await page.mouse.click(canvasBox.x + canvasBox.width * fx, canvasBox.y + canvasBox.height * fy);
        await sleep(220);
        const bar = await page.evaluate(() => {
          const rot = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === '旋转');
          return rot?.closest('div.absolute')?.textContent?.trim() || '';
        });
        if (bar.includes('3×1') || bar.includes('拱门')) break;
        await page.evaluate(() => document.querySelector('button[aria-label="取消选中"]')?.click());
        await sleep(100);
      }
    }
    await sleep(1100);
    await clickBtnByText(page, '旋转', { exact: true });
    await sleep(1700);
    await clickBtnByText(page, '旋转', { exact: true });
    await sleep(1300);
    await page.evaluate(() => document.querySelector('button[aria-label="选择天空蓝"]')?.click());
    await sleep(1300);
    await clickBtnByText(page, '叠放', { exact: true });
    await sleep(1400);
    await clickBtnByText(page, '旋转', { exact: true });
    await waitRemaining(t0, dur);
  },

  async '06_brick_drag'(page, dur) {
    const t0 = Date.now();
    await page.evaluate(() => document.querySelector('button[aria-label="取消选中"]')?.click());
    await sleep(450);

    const canvasBox = await page.locator('canvas').first().boundingBox();
    if (canvasBox) {
      // 1) Long-press & smoothly glide placed brick to the left side of the 12x12 baseplate
      const sx = canvasBox.x + canvasBox.width * 0.49;
      const sy = canvasBox.y + canvasBox.height * 0.37;
      const ex = canvasBox.x + canvasBox.width * 0.27;
      const ey = canvasBox.y + canvasBox.height * 0.62;
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await sleep(360);
      await page.mouse.move(ex, ey, { steps: 18 });
      await sleep(350);
      await page.mouse.up();
      await sleep(1000);

      // 2) Long-press & drag '拱门' 3D shape card straight onto the right side of the 3D baseplate
      await page.evaluate(() => document.querySelector('button[aria-label="取消选中"]')?.click());
      await sleep(180);
      await page.evaluate(() => document.querySelector('button[aria-label="选择暖阳橙"]')?.click());
      await sleep(220);

      const archBox = await page.evaluate(() => {
        const b = Array.from(document.querySelectorAll('button')).find((el) => el.textContent?.trim() === '拱门');
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      if (archBox) {
        const dx = canvasBox.x + canvasBox.width * 0.72;
        const dy = canvasBox.y + canvasBox.height * 0.6;
        await page.mouse.move(archBox.x, archBox.y);
        await page.mouse.down();
        await sleep(300);
        await page.mouse.move(dx, dy, { steps: 20 });
        await sleep(450);
        await page.mouse.up();
        await sleep(1100);
      }
    }

    await clickBtnByText(page, '保存作品');
    await sleep(1200);
    await page.evaluate(() => window.scrollTo({ top: 420, behavior: 'smooth' }));
    await waitRemaining(t0, dur);
  },

  async '07_math_xueersi'(page, dur) {
    const t0 = Date.now();
    await clickBtnByText(page, '数学岛', { scope: 'nav button, header button' });
    await sleep(500);
    await clickBtnByText(page, '奥数剧场');
    await sleep(450);
    await page.evaluate(() => window.scrollTo({ top: 155, behavior: 'smooth' }));
    await sleep(1100);
    // Pick '倒推还原' topic & '挑战' level -> answer '8 块' -> unlock Gold '绒绒奥数大招口诀'!
    await clickBtnByText(page, '倒推还原');
    await sleep(900);
    await clickBtnByText(page, '挑战');
    await sleep(1500);
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('8') && (b.textContent || '').includes('块')
      );
      btn?.click();
    });
    await sleep(1300);
    await page.evaluate(() => window.scrollTo({ top: 560, behavior: 'smooth' }));
    await sleep(2800);
    // Quick glimpse of 无限数独 too!
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await clickBtnByText(page, '无限数独');
    await sleep(450);
    await page.evaluate(() => window.scrollTo({ top: 165, behavior: 'smooth' }));
    await waitRemaining(t0, dur);
  },

  async '08_islands_mix'(page, dur) {
    const t0 = Date.now();
    const slice = Math.round((dur * 1000) / 3);
    // 1) Hanzi Island (pinyin + pictograph)
    await clickBtnByText(page, '汉字岛', { scope: 'nav button, header button' });
    await sleep(450);
    await page.evaluate(() => window.scrollTo({ top: 165, behavior: 'smooth' }));
    await sleep(Math.max(800, slice - 950));

    // 2) Story Hall (father-son illustrated storybook)
    await clickBtnByText(page, '故事屋', { scope: 'nav button, header button' });
    await sleep(450);
    await page.evaluate(() => window.scrollTo({ top: 145, behavior: 'smooth' }));
    await sleep(700);
    await clickBtnByText(page, '开始听故事');
    await sleep(Math.max(900, slice - 1500));
    await clickBtnByText(page, '返回故事书架');
    await sleep(250);

    // 3) Encyclopedia Hall (science lab)
    await clickBtnByText(page, '百科馆', { scope: 'nav button, header button' });
    await sleep(450);
    await page.evaluate(() => window.scrollTo({ top: 175, behavior: 'smooth' }));
    await waitRemaining(t0, dur);
  },

  async '09_pet_outro'(page, dur) {
    const t0 = Date.now();
    await clickBtnByText(page, '萌宠屋', { scope: 'nav button, header button' });
    await sleep(500);
    await page.evaluate(() => window.scrollTo({ top: 80, behavior: 'smooth' }));
    await sleep(1200);
    await clickBtnByText(page, '胡萝卜');
    await sleep(1600);
    await clickBtnByText(page, '草莓');
    await sleep(1800);
    // Return to sunny 7-Island Home Hero closing shot!
    await clickBtnByText(page, '奇幻岛', { exact: true, scope: 'nav button, header button' });
    await sleep(450);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await waitRemaining(t0, dur);
  },
};

// -------------------- Stage 2b: Capture Scene Frames via CDP --------------------
async function recordAllScenes(url, scenes, viewport, cacheDir) {
  const framesRoot = path.join(cacheDir, 'frames');
  fs.rmSync(framesRoot, { recursive: true, force: true });
  fs.mkdirSync(framesRoot, { recursive: true });

  console.log(`\n🎬 [2/4] 启动 Chrome 竖屏实录（${viewport.width}×${viewport.height} @${viewport.deviceScaleFactor}x, ${HEADED ? '有头模式' : '无头模式'}）...`);
  const browser = await chromium.launch({
    executablePath: CHROME_BIN,
    headless: !HEADED,
    args: [
      '--use-gl=angle',
      '--use-angle=metal',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--mute-audio',
      `--window-size=${viewport.width},${viewport.height}`,
    ],
  });

  const recordedScenes = [];
  try {
    const context = await browser.newContext({
      timezoneId: daytimeZone,
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.deviceScaleFactor,
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();

    // Prevent audio/TTS from slowing down headless browser
    await page.addInitScript(() => {
      try {
        window.localStorage.removeItem('ronger_brick_free_autosave_v1');
        window.localStorage.removeItem('ronger_brick_creations_v1');
      } catch {
        // ignore
      }
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas', { timeout: 15000 }).catch(() => {});
    await sleep(1000);

    const cdp = await context.newCDPSession(page);
    const outW = viewport.width * viewport.deviceScaleFactor;
    const outH = viewport.height * viewport.deviceScaleFactor;

    let activeBucket = null;
    let frameCounter = 0;

    cdp.on('Page.screencastFrame', async (ev) => {
      const ts = ev.metadata?.timestamp || Date.now() / 1000;
      try {
        await cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId });
      } catch {
        // ignore closing session
      }
      if (!activeBucket) return;
      const file = path.join(activeBucket.dir, `f_${String(frameCounter++).padStart(6, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(ev.data, 'base64'));
      activeBucket.frames.push({ file, ts });
    });

    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: outW,
      maxHeight: outH,
      everyNthFrame: 1,
    });
    await sleep(250);

    for (const sc of scenes) {
      const handler = SCENE_HANDLERS[sc.id];
      if (!handler) {
        throw new Error(`分镜 "${sc.id}" 未在 SCENE_HANDLERS 中定义操作脚本！`);
      }
      const dir = path.join(framesRoot, sc.id);
      fs.mkdirSync(dir, { recursive: true });
      const bucket = { id: sc.id, dir, frames: [], startTs: Date.now() / 1000, endTs: 0 };
      activeBucket = bucket;

      process.stdout.write(`   🎥 录制 ${sc.id} (${sc.name}) ... `);
      await handler(page, sc.targetDur);
      bucket.endTs = Date.now() / 1000;
      activeBucket = null;

      // Ensure at least 1 frame exists even for static moments
      if (bucket.frames.length === 0) {
        const fallback = path.join(dir, 'f_fallback.jpg');
        await page.screenshot({ path: fallback, type: 'jpeg', quality: 92 });
        bucket.frames.push({ file: fallback, ts: bucket.startTs });
      }
      console.log(`${bucket.frames.length} 帧 (${(bucket.endTs - bucket.startTs).toFixed(2)}s)`);
      recordedScenes.push({ ...sc, ...bucket });
    }

    await cdp.send('Page.stopScreencast').catch(() => {});
  } finally {
    await browser.close();
  }

  return recordedScenes;
}

// -------------------- Stage 3: FFmpeg Assembly + Studio Mix --------------------
async function assembleVideo(storyboard, recordedScenes, cacheDir, outputMp4) {
  console.log(`\n🎞️  [3/4] 精准对齐音画并合成 30fps 高清 MP4...`);
  const segDir = path.join(cacheDir, 'segments');
  fs.rmSync(segDir, { recursive: true, force: true });
  fs.mkdirSync(segDir, { recursive: true });

  const outW = storyboard.viewport.width * storyboard.viewport.deviceScaleFactor;
  const outH = storyboard.viewport.height * storyboard.viewport.deviceScaleFactor;
  // Ensure even dimensions for H.264 yuv420p
  const encW = outW % 2 === 0 ? outW : outW - 1;
  const encH = outH % 2 === 0 ? outH : outH - 1;

  const concatLines = [];
  const timeline = [];
  let curT = 0;

  for (let i = 0; i < recordedScenes.length; i++) {
    const sc = recordedScenes[i];
    const frames = sc.frames;
    const listFile = path.join(segDir, `${sc.id}_frames.txt`);
    const lines = [];

    // Compute exact per-frame durations from CDP metadata timestamps so motion speed is 1:1 true real-time
    for (let k = 0; k < frames.length; k++) {
      const curr = frames[k];
      let dt;
      if (k < frames.length - 1) {
        dt = Math.max(0.016, Math.min(2.0, frames[k + 1].ts - curr.ts));
      } else {
        dt = Math.max(0.033, Math.min(2.0, sc.endTs - curr.ts));
      }
      lines.push(`file '${curr.file.replace(/'/g, "'\\''")}'`);
      lines.push(`duration ${dt.toFixed(4)}`);
    }
    // FFmpeg concat demuxer requires repeating the final image entry without duration
    lines.push(`file '${frames[frames.length - 1].file.replace(/'/g, "'\\''")}'`);
    fs.writeFileSync(listFile, lines.join('\n') + '\n');

    const segMp4 = path.join(segDir, `seg_${String(i).padStart(2, '0')}_${sc.id}.mp4`);
    // Trim or pad cleanly to exact targetDur so narration never overlaps the next scene!
    await execFileAsync(FFMPEG, [
      '-y',
      '-f', 'concat', '-safe', '0', '-i', listFile,
      '-vf',
      `fps=30,tpad=stop_mode=clone:stop_duration=2,trim=0:${sc.targetDur.toFixed(3)},setpts=PTS-STARTPTS,scale=${encW}:${encH}:force_original_aspect_ratio=decrease,pad=${encW}:${encH}:(ow-iw)/2:(oh-ih)/2:color=#FFFDF7,scale=in_range=full:out_range=tv,format=yuv420p,setsar=1`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709',
      '-crf', '17', '-preset', 'fast',
      '-an', segMp4,
    ]);

    const { stdout } = await execFileAsync(FFPROBE, [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', segMp4,
    ]);
    const realDur = parseFloat(stdout.trim());
    concatLines.push(`file '${segMp4}'`);
    timeline.push({
      ...sc,
      start: curT,
      realDur,
      voiceStart: curT + sc.leadSec,
    });
    console.log(`   ✓ ${sc.id.padEnd(16)} [${curT.toFixed(2)}s .. ${(curT + realDur).toFixed(2)}s] 语音 @ ${(curT + sc.leadSec).toFixed(2)}s`);
    curT += realDur;
  }

  const totalDur = curT;
  const videoConcatTxt = path.join(segDir, 'video_concat.txt');
  fs.writeFileSync(videoConcatTxt, concatLines.join('\n') + '\n');
  const videoOnly = path.join(segDir, 'video_only.mp4');
  await execFileAsync(FFMPEG, ['-y', '-f', 'concat', '-safe', '0', '-i', videoConcatTxt, '-c', 'copy', videoOnly]);

  // Synthesize matching kalimba BGM
  const bgmWav = path.join(segDir, 'bgm_kalimba.wav');
  generateKalimbaBgmWav(bgmWav, totalDur + 3);

  // Mix Yunxia voiceovers + sidechain-ducked BGM
  const ffArgs = ['-y', '-i', bgmWav];
  for (const item of timeline) ffArgs.push('-i', item.wav);

  const filterParts = [];
  const voLabels = [];
  timeline.forEach((item, i) => {
    const inIdx = i + 1;
    const delayMs = Math.round(item.voiceStart * 1000);
    const lbl = `v${i}`;
    filterParts.push(
      `[${inIdx}:a]highpass=f=85,volume=${storyboard.audio.voiceGain},adelay=${delayMs}|${delayMs},apad=whole_dur=${totalDur.toFixed(3)}[${lbl}]`
    );
    voLabels.push(`[${lbl}]`);
  });

  filterParts.push(
    `${voLabels.join('')}amix=inputs=${timeline.length}:duration=first:normalize=0,asplit=2[vo_main][vo_sc]`
  );
  const fadeOutSt = Math.max(0, totalDur - storyboard.audio.fadeOutSec);
  filterParts.push(
    `[0:a]atrim=0:${totalDur.toFixed(3)},asetpts=PTS-STARTPTS,volume=${storyboard.audio.bgmGain},afade=t=in:st=0:d=${storyboard.audio.fadeInSec},afade=t=out:st=${fadeOutSt.toFixed(3)}:d=${storyboard.audio.fadeOutSec}[bgm_base]`
  );
  filterParts.push(
    '[bgm_base][vo_sc]sidechaincompress=threshold=0.028:ratio=4.5:attack=35:release=300:makeup=1[bgm_ducked]'
  );
  filterParts.push(
    '[bgm_ducked][vo_main]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.92[aout]'
  );

  const mixedAudio = path.join(segDir, 'audio_mix.wav');
  await execFileAsync(FFMPEG, [
    ...ffArgs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[aout]', '-ar', '44100', '-ac', '2', mixedAudio,
  ]);

  fs.mkdirSync(path.dirname(outputMp4), { recursive: true });
  await execFileAsync(FFMPEG, [
    '-y',
    '-i', videoOnly,
    '-i', mixedAudio,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709',
    '-profile:v', 'high', '-level', '4.1',
    '-crf', '20', '-preset', 'medium', '-r', '30',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    '-movflags', '+faststart', '-shortest',
    outputMp4,
  ]);

  // Stage 4: Optional 18-frame contact sheet for instant visual QA
  let sheetPath = null;
  if (!SKIP_VERIFY) {
    console.log(`\n🖼️  [4/4] 生成全分镜抽帧校验图...`);
    const vDir = path.join(segDir, 'verify');
    fs.mkdirSync(vDir, { recursive: true });
    let fidx = 0;
    for (const item of timeline) {
      for (const frac of [0.3, 0.72]) {
        const ts = item.start + item.realDur * frac;
        await execFileAsync(FFMPEG, [
          '-y', '-ss', ts.toFixed(2), '-i', outputMp4,
          '-frames:v', '1', '-vf', 'scale=240:-1',
          path.join(vDir, `v_${String(fidx++).padStart(2, '0')}.png`),
        ]);
      }
    }
    const cols = 3;
    const rows = Math.ceil(fidx / cols);
    sheetPath = path.join(path.dirname(outputMp4), 'verify-contact-sheet.jpg');
    await execFileAsync(FFMPEG, [
      '-y', '-i', path.join(vDir, 'v_%02d.png'),
      '-filter_complex', `tile=${cols}x${rows}`,
      sheetPath,
    ]);
  }

  return { totalDur, sizeMb: fs.statSync(outputMp4).size / (1024 * 1024), encW, encH, sheetPath };
}

// -------------------- Main Orchestrator --------------------
async function main() {
  const storyboard = JSON.parse(fs.readFileSync(STORYBOARD_PATH, 'utf8'));
  const outputMp4 = path.resolve(ROOT, CUSTOM_OUT || storyboard.output);
  const cacheDir = path.join(ROOT, '.demo-cache');
  fs.mkdirSync(cacheDir, { recursive: true });

  const scenesWithAudio = await generateVoiceClips(storyboard, cacheDir);

  let viteProc = null;
  let targetUrl = CUSTOM_URL;
  if (!targetUrl) {
    const port = await getFreePort();
    targetUrl = `http://127.0.0.1:${port}/`;
    console.log(`\n🚀 自动启动本地 Vite 开发服务器: ${targetUrl}`);
    viteProc = spawn(
      process.execPath,
      [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
      { cwd: ROOT, stdio: 'ignore' }
    );
    await waitForHttp(targetUrl, 25000);
  }

  try {
    const recorded = await recordAllScenes(targetUrl, scenesWithAudio, storyboard.viewport, cacheDir);
    const info = await assembleVideo(storyboard, recorded, cacheDir, outputMp4);
    console.log(`\n✅ 最新版介绍视频生成完成！`);
    console.log(`   📁 视频文件: ${outputMp4}`);
    console.log(`   📐 规格参数: ${info.encW}×${info.encH} @ 30fps, H.264 yuv420p + AAC 192k`);
    console.log(`   ⏱️  视频时长: ${info.totalDur.toFixed(2)} 秒 (${info.sizeMb.toFixed(2)} MB)`);
    if (info.sheetPath) console.log(`   🖼️  抽帧校验: ${info.sheetPath}`);
  } finally {
    if (viteProc) {
      viteProc.kill('SIGTERM');
    }
  }
}

main().catch((err) => {
  console.error('\n❌ 录制失败:', err);
  process.exit(1);
});
