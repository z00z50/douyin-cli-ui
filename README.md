# douyin-cli-ui

> 抖音官方 `douyin-open-cli` 的本地可视化工作台 —— **零黑框命令、网页扫码登录、一键算法体检出图、爆款视频拆解、关键词热点雷达与作品复盘**。

[English Documentation](./README_EN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933.svg)](https://nodejs.org/)
[![Local First](https://img.shields.io/badge/Privacy-100%25%20Local-00b8b8.svg)](#隐私与安全声明)

![工作台概览](./docs/screenshots/dashboard.jpg)

| 算法体检 | 爆款拆解 | 关键词热点 |
| --- | --- | --- |
| ![算法体检](./docs/screenshots/mirror.png) | ![爆款拆解](./docs/screenshots/breakdown.png) | ![关键词热点](./docs/screenshots/search.png) |

---

## 为什么做 `douyin-cli-ui`？

抖音官方发布了 [`douyin-open-cli`](https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md)，但它是纯命令行工具。`douyin-cli-ui` 在你本机套了一层高颜值、极轻量的浏览器工作台，让不会敲终端命令的人也能直接点点鼠标用上官方开放能力：

- **网页内一站式引导**：自动探测本机 `douyin-open-cli`；没装可一键运行官方脚本安装，没登录直接在网页弹官方二维码扫码完成。
- **算法体检看板（含分享图）**：分析近 30 天观看、点赞、收藏行为与 24 小时刷屏作息，**浏览器原生一键导出高清 PNG 分享卡（无需安装 Playwright / Chromium）**。
- **爆款视频拆解工作台**：直接粘贴抖音分享口令 / `v.douyin.com` 短链 / 视频 ID，自动拉取数据、完整官方文稿与高赞评论，一键导出 Markdown，自动沉淀本地历史。
- **关键词热点雷达**：按 1 天 / 7 天 / 半年 + 最多点赞筛选近期爆款视频，原地预览官方文稿，一键转入深度拆解。
- **我的作品复盘**：自动将作品分为「资料型 / 讨论型 / 转发型 / 情绪型」，按天保存本地快照，一键导出 Excel 可直接打开的 UTF-8 CSV。
- **零门槛 AI 协作**：不填任何 API Key 也能用全部功能，并自带「一键复制 AI 提示词」（直接粘给豆包 / DeepSeek / ChatGPT）；也支持在设置页选填 OpenAI 兼容 API（DeepSeek / 豆包 / OpenAI / Ollama）站内一键解读。
- **深色 / 浅色双主题**：默认精致深色 Studio 风格，右上角一键切换浅色模式。

---

## 快速开始（30 秒跑起来）

### 方式一：双击一键启动（最推荐，适合 Windows / macOS）

```bash
git clone https://github.com/Z00Z50/douyin-cli-ui.git
cd douyin-cli-ui
```

- **Windows**：直接双击 `start.bat`（自动安装依赖、构建并在浏览器打开 `http://127.0.0.1:3721`）
- **macOS / Linux**：运行 `chmod +x start.sh && ./start.sh`

### 方式二：命令行启动

```bash
npm install
npm run build
DOUYIN_CLI_UI_OPEN=1 npm start
```

开发模式（前后端热更新）：

```bash
npm run dev
# 前端开发地址 http://localhost:5173，后端接口 http://127.0.0.1:3721
```

---

## 技术栈

- **前端**：React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts + `html-to-image`
- **后端**：Node.js + Express 5（通过 `execFile` 安全调用本机 `douyin-open-cli`，内置 19 位大整数 ID 防精度丢失解析）
- **本地存储**：轻量 JSON 文件存储于 `~/.douyin-cli-ui/`（支持设置页一键清空）

---

## 隐私与安全声明

1. **纯本机回环运行**：后端默认只绑定 `127.0.0.1`，不对外网暴露端口。
2. **官方接口、零爬虫**：所有抖音数据均通过你本机安装的官方 `douyin-open-cli` 获取，不模拟登录、不抓取私密接口。
3. **凭据不离开本机**：登录态与 Token 由官方 CLI 交由操作系统凭据库（Windows DPAPI / macOS Keychain）管理，本 WebUI 不会打印、上传或向前端暴露任何 Token。
4. **v0.1 全部核心功能为只读分析**：不会在未经确认的情况下自动发评论、自动点赞或自动发布视频。
5. **免责声明**：本项目为独立开源社区工具，与字节跳动 / 抖音官方无隶属关系；请严格遵守《抖音 CLI 开放接口使用说明》，勿用于批量营销或违规用途。

---

## 开源协议

[MIT License](./LICENSE)
