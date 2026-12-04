import { execFile } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getConfig } from './store.js';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const IS_WIN = process.platform === 'win32';
const BIN_NAME = IS_WIN ? 'douyin-open-cli.exe' : 'douyin-open-cli';

export interface CliEnvelope<T = Record<string, unknown>> {
  ok: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    retryable?: boolean;
    details?: unknown;
  };
  meta?: Record<string, unknown>;
}

/**
 * Preserves 16+ digit integer IDs (such as 19-digit Douyin video IDs) as strings
 * before JSON.parse so JavaScript IEEE-754 numbers never truncate them.
 */
export function parseSafeJson<T = unknown>(raw: string): T {
  const safe = raw.replace(
    /("(?:Id|id|item_id|ItemId|aweme_id|AwemeId|comment_id|CommentId|Cursor|cursor|OpenUserId|OpenUid|open_id|uid)"\s*:\s*)(-?\d{16,22})(?=\s*[,}\]])/g,
    '$1"$2"'
  );
  return JSON.parse(safe) as T;
}

export function extractJsonFromOutput<T = CliEnvelope>(stdout: string): T {
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error('CLI 返回内容为空');
  }
  try {
    return parseSafeJson<T>(trimmed);
  } catch {
    // Commands like `auth login --begin` print ASCII QR art before the JSON line.
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].startsWith('{') && lines[i].endsWith('}')) {
        try {
          return parseSafeJson<T>(lines[i]);
        } catch {
          // continue searching upwards
        }
      }
    }
    const firstBrace = trimmed.indexOf('{"ok"');
    if (firstBrace >= 0) {
      return parseSafeJson<T>(trimmed.slice(firstBrace));
    }
    throw new Error(`无法解析 CLI JSON 输出：${trimmed.slice(0, 180)}`);
  }
}

export async function findCliBinary(): Promise<string | null> {
  const cfg = getConfig();
  const candidates: string[] = [];

  if (cfg.cliPath) candidates.push(cfg.cliPath);
  if (process.env.DOUYIN_OPEN_CLI_BIN) candidates.push(process.env.DOUYIN_OPEN_CLI_BIN);

  // Common sibling folder layouts (e.g. ../cli/douyin-open-cli.exe)
  candidates.push(resolve(__dirname, '../../..', 'cli', BIN_NAME));
  candidates.push(resolve(process.cwd(), '..', 'cli', BIN_NAME));

  if (IS_WIN) {
    const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
    candidates.push(join(localAppData, 'douyin-open-cli', 'bin', BIN_NAME));
  } else {
    candidates.push(join(homedir(), '.local', 'bin', BIN_NAME));
    candidates.push('/usr/local/bin/douyin-open-cli');
  }

  for (const p of candidates) {
    if (p && existsSync(p)) return p;
  }

  // Fallback to PATH lookup
  try {
    const finder = IS_WIN ? 'where.exe' : 'which';
    const { stdout } = await execFileAsync(finder, [IS_WIN ? 'douyin-open-cli' : BIN_NAME], {
      windowsHide: true,
      timeout: 5000,
    });
    const firstLine = stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (firstLine && existsSync(firstLine)) return firstLine;
  } catch {
    // not found in PATH
  }

  return null;
}

export async function getCliVersion(binPath: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(binPath, ['--version'], {
      windowsHide: true,
      timeout: 15000,
    });
    return stdout.trim();
  } catch {
    return null;
  }
}

export interface RunCliOptions {
  timeoutMs?: number;
  retryOnce?: boolean;
  rawEnvelope?: boolean;
}

export async function runCli<T = Record<string, unknown>>(
  args: string[],
  options: RunCliOptions = {}
): Promise<T> {
  const binPath = await findCliBinary();
  if (!binPath) {
    throw new Error('未检测到本机 douyin-open-cli，请先安装或指定可执行文件路径。');
  }

  const maxAttempts = options.retryOnce ? 2 : 1;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { stdout, stderr } = await execFileAsync(binPath, args, {
        windowsHide: true,
        timeout: options.timeoutMs ?? 120_000,
        maxBuffer: 32 * 1024 * 1024,
        env: { ...process.env, METRICS_LOG_LEVEL: process.env.METRICS_LOG_LEVEL || 'none' },
      });

      const envelope = extractJsonFromOutput<CliEnvelope<T>>(stdout);
      if (options.rawEnvelope) {
        return envelope as unknown as T;
      }
      if (!envelope.ok) {
        const code = envelope.error?.code || 'CLI_ERROR';
        const msg = envelope.error?.message || stderr || '命令执行失败';
        const err = new Error(`[${code}] ${msg}`);
        (err as Error & { code?: string; payload?: unknown }).code = code;
        (err as Error & { code?: string; payload?: unknown }).payload = envelope;
        throw err;
      }

      const data = (envelope.data ?? {}) as Record<string, unknown>;
      if (data && typeof data.data === 'object' && data.data !== null && !Array.isArray(data.data)) {
        return data.data as T;
      }
      return data as T;
    } catch (err: unknown) {
      const execErr = err as Error & { stdout?: string; stderr?: string; code?: string };
      // If CLI exited non-zero but still printed structured JSON error, parse it cleanly.
      if (execErr.stdout) {
        try {
          const parsed = extractJsonFromOutput<CliEnvelope>(execErr.stdout);
          if (parsed && parsed.ok === false && parsed.error) {
            const code = parsed.error.code || 'CLI_ERROR';
            const cleanErr = new Error(`[${code}] ${parsed.error.message || '命令执行失败'}`);
            (cleanErr as Error & { code?: string; payload?: unknown }).code = code;
            (cleanErr as Error & { code?: string; payload?: unknown }).payload = parsed;
            lastError = cleanErr;
          } else {
            lastError = execErr;
          }
        } catch {
          lastError = execErr;
        }
      } else {
        lastError = execErr;
      }

      const errCode = (lastError as Error & { code?: string }).code || '';
      const canRetry =
        attempt < maxAttempts &&
        (errCode === 'REQUEST_TIMEOUT' ||
          errCode === 'AUTH_DEVICE_UNAVAILABLE' ||
          lastError.message.includes('ETIMEDOUT'));

      if (!canRetry) {
        throw lastError;
      }
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  throw lastError ?? new Error('CLI 执行失败');
}

