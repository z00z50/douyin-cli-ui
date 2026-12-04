import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AppConfig {
  cliPath: string;
  ai: AiConfig;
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
  aiSummary?: string;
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

const DEFAULT_CONFIG: AppConfig = {
  cliPath: '',
  ai: {
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
  },
};

export function getDataDir(): string {
  const dir = process.env.DOUYIN_CLI_UI_HOME || join(homedir(), '.douyin-cli-ui');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function readJson<T>(filename: string, fallback: T): T {
  const filePath = join(getDataDir(), filename);
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(filename: string, data: unknown): void {
  const filePath = join(getDataDir(), filename);
  writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export function getConfig(): AppConfig {
  const saved = readJson<Partial<AppConfig>>('config.json', {});
  return {
    cliPath: saved.cliPath ?? DEFAULT_CONFIG.cliPath,
    ai: {
      baseUrl: saved.ai?.baseUrl ?? DEFAULT_CONFIG.ai.baseUrl,
      apiKey: saved.ai?.apiKey ?? DEFAULT_CONFIG.ai.apiKey,
      model: saved.ai?.model ?? DEFAULT_CONFIG.ai.model,
    },
  };
}

export function saveConfig(partial: Partial<AppConfig>): AppConfig {
  const current = getConfig();
  const next: AppConfig = {
    cliPath: partial.cliPath !== undefined ? partial.cliPath.trim() : current.cliPath,
    ai: {
      baseUrl: partial.ai?.baseUrl !== undefined ? partial.ai.baseUrl.trim() : current.ai.baseUrl,
      apiKey: partial.ai?.apiKey !== undefined ? partial.ai.apiKey.trim() : current.ai.apiKey,
      model: partial.ai?.model !== undefined ? partial.ai.model.trim() : current.ai.model,
    },
  };
  writeJson('config.json', next);
  return next;
}

export function getPublicConfig(): { cliPath: string; ai: { baseUrl: string; model: string; hasApiKey: boolean } } {
  const cfg = getConfig();
  return {
    cliPath: cfg.cliPath,
    ai: {
      baseUrl: cfg.ai.baseUrl,
      model: cfg.ai.model,
      hasApiKey: Boolean(cfg.ai.apiKey),
    },
  };
}

export function getBreakdowns(): BreakdownRecord[] {
  return readJson<BreakdownRecord[]>('breakdowns.json', []);
}

export function saveBreakdown(record: BreakdownRecord): BreakdownRecord[] {
  const list = getBreakdowns().filter((item) => item.id !== record.id);
  const next = [record, ...list].slice(0, 100);
  writeJson('breakdowns.json', next);
  return next;
}

export function deleteBreakdown(id: string): BreakdownRecord[] {
  const next = getBreakdowns().filter((item) => item.id !== id);
  writeJson('breakdowns.json', next);
  return next;
}

export function getMirrorCache<T>(): T | null {
  return readJson<T | null>('mirror-latest.json', null);
}

export function saveMirrorCache(data: unknown): void {
  writeJson('mirror-latest.json', data);
}

export function getWorksCache<T>(): T | null {
  return readJson<T | null>('works-latest.json', null);
}

export function saveWorksCache(data: unknown): void {
  writeJson('works-latest.json', data);
}

export function getWorkSnapshots(): WorkSnapshot[] {
  const map = readJson<Record<string, WorkSnapshot>>('works-snapshots.json', {});
  return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
}

export function saveWorkSnapshot(snapshot: WorkSnapshot): WorkSnapshot[] {
  const map = readJson<Record<string, WorkSnapshot>>('works-snapshots.json', {});
  map[snapshot.date] = snapshot;
  writeJson('works-snapshots.json', map);
  return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
}

export function getDataStats() {
  const dir = getDataDir();
  let totalBytes = 0;
  try {
    for (const file of readdirSync(dir)) {
      const full = join(dir, file);
      const st = statSync(full);
      if (st.isFile()) totalBytes += st.size;
    }
  } catch {
    // ignore
  }
  return {
    dataDir: dir,
    totalBytes,
    breakdownsCount: getBreakdowns().length,
    snapshotsCount: getWorkSnapshots().length,
    hasMirrorCache: existsSync(join(dir, 'mirror-latest.json')),
    hasWorksCache: existsSync(join(dir, 'works-latest.json')),
  };
}

export function clearLocalData(includeConfig = false): void {
  const dir = getDataDir();
  const targets = ['breakdowns.json', 'mirror-latest.json', 'works-latest.json', 'works-snapshots.json'];
  if (includeConfig) targets.push('config.json');
  for (const file of targets) {
    const full = join(dir, file);
    if (existsSync(full)) {
      rmSync(full, { force: true });
    }
  }
}
