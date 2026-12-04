#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "=================================================="
echo "  douyin-cli-ui - Douyin Open CLI Local WebUI"
echo "=================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "[Error] Node.js 18+ is required. Install from https://nodejs.org/"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[1/3] Installing dependencies..."
  npm install
fi

if [ ! -f "dist/server/index.js" ]; then
  echo "[2/3] Building local web app..."
  npm run build
fi

echo "[3/3] Starting local server at http://127.0.0.1:3721 ..."
export DOUYIN_CLI_UI_OPEN=1
node dist/server/index.js
