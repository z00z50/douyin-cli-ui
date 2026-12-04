import type { BreakdownRecord, MirrorData, SearchVideoItem, WorksLatest } from './api';
import { formatCount } from './format';

export function buildMirrorPrompt(data: MirrorData): { system: string; user: string } {
  return {
    system:
      '你是一位眼光毒辣、幽默但克制的抖音算法研究员。请只依据用户给出的真实观看/点赞/收藏统计写一份「抖音算法眼里的我」深度体检报告，不编造不存在的数据，并清晰区分近30天观看与全量点赞/收藏采样口径。',
    user: `请根据以下我的真实抖音行为数据，输出：
1. 「算法给我的 3 个核心标签」与一句毒舌但精准的画像总结
2. 我的作息与刷抖音习惯洞察（注意结合深夜出现天数判断，不要夸大）
3. 信息茧房风险评估与 2 条破圈建议

数据摘要：
- 昵称：${data.me.nickname}
- 近 30 天观看条数：${data.summary.watchedCount}
- 点赞采样条数：${data.summary.likedSampleCount}，收藏采样条数：${data.summary.collectedSampleCount}
- 刷屏最高峰时段：${data.summary.peakHour}（${data.summary.peakHourCount} 条）
- 凌晨（00:00-05:00）观看：${data.summary.lateNightCount} 条，分布在 ${data.summary.lateNightNights} 个夜晚
- 综合权重最高的话题：${data.topTags.slice(0, 12).map((t) => `#${t.tag}(${t.count})`).join('、') || '无明显集中话题'}
- 观看最多的作者：${data.topAuthors.slice(0, 8).map((a) => `${a.nickname}(看${a.watchedCount}/赞${a.likedCount})`).join('、') || '暂无'}
- 最近观看标题样本：
${data.recentWatched.slice(0, 15).map((v) => `- ${v.title || v.desc.slice(0, 50)}`).join('\n')}`,
  };
}

export function buildBreakdownPrompt(rec: BreakdownRecord): { system: string; user: string } {
  const transcriptSnippet =
    rec.transcriptStatus === 'ok'
      ? rec.transcript.slice(0, 4500)
      : `（该视频暂无官方文稿，请仅基于标题、简介与高赞评论进行拆解）`;

  return {
    system:
      '你是一位顶级短视频爆款拆解专家。请按「1. 前3秒黄金钩子 2. 叙事结构与节奏 3. 情绪/信息价值点 4. 评论区真实反馈与争议 5. 可复用的模仿公式（3条）」五步进行拆解，只基于给定材料，不臆造内容。',
    user: `请帮我拆解这条抖音爆款视频：
- 标题：${rec.title || '（无）'}
- 作者：${rec.author.nickname}
- 简介：${rec.desc || '（无）'}
- 数据：点赞 ${formatCount(rec.stats.digg)} / 评论 ${formatCount(rec.stats.comment)} / 收藏 ${formatCount(rec.stats.collect)} / 分享 ${formatCount(rec.stats.share)}

【视频文稿】
${transcriptSnippet}

【高赞评论 Top 12】
${rec.topComments.slice(0, 12).map((c, i) => `${i + 1}. (${c.digg}赞) ${c.text}`).join('\n') || '暂无评论'}`,
  };
}

export function buildSearchPrompt(keyword: string, items: SearchVideoItem[]): { system: string; user: string } {
  return {
    system:
      '你是抖音垂类选题主编。请将这批高赞视频聚类成「当下最火的 3-5 个细分母题」「高频爆款标题套路」「普通创作者最容易切入的 3 个差异化选题」。',
    user: `搜索关键词：「${keyword}」，以下为按热度获取的 ${items.length} 条视频样本：
${items
  .slice(0, 15)
  .map(
    (v, i) =>
      `${i + 1}. [${formatCount(v.digg)}赞 | ${v.author}] ${v.title}${v.transcriptPreview ? `\n   文稿摘要：${v.transcriptPreview.slice(0, 140)}` : ''}`
  )
  .join('\n')}`,
  };
}

export function buildWorksPrompt(data: WorksLatest): { system: string; user: string } {
  return {
    system:
      '你是一位务实的抖音账号增长顾问。注意接口仅提供点赞/评论/分享/收藏（没有播放量与完播率），请基于真实互动结构做客观复盘，指出哪类内容最值得加码以及接下来 3 条选题建议。',
    user: `请帮我复盘抖音账号「${data.profile.nickname}」（粉丝 ${formatCount(data.profile.followerCount)}，接口可见作品 ${data.summary.visibleWorksCount} 条）：
- 点赞中位数：${data.summary.medianDigg}，点赞均值：${data.summary.avgDigg}，头部3条占总赞 ${(data.summary.top3Share * 100).toFixed(1)}%
- 内容分型分布：${data.summary.kindBreakdown.map((k) => `${k.kind} ${k.count}条(中位赞${k.medianDigg})`).join('；')}
- 头部与近期作品样本：
${data.works
  .slice(0, 20)
  .map(
    (w) =>
      `- [${w.date}] ${w.title} | 赞${w.digg} 评${w.comment} 藏${w.collect} 转${w.share} (${w.kind})`
  )
  .join('\n')}`,
  };
}
