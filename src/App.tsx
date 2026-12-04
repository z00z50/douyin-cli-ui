import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileSearch,
  Flame,
  LayoutDashboard,
  Loader2,
  Moon,
  QrCode,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';
import { api, type AuthStatus, type SystemStatus, type UserProfile } from './lib/api';
import { describeConnection, type FailedCheck } from './lib/connection';
import { OnboardingModal } from './components/OnboardingModal';
import { DashboardPage, type NavTab } from './pages/DashboardPage';
import { MirrorPage } from './pages/MirrorPage';
import { BreakdownPage } from './pages/BreakdownPage';
import { SearchPage } from './pages/SearchPage';
import { WorksPage } from './pages/WorksPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: '工作台概览', icon: LayoutDashboard },
  { id: 'mirror', label: '算法体检', icon: Activity },
  { id: 'breakdown', label: '爆款拆解', icon: FileSearch },
  { id: 'search', label: '关键词热点', icon: Flame },
  { id: 'works', label: '作品复盘', icon: BarChart3 },
  { id: 'settings', label: '设置与数据', icon: Settings },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('douyin-cli-ui-theme');
    return saved ? saved === 'dark' : true;
  });

  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [failedCheck, setFailedCheck] = useState<FailedCheck>(null);
  const checkId = useRef(0);
  const autoRetried = useRef(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [pendingBreakdownInput, setPendingBreakdownInput] = useState<string | undefined>(undefined);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('douyin-cli-ui-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const refreshAllStatus = useCallback(async () => {
    const id = ++checkId.current;
    const current = () => id === checkId.current;
    setSystemStatus(null);
    setAuthStatus(null);
    setProfile(null);
    setFailedCheck(null);
    try {
      const sys = await api.getSystemStatus(false);
      if (!current()) return;
      setSystemStatus(sys);
      autoRetried.current = false;
      if (!sys.cliInstalled) return;
      // Reading the version can be slow; neither detection nor login should wait for it.
      if (!sys.cliVersion) {
        api.getSystemStatus().then((detail) => {
          if (current() && detail.cliPath === sys.cliPath && detail.cliVersion) {
            setSystemStatus({ ...sys, cliVersion: detail.cliVersion });
          }
        }).catch(() => {});
      }
    } catch {
      if (current()) setFailedCheck('cli');
      return;
    }
    try {
      const auth = await api.getAuthStatus();
      if (!current()) return;
      setAuthStatus(auth);
      if (auth.loggedIn) {
        api.getProfile().then((p) => { if (current()) setProfile(p); }).catch(() => {});
      }
    } catch {
      if (current()) setFailedCheck('auth');
    }
  }, []);

  useEffect(() => {
    void refreshAllStatus();
    return () => { ++checkId.current; };
  }, [refreshAllStatus]);

  useEffect(() => {
    if (failedCheck !== 'cli' || autoRetried.current) return;
    const timer = window.setTimeout(() => {
      autoRetried.current = true;
      void refreshAllStatus();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [failedCheck, refreshAllStatus]);

  const handleInspectVideo = (videoId: string) => {
    setPendingBreakdownInput(videoId);
    setActiveTab('breakdown');
  };

  const hasApiKey = Boolean(systemStatus?.config.ai.hasApiKey);
  const connection = describeConnection(systemStatus, authStatus, failedCheck);
  const checking = connection.action === 'wait';
  const retry = connection.action === 'retry';
  const handleConnection = () => retry ? void refreshAllStatus() : setShowOnboarding(true);

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="panel-card md:w-60 md:min-h-screen md:sticky md:top-0 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] flex flex-col justify-between p-4 shrink-0">
        <div>
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#25F4EE] to-[#FE2C55] text-black font-black text-base shadow-md">
                抖
              </div>
              <div>
                <div className="text-sm font-bold tracking-tight leading-none">douyin-cli-ui</div>
                <div className="mt-1 text-[10px] text-[var(--text-muted)]">Official CLI WebUI</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="subtle-surface rounded-xl p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              title={darkMode ? '切换浅色模式' : '切换深色模式'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <nav className="mt-5 flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#25F4EE]/15 to-[#FE2C55]/15 text-[var(--text-primary)] border border-[#25F4EE]/30 font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#25F4EE]' : 'text-[var(--text-muted)]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account / CLI Status Pill */}
        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] hidden md:block">
          <button
            type="button"
            onClick={handleConnection}
            disabled={checking}
            className="w-full subtle-surface rounded-2xl p-3 text-left hover:border-[#25F4EE]/40 transition cursor-pointer disabled:cursor-wait"
          >
            <div className="flex items-center justify-between gap-2">
              <span aria-live="polite" className="inline-flex items-center gap-1.5 text-xs font-semibold truncate">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    connection.action === 'ready' ? 'bg-emerald-400' : checking ? 'bg-slate-400' : 'bg-amber-400'
                  }`}
                />
                {profile?.nickname || connection.label}
              </span>
              {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> : retry ? <RefreshCw className="h-3.5 w-3.5 shrink-0" /> : <QrCode className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />}
            </div>
            <div className="mt-1 text-[10px] text-[var(--text-muted)] truncate">
              {retry ? '重新检测' : systemStatus?.cliVersion || (systemStatus?.cliInstalled ? 'douyin-open-cli 已安装' : 'douyin-open-cli')}
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {activeTab === 'dashboard' && (
          <DashboardPage
            systemStatus={systemStatus}
            connection={connection}
            profile={profile}
            onNavigate={setActiveTab}
            onOpenOnboarding={handleConnection}
          />
        )}
        {activeTab === 'mirror' && (
          <MirrorPage
            hasApiKey={hasApiKey}
            onOpenSettings={() => setActiveTab('settings')}
            onInspectVideo={handleInspectVideo}
          />
        )}
        {activeTab === 'breakdown' && (
          <BreakdownPage
            initialInput={pendingBreakdownInput}
            onConsumedInitial={() => setPendingBreakdownInput(undefined)}
            hasApiKey={hasApiKey}
            onOpenSettings={() => setActiveTab('settings')}
          />
        )}
        {activeTab === 'search' && (
          <SearchPage
            hasApiKey={hasApiKey}
            onOpenSettings={() => setActiveTab('settings')}
            onInspectVideo={handleInspectVideo}
          />
        )}
        {activeTab === 'works' && (
          <WorksPage
            hasApiKey={hasApiKey}
            onOpenSettings={() => setActiveTab('settings')}
            onInspectVideo={handleInspectVideo}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsPage
            systemStatus={systemStatus}
            authStatus={authStatus}
            connection={connection}
            onRefreshSystem={refreshAllStatus}
            onOpenOnboarding={() => setShowOnboarding(true)}
          />
        )}
      </main>

      <OnboardingModal
        open={showOnboarding}
        systemStatus={systemStatus}
        authStatus={authStatus}
        connection={connection}
        onClose={() => setShowOnboarding(false)}
        onSuccess={refreshAllStatus}
      />
    </div>
  );
}
