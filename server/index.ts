import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import open from 'open';
import { systemRouter } from './routes/system.js';
import { authRouter } from './routes/auth.js';
import { mirrorRouter } from './routes/mirror.js';
import { breakdownRouter } from './routes/breakdown.js';
import { searchRouter } from './routes/search.js';
import { worksRouter } from './routes/works.js';
import { aiRouter } from './routes/ai.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3721);
const HOST = '127.0.0.1';

app.use(express.json({ limit: '4mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'douyin-cli-ui', version: '0.1.0' });
});

app.use('/api/system', systemRouter);
app.use('/api/auth', authRouter);
app.use('/api/mirror', mirrorRouter);
app.use('/api/breakdown', breakdownRouter);
app.use('/api/search', searchRouter);
app.use('/api/works', worksRouter);
app.use('/api/ai', aiRouter);

// Serve built React frontend in production / npx mode
const clientDist = resolve(__dirname, '../client');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(resolve(clientDist, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`\n  douyin-cli-ui 已启动: ${url}`);
  console.log(`  仅监听本机回环地址 (${HOST})，你的账号与数据不会离开本机。\n`);
  if (process.env.DOUYIN_CLI_UI_OPEN === '1') {
    open(url).catch(() => {
      // Ignore if headless / browser unavailable
    });
  }
});
