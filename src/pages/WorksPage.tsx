import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Download,
  ExternalLink,
  FileSearch,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type WorkSnapshot, type WorksLatest } from '../lib/api';
import { formatCount, formatDateTime } from '../lib/format';
import { buildWorksPrompt } from '../lib/prompts';
import { StatCard } from '../components/StatCard';
import { AiInsightPanel } from '../components/AiInsightPanel';

interface WorksPageProps {
  hasApiKey: boolean;
  onOpenSettings: () => void;
  onInspectVideo: (videoId: string) => void;
}

export function WorksPage({ hasApiKey, onOpenSettings, onInspectVideo }: WorksPageProps) {
  const [latest, setLatest] = useState<WorksLatest | null>(null);
  const [snapshots, setSnapshots] = useState<WorkSnapshot[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'digg' | 'collectRate' | 'commentRate'>('date');

  useEffect(() => {
    api
      .getWorksLatest()
      .then((res) => {
        setLatest(res.latest);
        setSnapshots(res.snapshots);
      })
      .catch(() => {})
      .finally(() => setInitialLoading(false));
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.refreshWorks();
      setLatest(res.latest);
      setSnapshots(res.snapshots);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const filteredWorks = useMemo(() => {
    const rows = latest?.works ?? [];
    const q = filterText.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (w) =>
            w.title.toLowerCase().includes(q) ||
            w.kind.toLowerCase().includes(q) ||
            w.tags.some((t) => t.toLowerCase().includes(q))
        )
      : [...rows];

    list.sort((a, b) => {
      if (sortBy === 'digg') return b.digg - a.digg;
      if (sortBy === 'collectRate') return b.collectRate - a.collectRate;
      if (sortBy === 'commentRate') return b.commentRate - a.commentRate;
      return (b.createTime ?? 0) - (a.createTime ?? 0);
    });
    return list;
  }, [latest, filterText, sortBy]);

  const prompt = latest && latest.works.length > 0 ? buildWorksPrompt(latest) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-violet-400" />
            我的作品复盘
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            拉取账号可见作品的点赞、评论、收藏与分享结构，自动分类并保存每日快照，支持一键导出 Excel CSV。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {latest && latest.works.length > 0 && (
            <a
              href="/api/works/export.csv"
              className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold hover:border-[#25F4EE]/50"
            >
              <Download className="h-4 w-4 text-[#25F4EE]" />
              导出 CSV（Excel）
            </a>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="douyin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {loading ? '正在拉取作品列表...' : latest ? '刷新作品 & 存今日快照' : '一键拉取我的作品'}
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
          正在加载本地快照...
        </div>
      ) : !latest ? (
        <div className="panel-card rounded-3xl p-10 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-400">
            <BarChart3 className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold">还没有作品复盘记录</h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            点击下方按钮拉取你的公开作品列表，自动分析「资料型 / 讨论型 / 转发型 / 情绪型」占比，并把今日数据存为本地快照。
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="douyin-btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {loading ? '正在拉取作品...' : '立即拉取作品数据'}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="接口可见作品"
              value={latest.summary.visibleWorksCount}
              hint={`主页显示 ${latest.summary.profileWorksCount} 条`}
              accent="cyan"
            />
            <StatCard
              label="点赞中位数"
              value={formatCount(latest.summary.medianDigg)}
              hint={`点赞均值 ${formatCount(latest.summary.avgDigg)}`}
              accent="pink"
            />
            <StatCard
              label="头部 3 条占总赞"
              value={`${(latest.summary.top3Share * 100).toFixed(1)}%`}
              hint="越低说明输出越稳"
            />
            <StatCard
              label="本地每日快照"
              value={`${snapshots.length} 天`}
              hint={`最近更新 ${formatDateTime(latest.refreshedAt)}`}
              icon={<Calendar className="h-4 w-4" />}
            />
          </div>

          {latest.works.length === 0 ? (
            <div className="panel-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              当前账号暂无公开发布的作品记录（主页粉丝 {formatCount(latest.profile.followerCount)}）。你依然可以使用「算法体检」「爆款拆解」与「关键词热点」模块。
            </div>
          ) : (
            <>
              {/* Kind Breakdown Chart + Snapshots */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="panel-card rounded-2xl p-5 lg:col-span-8">
                  <h3 className="text-sm font-semibold">内容互动分型对比</h3>
                  <p className="text-xs text-[var(--text-muted)] mb-4">
                    收藏/赞≥40% 判为资料型，评论/赞≥6% 为讨论型，分享/赞≥15% 为转发型，其余为情绪型
                  </p>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={latest.summary.kindBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                        <XAxis dataKey="kind" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={45} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#111218',
                            borderColor: 'rgba(255,255,255,0.12)',
                            borderRadius: 12,
                            fontSize: 12,
                            color: '#fff',
                          }}
                        />
                        <Bar dataKey="medianDigg" name="点赞中位数" fill="#FE2C55" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="count" name="作品条数" fill="#25F4EE" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="panel-card rounded-2xl p-5 lg:col-span-4">
                  <h3 className="text-sm font-semibold">每日快照历史</h3>
                  <p className="text-xs text-[var(--text-muted)] mb-3">每次刷新自动按日期归档</p>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {snapshots.map((snap) => (
                      <div key={snap.date} className="subtle-surface rounded-xl px-3 py-2 text-xs flex items-center justify-between">
                        <span className="font-medium tabular-nums">{snap.date}</span>
                        <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                          粉 {formatCount(snap.profile.followerCount)} · 赞 {formatCount(snap.profile.totalFavorited)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {prompt && (
                <AiInsightPanel
                  title="AI 账号内容复盘与选题建议"
                  systemPrompt={prompt.system}
                  userPrompt={prompt.user}
                  hasApiKey={hasApiKey}
                  onOpenSettings={onOpenSettings}
                />
              )}

              {/* Works Table */}
              <div className="panel-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">作品明细表（共 {filteredWorks.length} 条）</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        value={filterText}
                        onChange={(e) => setFilterText(e.target.value)}
                        placeholder="筛标题/话题/类型..."
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#25F4EE]/50"
                      />
                    </div>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      <option value="date">按发布日期</option>
                      <option value="digg">按点赞数</option>
                      <option value="collectRate">按收藏/点赞比</option>
                      <option value="commentRate">按评论/点赞比</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <th className="py-2.5 pr-3 font-medium">日期</th>
                        <th className="py-2.5 pr-3 font-medium">标题</th>
                        <th className="py-2.5 pr-3 font-medium">类型</th>
                        <th className="py-2.5 pr-3 font-medium text-right">点赞</th>
                        <th className="py-2.5 pr-3 font-medium text-right">评论</th>
                        <th className="py-2.5 pr-3 font-medium text-right">收藏</th>
                        <th className="py-2.5 pr-3 font-medium text-right">分享</th>
                        <th className="py-2.5 font-medium text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredWorks.map((w) => (
                        <tr key={w.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 pr-3 text-[var(--text-muted)] whitespace-nowrap tabular-nums">{w.date || '—'}</td>
                          <td className="py-2.5 pr-3 max-w-xs truncate font-medium" title={w.title}>
                            {w.title}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <span className="rounded-full subtle-surface px-2 py-0.5 text-[11px]">{w.kind}</span>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{formatCount(w.digg)}</td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-[var(--text-secondary)]">{formatCount(w.comment)}</td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-[#25F4EE]">{formatCount(w.collect)}</td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-[var(--text-secondary)]">{formatCount(w.share)}</td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onInspectVideo(w.id)}
                                className="rounded-lg bg-[#25F4EE]/15 px-2 py-1 text-[11px] text-[#25F4EE] hover:bg-[#25F4EE]/25 cursor-pointer inline-flex items-center gap-1"
                              >
                                <FileSearch className="h-3 w-3" />
                                拆解
                              </button>
                              {w.url && (
                                <a
                                  href={w.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          <p className="text-[11px] text-[var(--text-muted)]">· {latest.note}</p>
        </>
      )}
    </div>
  );
}
