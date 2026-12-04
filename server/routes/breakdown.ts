import { Router } from 'express';
import { resolveVideoId, runCli, stripImageLinksFromTranscript } from '../cli.js';
import { deleteBreakdown, getBreakdowns, saveBreakdown, type BreakdownRecord } from '../store.js';

export const breakdownRouter = Router();

breakdownRouter.get('/history', (_req, res) => {
  res.json({ ok: true, data: getBreakdowns() });
});

breakdownRouter.delete('/history/:id', (req, res) => {
  const next = deleteBreakdown(req.params.id);
  res.json({ ok: true, data: next });
});

breakdownRouter.post('/analyze', async (req, res) => {
  try {
    const { input, commentLimit = 50 } = (req.body ?? {}) as { input?: string; commentLimit?: number };
    if (!input || !input.trim()) {
      res.status(400).json({ ok: false, error: '请输入抖音分享口令、视频链接或作品 ID' });
      return;
    }

    const vid = await resolveVideoId(input);

    // 1. Fetch video metadata
    const videoRaw = await runCli<Record<string, unknown>>(['video', 'get', '--video-id', vid], {
      timeoutMs: 45_000,
      retryOnce: true,
    });
    const videoInfoMap = (videoRaw.VideoInfo ?? {}) as Record<string, Record<string, unknown>>;
    const entry = videoInfoMap[vid] ?? Object.values(videoInfoMap)[0];
    if (!entry || !entry.ItemInfo) {
      res.status(404).json({ ok: false, error: `作品不存在或暂不可访问（ID: ${vid}）` });
      return;
    }

    const info = entry.ItemInfo as Record<string, unknown>;
    const base = (info.BaseInfo ?? {}) as Record<string, unknown>;
    const stats = (info.StatisticsInfo ?? {}) as Record<string, unknown>;
    const share = (info.ShareInfo ?? {}) as Record<string, unknown>;

    let author = { nickname: '未知作者', openId: '' };
    const related = (entry.RelatedUserInfo ?? {}) as Record<string, Record<string, unknown>>;
    const firstUser = Object.values(related)[0];
    if (firstUser) {
      const ub = (firstUser.BaseInfo ?? firstUser) as Record<string, unknown>;
      author = {
        nickname: String(ub.Nickname ?? '未知作者'),
        openId: String(ub.OpenUserId ?? ub.OpenUid ?? ''),
      };
    }

    // 2. Fetch transcript (gracefully handle missing transcript ~20% of videos)
    let transcript = '';
    let transcriptStatus: 'ok' | 'missing' = 'ok';
    let transcriptNote = '';
    try {
      const textRaw = await runCli<Record<string, unknown>>(['video', 'text', '--video-id', vid], {
        timeoutMs: 45_000,
        retryOnce: true,
      });
      transcript = String(textRaw.high_quality_text ?? '').trim();
      if (!transcript) {
        transcriptStatus = 'missing';
        transcriptNote = '抖音暂未为该视频生成文稿（约两成视频无文稿），可结合标题、简介与高赞评论进行拆解。';
      }
    } catch {
      transcriptStatus = 'missing';
      transcriptNote = '抖音暂未为该视频生成文稿（约两成视频无文稿），可结合标题、简介与高赞评论进行拆解。';
    }

    const { cleanText } = stripImageLinksFromTranscript(transcript);

    // 3. Fetch top comments (handles both result.data and http_responses[].body.data)
    const targetComments = Math.min(Math.max(Number(commentLimit) || 50, 10), 100);
    const comments: Array<{ text: string; digg: number; replies: number; time: number | null }> = [];
    let pageToken = '0';

    for (let page = 0; page < 3 && comments.length < targetComments; page++) {
      try {
        const rawEnvelope = await runCli<Record<string, unknown>>(
          ['comment', 'list', '--video-id', vid, '--page-size', '50', '--page-token', pageToken],
          { timeoutMs: 45_000, rawEnvelope: true }
        );
        const outerData = (rawEnvelope.data ?? {}) as Record<string, unknown>;
        let body: Record<string, unknown> = {};
        const resultObj = outerData.result as Record<string, unknown> | undefined;
        if (resultObj && typeof resultObj === 'object') {
          body = ((resultObj.data as Record<string, unknown>) ?? resultObj) as Record<string, unknown>;
        }
        if (!Array.isArray(body.comments)) {
          const responses = (outerData.http_responses ?? []) as Array<{ body?: { data?: Record<string, unknown> } }>;
          for (const resp of responses) {
            if (Array.isArray(resp.body?.data?.comments)) {
              body = resp.body!.data!;
              break;
            }
          }
        }
        const list = (body.comments ?? []) as Array<Record<string, unknown>>;
        for (const c of list) {
          comments.push({
            text: String(c.text ?? ''),
            digg: Number(c.digg_count ?? 0),
            replies: Number(c.reply_comment_total ?? 0),
            time: c.create_time ? Number(c.create_time) : null,
          });
        }
        if (!body.has_more || list.length === 0 || !body.cursor) break;
        pageToken = String(body.cursor);
      } catch {
        break;
      }
    }

    comments.sort((a, b) => b.digg - a.digg);

    const record: BreakdownRecord = {
      id: vid,
      analyzedAt: new Date().toISOString(),
      inputSource: input.trim().slice(0, 200),
      title: String(base.ItemTitle ?? ''),
      desc: String(base.Desc ?? ''),
      createTime: base.CreateTime ? Number(base.CreateTime) : null,
      author,
      url: String(share.Url ?? `https://www.douyin.com/video/${vid}`),
      stats: {
        digg: Number(stats.DiggCountI64 ?? 0),
        comment: Number(stats.CommentCountI64 ?? 0),
        share: Number(stats.ShareCountI64 ?? 0),
        collect: Number(stats.CollectCount ?? 0),
      },
      transcript,
      transcriptCleanLength: cleanText.length,
      transcriptStatus,
      transcriptNote: transcriptNote || undefined,
      commentsSampled: comments.length,
      topComments: comments.slice(0, 30),
    };

    saveBreakdown(record);
    res.json({ ok: true, data: record });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
