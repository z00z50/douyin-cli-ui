#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverEntry = resolve(__dirname, '../dist/server/index.js');

if (!existsSync(serverEntry)) {
  console.error('[douyin-cli-ui] 未找到构建产物 dist/server/index.js，请先运行 npm run build。');
  process.exit(1);
}

process.env.DOUYIN_CLI_UI_OPEN = process.env.DOUYIN_CLI_UI_OPEN ?? '1';
await import(serverEntry);
