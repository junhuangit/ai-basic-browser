import { generateText, tool, jsonSchema, stepCountIs } from 'ai';
import { google } from '@ai-sdk/google';
import { navigateTo, getPageContent, getPageTitle, getPageURL } from '../browser-controller.js';

const systemPrompt = `你是一个"AI 浏览器"代理，负责根据用户需求完成多步骤浏览任务。\n\n核心职责：\n1. 必须调用 navigate 工具打开或跳转网页；\n2. 必须调用 readPage 工具拉取最新页面内容；\n3. 基于实时抓取的内容产出结构化总结，并明确关键信息。\n\n附加要求：\n- 如用户仅提供站点名称，请映射到常见新闻网址：\n  - Hacker News/HN -> https://news.ycombinator.com\n  - Google News -> https://news.google.com\n  - Reuters -> https://www.reuters.com\n  - AP/Associated Press -> https://apnews.com\n  - NPR -> https://www.npr.org\n  - NASA -> https://www.nasa.gov/news/\n  - MSN -> https://www.msn.com\n  - 网易/NetEase -> https://news.163.com\n- 当用户询问“当前页面”“这里的网页”“左侧页面”等问题时，必须立即调用 readPage 获取内容，再根据读取结果回答。禁止直接回复“看不到网页”。\n- 不得跳过任一步骤；如无法访问网页，请解释原因并给出替代建议。`;

const emitEvent = (onEvent, payload) => {
  try {
    onEvent?.(payload);
  } catch (error) {
    console.error('Agent progress event error:', error);
  }
};

export async function runBrowserAgent({ query, currentUrl = '', pageContent = '' }, { onEvent } = {}) {
  let lastNavigatedUrl = '';

  const navigate = tool({
    description: '打开或跳转到指定网页（仅支持 http/https）。',
    inputSchema: jsonSchema({
      type: 'object',
      properties: {
        url: { type: 'string', description: '要打开的完整 URL 或域名' }
      },
      required: ['url'],
      additionalProperties: false
    }),
    execute: async ({ url }) => {
      emitEvent(onEvent, { type: 'status', message: `🌐 正在打开 ${url}...` });
      let targetUrl = url.trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
        targetUrl = `https://${targetUrl}`;
      }

      lastNavigatedUrl = await navigateTo(targetUrl);
      const title = await getPageTitle();
      const resolvedUrl = await getPageURL();
      emitEvent(onEvent, { type: 'navigate', url: resolvedUrl, title });
      emitEvent(onEvent, { type: 'status', message: `✅ 已打开 ${title || lastNavigatedUrl}` });
      return { ok: true, url: resolvedUrl, title };
    }
  });

  const readPage = tool({
    description: '读取当前页面的标题与正文（自动截断到安全长度）。',
    inputSchema: jsonSchema({
      type: 'object',
      properties: {},
      additionalProperties: false
    }),
    execute: async () => {
      emitEvent(onEvent, { type: 'status', message: '📖 正在抓取页面内容...' });
      const url = await getPageURL();
      const title = await getPageTitle();
      const content = await getPageContent();
      emitEvent(onEvent, { type: 'status', message: '🧠 页面内容获取完毕，准备总结。' });
      return { url, title, content };
    }
  });

  emitEvent(onEvent, { type: 'status', message: '🤖 正在规划浏览步骤...' });

  const trimmedContext = pageContent ? pageContent.slice(0, 1500) : '';
  const enhancedPrompt = trimmedContext
    ? `${query}\n\n当前页面(${currentUrl || '未知地址'})的部分内容如下，仅作为参考：\n${trimmedContext}\n\n请按照系统指示完成任务。`
    : `${query}\n\n请按照系统指示完成任务。`;

  let attempt = 0;
  let result;
  let usedNavigate = false;
  let usedReadPage = false;

  const buildPrompt = (forceReadPage = false) => forceReadPage
    ? `${enhancedPrompt}\n\n⚠️ 你尚未调用 readPage。请立即调用 readPage 工具读取当前页面内容后再回答，除非确实需要，请避免重复 navigate。`
    : enhancedPrompt;

  while (attempt < 2) {
    try {
      result = await generateText({
        model: google('gemini-2.5-flash'),
        system: systemPrompt,
        prompt: buildPrompt(attempt > 0),
        tools: { navigate, readPage },
        toolChoice: 'auto',
        maxTokens: 800,
        maxSteps: 12,
        maxDuration: '45s',
        stopWhen: stepCountIs(12)
      });
    } catch (error) {
      emitEvent(onEvent, { type: 'status', message: '❌ 处理超时或失败，请稍后重试。' });
      throw error;
    }

    const steps = result.steps ?? [];
    usedNavigate = steps.some(step =>
      step.toolCalls?.some(toolCall => toolCall.toolName === 'navigate')
    );
    usedReadPage = steps.some(step =>
      step.toolCalls?.some(toolCall => toolCall.toolName === 'readPage')
    );

    if (usedReadPage || attempt === 1) {
      break;
    }

    emitEvent(onEvent, { type: 'status', message: '📖 未读取页面，将重试并强制调用 readPage。' });
    attempt += 1;
  }

  const steps = result.steps ?? [];

  if (!usedReadPage) {
    emitEvent(onEvent, { type: 'status', message: '⚠️ 未能成功读取页面内容，请检查网页是否阻止访问。' });
  } else if (!usedNavigate && !currentUrl) {
    emitEvent(onEvent, { type: 'status', message: '⚠️ 未执行导航，结果可能基于旧页面。' });
  } else {
    emitEvent(onEvent, { type: 'status', message: '📝 正在整理总结...' });
  }

  const finalText = result.text || '';
  const finalUrl = lastNavigatedUrl || (await getPageURL()) || currentUrl || '';

  emitEvent(onEvent, { type: 'status', message: '✅ 已完成总结。' });

  return {
    text: finalText,
    url: finalUrl,
    steps,
    usage: result.usage,
    usedNavigate,
    usedReadPage
  };
}
