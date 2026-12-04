import { getConfig } from './store.js';

export interface AiAnalyzeInput {
  systemPrompt: string;
  userPrompt: string;
}

export async function runAiAnalysis(input: AiAnalyzeInput): Promise<{ content: string; model: string }> {
  const { ai } = getConfig();
  if (!ai.apiKey) {
    throw new Error('尚未配置 AI API Key。你可以在「设置」中填入兼容 OpenAI 格式的 Key（如 DeepSeek、豆包、OpenAI），或直接使用「一键复制提示词」免费分析。');
  }
  const baseUrl = (ai.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(baseUrl)) {
    throw new Error('AI Base URL 必须以 http:// 或 https:// 开头');
  }
  const model = ai.model || 'deepseek-chat';
  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ai.apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI 接口返回异常（HTTP ${res.status}）：${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('AI 接口未返回有效文本内容');
  }
  return { content, model };
}
