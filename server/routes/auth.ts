import { existsSync, readFileSync } from 'node:fs';
import { Router } from 'express';
import { runCli } from '../cli.js';

export const authRouter = Router();

// Strictly remember only the QR image path issued by the latest `auth login --begin`
// so `/api/auth/login/qr` can never be abused to read arbitrary files.
let activeQrPath: string | null = null;
let activeQrExpiresAt: string | null = null;

authRouter.get('/status', async (_req, res) => {
  try {
    const data = await runCli<Record<string, unknown>>(['auth', 'status'], { timeoutMs: 25_000 });
    res.json({
      ok: true,
      data: {
        loggedIn: Boolean(data.logged_in),
        credentialStatus: String(data.credential_status ?? ''),
        expiresAt: data.expires_at ? String(data.expires_at) : null,
        tokenExpired: Boolean(data.token_expired),
        reauthorizationRequired: Boolean(data.reauthorization_required),
        openId: data.open_id ? String(data.open_id) : null,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

authRouter.post('/login/begin', async (req, res) => {
  try {
    const { force } = (req.body ?? {}) as { force?: boolean };
    const args = ['auth', 'login', '--begin'];
    if (force) args.push('--force');

    const data = await runCli<Record<string, unknown>>(args, { timeoutMs: 60_000 });
    const status = String(data.status ?? 'pending');

    if (status === 'success' || data.logged_in === true) {
      activeQrPath = null;
      activeQrExpiresAt = null;
      res.json({
        ok: true,
        data: {
          status: 'success',
          loggedIn: true,
          expiresAt: data.expires_at ? String(data.expires_at) : null,
        },
      });
      return;
    }

    const qrPath = data.qr_image_path ? String(data.qr_image_path) : null;
    activeQrPath = qrPath;
    activeQrExpiresAt = data.expires_at ? String(data.expires_at) : null;

    res.json({
      ok: true,
      data: {
        status: 'pending',
        loggedIn: false,
        hasQrImage: Boolean(qrPath && existsSync(qrPath)),
        qrUrl: qrPath ? `/api/auth/login/qr?t=${Date.now()}` : null,
        expiresAt: activeQrExpiresAt,
        retryAfterSeconds: Number(data.retry_after_seconds ?? 1),
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

authRouter.get('/login/qr', (_req, res) => {
  if (!activeQrPath || !existsSync(activeQrPath)) {
    res.status(404).json({ ok: false, error: '当前没有可用的登录二维码，请重新发起扫码登录。' });
    return;
  }
  try {
    const buf = readFileSync(activeQrPath);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buf);
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

authRouter.post('/login/complete', async (_req, res) => {
  try {
    const data = await runCli<Record<string, unknown>>(['auth', 'login', '--complete'], { timeoutMs: 60_000 });
    const status = String(data.status ?? 'pending');
    const loggedIn = status === 'success' || data.logged_in === true;
    if (loggedIn) {
      activeQrPath = null;
      activeQrExpiresAt = null;
    }
    res.json({
      ok: true,
      data: {
        status,
        loggedIn,
        expiresAt: data.expires_at ? String(data.expires_at) : null,
        retryAfterSeconds: Number(data.retry_after_seconds ?? 2),
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

authRouter.post('/logout', async (_req, res) => {
  try {
    await runCli(['auth', 'logout'], { timeoutMs: 25_000 });
    activeQrPath = null;
    activeQrExpiresAt = null;
    res.json({ ok: true, data: { loggedIn: false } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

authRouter.get('/profile', async (_req, res) => {
  try {
    const raw = await runCli<Record<string, unknown>>(['user', 'profile'], {
      timeoutMs: 30_000,
      retryOnce: true,
    });
    const info = (raw.UserInfo ?? raw.user_info ?? raw) as Record<string, unknown>;
    res.json({
      ok: true,
      data: {
        nickname: String(info.Nickname ?? info.nickname ?? '抖音用户'),
        signature: String(info.Signature ?? info.signature ?? ''),
        followerCount: Number(info.FollowerCount ?? info.follower_count ?? 0),
        followingCount: Number(info.FollowingCount ?? info.following_count ?? 0),
        awemeCount: Number(info.AwemeCount ?? info.aweme_count ?? 0),
        totalFavorited: Number(info.TotalFavorited ?? info.total_favorited ?? 0),
        province: String(info.Province ?? info.province ?? ''),
        city: String(info.City ?? info.city ?? ''),
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
