import { Router } from 'express';
import { runCli, stripImageLinksFromTranscript } from '../cli.js';

export const searchRouter = Router();

searchRouter.post('/videos', async (req, res) => {
  try {
    const {
      keyword,
      sortType = 1,
      publishTime = 7,
      count = 15,
      cursor = 0,
      searchId = '',
    } = (req.body ?? {}) as {
      keyword?: string;
      sortType?: number;
      publishTime?: number;
      count?: number;
      cursor?: number | string;
      searchId?: string;
    };

    if (!keyword || !keyword.trim()) {
      res.status(400).json({ ok: false, error: '请输入搜索关键词' });
      return;
    }

    const args = [
      'search',
      'video',
      '--keyword',
      keyword.trim(),
      '--count',
      String(Math.min(Math.max(Number(count) || 15, 1), 30)),
      '--sort-type',
      String([0, 1, 2].includes(Number(sortType)) ? Number(sortType) : 1),
      '--publish-time',
      String([0, 1, 7, 180].includes(Number(publishTime)) ? Number(publishTime) : 7),
    ];

    if (cursor && String(cursor) !== '0') {
      args.push('--cursor', String(cursor));
      if (searchId) args.push('--search-id', String(searchId));
    }

    const data = await runCli<Record<string, unknown>>(args, {
      timeoutMs: 60_000,
      retryOnce: true,
    });

    const rawList = (data.video_list ?? []) as Array<Record<string, unknown>>;
    const items = rawList.map((v) => {
      const stats = (v.statistics ?? {}) as Record<string, unknown>;
      const rawText = String(v.high_quality_text ?? '').trim();
      const { cleanText } = stripImageLinksFromTranscript(rawText);
      return {
        id: String(v.item_id ?? ''),
        title: String(v.title ?? ''),
        author: String(v.nickname ?? '未知作者'),
        digg: Number(stats.digg_count ?? 0),
        comment: Number(stats.comment_count ?? 0),
        share: Number(stats.share_count ?? 0),
        collect: Number(stats.collect_count ?? 0),
        durationSec: Math.round(Number(v.duration ?? 0) / 1000),
        createTime: v.create_time ? Number(v.create_time) : null,
        link: String(v.link ?? (v.item_id ? `https://www.douyin.com/video/${v.item_id}` : '')),
        hasTranscript: Boolean(rawText),
        transcript: rawText,
        transcriptPreview: cleanText.slice(0, 260),
        transcriptLength: cleanText.length,
      };
    });

    const withTranscript = items.filter((it) => it.hasTranscript).length;

    res.json({
      ok: true,
      data: {
        keyword: keyword.trim(),
        items,
        cursor: data.cursor ? String(data.cursor) : null,
        searchId: data.search_id ? String(data.search_id) : searchId,
        hasMore: Boolean(data.has_more),
        transcriptCoverage: {
          withTranscript,
          total: items.length,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
