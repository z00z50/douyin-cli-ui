export interface SystemStatus {
  platform: string;
  cliInstalled: boolean;
  cliPath: string | null;
  cliVersion: string | null;
  config: {
    cliPath: string;
    ai: {
      baseUrl: string;
      model: string;
      hasApiKey: boolean;
    };
  };
  storage: {
    dataDir: string;
    totalBytes: number;
    breakdownsCount: number;
    snapshotsCount: number;
    hasMirrorCache: boolean;
    hasWorksCache: boolean;
  };
}

export interface AuthStatus {
  loggedIn: boolean;
  credentialStatus: string;
  expiresAt: string | null;
  tokenExpired: boolean;
  reauthorizationRequired: boolean;
  openId: string | null;
}

export interface UserProfile {
  nickname: string;
  signature: string;
  followerCount: number;
  followingCount: number;
  awemeCount: number;
  totalFavorited: number;
  province: string;
  city: string;
}

export interface MirrorData {
  collectedAt: string;
  me: UserProfile;
  summary: {
    watchedCount: number;
    likedSampleCount: number;
    collectedSampleCount: number;
    searchCount30d: number;
    peakHour: string;
    peakHourCount: number;
    lateNightCount: number;
    lateNightNights: number;
  };
  persona: {
    title: string;
    subtitle: string;
  };
  hourlyDistribution: Array<{ hour: string; hourNum: number; count: number }>;
  weekdayDistribution: Array<{ day: string; count: number }>;
  topTags: Array<{ tag: string; score: number; count: number }>;
  topAuthors: Array<{ nickname: string; watchedCount: number; likedCount: number }>;
  recentWatched: Array<{
    id: string;
    title: string;
    desc: string;
    author: { nickname: string };
    digg: number;
    url: string;
    when: number | null;
  }>;
  notes: string[];
}

export interface BreakdownRecord {
  id: string;
  analyzedAt: string;
  inputSource: string;
  title: string;
  desc: string;
  createTime: number | null;
  author: { nickname: string; openId: string };
  url: string;
  stats: {
    digg: number;
    comment: number;
    share: number;
    collect: number;
  };
  transcript: string;
  transcriptCleanLength: number;
  transcriptStatus: 'ok' | 'missing';
  transcriptNote?: string;
  commentsSampled: number;
  topComments: Array<{
    text: string;
    digg: number;
    replies: number;
    time: number | null;
  }>;
}

export interface SearchVideoItem {
  id: string;
  title: string;
  author: string;
  digg: number;
  comment: number;
  share: number;
  collect: number;
  durationSec: number;
  createTime: number | null;
  link: string;
  hasTranscript: boolean;
  transcript: string;
  transcriptPreview: string;
  transcriptLength: number;
}

export interface SearchResponse {
  keyword: string;
  items: SearchVideoItem[];
  cursor: string | null;
  searchId: string;
  hasMore: boolean;
  transcriptCoverage: {
    withTranscript: number;
    total: number;
  };
}

export interface WorkRow {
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

export interface WorksLatest {
  refreshedAt: string;
  profile: {
    nickname: string;
    followerCount: number;
    totalFavorited: number;
    awemeCount: number;
  };
  summary: {
    visibleWorksCount: number;
    profileWorksCount: number;
    totalDigg: number;
    medianDigg: number;
    avgDigg: number;
    top3Share: number;
    kindBreakdown: Array<{ kind: string; count: number; medianDigg: number; avgDigg: number }>;
  };
  works: WorkRow[];
  note: string;
}

export interface WorkSnapshot {
  date: string;
  savedAt: string;
  profile: {
    nickname: string;
    followerCount: number;
    totalFavorited: number;
    awemeCount: number;
  };
  works: Record<string, { digg: number; comment: number; share: number; collect: number }>;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
  if (!res.ok || !json.ok) {
    throw new Error(json.error || `请求失败（HTTP ${res.status}）`);
  }
  return json.data as T;
}

export const api = {
  getSystemStatus: (includeVersion = true) =>
    request<SystemStatus>(includeVersion ? '/api/system/status' : '/api/system/status?version=0'),
  installCli: (binDir?: string) =>
    request<{ cliInstalled: boolean; cliPath: string | null; cliVersion: string | null; logs: string }>(
      '/api/system/install',
      { method: 'POST', body: JSON.stringify({ binDir }) }
    ),
  saveConfig: (payload: { cliPath?: string; ai?: { baseUrl?: string; apiKey?: string; model?: string } }) =>
    request<{ cliInstalled: boolean; cliPath: string | null; cliVersion: string | null; config: SystemStatus['config'] }>(
      '/api/system/config',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  clearLocalData: (includeConfig = false) =>
    request<{ storage: SystemStatus['storage'] }>('/api/system/clear-data', {
      method: 'POST',
      body: JSON.stringify({ includeConfig }),
    }),

  getAuthStatus: () => request<AuthStatus>('/api/auth/status'),
  beginLogin: (force = false) =>
    request<{
      status: string;
      loggedIn: boolean;
      hasQrImage?: boolean;
      qrUrl?: string | null;
      expiresAt?: string | null;
      retryAfterSeconds?: number;
    }>('/api/auth/login/begin', { method: 'POST', body: JSON.stringify({ force }) }),
  completeLogin: () =>
    request<{ status: string; loggedIn: boolean; expiresAt?: string | null; retryAfterSeconds?: number }>(
      '/api/auth/login/complete',
      { method: 'POST' }
    ),
  logout: () => request<{ loggedIn: boolean }>('/api/auth/logout', { method: 'POST' }),
  getProfile: () => request<UserProfile>('/api/auth/profile'),

  getMirrorLatest: () => request<MirrorData | null>('/api/mirror/latest'),
  collectMirror: (maxWatchPages = 12) =>
    request<MirrorData>('/api/mirror/collect', {
      method: 'POST',
      body: JSON.stringify({ maxWatchPages }),
    }),

  getBreakdownHistory: () => request<BreakdownRecord[]>('/api/breakdown/history'),
  deleteBreakdown: (id: string) => request<BreakdownRecord[]>(`/api/breakdown/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  analyzeVideo: (input: string, commentLimit = 50) =>
    request<BreakdownRecord>('/api/breakdown/analyze', {
      method: 'POST',
      body: JSON.stringify({ input, commentLimit }),
    }),

  searchVideos: (params: {
    keyword: string;
    sortType: number;
    publishTime: number;
    count?: number;
    cursor?: string | number;
    searchId?: string;
  }) =>
    request<SearchResponse>('/api/search/videos', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  getWorksLatest: () => request<{ latest: WorksLatest | null; snapshots: WorkSnapshot[] }>('/api/works/latest'),
  refreshWorks: () =>
    request<{ latest: WorksLatest; snapshots: WorkSnapshot[] }>('/api/works/refresh', { method: 'POST' }),

  runAiAnalyze: (systemPrompt: string, userPrompt: string) =>
    request<{ content: string; model: string }>('/api/ai/analyze', {
      method: 'POST',
      body: JSON.stringify({ systemPrompt, userPrompt }),
    }),
};
