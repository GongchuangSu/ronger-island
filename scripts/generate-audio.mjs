import { BUILTIN_STORIES } from '../src/data/storyData.ts';
import { bookAudio, cast, storyKey } from '../src/data/storyVoices.ts';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'public/audio');
fs.mkdirSync(outDir, { recursive: true });

const FORCE_REGEN = process.argv.includes('--force');
const EDGE_TTS_BIN = process.env.EDGE_TTS_BIN || 'edge-tts';
const FFMPEG_BIN = process.env.FFMPEG_BIN || 'ffmpeg';

// Voice profiles:
// - Chinese (Hanzi precision): zh-CN-YunxiaNeural at clear standard pace (0%, +0Hz)
// - Chinese (Encyclopedia/3D Island/Math/Pet): zh-CN-YunxiaNeural lively kid tone (+4%, +2Hz)
// - English (Phonics/Words/Sentences): en-US-AriaNeural clear kid-friendly pace (-6%, +0Hz)
const VOICE_PROFILES = {
  'zh-hanzi': { voice: 'zh-CN-YunxiaNeural', rate: '+0%', pitch: '+0Hz' },
  'zh-lively': { voice: 'zh-CN-YunxiaNeural', rate: '+4%', pitch: '+2Hz' },
  'en-US': { voice: 'en-US-AriaNeural', rate: '-6%', pitch: '+0Hz' },
};

// Read all TS data & component sources so manifest keys match runtime speakZh / speakEn 1:1
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const hanziSrc = read('src/data/hanziData.ts');

const englishSrc = read('src/data/englishData.ts');
const mathSrc = read('src/data/mathData.ts');
const petSrc = read('src/data/petData.ts');
const encyDataSrc = read('src/data/encyclopediaData.ts');
const encyLabsSrc = read('src/components/EncyclopediaLabs.tsx');
const islandQuestsSrc = read('src/data/islandQuestsData.ts');
const interactiveMapSrc = read('src/components/InteractiveIslandMap.tsx');
const brickBpSrc = read('src/data/brickBlueprintsData.ts');
const hanziPageSrc = read('src/pages/HanziIsland.tsx');
const speakingTheaterSrc = read('src/data/speakingTheaterData.ts');

const entries = new Map(); // key: `${lang}|${text}` -> { lang, text, profile }

function add(lang, text, profile = lang === 'en-US' ? 'en-US' : 'zh-lively') {
  const clean = text.trim();
  if (!clean) return;
  const key = `${lang}|${clean}`;
  if (!entries.has(key)) {
    entries.set(key, { lang, text: clean, profile });
  }
}

// =========================================================================
// 1. HANZI ISLAND (96 characters — crisp precision pronunciation!)
// =========================================================================
const hanziBlocks = hanziSrc.split(/\{\s*\n\s*char:\s*'/).slice(1);
for (const block of hanziBlocks) {
  const char = block.split("'")[0];
  const rhyme = block.match(/rhyme:\s*'([^']+)'/)?.[1] || '';
  const meaning = block.match(/meaning:\s*'([^']+)'/)?.[1] || '';
  const sentence = block.match(/sentence:\s*'([^']+)'/)?.[1] || '';
  const wordsMatch = block.match(/words:\s*\[([^\]]+)\]/)?.[1] || '';
  const words = [...wordsMatch.matchAll(/'([^']+)'/g)].map((m) => m[1]);

  if (words.length > 0) {
    add('zh-CN', `${char}，${words[0]}的${char}。${rhyme}`, 'zh-hanzi');
    add('zh-CN', `${char}，${words.join('，')}`, 'zh-hanzi');
    add('zh-CN', `${char}，${words[0]}的${char}`, 'zh-hanzi');
    add('zh-CN', `听一听，下面哪一个是「${char}」字呀？${words[0]}的${char}。`, 'zh-hanzi');
    add('zh-CN', `${char}，${words[0]}。${meaning}`, 'zh-hanzi');
    add('zh-CN', `啵！答对啦！这就是「${char}」，${words[0]}！`, 'zh-lively');
    add('zh-CN', `太棒了！「${char}」就是${meaning}！`, 'zh-lively');
    add('zh-CN', `请找出念 ${words[0]} 的汉字宝宝！`, 'zh-hanzi');
    add('zh-CN', `答对啦！这就是${char}！送你四块神奇建造积木！`, 'zh-lively');
    for (const w of words) add('zh-CN', w, 'zh-hanzi');
  }
  add('zh-CN', sentence, 'zh-lively');
  add('zh-CN', `帮「${char}」字找到它的好朋友图片吧！`, 'zh-lively');
  add('zh-CN', `现在来写一写「${char}」字，先看绒绒写一遍哦。`, 'zh-lively');
  add('zh-CN', `太棒了，你把${char}字写得真漂亮！`, 'zh-lively');
  add('zh-CN', `答对啦！就是${char}！`, 'zh-lively');
}

