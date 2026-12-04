import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  LogOut,
  QrCode,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { api, type AuthStatus, type SystemStatus } from '../lib/api';
import type { Connection } from '../lib/connection';
import { formatBytes } from '../lib/format';

interface SettingsPageProps {
  systemStatus: SystemStatus | null;
  authStatus: AuthStatus | null;
  connection: Connection;
  onRefreshSystem: () => Promise<void>;
  onOpenOnboarding: () => void;
}

const AI_PRESETS = [
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { label: '豆包 / 火山方舟', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-1-5-pro-32k-250115' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'Ollama (本地)', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen2.5:7b' },
];

export function SettingsPage({
  systemStatus,
  authStatus,
  connection,
  onRefreshSystem,
  onOpenOnboarding,
}: SettingsPageProps) {
  const [pathDraft, setCliPath] = useState<string | null>(null);
  const cliPath = pathDraft ?? systemStatus?.config.cliPath ?? '';
  const [baseUrl, setBaseUrl] = useState(systemStatus?.config.ai.baseUrl || 'https://api.deepseek.com/v1');
  const [model, setModel] = useState(systemStatus?.config.ai.model || 'deepseek-chat');
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const payload: { cliPath?: string; ai?: { baseUrl?: string; model?: string; apiKey?: string } } = {
        cliPath,
        ai: { baseUrl, model },
      };
      if (apiKey.trim()) {
        payload.ai!.apiKey = apiKey.trim();
      }
      await api.saveConfig(payload);
      setApiKey('');
      await onRefreshSystem();
      setMessage('配置已保存到本机 ~/.douyin-cli-ui/config.json');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleClearApiKey = async () => {
    await api.saveConfig({ ai: { apiKey: '' } });
    await onRefreshSystem();
    setMessage('已清除本地保存的 AI API Key');
  };

  const handleClearData = async () => {
    if (!window.confirm('确定要清空所有本地拆解历史、算法体检缓存和作品快照吗？（不影响你的抖音登录态）')) {
      return;
    }
    await api.clearLocalData(false);
    await onRefreshSystem();
    setMessage('本地缓存与历史记录已全部清空。');
  };

  const handleLogout = async () => {
    if (!window.confirm('确定要退出当前抖音开放 CLI 登录状态吗？退出后需要重新扫码。')) return;
    await api.logout();
    await onRefreshSystem();
    setMessage('已退出抖音账号登录。');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6 text-[#25F4EE]" />
          设置与本地数据管理
        </h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          所有配置与数据均仅保存在你的电脑本地，不向任何第三方服务器同步。
        </p>
      </div>

      {message && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-400">
          {error}
        </div>
      )}

      {/* CLI & Auth */}
      <div className="panel-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#25F4EE]" />
            抖音开放 CLI 与账号登录
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              authStatus?.loggedIn ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            {authStatus ? (authStatus.loggedIn ? '已登录' : '未登录') : connection.label}
          </span>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-[var(--text-secondary)] block">
            douyin-open-cli 可执行文件路径（留空则自动探测）
          </label>
          <input
            type="text"
            value={cliPath}
            onChange={(e) => setCliPath(e.target.value)}
            placeholder="例如 F:\AI\douyin\cli\douyin-open-cli.exe"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs outline-none focus:border-[#25F4EE]/60"
          />
          <p className="text-[11px] text-[var(--text-muted)]">
            当前检测结果：{systemStatus?.cliPath || connection.label}{systemStatus?.cliVersion && `（${systemStatus.cliVersion}）`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onRefreshSystem}
            disabled={connection.action === 'wait'}
            className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新检测
          </button>
          {systemStatus && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium hover:border-[#25F4EE]/50 cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5 text-[#25F4EE]" />
              {systemStatus.cliInstalled ? '打开账号连接向导' : '打开安装向导'}
            </button>
          )}

          {authStatus?.loggedIn && (
            <button
              type="button"
              onClick={handleLogout}
              className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-rose-400 hover:border-rose-500/40 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              退出登录
            </button>
          )}
        </div>
      </div>

      {/* Optional BYOK AI Config */}
      <div className="panel-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#FE2C55]" />
              可选：配置大模型 API（启用站内一键深度解读）
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              不填也能正常使用全部图表、文案、导出与「一键复制 AI 提示词」功能。
            </p>
          </div>
          {systemStatus?.config.ai.hasApiKey && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] text-emerald-400">
              已配置 Key
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {AI_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setBaseUrl(preset.baseUrl);
                setModel(preset.model);
              }}
              className="subtle-surface rounded-full px-3 py-1 text-[11px] hover:border-[#25F4EE]/50 cursor-pointer"
            >
              填入 {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs text-[var(--text-secondary)] block">Base URL（兼容 OpenAI 格式）</label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none focus:border-[#25F4EE]/60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-[var(--text-secondary)] block">模型名称（Model）</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none focus:border-[#25F4EE]/60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs text-[var(--text-secondary)] block">
            API Key（{systemStatus?.config.ai.hasApiKey ? '已保存，如需更换请输入新 Key' : '仅存本机配置文件'}）
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={systemStatus?.config.ai.hasApiKey ? '••••••••••••••••（留空则保持原 Key 不变）' : 'sk-...'}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none focus:border-[#25F4EE]/60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="douyin-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? '保存中...' : '保存配置'}
          </button>

          {systemStatus?.config.ai.hasApiKey && (
            <button
              type="button"
              onClick={handleClearApiKey}
              className="subtle-surface rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-secondary)] hover:text-rose-400 cursor-pointer"
            >
              清除已保存的 Key
            </button>
          )}
        </div>
      </div>

      {/* Local Data & Privacy */}
      <div className="panel-card rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Database className="h-4 w-4 text-violet-400" />
          本地缓存与隐私清理
        </h2>
        <div className="text-xs text-[var(--text-secondary)] space-y-1">
          <p>存档目录：<code>{systemStatus?.storage.dataDir || '~/.douyin-cli-ui'}</code></p>
          <p>
            当前占用：{formatBytes(systemStatus?.storage.totalBytes ?? 0)}（拆解记录{' '}
            {systemStatus?.storage.breakdownsCount ?? 0} 条 · 每日作品快照{' '}
            {systemStatus?.storage.snapshotsCount ?? 0} 天）
          </p>
        </div>
        <button
          type="button"
          onClick={handleClearData}
          className="subtle-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-rose-400 hover:border-rose-500/40 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          一键清空本地历史与缓存
        </button>
      </div>
    </div>
  );
}