export async function installOfficialCli(customBinDir?: string): Promise<{ logs: string; binPath: string | null }> {
  const baseUrl = 'https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli';
  if (IS_WIN) {
    const scriptRes = await fetch(`${baseUrl}/install.ps1`);
    if (!scriptRes.ok) {
      throw new Error(`下载官方安装脚本失败（HTTP ${scriptRes.status}）`);
    }
    const scriptText = await scriptRes.text();
    const installerPath = join(tmpdir(), `douyin-open-cli-install-${Date.now()}.ps1`);
    writeFileSync(installerPath, scriptText, 'utf8');

    const psArgs = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', installerPath, '-Force', '-AddToPath'];
    if (customBinDir && customBinDir.trim()) {
      psArgs.push('-BinDir', customBinDir.trim());
    }

    const { stdout, stderr } = await execFileAsync('powershell.exe', psArgs, {
      windowsHide: true,
      timeout: 300_000,
      maxBuffer: 10 * 1024 * 1024,
    });
    const binPath = await findCliBinary();
    return { logs: [stdout, stderr].filter(Boolean).join('\n').trim(), binPath };
  } else {
    const scriptRes = await fetch(`${baseUrl}/install.sh`);
    if (!scriptRes.ok) {
      throw new Error(`下载官方安装脚本失败（HTTP ${scriptRes.status}）`);
    }
    const scriptText = await scriptRes.text();
    const installerPath = join(tmpdir(), `douyin-open-cli-install-${Date.now()}.sh`);
    writeFileSync(installerPath, scriptText, { mode: 0o755 });

    const shArgs = [installerPath, '--force'];
    if (customBinDir && customBinDir.trim()) {
      shArgs.push('--bin-dir', customBinDir.trim());
    }

    const { stdout, stderr } = await execFileAsync('sh', shArgs, {
      timeout: 300_000,
      maxBuffer: 10 * 1024 * 1024,
    });
    const binPath = await findCliBinary();
    return { logs: [stdout, stderr].filter(Boolean).join('\n').trim(), binPath };
  }
}

export async function resolveVideoId(input: string): Promise<string> {
  const raw = input.trim();
  if (!raw) throw new Error('请输入抖音视频链接、分享口令或作品 ID');
  if (/^\d{15,20}$/.test(raw)) return raw;

  const patterns = [
    /\/(?:video|note|share\/video|share\/note)\/(\d{15,20})/,
    /modal_id=(\d{15,20})/,
    /item_ids?=(\d{15,20})/,
  ];

  for (const pat of patterns) {
    const m = raw.match(pat);
    if (m) return m[1];
  }

  const urlMatch = raw.match(/https?:\/\/[^\s，。、；！!?"'<>]+/);
  if (!urlMatch) {
    throw new Error('未能识别出有效的抖音作品 ID 或链接，请粘贴完整分享口令或 19 位数字 ID');
  }

  const url = urlMatch[0];
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15_000),
    });
    const loc = res.headers.get('location') || '';
    for (const pat of patterns) {
      const m = loc.match(pat);
      if (m) return m[1];
    }
    // Some short links only redirect on GET
    const getRes = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15_000),
    });
    const loc2 = getRes.headers.get('location') || '';
    for (const pat of patterns) {
      const m = loc2.match(pat);
      if (m) return m[1];
    }
  } catch (err) {
    throw new Error(`解析短链接失败：${err instanceof Error ? err.message : String(err)}`);
  }

  throw new Error('无法从该链接中提取作品 ID，请确认是否为单条抖音视频分享链接');
}

export function stripImageLinksFromTranscript(text: string): { cleanText: string; imageUrls: string[] } {
  const imageUrls: string[] = [];
  const cleanText = text.replace(/https?:\/\/[^\s)）\]】"'<>]+/g, (url) => {
    imageUrls.push(url);
    return '';
  });
  return {
    cleanText: cleanText.replace(/\n{3,}/g, '\n\n').trim(),
    imageUrls,
  };
}
