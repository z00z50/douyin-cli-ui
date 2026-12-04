import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderSearch,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, type AuthStatus, type SystemStatus } from '../lib/api';
import type { Connection } from '../lib/connection';

interface OnboardingModalProps {
  open: boolean;
  systemStatus: SystemStatus | null;
  authStatus: AuthStatus | null;
  connection: Connection;
  onClose?: () => void;
  onSuccess: () => Promise<void>;
}

export function OnboardingModal({
  open,
  systemStatus,
  authStatus,
  connection,
  onClose,
  onSuccess,
}: OnboardingModalProps) {
  const [pathDraft, setCustomPath] = useState<string | null>(null);
  const customPath = pathDraft ?? systemStatus?.config.cliPath ?? '';
  const [installDir, setInstallDir] = useState('');
  const [installing, setInstalling] = useState(false);
  const [installLogs, setInstallLogs] = useState('');
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrExpires, setQrExpires] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [checkingScan, setCheckingScan] = useState(false);
  const [statusTip, setStatusTip] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const cliReady = Boolean(systemStatus?.cliInstalled);
  const loggedIn = Boolean(authStatus?.loggedIn);

  const handleSaveCustomPath = async () => {
    setError(null);
    try {
      const res = await api.saveConfig({ cliPath: customPath });
      if (!res.cliInstalled) {
        setError('未在该路径检测到有效的 douyin-open-cli 可执行文件，请检查完整路径。');
      } else {
        setStatusTip(`已定位到 CLI：${res.cliVersion || res.cliPath}`);
        await onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleOneClickInstall = async () => {
    setInstalling(true);
    setError(null);
    setInstallLogs('正在下载并运行抖音官方安装脚本（自带 SHA256 校验），可能需要 30~90 秒，请稍候...');
    try {
      const res = await api.installCli(installDir || undefined);
      setInstallLogs(res.logs || '安装完成');
      await onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  };

  const handleBeginLogin = async (force = false) => {
    setLoginBusy(true);
    setError(null);
    setStatusTip(null);
    try {
      const res = await api.beginLogin(force);
      if (res.loggedIn) {
        setStatusTip('检测到有效登录状态，已直接完成登录！');
        await onSuccess();
        onClose?.();
        return;
      }
      if (res.qrUrl) {
        setQrUrl(res.qrUrl);
        setQrExpires(res.expiresAt || null);
      } else {
        setError('未能获取到二维码图片，请稍后重试。');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleConfirmScanned = async () => {
    setCheckingScan(true);
    setError(null);
    try {
      const res = await api.completeLogin();
      if (res.loggedIn) {
        setStatusTip('扫码授权成功！正在进入工作台...');
        setQrUrl(null);
        await onSuccess();
        onClose?.();
      } else {
        setStatusTip('暂未检测到手机端确认，请先在抖音 App 里点击「确认授权」，然后再点一次「我已扫码确认」。');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCheckingScan(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="panel-card relative w-full max-w-xl rounded-3xl p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-5 top-5 rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#25F4EE] to-[#FE2C55] text-black font-black text-lg">
            抖
          </div>
          <div>
            <h2 className="text-lg font-bold">连接抖音开放 CLI</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              全程本机运行 · 官方接口无爬虫 · 账号凭据由系统安全存储
            </p>
          </div>
        </div>

        {/* Step 1: CLI Detection & One-Click Install */}
        <div className="mt-6 rounded-2xl subtle-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  cliReady ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[#25F4EE]/20 text-[#25F4EE]'
                }`}
              >
                {cliReady ? '✓' : '1'}
              </span>
              <span>检测本机 douyin-open-cli</span>
            </div>
            {cliReady && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {systemStatus?.cliVersion || '已就绪'}
              </span>
            )}
          </div>

          {!systemStatus ? (
            <p role="status" className="mt-2 text-xs text-[var(--text-muted)]">
              {connection.label}
              {connection.action === 'retry' && (
                <button type="button" onClick={onSuccess} className="ml-2 text-[#25F4EE] hover:underline">重新检测</button>
              )}
            </p>
          ) : cliReady ? (
            <p className="mt-2 text-xs text-[var(--text-muted)] break-all">
              当前路径：{systemStatus?.cliPath}
            </p>
          ) : connection.action === 'install' && (
            <div className="mt-3 space-y-3">
              <p className="text-xs text-[var(--text-secondary)]">
                未在系统 PATH 或默认目录找到官方 CLI。你可以一键安装，或直接填入已安装的程序路径。
                <button type="button" onClick={onSuccess} disabled={installing} className="ml-2 text-[#25F4EE] hover:underline">重新检测</button>
              </p>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={installDir}
                  onChange={(e) => setInstallDir(e.target.value)}
                  placeholder="可选：自定义安装目录（留空则用官方默认目录）"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs outline-none focus:border-[#25F4EE]/60"
                />
                <button
                  type="button"
                  onClick={handleOneClickInstall}
                  disabled={installing}
                  className="douyin-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {installing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  {installing ? '安装中...' : '一键安装官方 CLI'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <input
                  type="text"
                  value={customPath}
                  onChange={(e) => setCustomPath(e.target.value)}
                  placeholder="或者粘贴已安装的完整路径，如 F:\AI\douyin\cli\douyin-open-cli.exe"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs outline-none focus:border-[#25F4EE]/60"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPath}
                  className="subtle-surface inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium hover:border-[#25F4EE]/50 cursor-pointer shrink-0"
                >
                  <FolderSearch className="h-3.5 w-3.5" />
                  指定路径
                </button>
              </div>

              {installLogs && (
                <pre className="max-h-28 overflow-auto rounded-xl bg-black/40 p-2.5 text-[11px] text-zinc-300 whitespace-pre-wrap">
                  {installLogs}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Inline QR Code Login */}
        <div className={`mt-4 rounded-2xl subtle-surface p-4 ${!cliReady ? 'opacity-50 pointer-events-none' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  loggedIn ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[#FE2C55]/20 text-[#FE2C55]'
                }`}
              >
                {loggedIn ? '✓' : '2'}
              </span>
              <span>抖音扫码登录</span>
            </div>
            {loggedIn && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                已授权登录
              </span>
            )}
          </div>

          <div className="mt-3">
            {!cliReady || !authStatus ? (
              <p className="text-xs text-[var(--text-secondary)]">
                {cliReady ? connection.label : '等待 CLI 就绪'}
                {cliReady && connection.action === 'retry' && (
                  <button type="button" onClick={onSuccess} className="ml-2 text-[#25F4EE] hover:underline">重新检测</button>
                )}
              </p>
            ) : !qrUrl ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  点击生成官方登录二维码，用抖音 App「扫一扫」确认授权即可。
                </p>
                <button
                  type="button"
                  onClick={() => handleBeginLogin(loggedIn)}
                  disabled={loginBusy}
                  className="douyin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {loginBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <QrCode className="h-3.5 w-3.5" />}
                  {loginBusy ? '获取二维码中...' : loggedIn ? '重新扫码授权' : '生成登录二维码'}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center gap-3 pt-1">
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  请用抖音「扫一扫」扫描下方二维码完成登录。使用前请阅读
                  <a
                    href="https://lf3-cdn-tos.draftstatic.com/obj/ies-hotsoon-draft/microapp/86028a46-aa98-44d8-96eb-7b6add11cbe9.html"
                    target="_blank"
                    rel="noreferrer"
                    className="mx-1 inline-flex items-center gap-0.5 text-[#25F4EE] underline"
                  >
                    CLI使用说明
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  并知悉可能风险。
                </p>

                <div className="rounded-2xl bg-white p-3 shadow-lg">
                  <img src={qrUrl} alt="抖音扫码登录二维码" className="h-52 w-52 object-contain" />
                </div>

                {qrExpires && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    有效期至：{new Date(qrExpires).toLocaleTimeString('zh-CN')}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleConfirmScanned}
                    disabled={checkingScan}
                    className="douyin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {checkingScan ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    {checkingScan ? '正在核对授权...' : '我已扫码确认'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBeginLogin(true)}
                    disabled={loginBusy}
                    className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-medium cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    刷新二维码
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {statusTip && (
          <div className="mt-4 rounded-xl border border-[#25F4EE]/30 bg-[#25F4EE]/10 px-3.5 py-2.5 text-xs text-[#25F4EE]">
            {statusTip}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>单次扫码登录有效期约 1 天（Access Token 每约 6 小时自动刷新），数据与凭据仅保存在本机。</span>
        </div>
      </div>
    </div>
  );
}
