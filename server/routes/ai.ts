import { Router } from 'express';
import { runAiAnalysis } from '../ai.js';

export const aiRouter = Router();

aiRouter.post('/analyze', async (req, res) => {
  try {
    const { systemPrompt, userPrompt } = (req.body ?? {}) as {
      systemPrompt?: string;
      userPrompt?: string;
    };
    if (!userPrompt || !userPrompt.trim()) {
      res.status(400).json({ ok: false, error: '分析内容不能为空' });
      return;
    }
    const result = await runAiAnalysis({
      systemPrompt:
        systemPrompt?.trim() ||
        '你是一位资深抖音内容策略师与数据分析师。请基于用户提供的真实抖音数据输出结构化、克制、可落地的中文分析结论，不编造数据中不存在的指标。',
      userPrompt: userPrompt.trim(),
    });
    res.json({ ok: true, data: result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
