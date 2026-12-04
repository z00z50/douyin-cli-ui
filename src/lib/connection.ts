import type { AuthStatus, SystemStatus } from './api';

export type FailedCheck = 'cli' | 'auth' | null;
export interface Connection {
  action: 'wait' | 'retry' | 'install' | 'login' | 'ready';
  label: string;
}

export function describeConnection(system: SystemStatus | null, auth: AuthStatus | null, failed: FailedCheck): Connection {
  if (failed === 'cli') return { action: 'retry', label: '暂时无法检测 CLI' };
  if (!system) return { action: 'wait', label: '正在检测本机 CLI…' };
  if (system.cliInstalled === false) return { action: 'install', label: '未检测到 CLI' };
  if (failed === 'auth') return { action: 'retry', label: 'CLI 已安装，登录状态未知' };
  if (!auth) return { action: 'wait', label: 'CLI 已安装，正在检查登录…' };
  if (!auth.loggedIn) return { action: 'login', label: 'CLI 已安装，待扫码登录' };
  return { action: 'ready', label: '已连接抖音账号' };
}
