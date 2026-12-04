import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { DashboardPage } from '../src/pages/DashboardPage';
import { OnboardingModal } from '../src/components/OnboardingModal';
import { SettingsPage } from '../src/pages/SettingsPage';
import type { AuthStatus, SystemStatus } from '../src/lib/api';
import { describeConnection, type Connection, type FailedCheck } from '../src/lib/connection';

test('a fresh page waits for CLI detection instead of offering installation', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
  try {
    const html = renderToStaticMarkup(<App />);
    assert.equal(/点击安装 CLI|一键安装并登录/.test(html), false, 'install was offered before detection');
    assert.match(html, /正在检测本机 CLI/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

const installed: SystemStatus = {
  platform: 'win32', cliInstalled: true, cliPath: 'example/douyin-open-cli.exe', cliVersion: null,
  config: { cliPath: '', ai: { baseUrl: '', model: '', hasApiKey: false } },
  storage: { dataDir: '', totalBytes: 0, breakdownsCount: 0, snapshotsCount: 0, hasMirrorCache: false, hasWorksCache: false },
};
const missing = { ...installed, cliInstalled: false, cliPath: null };
const signedOut: AuthStatus = { loggedIn: false, credentialStatus: '', expiresAt: null, tokenExpired: false, reauthorizationRequired: false, openId: null };
const checks: Array<[string, SystemStatus | null, AuthStatus | null, FailedCheck, Connection['action']]> = [
  ['waiting for discovery', null, null, null, 'wait'],
  ['backend unavailable', null, null, 'cli', 'retry'],
  ['confirmed missing', missing, null, null, 'install'],
  ['installed, version and login pending', installed, null, null, 'wait'],
  ['installed, login check failed', installed, null, 'auth', 'retry'],
  ['installed, login required', installed, signedOut, null, 'login'],
  ['installed and logged in', installed, { ...signedOut, loggedIn: true }, null, 'ready'],
];
for (const [name, systemStatus, authStatus, failed, expected] of checks) {
  test(name, () => {
    const connection = describeConnection(systemStatus, authStatus, failed);
    const noop = async () => {};
    const shared = { systemStatus, authStatus, connection };
    const dashboard = renderToStaticMarkup(<DashboardPage {...shared} profile={null} onNavigate={noop} onOpenOnboarding={noop} />);
    const wizard = renderToStaticMarkup(<OnboardingModal {...shared} open onSuccess={noop} />);
    const settings = renderToStaticMarkup(<SettingsPage {...shared} onRefreshSystem={noop} onOpenOnboarding={noop} />);
    assert.equal(connection.action, expected);
    assert.equal(dashboard.includes('一键安装并登录'), expected === 'install');
    assert.equal(wizard.includes('一键安装官方 CLI'), expected === 'install');
    assert.equal(settings.includes('打开安装向导'), expected === 'install');
    assert.equal(dashboard.includes('立即扫码登录'), expected === 'login');
    if (expected === 'retry') assert.ok([dashboard, wizard, settings].every(html => html.includes('重新检测')));
    if (systemStatus?.cliInstalled && !authStatus) assert.match(dashboard, /CLI 已安装/);
  });
}
