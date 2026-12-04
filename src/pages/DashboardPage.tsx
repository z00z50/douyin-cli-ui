import {
  Activity,
  ArrowRight,
  BarChart3,
  FileSearch,
  Flame,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { SystemStatus, UserProfile } from '../lib/api';
import type { Connection } from '../lib/connection';
import { formatCount } from '../lib/format';
import { StatCard } from '../components/StatCard';

export type NavTab = 'dashboard' | 'mirror' | 'breakdown' | 'search' | 'works' | 'settings';

interface DashboardPageProps {
  systemStatus: SystemStatus | null;
  connection: Connection;
  profile: UserProfile | null;
  onNavigate: (tab: NavTab) => void;
  onOpenOnboarding: () => void;
}

export function DashboardPage({
  systemStatus,
  connection,
  profile,
  onNavigate,
  onOpenOnboarding,
}: DashboardPageProps) {
  const { action, label } = connection;

  const cards: Array<{
    tab: NavTab;
    title: string;
    desc: string;
    badge: string;
    icon: typeof Activity;
    accent: string;
  }> = [
    {
      tab: 'mirror',
      title: '算法体检看板',
      desc: '分析你近 30 天观看、点赞与收藏画像，生成刷屏作息图表，支持一键导出高清 PNG 分享卡。',
      badge: '出图利器',
      icon: Activity,
      accent: 'from-[#25F4EE]/20 to-cyan-500/5 text-[#25F4EE]',
    },
    {
      tab: 'breakdown',
      title: '爆款视频拆解',
      desc: '粘贴抖音分享口令或链接，自动拉取数据、完整口播文案与高赞评论，一键导出 Markdown。',
      badge: '高频刚需',
      icon: FileSearch,
      accent: 'from-[#FE2C55]/20 to-rose-500/5 text-[#FE2C55]',
    },
    {
      tab: 'search',
      title: '关键词热点雷达',
      desc: '按关键词搜索 1 天 / 7 天 / 半年高赞视频，原地预览官方文稿，一键转入深度拆解。',
      badge: '选题必备',
      icon: Flame,
      accent: 'from-amber-400/20 to-orange-500/5 text-amber-400',
    },
    {
      tab: 'works',
      title: '我的作品复盘',
      desc: '自动给作品分型（资料/讨论/转发/情绪型），沉淀每日本地快照，一键导出 Excel CSV。',
      badge: '创作者专用',
      icon: BarChart3,
      accent: 'from-violet-400/20 to-indigo-500/5 text-violet-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="panel-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#25F4EE]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#FE2C55]/10 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full subtle-surface px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[#25F4EE]" />
              <span>基于抖音官方 douyin-open-cli · 100% 本机运行</span>
            </div>
            <h1 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">
              {profile ? (
                <>
                  你好，<span className="douyin-gradient-text">{profile.nickname}</span>
                </>
              ) : (
                <>
                  欢迎使用 <span className="douyin-gradient-text">douyin-cli-ui</span>
                </>
              )}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              把抖音官方命令行工具变成开箱即用的可视化工作台。无需敲黑框命令，零配置就能看算法画像、拆爆款文案、追热点选题与复盘作品数据。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {action !== 'ready' ? (
              <button
                type="button"
                onClick={onOpenOnboarding}
                disabled={action === 'wait'}
                className="douyin-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold cursor-pointer disabled:cursor-wait"
              >
                {action === 'wait' ? <Loader2 className="h-4 w-4 animate-spin" /> : action === 'retry' ? <RefreshCw className="h-4 w-4" /> : <QrCode className="h-4 w-4" />}
                {action === 'install' ? '一键安装并登录' : action === 'login' ? '立即扫码登录' : action === 'retry' ? `${label} · 重新检测` : label}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('mirror')}
                  className="douyin-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold cursor-pointer"
                >
                  <Activity className="h-4 w-4" />
                  开始算法体检
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('breakdown')}
                  className="subtle-surface inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-medium hover:border-[#25F4EE]/50 transition cursor-pointer"
                >
                  <FileSearch className="h-4 w-4" />
                  拆解爆款视频
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Account Snapshot KPIs */}
      {profile && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="当前粉丝数"
            value={formatCount(profile.followerCount)}
            hint={profile.province || profile.city ? `${profile.province} ${profile.city}`.trim() : '官方账号资料'}
            icon={<Users className="h-4 w-4" />}
            accent="cyan"
          />
          <StatCard
            label="主页总获赞"
            value={formatCount(profile.totalFavorited)}
            hint={`关注 ${formatCount(profile.followingCount)} 人`}
            accent="pink"
          />
          <StatCard
            label="主页作品数"
            value={formatCount(profile.awemeCount)}
            hint="可在「我的作品复盘」导出 CSV"
          />
          <StatCard
            label="本地拆解存档"
            value={systemStatus?.storage.breakdownsCount ?? 0}
            hint={`每日快照 ${systemStatus?.storage.snapshotsCount ?? 0} 天`}
          />
        </div>
      )}

      {/* 4 Core Feature Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.tab}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="panel-card group text-left rounded-2xl p-5 hover:border-[#25F4EE]/40 transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${card.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <span className="rounded-full subtle-surface px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                  {card.badge}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <h2 className="text-base font-bold group-hover:text-[#25F4EE] transition-colors">{card.title}</h2>
                <ArrowRight className="h-4 w-4 text-[var(--text-muted)] group-hover:translate-x-1 group-hover:text-[#25F4EE] transition-all" />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{card.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Local-first Privacy Banner */}
      <div className="subtle-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            <strong>纯本地安全架构：</strong>服务仅监听 <code>127.0.0.1</code>，v0.1 所有核心模块均为只读分析，不自动发评论、不自动发视频、不上传账号凭据。
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="text-[#25F4EE] hover:underline shrink-0 cursor-pointer"
        >
          管理本地数据 →
        </button>
      </div>
    </div>
  );
}
