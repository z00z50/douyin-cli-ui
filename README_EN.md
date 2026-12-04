# douyin-cli-ui

> A sleek, local-first WebUI for Douyin's official `douyin-open-cli` — **zero terminal friction, in-browser QR login, algorithm mirror poster export, viral video transcript breakdown, keyword trends, and creator analytics.**

[中文文档](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933.svg)](https://nodejs.org/)
[![Local First](https://img.shields.io/badge/Privacy-100%25%20Local-00b8b8.svg)](#privacy--security)

![Dashboard](./docs/screenshots/dashboard.jpg)

| Algorithm Mirror | Video Breakdown | Keyword Trends |
| --- | --- | --- |
| ![Mirror](./docs/screenshots/mirror.png) | ![Breakdown](./docs/screenshots/breakdown.png) | ![Search](./docs/screenshots/search.png) |

---

## Features

- **Zero-Terminal Onboarding**: Auto-detects `douyin-open-cli` on your machine; supports 1-click official installation and inline QR code scan login directly inside the browser.
- **Algorithm Mirror Dashboard**: Visualizes your ~30-day watch history, hourly activity peaks, top hashtags, and favorite creators — with **browser-native high-DPI PNG poster export** (no Playwright/Chromium needed).
- **Viral Video Breakdown Studio**: Paste any Douyin share text, `v.douyin.com` short link, or 19-digit video ID to extract metadata, full official transcripts, and top comments. Exports clean Markdown and keeps searchable local history.
- **Keyword Trend Radar**: Search trending videos by keyword, time window (1d / 7d / 180d), and sort order, preview transcripts inline, and jump straight into full breakdown.
- **Creator Works Analytics**: Classifies your published works by engagement structure, saves daily local snapshots, and exports Excel-ready UTF-8 CSV.
- **Zero-Config AI Workflow + Optional BYOK**: Works 100% without API keys (with 1-click copyable AI analysis prompts), plus optional OpenAI-compatible API settings (DeepSeek, Doubao, OpenAI, Ollama) for in-app analysis.
- **Dark & Light Studio Themes**: Polished dark mode by default with 1-click light mode toggle.

---

## Quick Start

```bash
git clone https://github.com/Z00Z50/douyin-cli-ui.git
cd douyin-cli-ui
```

- **Windows**: Double-click `start.bat`
- **macOS / Linux**: Run `chmod +x start.sh && ./start.sh`
- **Manual**:
  ```bash
  npm install
  npm run build
  DOUYIN_CLI_UI_OPEN=1 npm start
  ```

Open `http://127.0.0.1:3721` in your browser.

---

## Privacy & Security

- Binds strictly to `127.0.0.1` (localhost only).
- Wraps only your local official `douyin-open-cli` binary via `execFile` (no scraping, no shell injection, safe 64-bit integer ID parsing).
- Never exposes OAuth tokens or credentials to the browser; all cached history lives locally in `~/.douyin-cli-ui/` with a 1-click clear button.
- v0.1 is strictly read-only analytics. Independent open-source project; not affiliated with ByteDance / Douyin.

---

## License

[MIT License](./LICENSE)
