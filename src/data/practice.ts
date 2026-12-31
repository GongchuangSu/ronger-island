import { addApplications } from './applications.ts';
import { HANZI_LIST } from './hanziData.ts';
import { ENGLISH_WORDS } from './englishData.ts';
import { BALANCE_PROBLEMS, LOGIC_PROBLEMS, PATTERN_PROBLEMS } from './mathData.ts';

import { themes, themeId, skillName, type Subject } from './themes.ts';
export * from './themes.ts';

export interface Card {
  subject: Subject;
  topic: string;
  prompt: string;
  visual?: string;
  audio?: string;
  en?: boolean;
  choices: string[];
  answer: string;
  hint: string;
  explanation: string;
}

export const cards = new Map<string, Card>();
function options(answer: string, pool: string[], offset: number) {
  const others = [...new Set(pool)].filter(x => x !== answer);
  return [answer, others[offset % others.length], others[(offset + 1) % others.length]];
}
const chars = HANZI_LIST.map(h => h.char);
HANZI_LIST.forEach((h,i) => {
  for (const mode of ['listen','match']) {
    const listen = mode === 'listen';
    cards.set(mode + ':' + h.char, {
      subject:'hanzi', topic: (listen ? '听音辨字 · ' : '看图认字 · ') + h.char,
      prompt: listen ? '听一听，选出这个字' : '哪个字和图意相符？',
      visual: listen ? undefined : h.visualEmoji + ' ' + h.meaning.replaceAll(h.char,'□'),
      audio: listen ? h.words[0] + '的' + h.char : h.meaning,
      choices: options(h.char, chars, i), answer:h.char, hint:h.visualHint, explanation:h.sentence,
    });
  }
});
const pictures = ENGLISH_WORDS.map(w => w.emoji + ' ' + w.zh);
ENGLISH_WORDS.forEach((w,i) => {
  cards.set('word:' + w.id, {
    subject:'english', topic:'听音辨词 · ' + w.word, prompt:'听一听，选出对应的图片',
    audio:w.word, en:true, choices:options(pictures[i],pictures,i),
    answer:pictures[i], hint:w.word + ' · ' + w.zh, explanation:w.sentence + ' ' + w.sentenceZh,
  });
});
for (const p of [...BALANCE_PROBLEMS, ...LOGIC_PROBLEMS, ...PATTERN_PROBLEMS]) {
  const base = {subject:'math' as const, hint:p.hint, explanation:p.explanation};
  cards.set('math:' + p.id, 'sequence' in p ? {
    ...base, topic:'找规律 · ' + p.kind, prompt:'问号处应该填什么？',
    visual:p.sequence.map(s => s ?? '？').join('  '), choices:p.options, answer:p.answer,
  } : {
    ...base, choices:p.options.map(o=>o.label), answer:p.options.find(o=>o.value===p.answer)!.label,
    ...('clues' in p ? {
      topic:'天平推理 · '+p.level, prompt:p.question, audio:p.questionSpeech,
      visual:p.clues.map(c => c.left + ' = ' + c.right).join('\n'),
    } : {topic:p.tag + ' · ' + p.title, prompt:p.story, visual:p.visualLines.join('\n')}),
  });
}

themes.forEach((t,i) => {
  const w = ENGLISH_WORDS.find(x=>x.id===t.id)!;
  for (const level of [5,6,7] as const) {
    function add(subject:Subject, details:Omit<Card,'subject'|'topic'>) {
      cards.set(themeId(t.id,level,subject), {
        subject, topic:skillName(subject,level,t.id) + ' · ' + w.zh, ...details,
      });
    }
    add('hanzi', {
      prompt:level===5 ? '看看图，选出对应的汉字' : level===6 ? '哪个字能补全词语？' : t.clue + ' 猜一个字。',
      visual:level===5 ? w.emoji : level===6 ? t.word.replace(t.char,'□') : '',
      audio:level===5 ? t.word + '的' + t.char : undefined,
      choices:options(t.char,themes.map(x=>x.char),i), answer:t.char,
      hint:w.emoji + ' ' + t.word, explanation:t.word + '的「' + t.char + '」',
    });
    const n = 2 + i%4, m = 1 + i%3;
    const answer = level===5 ? n : level===6 ? n+m : n+m+2;
    if (i%2 && level===5) {
      const shapes = ['●','▲','■'];
      const shape = shapes[i%3];
      add('math',{prompt:'贴纸旁边是什么形状？找出一样的。',visual:w.emoji+' '+shape,
        choices:shapes,answer:shape,hint:'看看有没有尖角，数一数有几个角。',
        explanation:'找到了！是'+['圆形','三角形','正方形'][i%3]+'。'});
    } else if (i%2 && level===6) {
      const pair = i===3 ? w.emoji+' ⭐ ⭐' : w.emoji+' ⭐';
      add('math',{prompt:'贴纸排队，下一个是什么？',visual:pair+'  '+pair+'  ？',
        choices:[w.emoji,'⭐','🍀'],answer:w.emoji,hint:'找找哪一组重复出现了。',
        explanation:'每一组都是 '+pair+'，新的一组又从'+w.emoji+'开始。'});
    } else add('math', {
      prompt:level===5 ? '数一数，一共有几张贴纸？' : level===6 ?
        '有' + n + '张贴纸，又得到' + m + '张，现在有几张？' :
        '送出' + m + '张贴纸，又送出2张，还剩' + n + '张。原来有几张？',
      visual:level===5 ? w.emoji.repeat(n) : w.emoji + ' ' + w.zh + '贴纸',
      choices:[answer-1,answer,answer+1].map(String), answer:String(answer),
      hint:level===5 ? '用手指从左往右，一张一张数。' : level===6 ? w.emoji.repeat(n)+' + '+w.emoji.repeat(m) : '把送出的两次都加回来。',
      explanation:level===5 ? '一共'+n+'张！' : n+' + '+m+(level===7?' + 2':'')+' = '+answer,
    });
    const listen = level===5;
    const format = (id:string) => {
      const word = ENGLISH_WORDS.find(x=>x.id===id)!;
      return listen ? word.emoji : word.word.toLowerCase();
    };
    if (i%2 && level===6) {
      const first = w.word[0].toLowerCase();
      add('english',{prompt:'听单词，补上第一个字母',visual:w.emoji+' _'+w.word.slice(1),audio:w.word,en:true,
        choices:options(first,['m','r','b','f','s','t'],i),answer:first,hint:'第一个字母是 '+first,explanation:w.word+' · '+w.zh});
    } else add('english', {
      prompt:listen ? '听单词，找图片，再跟读一次' : level===6 ? '哪个单词和图片相配？' : '选一个单词补全句子',
      visual:listen ? undefined : level===6 ? w.emoji : w.sentence.replace(new RegExp(w.word,'i'),'____') + ' ' + w.emoji,
      audio:listen ? w.word : undefined, en:true, choices:options(format(t.id),themes.map(x=>format(x.id)),i),
      answer:format(t.id), hint:w.zh + ' · ' + w.word, explanation:w.sentence + ' ' + w.sentenceZh,
    });
  }
});

addApplications(cards);
