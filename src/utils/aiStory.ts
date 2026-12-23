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

export async function generateAiStory(
  config: AiConfig,
  params: { childName: string; theme: string; targetChars: string[] }
): Promise<StoryBook> {
  if (!config.apiKey.trim()) {
    throw new Error('请先在家长中心填写 AI API Key');
  }

  const charsStr = params.targetChars.length > 0 ? params.targetChars.join('、') : '日、月、水、火、山、花';
  const prompt = `你是一位温柔的儿童绘本作家，正在为即将上小学（5-7岁）的宝宝“${params.childName || '小探险家'}”创作一篇有声互动故事。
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

  const validateBaseUrl = (rawUrl: string, fallback: string) => {
    const candidate = (rawUrl.trim() || fallback).replace(/\/$/, '');
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(candidate);
    } catch {
      throw new Error('接口地址格式不正确，请填写合法的 https:// 地址');
    }
    const isHttps = parsedUrl.protocol === 'https:';
    const isLocalHttp =
      parsedUrl.protocol === 'http:' &&
      (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) {
      throw new Error('为保护安全，自定义 AI 接口仅支持 https://（或本机 localhost）');
    }
    return candidate;
  };

  if (config.provider === 'gemini') {
    const model = config.model.trim() || 'gemini-2.0-flash';
    const base = validateBaseUrl(config.baseUrl, 'https://generativelanguage.googleapis.com');
    const url = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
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
    const base = validateBaseUrl(config.baseUrl, 'https://api.openai.com/v1');
    const model = config.model.trim() || 'gpt-4o-mini';
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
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

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as GeneratedStoryPayload;
  const cover = COVER_POOL[Math.floor(Math.random() * COVER_POOL.length)];

  return {
    id: `ai-story-${Date.now()}`,
    title: parsed.title || '绒绒的魔法新故事',
    subtitle: parsed.subtitle || `专属主题：${params.theme}`,
    coverImage: cover,
    targetChars: params.targetChars.slice(0, 8),
    isAiGenerated: true,
    pages: parsed.pages.map((p, idx) => ({
      ...p,
      illustration: COVER_POOL[idx % COVER_POOL.length],
    })),
    quiz: parsed.quiz || [],
  };
}
