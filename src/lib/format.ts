import type { BreakdownRecord } from './api';

export function formatCount(num: number | null | undefined): string {
  const n = Number(num ?? 0);
  if (!Number.isFinite(n)) return '0';
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万`;
  return n.toLocaleString('zh-CN');
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function formatDateTime(input: string | number | null | undefined): string {
  if (!input) return '—';
  const d = typeof input === 'number' ? new Date(input > 1e12 ? input : input * 1000) : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function breakdownToMarkdown(rec: BreakdownRecord): string {
  const commentsMd =
    rec.topComments.length > 0
      ? rec.topComments
          .slice(0, 20)
          .map((c, idx) => `${idx + 1}. 👍 ${formatCount(c.digg)}（${c.replies} 条回复）：${c.text}`)
          .join('\n')
      : '暂无公开评论样本。';

  return `# 抖音爆款拆解：${rec.title || rec.desc.slice(0, 40) || rec.id}

- **作品 ID**：\`${rec.id}\`
- **作者**：${rec.author.nickname}
- **链接**：${rec.url}
- **发布时间**：${formatDateTime(rec.createTime)}
- **互动数据**：点赞 ${formatCount(rec.stats.digg)} ｜ 评论 ${formatCount(rec.stats.comment)} ｜ 收藏 ${formatCount(rec.stats.collect)} ｜ 分享 ${formatCount(rec.stats.share)}

## 简介与话题

${rec.desc || '（无简介）'}

## 完整文稿（正文字数约 ${rec.transcriptCleanLength} 字）

${rec.transcriptStatus === 'ok' ? rec.transcript : `> ${rec.transcriptNote || '该视频暂无官方文稿'}`}

## 高赞评论样本（共采样 ${rec.commentsSampled} 条）

${commentsMd}
`;
}
