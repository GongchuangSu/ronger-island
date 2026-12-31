import { validStory } from './storyValidation.ts';
import type { AiConfig, StoryBook } from '../types';

interface GeneratedStoryPayload {
  title: string;
  subtitle: string;
  pages: {
    id: string;
    text: string;
    choices?: { label: string; emoji: string; nextPageId: string; feedback: string }[];
    nextPageId?: string;
  }[];
  quiz: {
    question: string;
    options: { label: string; emoji: string; isCorrect: boolean }[];
    encouragement: string;
  }[];
}

const COVER_POOL = [
  '/images/story-sun.jpg',
  '/images/story-water.jpg',
  '/images/story-rain.jpg',
  '/images/story-starboat.jpg',
];

export function storyEndpoint(config: AiConfig) {
  const base = new URL(config.baseUrl.trim());
  const local = base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname);
  if ((!local && base.protocol !== 'https:') || base.username || base.password || base.search || base.hash) {
    throw new Error('请使用不带登录信息、查询参数或片段的 HTTPS 地址或本机地址');
  }
  const model = config.model.trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(model)) throw new Error('请检查模型名称');
  const path = config.provider === 'gemini'
    ? '/v1beta/models/' + encodeURIComponent(model) + ':generateContent'
    : '/chat/completions';
  base.pathname = base.pathname.replace(/\/+$/, '') + path;
  return base.href;
}

export async function generateAiStory(
  config: AiConfig,
  params: { theme: string; targetChars: string[] },
  signal?: AbortSignal
): Promise<StoryBook> {
  if (!config.apiKey.trim()) {
    throw new Error('请先在家长中心填写 AI API Key');
  }

  const charsStr = params.targetChars.length > 0 ? params.targetChars.join('、') : '日、月、水、火、山、花';
  const prompt = `你是一位温柔的儿童绘本作家，正在为即将上小学（5-7岁）的孩子创作一篇有声互动故事。
主角是可爱的小兔子绒绒。
故事主题：${params.theme}
请尽量在故事正文里自然融入这些汉字：${charsStr}。
语言简短生动、温暖积极、每页 35-60 字，适合大声朗读。
请严格返回纯 JSON（不要 markdown 代码块），结构如下：
{
  "title": "故事标题（不超过12字）",
  "subtitle": "一句话介绍",
  "pages": [
    { "id": "p1", "text": "第一页故事...", "nextPageId": "p2" },
    {
      "id": "p2",
      "text": "第二页遇到有趣的选择...",
      "choices": [
        { "label": "选项A（简短）", "emoji": "🌈", "nextPageId": "p3a", "feedback": "绒绒开心地选择了A！" },
        { "label": "选项B（简短）", "emoji": "⭐", "nextPageId": "p3b", "feedback": "真勇敢，我们试试B吧！" }
      ]
    },
    { "id": "p3a", "text": "选择A后的奇妙发现...", "nextPageId": "p4" },
    { "id": "p3b", "text": "选择B后的奇妙发现...", "nextPageId": "p4" },
    { "id": "p4", "text": "温暖快乐的结局..." }
  ],
  "quiz": [
    {
      "question": "一个简单有趣的故事小问题？",
      "options": [
        { "label": "正确选项", "emoji": "🦊", "isCorrect": true },
        { "label": "干扰选项1", "emoji": "🎈", "isCorrect": false },
        { "label": "干扰选项2", "emoji": "🍎", "isCorrect": false }
      ],
      "encouragement": "答对啦！你听得真仔细！"
    }
  ]
}`;

  let rawText = '';
  const url = storyEndpoint(config);
  const request = { signal, redirect: 'error' as const, credentials: 'omit' as const, referrerPolicy: 'no-referrer' as const };
  if (config.provider === 'gemini') {
    const res = await fetch(url, {
      ...request, method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey.trim(),
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) {
      throw new Error(`AI 请求失败（HTTP ${res.status}），请检查 API Key 或网络`);
    }
    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else {
    const model = config.model.trim() || 'gpt-4o-mini';
    const res = await fetch(url, {
      ...request, method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: '你只输出合法的 JSON 字符串，不输出任何额外说明或代码块标记。' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.8,
      }),
    });
    if (!res.ok) {
      throw new Error(`AI 请求失败（HTTP ${res.status}），请检查接口地址或 API Key`);
    }
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  }

  if (typeof rawText !== 'string' || rawText.length > 64000) throw new Error('无效的故事响应');
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as GeneratedStoryPayload;
  const cover = COVER_POOL[Math.floor(Math.random() * COVER_POOL.length)];

  const book: StoryBook = {
    id: `ai-story-${Date.now()}`,
    title: parsed.title,
    subtitle: parsed.subtitle,
    coverImage: cover,
    targetChars: params.targetChars.slice(0, 8),
    isAiGenerated: true,
    pages: parsed.pages.map((p, idx) => ({
      id: p.id, text: p.text, nextPageId: p.nextPageId,
      choices: p.choices === undefined ? undefined : p.choices.map(({label, emoji, nextPageId, feedback}) =>
        ({label, emoji, nextPageId, feedback})),
      illustration: COVER_POOL[idx % COVER_POOL.length],
    })),
    quiz: parsed.quiz.map(({question, options, encouragement}) => ({
      question, encouragement, options: options.map(({label, emoji, isCorrect}) => ({label, emoji, isCorrect})),
    })),
  };
  if (!validStory(book)) throw new Error('故事的页面或题目不完整，请重新生成。');
  return book;
}
