import { Router } from 'express';
import { runCli } from '../cli.js';
import { getWorksCache, getWorkSnapshots, saveWorksCache, saveWorkSnapshot, type WorkSnapshot } from '../store.js';

export const worksRouter = Router();

interface WorkRow {
  id: string;
  date: string;
  hour: number | null;
  title: string;
  desc: string;
  digg: number;
  comment: number;
  share: number;
  collect: number;
  collectRate: number;
  commentRate: number;
  shareRate: number;
  kind: string;
  tags: string[];
  url: string;
  createTime: number | null;
}

function classifyWork(w: { digg: number; comment: number; share: number; collect: number }): string {
  if (!w.digg) return '数据较少';
  if (w.collect / w.digg >= 0.4) return '资料型';
  if (w.comment / w.digg >= 0.06) return '讨论型';
  if (w.share / w.digg >= 0.15) return '转发型';
  return '情绪型';
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

function formatDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

worksRouter.get('/latest', (_req, res) => {
  res.json({
    ok: true,
    data: {
      latest: getWorksCache(),
      snapshots: getWorkSnapshots(),
    },
  });
});

worksRouter.post('/refresh', async (_req, res) => {
  try {
    const profileRaw = await runCli<Record<string, unknown>>(['user', 'profile'], {
      timeoutMs: 30_000,
      retryOnce: true,
    });
    const u = (profileRaw.UserInfo ?? profileRaw.user_info ?? profileRaw) as Record<string, unknown>;
    const profile = {
      nickname: String(u.Nickname ?? '抖音用户'),
      followerCount: Number(u.FollowerCount ?? 0),
      totalFavorited: Number(u.TotalFavorited ?? 0),
      awemeCount: Number(u.AwemeCount ?? 0),
    };

    const rows: WorkRow[] = [];
    let cursor: string | null = null;

    for (let page = 0; page < 20; page++) {
      const args = ['video', 'list', '--count', '30'];
      if (cursor) args.push('--max-time', cursor);

      const data = await runCli<Record<string, unknown>>(args, { timeoutMs: 45_000, retryOnce: true });
      const list = (data.AwemeList ?? []) as Array<Record<string, unknown>>;

      for (const raw of list) {
        const info = (raw.ItemInfo ?? raw) as Record<string, unknown>;
        const base = (info.BaseInfo ?? {}) as Record<string, unknown>;
        const stats = (info.StatisticsInfo ?? {}) as Record<string, unknown>;
        const share = (info.ShareInfo ?? {}) as Record<string, unknown>;

        const createTime = base.CreateTime ? Number(base.CreateTime) : null;
        const dt = createTime ? new Date(createTime * 1000) : null;
        const desc = String(base.Desc ?? '');
        const rawTitle = String(base.ItemTitle ?? '').trim() || desc.split('#')[0].trim();
        const digg = Number(stats.DiggCountI64 ?? 0);
        const comment = Number(stats.CommentCountI64 ?? 0);
        const shareCnt = Number(stats.ShareCountI64 ?? 0);
        const collect = Number(stats.CollectCount ?? 0);
        const tags = (desc.match(/#([^\s#@]{1,20})/g) ?? []).map((t) => t.slice(1));

        rows.push({
          id: String(base.Id ?? ''),
          date: dt ? formatDateYmd(dt) : '',
          hour: dt ? dt.getHours() : null,
          title: rawTitle.replace(/\s+/g, ' ').slice(0, 80) || '(无标题作品)',
          desc,
          digg,
          comment,
          share: shareCnt,
          collect,
          collectRate: digg ? Number((collect / digg).toFixed(3)) : 0,
          commentRate: digg ? Number((comment / digg).toFixed(3)) : 0,
          shareRate: digg ? Number((shareCnt / digg).toFixed(3)) : 0,
          kind: classifyWork({ digg, comment, share: shareCnt, collect }),
          tags,
          url: String(share.Url ?? (base.Id ? `https://www.douyin.com/video/${base.Id}` : '')),
          createTime,
        });
      }

      const nextCursor = data.Cursor ? String(data.Cursor) : null;
      if (!data.HasMore || !nextCursor || nextCursor === cursor || list.length === 0) {
        break;
      }
      cursor = nextCursor;
    }

    rows.sort((a, b) => (b.createTime ?? 0) - (a.createTime ?? 0));

    const diggs = rows.map((r) => r.digg);
    const totalDigg = diggs.reduce((s, n) => s + n, 0);
    const top3Digg = [...diggs].sort((a, b) => b - a).slice(0, 3).reduce((s, n) => s + n, 0);

    const kindMap = new Map<string, number[]>();
    for (const r of rows) {
      const arr = kindMap.get(r.kind) ?? [];
      arr.push(r.digg);
      kindMap.set(r.kind, arr);
    }
    const kindBreakdown = Array.from(kindMap.entries()).map(([kind, list]) => ({
      kind,
      count: list.length,
      medianDigg: median(list),
      avgDigg: Math.round(list.reduce((s, n) => s + n, 0) / list.length),
    }));

    const today = formatDateYmd(new Date());
    const snapshot: WorkSnapshot = {
      date: today,
      savedAt: new Date().toISOString(),
      profile,
      works: Object.fromEntries(
        rows.map((r) => [r.id, { digg: r.digg, comment: r.comment, share: r.share, collect: r.collect }])
      ),
    };
    const snapshots = saveWorkSnapshot(snapshot);

    const payload = {
      refreshedAt: new Date().toISOString(),
      profile,
      summary: {
        visibleWorksCount: rows.length,
        profileWorksCount: profile.awemeCount,
        totalDigg,
        medianDigg: median(diggs),
        avgDigg: rows.length ? Math.round(totalDigg / rows.length) : 0,
        top3Share: totalDigg ? Number((top3Digg / totalDigg).toFixed(3)) : 0,
        kindBreakdown,
      },
      works: rows,
      note: '官方 CLI 返回点赞/评论/分享/收藏四项公开互动指标（不含播放量与完播率）；每日刷新会自动保存本地快照，便于追踪增长。',
    };

    saveWorksCache(payload);
    res.json({ ok: true, data: { latest: payload, snapshots } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

worksRouter.get('/export.csv', (_req, res) => {
  const latest = getWorksCache<{ works?: WorkRow[] }>();
  const works = latest?.works ?? [];
  const header = ['作品ID', '发布日期', '标题', '点赞', '评论', '分享', '收藏', '收藏/点赞', '评论/点赞', '分享/点赞', '内容类型', '话题', '链接'];
  const escape = (val: unknown) => {
    const s = String(val ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    header.join(','),
    ...works.map((w) =>
      [
        w.id,
        w.date,
        w.title,
        w.digg,
        w.comment,
        w.share,
        w.collect,
        w.collectRate,
        w.commentRate,
        w.shareRate,
        w.kind,
        w.tags.join(' '),
        w.url,
      ]
        .map(escape)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="douyin-works-${formatDateYmd(new Date())}.csv"`);
  res.send(`\uFEFF${lines.join('\r\n')}`);
});
