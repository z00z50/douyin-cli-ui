@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo   douyin-cli-ui - 抖音开放 CLI 本地可视化工作台
echo ==================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 18 或更高版本：https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] 首次运行，正在安装依赖...
  call npm install
  if %errorlevel% neq 0 (
    echo [错误] 依赖安装失败，请检查网络或 npm 镜像源。
    pause
    exit /b 1
  )
)

if not exist "dist\server\index.js" (
  echo [2/3] 正在构建本地工作台...
  call npm run build
  if %errorlevel% neq 0 (
    echo [错误] 构建失败。
    pause
    exit /b 1
  )
)

echo [3/3] 正在启动本地服务并打开浏览器 (http://127.0.0.1:3721)...
set DOUYIN_CLI_UI_OPEN=1
node dist\server\index.js
pause
