import type { Card } from './practice';
import { ENGLISH_WORDS } from './englishData.ts';
import { applicationId, themes, skillName, themeId, type Level, type Subject } from './themes.ts';

// Each row supplies a different context for the same target. Choices for
// sentence comprehension are deliberately independent of the daily word bank.
interface Scene {
  picture: string;
  phrase: string;
  clue: string;
  sentence: string;
  completion: string;
  distractors: [string,string];
  object: string;
  icon: string;
  english: string;
  meaning: string;
  alternatives: [string,string];
}
const scenes: Record<string,Scene> = {
  sun: {
    picture:'🌅', phrase:'生日', clue:'一年一次，吹蜡烛、吃蛋糕的那一天。',
    sentence:'这是我的小本子，每天写一篇____，记下今天的事。', completion:'日记', distractors:['月亮','花园'],
    object:'个面包', icon:'🥐', english:'The sun is behind a cloud.', meaning:'太阳在云后面', alternatives:['月亮在云后面','太阳在山下'],
  },
  moon: {
    picture:'🌕', phrase:'月饼', clue:'中秋节常吃的一种圆饼。',
    sentence:'明天是新年第一天，我要把____翻到新的一页。',completion:'月历',distractors:['月光','木门'],
    object:'盏灯笼',icon:'🏮',english:'I can see the moon above the house.',meaning:'月亮在房子上方',alternatives:['太阳在房子上方','月亮在树后面'],
  },
  fish: {
    picture:'🐠',phrase:'鱼缸',clue:'家里用来养水中小动物的玻璃容器。',
    sentence:'小猫来到河边，拿出____，在钩子上挂上饵。',completion:'鱼竿',distractors:['鱼缸','雨衣'],
    object:'个贝壳',icon:'🐚',english:'Two fish swim under the boat.',meaning:'两条鱼在船下游',alternatives:['两只鸟在船上飞','一条鱼在船下游'],
  },
  rain: {
    picture:'☔',phrase:'雨衣',clue:'天上掉水滴时，穿在身上挡水的衣服。',
    sentence:'水洼很深，我穿上____，脚就不会湿了。',completion:'雨靴',distractors:['雨衣','花帽'],
    object:'把伞',icon:'☂️',english:'We hear the rain on the roof.',meaning:'听见雨落在屋顶上',alternatives:['听见鸟在屋顶上唱歌','看见雨落在草地上'],
  },
  tree: {
    picture:'🪵',phrase:'木马',clue:'游乐场里可以骑上去转圈的玩具，也叫旋转什么？',
    sentence:'小熊把一块块____叠起来，搭出一座小城堡。',completion:'积木',distractors:['木耳','小鸟'],
    object:'个苹果',icon:'🍎',english:'A red kite is in the tree.',meaning:'树上有一只红风筝',alternatives:['树上有一只蓝风筝','花旁有一只红风筝'],
  },
  bird: {
    picture:'🦜',phrase:'鸟窝',clue:'长翅膀的小动物用树枝搭的家。',
    sentence:'清晨，树上传来一阵清脆的____，像在唱歌。',completion:'鸟鸣',distractors:['鸟蛋','木头'],
    object:'根羽毛',icon:'🪶',english:'The bird is on the fence.',meaning:'小鸟站在篱笆上',alternatives:['小鸟站在屋顶上','小猫站在篱笆上'],
  },
  flower: {
    picture:'🌻',phrase:'花园',clue:'种着玫瑰和向日葵的园子。',
    sentence:'春风吹过，一片粉红色的____从桃树上飘下来。',completion:'花瓣',distractors:['花盆','木船'],
    object:'只蝴蝶',icon:'🦋',english:'A bee lands on a yellow flower.',meaning:'蜜蜂落在黄花上',alternatives:['蝴蝶落在黄花上','蜜蜂落在红花上'],
  },
};