// Word Connect pairs from HanziIsland
for (const m of hanziPageSrc.matchAll(/\['([^']+)',\s*'([^']+)',\s*'[^']+'\]/g)) {
  add('zh-CN', `${m[1]}${m[2]}`, 'zh-hanzi');
}

// =========================================================================
// 2. STORY HOUSE (4 illustrated interactive storybooks)
// =========================================================================
for (const book of BUILTIN_STORIES) {
  for (const line of bookAudio(book)) {
    const name = cast[line.speaker];
    VOICE_PROFILES[name] = {voice:'zh-CN-'+name+'Neural',rate:name==='Xiaoxiao'?'-8%':'-4%',pitch:'+0Hz'};
    entries.set(storyKey(line), {lang:'zh-CN',text:line.text,profile:name});
  }
}

// =========================================================================
// 3. ENGLISH CORNER (26 Phonics + 76 Theme Words + CVC + Letters -> AriaNeural)
// =========================================================================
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
  const [, word, zh, sentence] = m;
  add('en-US', word);
  add('en-US', `${word}. ${sentence}`);
  add('en-US', `Awesome! ${word}!`);
  // Chest reward speech for English words
  add('zh-CN', `太棒啦！${word}就是${zh}！送你四块建造积木！`, 'zh-lively');
}
const cvcRegex = /\{\s*word:\s*'([a-z]+)',\s*zh:/g;
for (const m of englishSrc.matchAll(cvcRegex)) {
  const w = m[1];
  add('en-US', w);
  add('en-US', `${w}! Great job!`);
}
for (let c = 97; c <= 122; c++) {
  add('en-US', String.fromCharCode(c));
}

// =========================================================================
// 4. MATH ISLAND & FOCUS CAMP
// =========================================================================
const [mathBeforeLogic, mathLogicPart = ''] = mathSrc.split('export const LOGIC_PROBLEMS');
for (const m of mathSrc.matchAll(/questionSpeech:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of mathSrc.matchAll(/story:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of mathSrc.matchAll(/hint:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of mathSrc.matchAll(/secretTip:\s*'([^']+)'/g)) add('zh-CN', `记住绒绒奥数大招口诀：${m[1]}`);
for (const m of mathBeforeLogic.matchAll(/explanation:\s*'([^']+)'/g)) {
  add('zh-CN', `答对啦！${m[1]}`);
  add('zh-CN', `呜呜呜！小火车出发啦！${m[1]}`);
}
for (const m of mathLogicPart.matchAll(/explanation:\s*'([^']+)'/g)) {
  add('zh-CN', `太聪明啦！${m[1]}`);
}
add('zh-CN', '哇！你把每一步指令都记在脑子里并按顺序完成了，上课一定超级专心！');
add('zh-CN', '差一点点！没关系，点上面的喇叭再听一遍绒绒的指令吧。');

// =========================================================================
// 5. ENCYCLOPEDIA HALL & INTERACTIVE SCIENCE LABS (NEW!)
// =========================================================================
const encyBlocks = encyDataSrc.split(/\{\s*\n\s*id:\s*'ency-/).slice(1);
for (const block of encyBlocks) {
  const title = block.match(/title:\s*'([^']+)'/)?.[1] || '';
  const summary = block.match(/summary:\s*\n?\s*'([^']+)'/)?.[1] || '';
  const factsMatch = block.match(/funFacts:\s*\[([\s\S]*?)\]/)?.[1] || '';
  const funFacts = [...factsMatch.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const question = block.match(/question:\s*'([^']+)'/)?.[1] || '';
  const explanation = block.match(/explanation:\s*'([^']+)'/)?.[1] || '';

  if (title && summary && funFacts.length > 0) {
    add('zh-CN', `${title}。${summary}。${funFacts.join('。')}`);
  }
  for (const f of funFacts) add('zh-CN', f);
  if (question) add('zh-CN', question);
  if (explanation) add('zh-CN', explanation);
}
add('zh-CN', '差一点点！再听听上面的百科小秘密，换一个选项试试吧！');

// Solar System planets in EncyclopediaLabs.tsx
const planetBlocks = encyLabsSrc.split(/\{\s*\n\s*name:\s*'/).slice(1);
for (const pb of planetBlocks) {
  const name = pb.split("'")[0];
  const order = pb.match(/order:\s*(\d+)/)?.[1];
  const fact = pb.match(/fact:\s*'([^']+)'/)?.[1];
  if (name && order && fact) {
    add('zh-CN', `${name}，排在第${order}位。${fact}`);
    add('zh-CN', `${name}。${fact}`);
  }
}

// Cycle Labs (Water, Butterfly, Solar Terms) in EncyclopediaLabs.tsx
for (const m of encyLabsSrc.matchAll(/title:\s*'([^']+)',\s*desc:\s*'([^']+)'/g)) {
  add('zh-CN', `${m[1]}。${m[2]}`);
}

// Magnet Lab lines
add('zh-CN', '啪嗒！一红一蓝，异极相吸，紧紧抱在一起啦！');
add('zh-CN', '哎呀弹开啦！同极相斥，两个一样的磁极会互相推开！');
add('zh-CN', '啪嗒！异极相吸，紧紧吸在一起啦！');
add('zh-CN', '哇，弹开啦！同极相斥，两个相同的磁极会互相推开！');

// =========================================================================
// 6. 3D SIX-ISLAND ARCHIPELAGO & 2D MAP PROMPTS (NEW!)
// =========================================================================
for (const m of islandQuestsSrc.matchAll(/speech:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of interactiveMapSrc.matchAll(/speech:\s*'([^']+)'/g)) add('zh-CN', m[1]);
add('zh-CN', '太棒啦！你和小兔子绒绒完成了知识寻宝、捡星星和亲手搭积木三大探险任务，获得超级大奖励！');
add('zh-CN', '差一点点！再仔细想想，点上面的喇叭可以再听一遍哦！');
add('zh-CN', '积木用完啦！快去找岛上发光的宝箱，答对一道小题目就能赢取新积木哦！');
add('zh-CN', '群岛漫游开始啦！和小兔子绒绒一起走跨海大桥去汉字岛、百科岛和数学岛，或者开小帆船扬帆出海去故事岛和英语岛吧！');
add('zh-CN', '群岛漫游开始啦！和小兔子绒绒一起走跨海大桥去汉字岛、百科岛、数学岛和积木岛，或者开小帆船去故事岛和英语岛吧！');
add('zh-CN', '哇！你和小兔子绒绒集齐了奇幻群岛全部三十颗闪亮星星，超级探险家大满贯！');
add('zh-CN', '哇！星星、月亮和萤火虫出来啦，奇幻岛变成童话夜景啦！');
add('zh-CN', '早安！彩虹和太阳公公升起来啦！');
add('zh-CN', '起飞啦！和小兔子绒绒一起环岛飞行看风景！');
add('zh-CN', '进入积木工坊啦！点草地或者点放前方，就能亲手搭建你的奇幻小屋！');
add('zh-CN', '百科小博士太厉害啦！送你五块神奇建造积木！');

// =========================================================================
// 6B. BRICK STUDIO ISLAND (6 Blueprints + Steps + Dynamic Demo + Free Build!)
// =========================================================================
for (const m of brickBpSrc.matchAll(/introSpeech:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of brickBpSrc.matchAll(/completeSpeech:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of brickBpSrc.matchAll(/name:\s*'([^']+)',\s*\n\s*emoji:/g)) {
  add('zh-CN', `来看${m[1]}的动态拼搭示例吧！还可以拖动爆炸滑块透视每一层积木哦！`);
}
for (const m of brickBpSrc.matchAll(/title:\s*'(第 \d+ 步[^']+)',\s*\n\s*tip:\s*'([^']+)'/g)) {
  add('zh-CN', `${m[1]}。${m[2]}`);
}
add('zh-CN', '进入自由搭建工坊啦！选好积木形状和颜色，点底板就能搭，拖动画布就能 360 度旋转！');
add('zh-CN', '太有创意啦！你的原创 3D 积木作品已经保存到展柜里啦！');

// =========================================================================
// 7. PET HOUSE, HOME PAGE & PARENT CENTER
// =========================================================================
for (const m of petSrc.matchAll(/reaction:\s*'([^']+)'/g)) add('zh-CN', m[1]);
for (const m of petSrc.matchAll(/name:\s*'([^']+)',\s*\n\s*slot:/g)) {
  add('zh-CN', `还差几颗小星星就可以解锁${m[1]}啦，加油哦！`);
  add('zh-CN', `戴上${m[1]}真神气！谢谢你！`);
}
add('zh-CN', '小星星还差一点点哦，去汉字岛、故事屋或英语角玩一关就能赚到星星啦！');
add('zh-CN', '嗨，小探险家！欢迎来到绒耳奇幻岛，我是小兔子绒绒。今天我们一起认汉字、听故事、还是玩英语小游戏呀？');
add('zh-CN', '哇！太厉害了小探险家！你完成了今天的全部奇幻冒险，打开神秘大宝箱，获得 10 颗闪亮小星星！');
add('zh-CN', '太棒啦！你把学到的本领用到了真实生活里，奖励你五颗大星星！');
add('zh-CN', '嗨，小探险家！这就是我们的绒耳奇幻岛全景地图！点地图上任意一座小岛，爸爸、宝贝和绒绒就会立刻飞过去探险哦！');
add('zh-CN', '你好呀，我是小兔子绒绒，中文朗读很清晰！');
add('en-US', 'Hello! I am Rongrong the little rabbit!');
add('zh-CN', '嘻嘻，摸摸长耳朵好舒服呀！我们今天一起学了好多本领！');
add('zh-CN', '哇，你真是我最棒的探险好朋友！');
add('zh-CN', '再多收集一点小星星，我们就可以换新帽子和脆甜胡萝卜啦！');
add('zh-CN', '每天认几个新汉字、听听绘本，上小学一定超轻松！');
add('zh-CN', '这是一幅超棒的画！');

// =========================================================================
// 9. ENGLISH SPEAKING THEATER (Picnic & Toy Shop EN + ZH Sandwich Hints!)
// =========================================================================
const theaterItems = [
  { id: 'apple', en: 'Apple', zh: '苹果', article: 'An apple' },
  { id: 'banana', en: 'Banana', zh: '香蕉', article: 'A banana' },
  { id: 'orange', en: 'Orange', zh: '橙子', article: 'An orange' },
  { id: 'pear', en: 'Pear', zh: '梨子', article: 'A pear' },
  { id: 'grapes', en: 'Grapes', zh: '葡萄', article: 'Some grapes' },
  { id: 'strawberry', en: 'Strawberry', zh: '草莓', article: 'A strawberry' },
  { id: 'ball', en: 'Ball', zh: '皮球', article: 'A ball' },
  { id: 'car', en: 'Car', zh: '小汽车', article: 'A car' },
  { id: 'bear', en: 'Bear', zh: '小熊', article: 'A bear' },
  { id: 'duck', en: 'Duck', zh: '小鸭子', article: 'A duck' },
  { id: 'kite', en: 'Kite', zh: '风筝', article: 'A kite' },
  { id: 'robot', en: 'Robot', zh: '机器人', article: 'A robot' },
];
const theaterColors = [
  { en: 'Red', zh: '红色' },
  { en: 'Yellow', zh: '黄色' },
  { en: 'Orange', zh: '橙色' },
  { en: 'Green', zh: '绿色' },
  { en: 'Purple', zh: '紫色' },
  { en: 'Blue', zh: '蓝色' },
];
for (const it of theaterItems) {
  add('en-US', it.en);
  add('zh-CN', it.zh, 'zh-lively');
  add('en-US', `${it.article}, please.`);
  add('zh-CN', `请给我${it.zh}`, 'zh-lively');
}
for (const c of theaterColors) {
  add('en-US', c.en);
  add('zh-CN', c.zh, 'zh-lively');
  add('en-US', `${c.en} cup`);
  add('zh-CN', `${c.zh}杯子`, 'zh-lively');
  add('en-US', `${c.en} box`);
  add('zh-CN', `${c.zh}礼盒`, 'zh-lively');
}
add('en-US', "Hello, little friend! Let's have a picnic!");
add('en-US', "Hooray! Our picnic is ready! You're awesome!");
add('en-US', 'Welcome to my toy shop! What do you like?');
add('en-US', 'Hooray! Your gift box is ready! Great job!');
add('en-US', 'Great job! You helped me!');
add('en-US', "Let's listen again and try together!");
add('en-US', "I couldn't hear you. Try again!");
// Ensure Chinese hints for Theme Words EN->ZH->EN sandwich mode are pre-generated too
for (const m of englishSrc.matchAll(/zh:\s*'([^']+)'/g)) {
  add('zh-CN', m[1], 'zh-lively');
}
void speakingTheaterSrc;

add('zh-CN','欢迎来到积木工坊岛！在这里可以 360 度旋转，跟着步骤搭火箭、小黄鸭和童话城堡！');
const storyOnly = process.argv.includes('--stories-only');
const list = [...entries.entries()].filter(([key])=>!storyOnly || key.startsWith('story|'));
const zhCount = list.filter(([, v]) => v.lang === 'zh-CN').length;
const enCount = list.filter(([, v]) => v.lang === 'en-US').length;
console.log(
  `Total clips: ${list.length} (zh-CN: ${zhCount}, en-US Aria: ${enCount}), force=${FORCE_REGEN}`
);

const manifest = {};
if (storyOnly) {
  const {AUDIO_MANIFEST} = await import('../src/data/audioManifest.ts');
  for (const [key,file] of Object.entries(AUDIO_MANIFEST)) {
    if (!key.startsWith('story|')) manifest[key] = file;
  }
}
const activeFilenames = new Set(Object.values(manifest));
const CONCURRENCY = 4;
let nextIndex = 0;
let generatedCount = 0;
let skippedCount = 0;
let failedCount = 0;

async function synthClip(text, profileKey, outPath, hash) {
  const { voice, rate, pitch } = VOICE_PROFILES[profileKey];
  const tmpMp3 = `/tmp/ronger_edge_${hash}.mp3`;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await execFileAsync(EDGE_TTS_BIN, [
        '--voice', voice,
        `--rate=${rate}`,
        `--pitch=${pitch}`,
        '--text', text,
        '--write-media', tmpMp3,
      ], { timeout: 25000 });

      await execFileAsync(FFMPEG_BIN, [
        '-y',
        '-i', tmpMp3,
        '-af', 'silenceremove=start_periods=1:start_threshold=-55dB:detection=peak',
        '-c:a', 'aac',
        '-b:a', '28k',
        '-ar', '24000',
        '-ac', '1',
        '-movflags', '+faststart',
        outPath,
      ], { timeout: 20000 });

      try { fs.unlinkSync(tmpMp3); } catch {}
      return true;
    } catch (err) {
      try { fs.unlinkSync(tmpMp3); } catch {}
      if (attempt === 4) {
        console.error(`FAILED [${profileKey}] ${text.slice(0, 30)}:`, err.message);
        return false;
      }
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
  return false;
}

async function worker() {
  while (nextIndex < list.length) {
    const idx = nextIndex++;
    const [key, { text, profile }] = list[idx];
    const hash = crypto.createHash('md5').update(key).digest('hex').slice(0, 10);
    const filename = `${hash}.m4a`;
    const m4aPath = path.join(outDir, filename);
    manifest[key] = filename;
    activeFilenames.add(filename);

    if (!FORCE_REGEN && fs.existsSync(m4aPath) && fs.statSync(m4aPath).size > 1200) {
      skippedCount++;
      continue;
    }

    const ok = await synthClip(text, profile, m4aPath, hash);
    if (ok) {
      generatedCount++;
    } else {
      failedCount++;
    }

    const done = generatedCount + skippedCount + failedCount;
    if (done % 100 === 0 || done === list.length) {
      console.log(`Progress: ${done}/${list.length} (generated=${generatedCount}, skipped=${skippedCount}, failed=${failedCount})`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

if (failedCount) throw new Error("Incomplete generation, keeping existing audio index");
// Clean up any orphaned .m4a files no longer referenced by manifest
let removedOrphans = 0;
for (const f of fs.readdirSync(outDir)) {
  if (process.argv.includes('--prune') && f.endsWith('.m4a') && !activeFilenames.has(f)) {
    fs.unlinkSync(path.join(outDir, f));
    removedOrphans++;
  }
}

// Only the reader needs the story index. Keep it out of the offline startup bundle.
for (const [file, name, story] of [
  ['audioManifest.ts', 'AUDIO_MANIFEST', false],
  ['storyAudio.ts', 'STORY_AUDIO', true],
]) {
  const subset = Object.fromEntries(Object.entries(manifest).filter(([key])=>key.startsWith('story|') === story));
  const source = '// Generated by scripts/generate-audio.mjs\nexport const ' + name +
    ': Record<string, string> = ' + JSON.stringify(subset, null, 2) + ';\n';
  fs.writeFileSync(path.join(root, 'src/data', file), source);
}

const files = fs.readdirSync(outDir).filter((f) => f.endsWith('.m4a'));
const totalBytes = files.reduce((acc, f) => acc + fs.statSync(path.join(outDir, f)).size, 0);
console.log(
  `Done! Generated: ${generatedCount}, Skipped: ${skippedCount}, Failed: ${failedCount}, Removed orphans: ${removedOrphans}, Total files: ${files.length}, Total size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`
);
if (failedCount > 0) {
  process.exitCode = 1;
}
