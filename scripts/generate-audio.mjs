import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = '/Users/wps/Documents/Github/ronger-island';
const outDir = path.join(root, 'public/audio');
fs.mkdirSync(outDir, { recursive: true });

// Extract exact strings from TS data files so manifest matches runtime speakZh/speakEn calls 1:1
const hanziSrc = fs.readFileSync(path.join(root, 'src/data/hanziData.ts'), 'utf8');
const storySrc = fs.readFileSync(path.join(root, 'src/data/storyData.ts'), 'utf8');
const englishSrc = fs.readFileSync(path.join(root, 'src/data/englishData.ts'), 'utf8');
const mathSrc = fs.readFileSync(path.join(root, 'src/data/mathData.ts'), 'utf8');
const petSrc = fs.readFileSync(path.join(root, 'src/data/petData.ts'), 'utf8');

const entries = new Map(); // key: `${lang}|${text}` -> { lang, text }

function add(lang, text) {
  const clean = text.trim();
  if (!clean) return;
  const key = `${lang}|${clean}`;
  if (!entries.has(key)) {
    entries.set(key, { lang, text: clean });
  }
}

// 1. Parse Hanzi items
const hanziBlocks = hanziSrc.split(/\{\s*\n\s*char:\s*'/).slice(1);
for (const block of hanziBlocks) {
  const char = block.split("'")[0];
  const rhyme = block.match(/rhyme:\s*'([^']+)'/)?.[1] || '';
  const meaning = block.match(/meaning:\s*'([^']+)'/)?.[1] || '';
  const sentence = block.match(/sentence:\s*'([^']+)'/)?.[1] || '';
  const wordsMatch = block.match(/words:\s*\[([^\]]+)\]/)?.[1] || '';
  const words = [...wordsMatch.matchAll(/'([^']+)'/g)].map((m) => m[1]);

  if (words.length > 0) {
    add('zh-CN', `${char}，${words[0]}的${char}。${rhyme}`);
    add('zh-CN', `${char}，${words.join('，')}`);
    add('zh-CN', `${char}，${words[0]}的${char}`);
    add('zh-CN', `听一听，下面哪一个是「${char}」字呀？${words[0]}的${char}。`);
    add('zh-CN', `${char}，${words[0]}。${meaning}`);
    for (const w of words) add('zh-CN', w);
  }
  add('zh-CN', sentence);
  add('zh-CN', `帮「${char}」字找到它的好朋友图片吧！`);
  add('zh-CN', `现在来写一写「${char}」字，先看绒绒写一遍哦。`);
  add('zh-CN', `太棒了，你把${char}字写得真漂亮！`);
}

// 2. Parse StoryBooks
const storyTitles = [...storySrc.matchAll(/title:\s*'([^']+)'/g)].map((m) => m[1]);
const storyTexts = [...storySrc.matchAll(/text:\s*'([^']+)'/g)].map((m) => m[1]);
const storyFeedbacks = [...storySrc.matchAll(/feedback:\s*'([^']+)'/g)].map((m) => m[1]);
const storyQuestions = [...storySrc.matchAll(/question:\s*'([^']+)'/g)].map((m) => m[1]);
const storyEncs = [...storySrc.matchAll(/encouragement:\s*'([^']+)'/g)].map((m) => m[1]);

// Each story has 5 pages; first page of each story is also read with `${title}。${firstPage.text}`
storyTitles.forEach((title, idx) => {
  const firstText = storyTexts[idx * 5];
  if (firstText) add('zh-CN', `${title}。${firstText}`);
});
for (const t of storyTexts) add('zh-CN', t);
for (const f of storyFeedbacks) add('zh-CN', f);
for (const q of storyQuestions) {
  add('zh-CN', q);
  add('zh-CN', `故事听完啦！来回答一个有趣的小问题吧：${q}`);
}
for (const e of storyEncs) add('zh-CN', e);
add('zh-CN', '差一点点哦，再想一想刚才的故事吧！');

