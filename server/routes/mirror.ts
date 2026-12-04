import { Router } from 'express';
import { runCli } from '../cli.js';
import { getMirrorCache, saveMirrorCache } from '../store.js';

export const mirrorRouter = Router();

interface NormalizedItem {
  id: string;
  title: string;
  desc: string;
  createTime: number | null;
  author: { nickname: string; openId: string };
  digg: number;
  comment: number;
  share: number;
  collect: number;
  url: string;
  when: number | null; // Unix seconds
}

function normalizeAwemeItem(raw: Record<string, unknown>, whenSec: number | null): NormalizedItem {
  const info = (raw.ItemInfo ?? raw) as Record<string, unknown>;
  const base = (info.BaseInfo ?? {}) as Record<string, unknown>;
  const stats = (info.StatisticsInfo ?? {}) as Record<string, unknown>;
  const share = (info.ShareInfo ?? {}) as Record<string, unknown>;

  let author = { nickname: '未知作者', openId: '' };
  const related = (raw.RelatedUserInfo ?? {}) as Record<string, Record<string, unknown>>;
  const firstUser = Object.values(related)[0];
  if (firstUser) {
    const ub = (firstUser.BaseInfo ?? firstUser) as Record<string, unknown>;
    author = {
      nickname: String(ub.Nickname ?? '未知作者'),
      openId: String(ub.OpenUserId ?? ub.OpenUid ?? ''),
    };
  }

  return {
    id: String(base.Id ?? ''),
    title: String(base.ItemTitle ?? ''),
    desc: String(base.Desc ?? ''),
    createTime: base.CreateTime ? Number(base.CreateTime) : null,
    author,
    digg: Number(stats.DiggCountI64 ?? 0),
    comment: Number(stats.CommentCountI64 ?? 0),
    share: Number(stats.ShareCountI64 ?? 0),
    collect: Number(stats.CollectCount ?? 0),
    url: String(share.Url ?? ''),
    when: whenSec,
  };
}

async function fetchTimeline(
  cmd: string[],
  listKey: string,
  timeKey: string,
  unitDivisor: number,
  maxPages: number
): Promise<NormalizedItem[]> {
  const items: NormalizedItem[] = [];
  let cursor: string | null = null;

  for (let page = 0; page < maxPages; page++) {
    const args = [...cmd, '--count', '30'];
    if (cursor) args.push('--max-time', cursor);

    const data = await runCli<Record<string, unknown>>(args, { timeoutMs: 45_000, retryOnce: true });
    const tmap = (data[timeKey] ?? {}) as Record<string, number | string>;
    const list = (data[listKey] ?? []) as Array<Record<string, unknown>>;

    for (const raw of list) {
      const info = (raw.ItemInfo ?? raw) as Record<string, unknown>;
      const base = (info.BaseInfo ?? {}) as Record<string, unknown>;
      const id = String(base.Id ?? '');
      const rawTime = tmap[id];
      const whenSec = rawTime ? Math.floor(Number(rawTime) / unitDivisor) : null;
      items.push(normalizeAwemeItem(raw, whenSec));
    }

    const nextCursor = data.Cursor ? String(data.Cursor) : null;
    if (!data.HasMore || !nextCursor || nextCursor === cursor || list.length === 0) {
      break;
    }
    cursor = nextCursor;
  }

  return items;
}

