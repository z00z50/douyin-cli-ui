import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Activity,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Moon,
  RefreshCw,
  Bookmark,
  Eye,
  FileSearch,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type MirrorData } from '../lib/api';
import { formatCount, formatDateTime } from '../lib/format';
import { buildMirrorPrompt } from '../lib/prompts';
import { StatCard } from '../components/StatCard';
import { AiInsightPanel } from '../components/AiInsightPanel';

interface MirrorPageProps {
  hasApiKey: boolean;
  onOpenSettings: () => void;
  onInspectVideo: (videoId: string) => void;
}

export function MirrorPage({ hasApiKey, onOpenSettings, onInspectVideo }: MirrorPageProps) {
  const [data, setData] = useState<MirrorData | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shareCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .getMirrorLatest()
      .then((cached) => setData(cached))
      .catch(() => {})
      .finally(() => setInitialLoading(false));
  }, []);

  const handleCollect = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.collectMirror(12);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleExportPng = async () => {
    if (!shareCardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(shareCardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#0b0c12',
      });
      const link = document.createElement('a');
      link.download = `douyin-mirror-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      setError(`导出图片失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setExporting(false);
    }
  };

  const prompt = data ? buildMirrorPrompt(data) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6 text-[#25F4EE]" />
            抖音算法体检看板
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            拉取近 30 天观看历史与点赞/收藏样本，看看算法眼里的你是谁，支持浏览器原生导出高清 PNG 分享卡。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && (
            <button
              type="button"
              onClick={handleExportPng}
              disabled={exporting}
              className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold hover:border-[#25F4EE]/50 cursor-pointer disabled:opacity-60"
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-[#25F4EE]" />}
              {exporting ? '生成高清 PNG...' : '导出分享图 PNG'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCollect}
            disabled={loading}
            className="douyin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {loading ? '正在拉取近 30 天行为数据...' : data ? '重新体检' : '一键开始体检'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400">
          {error}
        </div>
      )}

      {initialLoading ? (
        <div className="panel-card rounded-3xl p-12 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          正在加载本地缓存...
        </div>
      ) : !data ? (
        <div className="panel-card rounded-3xl p-10 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#25F4EE]/20 to-[#FE2C55]/20 text-[#25F4EE]">
            <Activity className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold">还没有体检报告</h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            点击上方「一键开始体检」，后端会通过你本机的 <code>douyin-open-cli</code> 拉取近 30 天观看、点赞、收藏与搜索次数，全部数据仅留在本地。
          </p>
          <button
            type="button"
            onClick={handleCollect}
            disabled={loading}
            className="douyin-btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
            {loading ? '数据采集中（约 15~35 秒）...' : '生成我的算法体检报告'}
          </button>
        </div>
      ) : (
        <>
          {/* Shareable Poster Card (Browser-native PNG Export) */}
          <div
            ref={shareCardRef}
            className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0e1017] via-[#12131d] to-[#170f18] p-6 sm:p-8 text-white shadow-2xl"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#25F4EE]/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-1/4 h-56 w-56 rounded-full bg-[#FE2C55]/15 blur-3xl" />

            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#25F4EE]">
                  <span className="h-2 w-2 rounded-full bg-[#25F4EE]" />
                  抖音算法体检报告 · DOUYIN MIRROR
                </span>
                <span>@{data.me.nickname} · {formatDateTime(data.collectedAt)}</span>
              </div>

              <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7">
                  <div className="text-xs uppercase tracking-wider text-zinc-400">算法给你的核心画像</div>
                  <h2 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight douyin-gradient-text">
                    {data.persona.title}
                  </h2>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">{data.persona.subtitle}</p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {data.topTags.slice(0, 8).map((item, idx) => (
                      <span
                        key={item.tag}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          idx < 2
                            ? 'bg-[#25F4EE]/15 text-[#25F4EE] border border-[#25F4EE]/30'
                            : idx < 4
                              ? 'bg-[#FE2C55]/15 text-[#ff708c] border border-[#FE2C55]/30'
                              : 'bg-white/5 text-zinc-300 border border-white/10'
                        }`}
                      >
                        #{item.tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[11px] text-zinc-400">近30天观看</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums">{formatCount(data.summary.watchedCount)}</div>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[11px] text-zinc-400">刷屏高峰时段</div>
                    <div className="mt-1 text-2xl font-bold text-[#25F4EE] tabular-nums">{data.summary.peakHour}</div>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[11px] text-zinc-400">凌晨 0-5 点</div>
                    <div className="mt-1 text-xl font-bold tabular-nums">
                      {data.summary.lateNightCount} 条
                      <span className="ml-1 text-xs font-normal text-zinc-400">({data.summary.lateNightNights}晚)</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
                    <div className="text-[11px] text-zinc-400">赞 / 藏样本</div>
                    <div className="mt-1 text-xl font-bold text-[#ff708c] tabular-nums">
                      {data.summary.likedSampleCount} / {data.summary.collectedSampleCount}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                <span>Generated locally by douyin-cli-ui · 基于官方 douyin-open-cli</span>
                <span>近 30 天搜索记录：{data.summary.searchCount30d} 次（词条由官方加密保护）</span>
              </div>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="近 30 天观看" value={data.summary.watchedCount} icon={<Eye className="h-4 w-4" />} accent="cyan" />
            <StatCard label="点赞样本" value={data.summary.likedSampleCount} icon={<Heart className="h-4 w-4" />} accent="pink" />
            <StatCard label="收藏样本" value={data.summary.collectedSampleCount} icon={<Bookmark className="h-4 w-4" />} />
            <StatCard
              label="凌晨活跃"
              value={`${data.summary.lateNightCount} 条`}
              hint={`分布在 ${data.summary.lateNightNights} 个不同夜晚`}
              icon={<Moon className="h-4 w-4" />}
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="panel-card rounded-2xl p-5 lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#25F4EE]" />
                    24 小时刷抖音时段分布
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">基于近 30 天观看时间戳统计（本机时区）</p>
                </div>
                <span className="text-xs font-medium text-[#25F4EE]">最高峰 {data.summary.peakHour}</span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.hourlyDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#94a3b8' }} interval={2} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={30} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111218',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: 12,
                        fontSize: 12,
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="count" name="观看条数" fill="#25F4EE" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="panel-card rounded-2xl p-5 lg:col-span-4">
              <h3 className="text-sm font-semibold">最常看的创作者 Top 10</h3>
              <p className="text-xs text-[var(--text-muted)] mb-3">按观看与点赞综合频次排序</p>
              {data.topAuthors.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-8 text-center">暂无足够作者样本</p>
              ) : (
                <div className="space-y-2.5">
                  {data.topAuthors.map((author, idx) => (
                    <div key={author.nickname} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-[11px] font-bold text-[var(--text-muted)]">#{idx + 1}</span>
                        <span className="truncate font-medium">{author.nickname}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[var(--text-secondary)] tabular-nums">
                        看 {author.watchedCount} · 赞 {author.likedCount}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI Insight Panel */}
          {prompt && (
            <AiInsightPanel
              title="AI 毒舌算法体检点评"
              systemPrompt={prompt.system}
              userPrompt={prompt.user}
              hasApiKey={hasApiKey}
              onOpenSettings={onOpenSettings}
            />
          )}

          {/* Recent Watched Table */}
          <div className="panel-card rounded-2xl p-5">
            <h3 className="text-sm font-semibold mb-3">最近观看记录（点击可一键深度拆解）</h3>
            <div className="space-y-2">
              {data.recentWatched.slice(0, 15).map((item) => (
                <div
                  key={`${item.id}-${item.when}`}
                  className="subtle-surface rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{item.title || item.desc || `作品 ${item.id}`}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      @{item.author.nickname} · 👍 {formatCount(item.digg)} · 观看于 {formatDateTime(item.when)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectVideo(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE]/15 px-2.5 py-1 text-[11px] font-medium text-[#25F4EE] hover:bg-[#25F4EE]/25 cursor-pointer"
                    >
                      <FileSearch className="h-3 w-3" />
                      拆解
                    </button>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        title="打开原视频"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-[11px] text-[var(--text-muted)] space-y-1">
            {data.notes.map((n) => (
              <p key={n}>· {n}</p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
