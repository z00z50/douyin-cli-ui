import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { api, type BreakdownRecord } from '../lib/api';
import { breakdownToMarkdown, downloadTextFile, formatCount, formatDateTime } from '../lib/format';
import { buildBreakdownPrompt } from '../lib/prompts';
import { StatCard } from '../components/StatCard';
import { AiInsightPanel } from '../components/AiInsightPanel';

interface BreakdownPageProps {
  initialInput?: string;
  onConsumedInitial?: () => void;
  hasApiKey: boolean;
  onOpenSettings: () => void;
}

export function BreakdownPage({
  initialInput,
  onConsumedInitial,
  hasApiKey,
  onOpenSettings,
}: BreakdownPageProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [record, setRecord] = useState<BreakdownRecord | null>(null);
  const [history, setHistory] = useState<BreakdownRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    api
      .getBreakdownHistory()
      .then((list) => {
        setHistory(list);
        if (!record && list.length > 0 && !initialInput) {
          setRecord(list[0]);
        }
      })
      .catch(() => {});
  }, []);

  const runAnalyze = async (targetInput: string) => {
    const clean = targetInput.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.analyzeVideo(clean, 50);
      setRecord(res);
      const updated = await api.getBreakdownHistory();
      setHistory(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialInput) {
      setInput(initialInput);
      runAnalyze(initialInput);
      onConsumedInitial?.();
    }
  }, [initialInput]);

  const handleCopyTranscript = async () => {
    if (!record?.transcript) return;
    await navigator.clipboard.writeText(record.transcript);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleExportMd = () => {
    if (!record) return;
    downloadTextFile(`douyin-breakdown-${record.id}.md`, breakdownToMarkdown(record));
  };

  const handleDeleteHistory = async (id: string) => {
    const next = await api.deleteBreakdown(id);
    setHistory(next);
    if (record?.id === id) {
      setRecord(next[0] ?? null);
    }
  };

  const prompt = record ? buildBreakdownPrompt(record) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <FileSearch className="h-6 w-6 text-[#FE2C55]" />
          爆款视频拆解工作台
        </h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          直接粘贴抖音 App 复制的整段分享口令、短链（v.douyin.com）或 19 位作品 ID，一键提取完整文稿与高赞评论。
        </p>
      </div>

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAnalyze(input);
        }}
        className="panel-card rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="粘贴抖音分享口令、链接或作品 ID，例如：7.12 复制打开抖音，看看【xxx的作品】 https://v.douyin.com/xxxx/"
          className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-sm outline-none focus:border-[#FE2C55]/60"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--text-muted)]">
            自动识别短链跳转并解析作品 ID · 结果自动保存在本地历史，方便随时回看
          </span>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="douyin-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSearch className="h-4 w-4" />}
            {loading ? '正在拉取元数据、文稿与热评...' : '一键拆解这条视频'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Main Result Area */}
        <div className="xl:col-span-9 space-y-5">
          {!record ? (
            <div className="panel-card rounded-2xl p-12 text-center text-sm text-[var(--text-muted)]">
              在上方粘贴任意抖音视频链接或口令，点击「一键拆解」即可查看完整文稿与热评。
            </div>
          ) : (
            <>
              {/* Metadata Header */}
              <div className="panel-card rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)]">@{record.author.nickname}</span>
                      <span>·</span>
                      <span>发布于 {formatDateTime(record.createTime)}</span>
                      <span>·</span>
                      <code className="rounded bg-white/5 px-1.5 py-0.5 text-[11px]">{record.id}</code>
                    </div>
                    <h2 className="mt-2 text-lg font-bold leading-snug">
                      {record.title || record.desc.slice(0, 60) || `抖音作品 ${record.id}`}
                    </h2>
                    {record.desc && record.desc !== record.title && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                        {record.desc}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleExportMd}
                      className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium hover:border-[#25F4EE]/50 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-[#25F4EE]" />
                      导出 Markdown
                    </button>
                    {record.url && (
                      <a
                        href={record.url}
                        target="_blank"
                        rel="noreferrer"
                        className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium hover:border-[#25F4EE]/50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        原视频
                      </a>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <StatCard label="点赞" value={formatCount(record.stats.digg)} accent="pink" />
                  <StatCard label="评论" value={formatCount(record.stats.comment)} />
                  <StatCard
                    label="收藏"
                    value={formatCount(record.stats.collect)}
                    hint={
                      record.stats.digg
                        ? `收藏/点赞 ${((record.stats.collect / record.stats.digg) * 100).toFixed(1)}%`
                        : undefined
                    }
                    accent="cyan"
                  />
                  <StatCard
                    label="分享"
                    value={formatCount(record.stats.share)}
                    hint={
                      record.stats.digg
                        ? `分享/点赞 ${((record.stats.share / record.stats.digg) * 100).toFixed(1)}%`
                        : undefined
                    }
                  />
                </div>
              </div>

              {/* AI Breakdown Helper */}
              {prompt && (
                <AiInsightPanel
                  title="五步爆款结构拆解（钩子 / 节奏 / 情绪 / 评论 / 模仿公式）"
                  systemPrompt={prompt.system}
                  userPrompt={prompt.user}
                  hasApiKey={hasApiKey}
                  onOpenSettings={onOpenSettings}
                />
              )}

              {/* Transcript & Comments */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="panel-card rounded-2xl p-5 lg:col-span-7 flex flex-col">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#25F4EE]" />
                      <h3 className="text-sm font-semibold">完整视频文稿</h3>
                      {record.transcriptStatus === 'ok' && (
                        <span className="rounded-full bg-[#25F4EE]/15 px-2 py-0.5 text-[11px] text-[#25F4EE]">
                          正文约 {record.transcriptCleanLength} 字
                        </span>
                      )}
                    </div>
                    {record.transcriptStatus === 'ok' && (
                      <button
                        type="button"
                        onClick={handleCopyTranscript}
                        className="subtle-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] cursor-pointer"
                      >
                        {copiedText ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedText ? '已复制' : '复制文稿'}
                      </button>
                    )}
                  </div>

                  {record.transcriptStatus === 'ok' ? (
                    <div className="max-h-[460px] overflow-y-auto rounded-xl subtle-surface p-4 text-xs leading-relaxed whitespace-pre-wrap text-[var(--text-primary)]">
                      {record.transcript}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{record.transcriptNote || '该视频暂无官方文稿。'}</span>
                    </div>
                  )}
                </div>

                <div className="panel-card rounded-2xl p-5 lg:col-span-5 flex flex-col">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#FE2C55]" />
                      <h3 className="text-sm font-semibold">高赞热评 Top {record.topComments.length}</h3>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">采样 {record.commentsSampled} 条</span>
                  </div>

                  {record.topComments.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[var(--text-muted)]">暂无公开评论样本</p>
                  ) : (
                    <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
                      {record.topComments.map((c, idx) => (
                        <div key={`${idx}-${c.time}`} className="subtle-surface rounded-xl p-3 text-xs">
                          <p className="leading-relaxed text-[var(--text-primary)]">{c.text}</p>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                            <span>👍 {formatCount(c.digg)}</span>
                            <span>{c.replies} 条回复</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Local History Sidebar */}
        <div className="xl:col-span-3">
          <div className="panel-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <History className="h-4 w-4 text-[var(--text-muted)]" />
                本地拆解历史
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">{history.length} 条</span>
            </div>

            {history.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-muted)]">暂无历史记录</p>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {history.map((item) => {
                  const active = record?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`group rounded-xl p-2.5 text-xs transition border ${
                        active
                          ? 'border-[#FE2C55]/50 bg-[#FE2C55]/10'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[#25F4EE]/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRecord(item)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="font-medium line-clamp-2 leading-snug">
                            {item.title || item.desc.slice(0, 40) || item.id}
                          </div>
                          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                            @{item.author.nickname} · 👍 {formatCount(item.stats.digg)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistory(item.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-muted)] hover:text-rose-400 transition cursor-pointer"
                          title="删除记录"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
