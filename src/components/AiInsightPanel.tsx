import { useState } from 'react';
import { Check, Copy, Loader2, Sparkles, AlertCircle, Settings } from 'lucide-react';
import { api } from '../lib/api';

interface AiInsightPanelProps {
  title?: string;
  systemPrompt: string;
  userPrompt: string;
  hasApiKey: boolean;
  onOpenSettings: () => void;
}

export function AiInsightPanel({
  title = 'AI 深度解读',
  systemPrompt,
  userPrompt,
  hasApiKey,
  onOpenSettings,
}: AiInsightPanelProps) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ content: string; model: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCopyPrompt = async () => {
    const combined = `${systemPrompt}\n\n---\n\n${userPrompt}`;
    await navigator.clipboard.writeText(combined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRunAi = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.runAiAnalyze(systemPrompt, userPrompt);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel-card rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#25F4EE]/20 to-[#FE2C55]/20 text-[#25F4EE]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="text-xs text-[var(--text-muted)]">
              零配置可一键复制提示词给豆包 / DeepSeek / ChatGPT，也可配 API 站内直出
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium hover:border-[#25F4EE]/40 transition cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? '已复制提示词' : '一键复制 AI 提示词'}
          </button>

          {hasApiKey ? (
            <button
              type="button"
              onClick={handleRunAi}
              disabled={loading}
              className="douyin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {loading ? 'AI 解读中...' : result ? '重新生成解读' : '站内 AI 一键解读'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" />
              配置 API 启用站内解读
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-xl subtle-surface p-4">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>模型：{result.model}</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(result.content)}
              className="hover:text-[var(--text-primary)] cursor-pointer"
            >
              复制解读全文
            </button>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
            {result.content}
          </div>
        </div>
      )}
    </div>
  );
}