// 3. Parse English Phonics & Words
const phonicsRegex = /letter:\s*'([A-Z])'.*?soundCue:\s*'([^']+)'.*?word:\s*'([^']+)'.*?chant:\s*'([^']+)'/g;
for (const m of englishSrc.matchAll(phonicsRegex)) {
  const [, letter, soundCue, word, chant] = m;
  add('en-US', `${letter}. ${soundCue}.`);
  add('en-US', `${letter}. ${soundCue}`);
  add('en-US', word);
  add('en-US', `${soundCue}. ${chant}`);
}
const wordRegex = /word:\s*'([^']+)',\s*zh:\s*'([^']+)'.*?sentence:\s*'([^']+)'/g;
for (const m of englishSrc.matchAll(wordRegex)) {
  const [, word, , sentence] = m;
  add('en-US', word);
  add('en-US', `${word}. ${sentence}`);
  add('en-US', `Awesome! ${word}!`);
}
// CVC Spelling words + single lowercase letters for letter tiles
const cvcRegex = /\{\s*word:\s*'([a-z]+)',\s*zh:/g;
for (const m of englishSrc.matchAll(cvcRegex)) {
  const w = m[1];
  add('en-US', w);
  add('en-US', `${w}! Great job!`);
}
for (let c = 97; c <= 122; c++) {
  add('en-US', String.fromCharCode(c));
}

// Word Connect pairs from HanziIsland
const hanziPageSrc = fs.readFileSync(path.join(root, 'src/pages/HanziIsland.tsx'), 'utf8');
for (const m of hanziPageSrc.matchAll(/\['([^']+)',\s*'([^']+)',\s*'[^']+'\]/g)) {
  add('zh-CN', `${m[1]}${m[2]}`);
}

// 4. Parse Math Olympiad
for (const m of mathSrc.matchAll(/questionSpeech:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of mathSrc.matchAll(/story:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of mathSrc.matchAll(/hint:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of mathSrc.matchAll(/explanation:\s*'([^']+)'/g)) {
  add('zh-CN', `答对啦！${m[1]}`);
  add('zh-CN', `呜呜呜！小火车出发啦！${m[1]}`);
  add('zh-CN', `太聪明啦！${m[1]}`);
}

// 5. Pet & Home greetings
for (const m of petSrc.matchAll(/reaction:\s*'([^']+)'/g)) add('zh-CN', m[1]);
add('zh-CN', '嗨，小探险家！欢迎来到绒耳奇幻岛，我是小兔子绒绒。今天我们一起认汉字、听故事、还是玩英语小游戏呀？');
add('zh-CN', '你好呀，我是小兔子绒绒，中文朗读很清晰！');
add('en-US', 'Hello! I am Rongrong the little rabbit!');
add('zh-CN', '嘻嘻，摸摸长耳朵好舒服呀！我们今天一起学了好多本领！');
add('zh-CN', '哇，你真是我最棒的探险好朋友！');
add('zh-CN', '再多收集一点小星星，我们就可以换新帽子和脆甜胡萝卜啦！');
add('zh-CN', '每天认几个新汉字、听听绘本，上小学一定超轻松！');

const list = [...entries.entries()];
console.log(`Total audio clips to generate: ${list.length}`);

const manifest = {};
const CONCURRENCY = 6;
let nextIndex = 0;
let generatedCount = 0;

async function worker() {
  while (nextIndex < list.length) {
    const idx = nextIndex++;
    const [key, { lang, text }] = list[idx];
    const hash = crypto.createHash('md5').update(key).digest('hex').slice(0, 10);
    const filename = `${hash}.m4a`;
    const m4aPath = path.join(outDir, filename);
    manifest[key] = filename;

    if (fs.existsSync(m4aPath) && fs.statSync(m4aPath).size > 1500) {
      continue;
    }

    const tmpAiff = `/tmp/ronger_${hash}.aiff`;
    const voice = lang === 'en-US' ? 'Samantha' : 'Tingting';
    const rate = lang === 'en-US' ? '155' : '168';

    await execFileAsync('/usr/bin/say', ['-v', voice, '-r', rate, '-o', tmpAiff, text]);
    await execFileAsync('/usr/bin/afconvert', [
      '-f', 'm4af',
      '-d', 'aac',
      '-b', '24000',
      tmpAiff,
      m4aPath,
    ]);
    fs.unlinkSync(tmpAiff);
    generatedCount++;
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

const manifestTs = `// Auto-generated static audio manifest for WeChat / iOS / Android universal playback
export const AUDIO_MANIFEST: Record<string, string> = ${JSON.stringify(manifest, null, 2)};
`;
fs.writeFileSync(path.join(root, 'src/data/audioManifest.ts'), manifestTs);

// Report total size
const files = fs.readdirSync(outDir).filter((f) => f.endsWith('.m4a'));
const totalBytes = files.reduce((acc, f) => acc + fs.statSync(path.join(outDir, f)).size, 0);
console.log(`Done! Newly generated: ${generatedCount}, total files: ${files.length}, total size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