type Details = Omit<Card,'subject'|'topic'>;
function mathCard(i:number,level:Level,scene:Scene): Details {
  const {object,icon}=scene;
  if (level===5 && i%2) {
    const [item,shape,why]=i===1 ? ['硬币的正面','●','圆形的边是弯的，没有角'] :
      i===3 ? ['三角尺的外轮廓','▲','三角形有三条边、三个角'] :
      ['四条边一样长、四个角都是直角的地砖','■','正方形有四条一样长的边和四个直角'];
    return {prompt:item+'像哪个图形？',choices:['●','▲','■'],answer:shape,
      hint:'用手沿着边画一圈，数数有几个角。',explanation:why+'。'};
  }
  if (level===6 && i%2) {
    const group=i===3?[icon,'🎀','🎀']:[icon,'🎀'];
    const line=[...group,...group,...group];
    const gap=i===1?3:4;
    const answer=line[gap];
    line[gap]='？';
    return {prompt:'装饰带破了一个洞，缺的是哪一块？',visual:line.join(' '),
      choices:[icon,'🎀','🔔'],answer,hint:'把开头的一组圈起来，再找相同的位置。',
      explanation:'每组是 '+group.join(' ')+'，空缺处是这一组的第 '+(gap%group.length+1)+' 块。'};
  }
  const a=3+(i%3), b=2+(i%2), c=1+(i%3);
  const total=level===5?a:level===6?a+b:a+b+c;
  const choices=[total-1,total,total+1].map(String);
  const answer=String(total);
  if(level===5) return {prompt:'只数'+object.slice(1)+'，有多少？',visual:icon.repeat(2)+' ⭐ '+icon.repeat(a-2),
    answer,choices,hint:'跳过星星，数过一个就指一下。',explanation:'左边 2'+object+'，右边 '+(a-2)+object+'，一共 '+total+object+'。'};
  if(level===6) return {prompt:'左边有 '+a+object+'，右边有 '+b+object+'。合起来有多少？',
    visual:icon.repeat(a)+' ｜ '+icon.repeat(b),answer,choices,hint:'先数左边，再从这个数接着往下数。',
    explanation:'把两边合起来，'+a+' + '+b+' = '+total+'。'};
  return {prompt:'从一张大图里剪下 '+b+object+'，又剪下 '+c+object+'，图上还剩 '+a+object+'。原来画了多少？',
    visual:icon+' ？ − '+b+' − '+c+' = '+a,answer,choices,hint:'从最后剩下的数量出发，把两次剪下的都放回去。',
    explanation:'先还原第二次，再还原第一次，'+a+' + '+c+' + '+b+' = '+total+'。'};
}

export function addApplications(cards: Map<string,Card>) {
  const words=themes.map(t=>ENGLISH_WORDS.find(w=>w.id===t.id)!);
  themes.forEach((t,i)=>{
    const s=scenes[t.id], w=words[i];
    const others=[1,3].map(offset=>(i+offset)%themes.length);
    for(const level of [5,6,7] as const) {
      function add(subject:Subject,details:Details) {
        const source=themeId(t.id,level,subject);
        const id=applicationId(source);
        if(!cards.has(source)||cards.has(id)) throw new Error('场景题关联异常 '+source);
        const skill=subject==='english' && level===7 ? '读句选意' :
          subject==='hanzi' && level===7 ? '语境选词' : skillName(subject,level,t.id);
        cards.set(id,{subject,topic:'换个场景 · '+skill+' · '+t.word,...details});
      }
      add('hanzi',level===7 ? {
        prompt:'哪个词放在句子里最合适？',visual:s.sentence,choices:[s.completion,...s.distractors],
        answer:s.completion,hint:'读一读空格前后，想想这里要说什么。',explanation:s.sentence.replace('____',s.completion),
      } : {
        prompt:level===5?'看看这张新图，给它选个字。':s.clue+' 空里填哪个字？',
        visual:level===5?s.picture:s.phrase.replace(t.char,'□'),
        answer:t.char,choices:[t.char,...others.map(n=>themes[n].char)],
        hint:level===5?'想一想「'+t.word+'」里的字。':s.picture+' '+t.word,
        explanation:'「'+t.char+'」还可以用在「'+s.phrase+'」里。',
      });
      add('math',mathCard(i,level,s));
      const word=w.word.toLowerCase();
      if(level===5) {
        const pictures=['🌞','🌜','🐠','☔','🌲','🦜','🌻'];
        add('english',{prompt:'听单词，帮它找到新图标。',audio:w.word,en:true,
          choices:[pictures[i],...others.map(n=>pictures[n])],answer:pictures[i],
          hint:w.word+' · '+w.zh,explanation:w.word+' · '+w.zh});
      } else if(level===6 && i%2) {
        const example=i===1?'Milk':i===3?'Red':'Ball';
        add('english',{prompt:'听新单词，选出开头的小写字母。',audio:example,en:true,
          choices:['m','r','b'],answer:word[0],hint:'和 '+w.word+' 的开头一样。',
          explanation:example+' · 和 '+w.word+' 都以字母 '+word[0]+' 开头。'});
      } else if(level===6) {
        add('english',{prompt:'看英文标签，找出要贴的图。',visual:word,en:true,
          choices:[w.emoji,...others.map(n=>words[n].emoji)],answer:w.emoji,
          hint:'这个词表示「'+w.zh+'」。',explanation:w.word+' · '+w.zh});
      } else {
        add('english',{prompt:'读一读，哪句话和英文意思一样？',visual:s.english,en:true,
          choices:[s.meaning,...s.alternatives],answer:s.meaning,hint:'先找 '+word+'，再留意数量、颜色或位置。',
          explanation:s.english+' '+s.meaning+'。'});
      }
    }
  });
}
