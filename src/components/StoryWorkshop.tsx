import { useEffect, useRef, useState } from 'react';
import { HANZI_LIST } from '../data/hanziData';
import { useApp } from '../store/AppContext';
import { DEFAULT_STATE } from '../store/defaults';
import { generateAiStory, storyEndpoint } from '../utils/aiStory';
import type { AiConfig, StoryBook } from '../types';

const field = 'block w-full mt-1 rounded-xl border border-stone-300 px-3 py-3 bg-white';
const action = 'rounded-full bg-[#176E4A] px-5 py-3 font-bold text-white disabled:opacity-50';
const defaults = DEFAULT_STATE.settings.ai;

export function StoryWorkshop() {
  const { state, addAiStory, setActiveTab } = useApp();
  const [config, setConfig] = useState<AiConfig>(defaults);
  const [theme, setTheme] = useState('绒绒和小熊去公园野餐');
  const [personalize, setPersonalize] = useState(false);
  const [draft, setDraft] = useState<StoryBook | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const preview = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (draft) preview.current?.focus(); }, [draft]);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  const learned = HANZI_LIST.filter(h => state.hanziProgress[h.char]?.mastered).slice(0, 6).map(h => h.char);
  const targetChars = personalize && learned.length ? learned : ['日','月','水','火','山','花'];
  let endpoint = '';
  try { endpoint = storyEndpoint(config); } catch { /* Display inline validation while editing. */ }

  async function create() {
    if (request.current || !endpoint || !theme.trim() || !config.apiKey.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    setBusy(true);
    setMessage('');
    try {
      const book = await generateAiStory(config, { theme: theme.trim(), targetChars }, controller.signal);
      if (request.current === controller && !controller.signal.aborted) setDraft(book);
    } catch {
      if (request.current === controller) {
        setMessage(controller.signal.aborted ? '请求超时，未保存故事。' : '请求失败或绘本内容不完整，未保存。可继续阅读内置绘本。');
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  return <section tabIndex={-1} id="story-workshop" className="scroll-mt-20 rounded-3xl bg-white p-5 sm:p-7 border border-stone-200 space-y-4 text-[#1F2D3A] break-words">
    <h2 className="text-xl font-extrabold">家长创作绘本</h2>
    {draft ? <>
      <h3 ref={preview} tabIndex={-1} className="scroll-mt-24 font-bold text-lg">待审核 · {draft.title}</h3>
      <p>{draft.subtitle}</p>
      {draft.pages.map(p => <article key={p.id} className="rounded-xl p-4 bg-amber-50">
        <strong>{p.id}</strong> {p.text} {p.nextPageId && ' → ' + p.nextPageId}
        {p.choices?.map((c,i) => <p key={i}>{c.emoji} {c.label} → {c.nextPageId} · {c.feedback}</p>)}
      </article>)}
      {draft.quiz.map((q,i) => <article key={i} className="rounded-xl p-4 bg-green-50">
        <strong>{q.question}</strong>
        {q.options.map(o => <p key={o.label}>{o.emoji} {o.label} {o.isCorrect && '（正确答案）'}</p>)}
        <p>{q.encouragement}</p>
      </article>)}
      <p>请逐页核对内容、分支和答案。确认后孩子才能在故事屋看到这本书。</p>
      {state.aiStories.length >= 12 && <p>书架已满，加入后将移除最早的一本自创绘本。</p>}
      <button className={action} onClick={() => {
        addAiStory(draft);
        setDraft(null);
        setMessage('已加入故事屋。');
      }}>审核通过，加入故事屋</button>
      <button className="p-3 font-bold" onClick={() => setDraft(null)}>丢弃草稿</button>
    </> : <>
      <p>可选功能。密钥仅在当前家长页面使用，离开即清除。切换服务商或修改地址后须重新填写。</p>
      <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-4 min-w-0">
        <label>服务商<select className={field} value={config.provider}
          onChange={e => setConfig(e.target.value === 'gemini'
            ? {provider:'gemini', model:'gemini-2.0-flash', baseUrl:'https://generativelanguage.googleapis.com', apiKey:''}
            : defaults)}>
          <option value="openai">OpenAI 兼容</option><option value="gemini">Gemini</option>
        </select></label>
        <label>模型名称<input className={field} value={config.model} onChange={e => setConfig({...config, model:e.target.value})}/></label>
        <label>接口地址<input className={field} value={config.baseUrl} onChange={e => setConfig({...config, baseUrl:e.target.value, apiKey:''})}/></label>
        <label>API Key<input type="password" autoComplete="off" className={field} value={config.apiKey}
          onChange={e => setConfig({...config, apiKey:e.target.value})}/></label>
        <label className="sm:col-span-2">故事主题（请勿填写姓名等个人信息）
          <input maxLength={80} className={field} value={theme} onChange={e => setTheme(e.target.value)}/>
        </label>
        {!!learned.length && <label><input type="checkbox" checked={personalize}
          onChange={e => setPersonalize(e.target.checked)}/> 使用已掌握的汉字（最多 6 个）</label>}
      </fieldset>
      <div className="bg-amber-50 p-4 rounded-xl space-y-1 text-sm">
        {endpoint ? <p>接收地址 <strong className="break-all">{endpoint}</strong></p> :
          <p role="alert">请检查模型和接口地址。仅支持 HTTPS 或本机地址，不可包含账号、查询参数或片段。</p>}
        <p>将发送密钥、模型名、固定创作指令、主题「{theme}」和汉字「{targetChars.join('、')}」。不会自动发送昵称、成绩或录音。</p>
      </div>
      {busy ? <button className={action} onClick={() => {
        request.current?.abort();
        request.current = null;
        setBusy(false);
        setMessage('已取消，未保存。');
      }}>取消生成</button> :
        <button className={action} disabled={!endpoint || !theme.trim() || !config.apiKey.trim()} onClick={create}>确认发送，生成草稿</button>}
      {message && <p role="status">{message}</p>}
      <button className="p-3 font-bold text-[#176E4A]" onClick={() => { setActiveTab('story'); window.scrollTo(0,0); }}>去故事屋阅读</button>
    </>}
  </section>;
}
