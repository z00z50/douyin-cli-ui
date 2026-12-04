import { Router } from 'express';
import { findCliBinary, getCliVersion, installOfficialCli } from '../cli.js';
import { clearLocalData, getDataStats, getPublicConfig, saveConfig } from '../store.js';

export const systemRouter = Router();

systemRouter.get('/status', async (req, res) => {
  try {
    const binPath = await findCliBinary();
    const version = binPath && req.query.version !== '0' ? await getCliVersion(binPath) : null;
    res.set('Cache-Control', 'no-store');
    res.json({
      ok: true,
      data: {
        platform: process.platform,
        cliInstalled: Boolean(binPath),
        cliPath: binPath,
        cliVersion: version,
        config: getPublicConfig(),
        storage: getDataStats(),
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

systemRouter.post('/install', async (req, res) => {
  try {
    const { binDir } = (req.body ?? {}) as { binDir?: string };
    const result = await installOfficialCli(binDir);
    if (result.binPath) {
      saveConfig({ cliPath: result.binPath });
    }
    const version = result.binPath ? await getCliVersion(result.binPath) : null;
    res.json({
      ok: true,
      data: {
        cliInstalled: Boolean(result.binPath),
        cliPath: result.binPath,
        cliVersion: version,
        logs: result.logs,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

systemRouter.post('/config', async (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      cliPath?: string;
      ai?: { baseUrl?: string; apiKey?: string; model?: string };
    };
    const update: Record<string, unknown> = {};
    if (typeof body.cliPath === 'string') update.cliPath = body.cliPath;
    if (body.ai && typeof body.ai === 'object') {
      const aiPatch: Record<string, string> = {};
      if (typeof body.ai.baseUrl === 'string') aiPatch.baseUrl = body.ai.baseUrl;
      if (typeof body.ai.model === 'string') aiPatch.model = body.ai.model;
      // Only overwrite apiKey if explicitly provided (empty string clears it if user requested clear)
      if (typeof body.ai.apiKey === 'string') aiPatch.apiKey = body.ai.apiKey;
      update.ai = aiPatch;
    }
    saveConfig(update);
    const binPath = await findCliBinary();
    const version = binPath ? await getCliVersion(binPath) : null;
    res.json({
      ok: true,
      data: {
        cliInstalled: Boolean(binPath),
        cliPath: binPath,
        cliVersion: version,
        config: getPublicConfig(),
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

systemRouter.post('/clear-data', (req, res) => {
  try {
    const { includeConfig } = (req.body ?? {}) as { includeConfig?: boolean };
    clearLocalData(Boolean(includeConfig));
    res.json({ ok: true, data: { storage: getDataStats() } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
