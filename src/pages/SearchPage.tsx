import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileSearch,
  FileText,
  Flame,
  Loader2,
  Search,
} from 'lucide-react';
import { api, type SearchResponse, type SearchVideoItem } from '../lib/api';
import { formatCount, formatDateTime, formatDuration } from '../lib/format';
import { buildSearchPrompt } from '../lib/prompts';
import { AiInsightPanel } from '../components/AiInsightPanel';

interface SearchPageProps {
  hasApiKey: boolean;
  onOpenSettings: () => void;
  onInspectVideo: (videoId: string) => void;
}

const PRESET_KEYWORDS = ['AI编程', '效率工具', '副业搞钱', '居家好物', '数码测评'];

export function SearchPage({ hasApiKey, onOpenSettings, onInspectVideo }: SearchPageProps) {
  const [keyword, setKeyword] = useState('');
  const [sortType, setSortType] = useState(1); // 1=likes, 2=newest, 0=relevance
  const [publishTime, setPublishTime] = useState(7); // 1, 7, 180, 0
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (kw = keyword) => {
    const clean = kw.trim();
    if (!clean) return;
    setKeyword(clean);
    setLoading(true);
    setError(null);
    setExpandedIds({});
    try {
      const res = await api.searchVideos({
        keyword: clean,
        sortType,
        publishTime,
        count: 15,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMore = async () => {
    if (!result || !result.hasMore || !result.cursor) return;
    setLoadingMore(true);
    setError(null);
    try {
      const next = await api.searchVideos({
        keyword: result.keyword,
        sortType,
        publishTime,
        count: 15,
        cursor: result.cursor,
        searchId: result.searchId,
      });
      const existing = new Set(result.items.map((i) => i.id));
      const merged: SearchVideoItem[] = [...result.items, ...next.items.filter((i) => !existing.has(i.id))];
      setResult({
        ...next,
        items: merged,
        transcriptCoverage: {
          withTranscript: merged.filter((i) => i.hasTranscript).length,
          total: merged.length,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const prompt = result && result.items.length > 0 ? buildSearchPrompt(result.keyword, result.items) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <Flame className="h-6 w-6 text-amber-400" />
          关键词热点搜索
        </h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          直连抖音官方 V3 视频搜索，自带官方文稿预览与点赞排序，一键转入「爆款视频拆解」。
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
        className="panel-card rounded-2xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="输入想追的领域关键词，例如：AI编程、摄影运镜、护肤成分..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#25F4EE]/60"
            />
          </div>

          <select
            value={publishTime}
            onChange={(e) => setPublishTime(Number(e.target.value))}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs outline-none cursor-pointer"
          >
            <option value={1}>近 1 天</option>
            <option value={7}>近 7 天</option>
            <option value={180}>近半年</option>
            <option value={0}>不限时间</option>
          </select>

          <select
            value={sortType}
            onChange={(e) => setSortType(Number(e.target.value))}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs outline-none cursor-pointer"
          >
            <option value={1}>最多点赞</option>
            <option value={2}>最新发布</option>
            <option value={0}>综合排序</option>
          </select>

          <button
            type="submit"
            disabled={loading || !keyword.trim()}
            className="douyin-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {loading ? '搜索中...' : '搜索热点'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[var(--text-muted)]">快捷试试：</span>
          {PRESET_KEYWORDS.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => runSearch(kw)}
              className="rounded-full subtle-surface px-2.5 py-1 text-[11px] hover:border-[#25F4EE]/50 hover:text-[#25F4EE] transition cursor-pointer"
            >
              {kw}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400">
          {error}
        </div>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <span>
              关键词 <strong>「{result.keyword}」</strong> 共返回 <strong>{result.items.length}</strong> 条视频
            </span>
            <span className="rounded-full subtle-surface px-3 py-1 text-[11px]">
              官方文稿覆盖：{result.transcriptCoverage.withTranscript} / {result.transcriptCoverage.total} 条
            </span>
          </div>

          {prompt && (
            <AiInsightPanel
              title="AI 热点母题聚类与差异化选题建议"
              systemPrompt={prompt.system}
              userPrompt={prompt.user}
              hasApiKey={hasApiKey}
              onOpenSettings={onOpenSettings}
            />
          )}

          {result.items.length === 0 ? (
            <div className="panel-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              当前筛选条件下未找到视频，建议放宽时间范围（如改为「近 7 天」或「近半年」）重试。
            </div>
          ) : (
            <div className="space-y-3">
              {result.items.map((item, idx) => {
                const expanded = Boolean(expandedIds[item.id]);
                return (
                  <div key={item.id} className="panel-card rounded-2xl p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="font-bold text-[#25F4EE]">#{idx + 1}</span>
                          <span className="font-medium text-[var(--text-primary)]">@{item.author}</span>
                          <span>· 时长 {formatDuration(item.durationSec)}</span>
                          {item.createTime && <span>· {formatDateTime(item.createTime)}</span>}
                          {item.hasTranscript ? (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-400">
                              有文稿 ({item.transcriptLength}字)
                            </span>
                          ) : (
                            <span className="rounded-full bg-white/5 px-2 py-0.5">无文稿</span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-sm sm:text-base font-semibold leading-snug">
                          {item.title || `视频 ${item.id}`}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-xl bg-[#FE2C55]/15 px-3 py-1.5 text-xs font-bold text-[#ff708c] tabular-nums">
                          👍 {formatCount(item.digg)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspectVideo(item.id)}
                          className="subtle-surface inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium hover:border-[#25F4EE]/50 hover:text-[#25F4EE] cursor-pointer"
                        >
                          <FileSearch className="h-3.5 w-3.5" />
                          深度拆解
                        </button>
                        {item.link && (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noreferrer"
                            className="subtle-surface rounded-xl p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            title="打开原视频"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>

                    {item.hasTranscript && (
                      <div className="rounded-xl subtle-surface p-3 text-xs">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                            <FileText className="h-3.5 w-3.5 text-[#25F4EE]" />
                            官方文稿预览
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className="inline-flex items-center gap-0.5 text-[11px] text-[#25F4EE] cursor-pointer"
                          >
                            {expanded ? (
                              <>
                                收起 <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                展开全文 <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed text-[var(--text-secondary)]">
                          {expanded ? item.transcript : `${item.transcriptPreview}${item.transcriptLength > 260 ? '...' : ''}`}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {result.hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="subtle-surface inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-medium hover:border-[#25F4EE]/50 cursor-pointer disabled:opacity-50"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingMore ? '加载下一页...' : '加载更多视频'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