function extractTags(text: string): string[] {
  const matches = text.match(/#([^\s#@，。！？!?,.【】\[\]()（）]{1,18})/g) ?? [];
  const stopTags = new Set(['抖音', 'douyin', '热门', '上热门', '推荐', '日常', '分享', '记录真实生活', '强烈推荐']);
  return matches
    .map((m) => m.slice(1).trim())
    .filter((tag) => tag.length >= 2 && !stopTags.has(tag.toLowerCase()));
}

function buildPersona(params: {
  watchedCount: number;
  likedCount: number;
  collectedCount: number;
  peakHour: number;
  lateNightNights: number;
  topTags: Array<{ tag: string; count: number }>;
}) {
  const { watchedCount, likedCount, collectedCount, peakHour, lateNightNights, topTags } = params;
  const topTag = topTags[0]?.tag || '多元内容';

  let title = '均衡探索型刷屏玩家';
  let subtitle = '兴趣面广泛，既看实用干货也不放过热点新鲜事。';

  if (collectedCount >= likedCount * 0.6 && collectedCount >= 15) {
    title = '重度知识囤积派';
    subtitle = `收藏欲极强，看到「${topTag}」类好内容先收进夹子里再说。`;
  } else if (lateNightNights >= 6 && (peakHour >= 22 || peakHour <= 3)) {
    title = '深夜灵感冲浪手';
    subtitle = `夜深人静才是刷抖音的主场，最近频频停留在「${topTag}」附近。`;
  } else if (peakHour >= 6 && peakHour <= 10) {
    title = '早八自律观察员';
    subtitle = `习惯清晨快速刷完关注重点，偏好「${topTag}」等高效信息流。`;
  } else if (watchedCount >= 120 && likedCount >= 30) {
    title = '高频高互动热梗雷达';
    subtitle = `对「${topTag}」敏锐度拉满，既爱看又爱给好内容顺手点赞。`;
  } else if (watchedCount < 30) {
    title = '克制型轻度用户';
    subtitle = '近 30 天观看记录非常克制，几乎不被算法牵着鼻子走。';
  }

  return { title, subtitle };
}

mirrorRouter.get('/latest', (_req, res) => {
  const cached = getMirrorCache();
  res.json({ ok: true, data: cached });
});

mirrorRouter.post('/collect', async (req, res) => {
  try {
    const maxWatchPages = Math.min(Math.max(Number(req.body?.maxWatchPages ?? 12), 1), 25);

    const profileRaw = await runCli<Record<string, unknown>>(['user', 'profile'], {
      timeoutMs: 30_000,
      retryOnce: true,
    });
    const u = (profileRaw.UserInfo ?? profileRaw.user_info ?? profileRaw) as Record<string, unknown>;
    const me = {
      nickname: String(u.Nickname ?? '抖音用户'),
      signature: String(u.Signature ?? ''),
      followerCount: Number(u.FollowerCount ?? 0),
      followingCount: Number(u.FollowingCount ?? 0),
      awemeCount: Number(u.AwemeCount ?? 0),
      totalFavorited: Number(u.TotalFavorited ?? 0),
      province: String(u.Province ?? ''),
      city: String(u.City ?? ''),
    };

    const watched = await fetchTimeline(['history', 'video'], 'AwemeList', 'ItemDateMap', 1000, maxWatchPages);
    const liked = await fetchTimeline(['user', 'likes'], 'AwemeList', 'ItemTimeMap', 1000, 4).catch(() => []);
    const collected = await fetchTimeline(['user', 'favorites'], 'Items', 'ItemTimeMap', 1_000_000, 4).catch(() => []);

    // Search history (count & timestamps only, terms are encrypted by Douyin)
    const nowSec = Math.floor(Date.now() / 1000);
    let searchCount = 0;
    try {
      const s = await runCli<Record<string, unknown>>([
        'history',
        'search',
        '--start-time',
        String(nowSec - 30 * 86400),
        '--end-time',
        String(nowSec),
      ]);
      const users = (s.user_history_words ?? []) as Array<{ history_words?: unknown[] }>;
      searchCount = users.reduce((sum, item) => sum + (item.history_words?.length ?? 0), 0);
    } catch {
      searchCount = 0;
    }

    // Hourly distribution (0-23) + weekday distribution + late night nights
    const hourCounts = Array.from({ length: 24 }, (_, hour) => ({ hour: `${String(hour).padStart(2, '0')}:00`, hourNum: hour, count: 0 }));
    const weekdayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const weekdayCounts = weekdayNames.map((day) => ({ day, count: 0 }));
    const lateNightDateSet = new Set<string>();
    let lateNightCount = 0;

    for (const item of watched) {
      if (!item.when) continue;
      const d = new Date(item.when * 1000);
      const h = d.getHours();
      hourCounts[h].count += 1;
      weekdayCounts[d.getDay()].count += 1;
      if (h >= 0 && h < 5) {
        lateNightCount += 1;
        lateNightDateSet.add(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
      }
    }

    const peakHourObj = hourCounts.reduce((best, cur) => (cur.count > best.count ? cur : best), hourCounts[0]);

    // Weighted hashtag ranking (collected=3, liked=2, watched=1)
    const tagMap = new Map<string, { tag: string; score: number; count: number }>();
    const addTags = (list: NormalizedItem[], weight: number) => {
      for (const it of list) {
        const tags = new Set(extractTags(`${it.title} ${it.desc}`));
        for (const tag of tags) {
          const prev = tagMap.get(tag) ?? { tag, score: 0, count: 0 };
          prev.score += weight;
          prev.count += 1;
          tagMap.set(tag, prev);
        }
      }
    };
    addTags(watched, 1);
    addTags(liked, 2);
    addTags(collected, 3);
    const topTags = Array.from(tagMap.values())
      .sort((a, b) => b.score - a.score || b.count - a.count)
      .slice(0, 18);

    // Top watched authors
    const authorMap = new Map<string, { nickname: string; watchedCount: number; likedCount: number }>();
    for (const it of watched) {
      const name = it.author.nickname || '未知作者';
      if (name === '未知作者') continue;
      const prev = authorMap.get(name) ?? { nickname: name, watchedCount: 0, likedCount: 0 };
      prev.watchedCount += 1;
      authorMap.set(name, prev);
    }
    for (const it of liked) {
      const name = it.author.nickname || '未知作者';
      if (name === '未知作者') continue;
      const prev = authorMap.get(name) ?? { nickname: name, watchedCount: 0, likedCount: 0 };
      prev.likedCount += 1;
      authorMap.set(name, prev);
    }
    const topAuthors = Array.from(authorMap.values())
      .sort((a, b) => b.watchedCount + b.likedCount * 2 - (a.watchedCount + a.likedCount * 2))
      .slice(0, 10);

    const persona = buildPersona({
      watchedCount: watched.length,
      likedCount: liked.length,
      collectedCount: collected.length,
      peakHour: peakHourObj.hourNum,
      lateNightNights: lateNightDateSet.size,
      topTags,
    });

    const result = {
      collectedAt: new Date().toISOString(),
      me,
      summary: {
        watchedCount: watched.length,
        likedSampleCount: liked.length,
        collectedSampleCount: collected.length,
        searchCount30d: searchCount,
        peakHour: peakHourObj.hour,
        peakHourCount: peakHourObj.count,
        lateNightCount,
        lateNightNights: lateNightDateSet.size,
      },
      persona,
      hourlyDistribution: hourCounts,
      weekdayDistribution: weekdayCounts,
      topTags,
      topAuthors,
      recentWatched: watched.slice(0, 30),
      notes: [
        '观看历史约回看近 30 天（由官方接口窗口决定）；点赞与收藏为最近采样样本，与 30 天观看口径不同。',
        '所有原始数据仅保存在你的本地电脑，不上传任何第三方服务器。',
      ],
    };

    saveMirrorCache(result);
    res.json({ ok: true, data: result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
