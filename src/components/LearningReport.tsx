import { CoursePath } from './CoursePath';
import { cards, labels, skillName } from '../data/practice';
import { useApp } from '../store/AppContext';
import { evidence, followUps, planFor, report } from '../utils/learning';

const guidance = {
  hanzi: '换一个含有这个字的词，先让孩子听，再请孩子指出对应的字。',
  math: '用积木摆出题目里的关系，请孩子边摆边说，再换一组数量试试。',
  english: '先遮住单词，让孩子听音找图。换一张图片，再请孩子说出单词。',
};

export function LearningReport() {
  const {state,updateSettings,startPractice} = useApp();
  const plan = planFor(state);
  const data = report(state.learning,state.dailyQuest.date);
  const follow = followUps(state);
  const prior = report(state.learning,state.dailyQuest.date,true).stats;
  const items = evidence(state.learning,state.dailyQuest.date);
  const byId = new Map(items.map(item=>[item.id,item]));
  const focus = data.pending.slice(0,3).map(id=>byId.get(id)!);
  const words = items.filter(item=>item.id.startsWith('word:'));
  const weekBatch = plan.weekly.slice(0,plan.age-4);
  return <section tabIndex={-1} id="daily-report" className="bg-white border border-[#E6DFD1] rounded-3xl p-5 sm:p-7 space-y-4 text-[#1F2D3A]">
    <h2 className="font-extrabold text-xl">每日计划 · {plan.theme.word}</h2>
    <div className="flex flex-wrap gap-2 items-center">
      <span>起步年龄</span>
      {([5,6,7] as const).map(age=><button key={age} aria-pressed={plan.age===age}
        onClick={()=>updateSettings({age})}
        className={'font-bold rounded-xl px-4 py-3 '+(plan.age===age?'bg-[#18774F] text-white':'bg-slate-100')}>
        {age} 岁
      </button>)}
      <label className="flex gap-2 items-center p-2">
        <input type="checkbox" checked={state.settings.adaptive!==false}
          onChange={e=>updateSettings({adaptive:e.target.checked})}/>自动调整难度
      </label>
    </div>
    <p>{plan.steps.map(s=>skillName(s.subject,s.level,plan.theme.id)).join(' → ')}，计划优先复测 {plan.reviews.length} 题。</p>
    <p className="text-sm text-[#526475]">开启后，按前七天的表现优先练习薄弱科目。自选场景题不参与调档。每科至少有 4 条记录才调整，首次独立答对率低于 60% 降一档，达到 90% 升一档。调整范围为 5 至 7 岁。</p>
    <details className="rounded-2xl bg-slate-50 p-4">
      <summary className="font-bold cursor-pointer">今天为什么这样排？</summary>
      {plan.steps.map(step=>{
        const s = prior.find(row=>row.subject===step.subject)!;
        const reason = state.settings.adaptive===false ? '已固定年龄档' : s.total<4 ? '样本不足，沿用起步档' :
          step.level>plan.age ? '升一档' : step.level<plan.age ? '降一档' : '保持起步档';
        return <p className="mt-2" key={step.id}>{labels[step.subject]} · {step.level} 岁档 · {reason}
          {s.total>0 && '（此前七天独立答对 '+s.right+'/'+s.total+'）'}</p>;
      })}
      <p className="mt-2 text-sm">先复测待巩固题，等得更久的优先。同一天进入清单的题，优先练近期出错或需要帮助次数更多的。剩余名额用于七日复测，与今日主题重合的题只做一次。</p>
    </details>
    <CoursePath key={state.dailyQuest.date} />
    <h3 className="font-bold text-lg">近七天练习报告 · 练习 {data.days} 天</h3>
    <div className="grid gap-3 md:grid-cols-3">
      {data.stats.map(s=><div className="bg-[#EFF8F5] rounded-2xl p-4 space-y-1" key={s.subject}>
        <h4 className="font-bold">{labels[s.subject]}</h4>
        {s.total ? <>
          <p>首次独立答对 <strong>{s.right}/{s.total}</strong></p>
          <p>提示后首次答对 {s.help}</p>
          <p>首次答错 {s.wrong}，当天订正 {s.corrected}</p>
        </> : <p>暂无答题记录</p>}
      </div>)}
    </div>
    <div className="rounded-2xl bg-[#FFF7E8] p-4 space-y-2">
      <h3 className="font-bold text-lg">同一道题，换一天还能答对吗？</h3>
      <p>待巩固 {data.pending.length} 题 · 独立答对一次 {items.filter(x=>x.status==='once').length} 题 · 跨日连续答对 {items.filter(x=>x.status==='repeated').length} 题</p>
      <p className="text-sm">只看最近 30 天每题每天的首次作答。连续两次或更多次在不同日期独立答对，才算跨日连续答对。答错或需要帮助后重新累计，未解决的旧题继续保留。</p>
      <p>英语词卡累计接触 {state.learnedEnglishWords.length} 个。近 30 天听音选图跨日连续答对 {words.filter(x=>x.status==='repeated').length} 个。点读词卡不计入答对次数。</p>
      {items.length>0 && <details>
        <summary className="cursor-pointer font-bold py-2">查看逐题依据</summary>
        <ul className="max-h-64 overflow-auto divide-y divide-amber-200">
          {items.map(item=><li key={item.id} className="py-2">
            <strong>{cards.get(item.id)!.topic}</strong> · {item.date}
            <p>{item.streak ? '连续独立答对 '+item.streak+' 个作答日' :
              !item.last ? '待复测，明细已过期' : item.last.result==='help' ? '在帮助下答对' :
                item.last.result==='right' ? '首次答对，后续需巩固' : item.last.solved ? '首次答错，已订正' : '首次答错，待订正'}</p>
          </li>)}
        </ul>
      </details>}
    </div>
    <p>隔天复测独立答对 {data.passed}/{data.reviews} · 待巩固 {data.pending.length} 题</p>
    <div className="bg-sky-50 p-4 rounded-2xl space-y-2">
      <h4 className="font-bold">隔了一天或一周，还能自己答对吗？</h4>
      {([['次日错题复测', follow.tomorrow], ['七日知识保持', follow.week]] as const).map(([label, metric]) =>
        <p key={label}>{label} · {metric.tested ? metric.passed + '/' + metric.tested + ' 独立答对' : '暂无复测'}
          {metric.missed > 0 && ' · 未测 ' + metric.missed + ' 题'}</p>)}
      <p className="text-sm">只比较近七天到期的同一道题。次日看答错或用过提示的题，第七天看首次独立答对的题。未测题单列。</p>
      {follow.week.tested>0 && <p>七日复测的 {follow.week.tested} 题中，有 {follow.practicedBetween} 题在两次测验之间也练过。结果仅反映同题表现。</p>}
      {weekBatch.length>0 && <button className="rounded-full bg-sky-800 text-white font-bold px-5 py-3"
        onClick={()=>startPractice(weekBatch)}>开始七日复测（{weekBatch.length} 题）</button>}
      <p>主题题首次独立完成 {follow.total ? follow.independent + '/' + follow.total : '暂无记录'} · 自报家长帮助 {follow.assisted} 题</p>
      <p>离屏生活任务自报完成 {follow.offline} 天</p>
    </div>
    {focus.length>0 && <div className="space-y-2">
      <h4 className="font-bold">接下来练什么？</h4>
      {focus.map(item=><p key={item.id}>{cards.get(item.id)!.topic} · {item.last ?
        '近 30 天有 '+item.misses+' 天答错或需要帮助' : '较早的待复测题'}</p>)}
      <p className="text-sm text-[#526475]">{guidance[focus[0].subject]}</p>
    </div>}
    {data.due.length>0 && <button className="bg-[#18774F] text-white px-5 py-3 font-bold rounded-full"
      onClick={()=>startPractice(data.due)}>开始隔天复测（{data.due.length} 题）</button>}
    <p className="text-sm text-[#526475]">含今天，每题每天按第一次作答统计。范围包括主题题、场景应用题、汉字听辨与配对、英语听音选图和固定数学选择题。仅保存在本机，保留最近 30 天答题记录和未通过复测的题号。</p>
    <p className="bg-amber-50 p-4 rounded-xl">今日亲子挑战 · {plan.theme.activity}</p>
  </section>;
}
