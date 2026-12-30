import React, { useEffect, useState } from 'react';
import { host } from '../bridge/host';
import type { BootstrapPayload, PluginKeepaliveSettings } from '../bridge/types';
import { IconCheck, IconGlobe, IconRefresh } from '../components/Icons';
import { MechanicalSwitch, StatusBadge } from '../components/Primitives';

interface NetworkPageProps {
  data: BootstrapPayload;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string, tone?: 'brand' | 'ok' | 'error') => void;
  onGleam: () => void;
}

const PROXY_MODES: { value: string; label: string }[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'direct', label: '直连' },
  { value: 'http', label: 'HTTP / HTTPS' },
  { value: 'socks5', label: 'SOCKS5' },
];

const IDLE_SLEEP_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '关闭' },
  { value: 15, label: '15 分钟' },
  { value: 30, label: '30 分钟' },
  { value: 60, label: '60 分钟' },
];

const WAKELOCK_MODE_OPTIONS: { value: 'auto' | 'always' | 'off'; label: string }[] = [
  { value: 'auto', label: '按需开启' },
  { value: 'always', label: '始终保持' },
  { value: 'off', label: '关闭' },
];

export const NetworkPage: React.FC<NetworkPageProps> = ({
  data,
  onRefreshAll,
  onNotify,
  onGleam,
}) => {
  const [port, setPort] = useState(String(data.appSettings.listenPort));
  const [queueMax, setQueueMax] = useState(String(data.appSettings.queueMaxSize));
  const [queueTimeout, setQueueTimeout] = useState(String(data.appSettings.queueTimeoutSec));

  const [proxyMode, setProxyMode] = useState(data.proxy.mode || 'system');
  const [proxyScheme, setProxyScheme] = useState(data.proxy.scheme || 'http');
  const [proxyHost, setProxyHost] = useState(data.proxy.host || '');
  const [proxyPort, setProxyPort] = useState(
    data.proxy.port && data.proxy.port > 0 ? String(data.proxy.port) : ''
  );
  const [proxyUser, setProxyUser] = useState('');
  const [proxyPass, setProxyPass] = useState('');
  const [authEdited, setAuthEdited] = useState(false);

  const supportsTray = data.hostCapabilities ? data.hostCapabilities.supportsTray : true;
  const keepalive = data.hostCapabilities?.keepalive ?? null;
  const wakeLockStatus = keepalive?.wakeLockStatus;
  const wakeLockSupported = Boolean(
    wakeLockStatus?.supported ?? data.hostCapabilities?.wakeLockSupported
  );
  const isTermux = Boolean(data.hostCapabilities?.isTermux);

  const [minTray, setMinTray] = useState(data.appSettings.minimizeToTray);
  const [closeTray, setCloseTray] = useState(data.appSettings.closeToTray);
  const [autoStart, setAutoStart] = useState(data.appSettings.autoStartEnabled);
  const [autoService, setAutoService] = useState(
    keepalive?.autoStartService ?? data.appSettings.autoStartService
  );
  const [lazyWake, setLazyWake] = useState(keepalive?.lazyWakeEnabled ?? true);
  const [idleSleep, setIdleSleep] = useState(keepalive?.idleSleepMinutes ?? 0);
  const [wakeLockMode, setWakeLockMode] = useState(keepalive?.wakeLockMode || 'auto');

  const [testingProxy, setTestingProxy] = useState(false);
  const [proxyTestMsg, setProxyTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPort(String(data.appSettings.listenPort));
    setQueueMax(String(data.appSettings.queueMaxSize));
    setQueueTimeout(String(data.appSettings.queueTimeoutSec));
    setMinTray(data.appSettings.minimizeToTray);
    setCloseTray(data.appSettings.closeToTray);
    setAutoStart(data.appSettings.autoStartEnabled);
    setAutoService(
      data.hostCapabilities?.keepalive?.autoStartService ?? data.appSettings.autoStartService
    );
  }, [data.appSettings, data.hostCapabilities?.keepalive?.autoStartService]);

  useEffect(() => {
    if (!keepalive) return;
    setAutoService(Boolean(keepalive.autoStartService));
    setLazyWake(Boolean(keepalive.lazyWakeEnabled));
    setIdleSleep(Number(keepalive.idleSleepMinutes ?? 0));
    setWakeLockMode(keepalive.wakeLockMode || 'auto');
  }, [keepalive]);

  useEffect(() => {
    setProxyMode(data.proxy.mode || 'system');
    setProxyScheme(data.proxy.scheme || (data.proxy.mode === 'socks5' ? 'socks5' : 'http'));
    setProxyHost(data.proxy.host || '');
    setProxyPort(data.proxy.port && data.proxy.port > 0 ? String(data.proxy.port) : '');
    setProxyUser('');
    setProxyPass('');
    setAuthEdited(false);
  }, [data.proxy]);

  const isCustomProxy = proxyMode === 'http' || proxyMode === 'socks5';

  const buildProxyPayload = () => ({
    mode: proxyMode,
    scheme: proxyMode === 'socks5' ? 'socks5' : proxyScheme || 'http',
    host: proxyHost.trim(),
    port: Number.parseInt(proxyPort.trim(), 10) || 0,
    username: proxyUser,
    password: proxyPass,
    preserveExistingCredentials: !authEdited && Boolean(data.proxy.has_auth),
  });

  const handleSaveServiceAndQueue = async () => {
    const nextPort = Number.parseInt(port.trim(), 10);
    const nextQueue = Number.parseInt(queueMax.trim(), 10);
    const nextTimeout = Number.parseInt(queueTimeout.trim(), 10);
    if (!Number.isInteger(nextPort) || nextPort < 1024 || nextPort > 65535) {
      onNotify('端口号必须在 1024 到 65535 之间。', 'error');
      return;
    }
    if (!Number.isInteger(nextQueue) || nextQueue < 0 || nextQueue > 32) {
      onNotify('最大排队条数必须在 0 到 32 之间。', 'error');
      return;
    }
    if (!Number.isInteger(nextTimeout) || nextTimeout < 1 || nextTimeout > 300) {
      onNotify('排队等待上限必须在 1 到 300 秒之间。', 'error');
      return;
    }

    setSaving(true);
    if (nextPort !== data.appSettings.listenPort) {
      const pRes = await host.updateListenPort(nextPort);
      if (!pRes.ok) {
        setSaving(false);
        onNotify(pRes.error || '端口切换失败（可能已被占用），已保留原端口。', 'error');
        return;
      }
      onNotify(`端口已改为 ${nextPort}，请在酒馆同步修改接口地址。`, 'ok');
    }
    const qRes = await host.updateScheduler(nextQueue, nextTimeout);
    setSaving(false);
    if (!qRes.ok) {
      onNotify(qRes.error || '保存排队设置失败。', 'error');
      return;
    }
    onGleam();
    onNotify('端口与排队设置已保存。', 'ok');
    await onRefreshAll();
  };

  const handleTestProxy = async () => {
    setTestingProxy(true);
    setProxyTestMsg(null);
    const res = await host.testProxy(buildProxyPayload());
    setTestingProxy(false);
    if (res.ok) {
      const msg = res.result?.message || '网络连接正常。';
      setProxyTestMsg({ ok: res.result?.ok !== false, text: msg });
      onGleam();
    } else {
      setProxyTestMsg({ ok: false, text: res.error || '请先启动服务后再测试代理。' });
    }
  };

  const handleSaveProxy = async () => {
    setSaving(true);
    const res = await host.updateProxy(buildProxyPayload(), false);
    setSaving(false);
    if (!res.ok) {
      onNotify(res.error || '代理填写有误，请检查地址和端口。', 'error');
      return;
    }
    setAuthEdited(false);
    setProxyPass('');
    onGleam();
    onNotify('网络代理已保存并生效。', 'ok');
    await onRefreshAll();
  };

  const handleResetProxy = async () => {
    setSaving(true);
    const res = await host.resetProxy();
    setSaving(false);
    if (res.ok) {
      setProxyTestMsg(null);
      onGleam();
      onNotify('已恢复为跟随系统代理。', 'ok');
      await onRefreshAll();
    } else {
      onNotify(res.error || '恢复默认失败。', 'error');
    }
  };

  const handleToggleBg = async (
    patch: Partial<{
      minimizeToTray: boolean;
      closeToTray: boolean;
      autoStartEnabled: boolean;
      autoStartService: boolean;
    }>
  ) => {
    const next = {
      minimizeToTray: patch.minimizeToTray ?? minTray,
      closeToTray: patch.closeToTray ?? closeTray,
      autoStartEnabled: patch.autoStartEnabled ?? autoStart,
      autoStartService: patch.autoStartService ?? autoService,
    };
    setMinTray(next.minimizeToTray);
    setCloseTray(next.closeToTray);
    setAutoStart(next.autoStartEnabled);
    setAutoService(next.autoStartService);
    const res = await host.updateBackground(next);
    if (!res.ok) {
      onNotify(res.error || '保存设置失败。', 'error');
      await onRefreshAll();
    } else {
      onGleam();
      onNotify('设置已保存。', 'ok');
    }
  };

  const handleUpdateKeepalive = async (patch: Partial<PluginKeepaliveSettings>) => {
    if (patch.autoStartService !== undefined) setAutoService(patch.autoStartService);
    if (patch.lazyWakeEnabled !== undefined) setLazyWake(patch.lazyWakeEnabled);
    if (patch.idleSleepMinutes !== undefined) setIdleSleep(patch.idleSleepMinutes);
    if (patch.wakeLockMode !== undefined) setWakeLockMode(patch.wakeLockMode);

    const res = await host.updatePluginKeepalive(patch);
    if (!res.ok) {
      onNotify(res.error || '保存后台设置失败。', 'error');
      await onRefreshAll();
      return;
    }
    if (res.result) {
      setAutoService(Boolean(res.result.autoStartService));
      setLazyWake(Boolean(res.result.lazyWakeEnabled));
      setIdleSleep(Number(res.result.idleSleepMinutes ?? 0));
      setWakeLockMode(res.result.wakeLockMode || 'auto');
    }
    onGleam();
    onNotify('后台运行与省电设置已保存。', 'ok');
    await onRefreshAll();
  };

  return (
    <div>
      <header className="mb-masthead">
        <div className="mb-masthead-top">
          <h1 className="mb-page-title">设置</h1>
        </div>
        <p className="mb-page-subtitle">
          {supportsTray
            ? '调整本地端口、网络代理以及桌面托盘与开机自启选项。'
            : '调整本地端口、网络代理以及后台运行与省电策略。'}
        </p>
      </header>

      {/* Section 1: Port & Queue */}
      <section className="mb-section">
        <div className="mb-section-head">
          <h2 className="mb-section-title">端口与排队</h2>
          <button
            type="button"
            className="mb-btn mb-btn--primary mb-btn--sm"
            disabled={saving}
            onClick={() => void handleSaveServiceAndQueue()}
          >
            <IconCheck size={14} />
            <span>保存设置</span>
          </button>
        </div>

        <div className="mb-grid-3">
          <div className="mb-cell mb-field">
            <label className="mb-label" htmlFor="cfg-port">
              <span>本地端口</span>
              <span className="mb-label-hint">1024–65535</span>
            </label>
            <input
              id="cfg-port"
              type="number"
              min={1024}
              max={65535}
              className="mb-input mb-input--mono"
              value={port}
              onChange={(e) => setPort(e.target.value)}
            />
            <span className="mb-muted" style={{ fontSize: 12 }}>
              仅限本机访问，修改后请在酒馆同步更新地址。
            </span>
          </div>

          <div className="mb-cell mb-field">
            <label className="mb-label" htmlFor="cfg-queue-max">
              <span>最大排队条数</span>
              <span className="mb-label-hint">0–32</span>
            </label>
            <input
              id="cfg-queue-max"
              type="number"
              min={0}
              max={32}
              className="mb-input mb-input--mono"
              value={queueMax}
              onChange={(e) => setQueueMax(e.target.value)}
            />
            <span className="mb-muted" style={{ fontSize: 12 }}>
              同时发多条消息时的排队上限，超出后直接提示繁忙。
            </span>
          </div>

          <div className="mb-cell mb-field">
            <label className="mb-label" htmlFor="cfg-queue-timeout">
              <span>排队等待上限（秒）</span>
              <span className="mb-label-hint">1–300s</span>
            </label>
            <input
              id="cfg-queue-timeout"
              type="number"
              min={1}
              max={300}
              className="mb-input mb-input--mono"
              value={queueTimeout}
              onChange={(e) => setQueueTimeout(e.target.value)}
            />
            <span className="mb-muted" style={{ fontSize: 12 }}>
              排队超过该时间自动取消，避免酒馆一直转圈。
            </span>
          </div>
        </div>
      </section>

      {/* Section 2: Network Proxy */}
      <section className="mb-section">
        <div className="mb-section-head">
          <h2 className="mb-section-title">网络代理</h2>
          <div className="mb-row">
            <button
              type="button"
              className="mb-btn mb-btn--ghost mb-btn--sm"
              disabled={testingProxy || saving}
              onClick={() => void handleTestProxy()}
            >
              <IconGlobe size={14} />
              <span>{testingProxy ? '测试中…' : '测试连接'}</span>
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--ghost mb-btn--sm"
              disabled={saving}
              onClick={() => void handleResetProxy()}
            >
              <IconRefresh size={14} />
              <span>恢复默认</span>
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary mb-btn--sm"
              disabled={saving}
              onClick={() => void handleSaveProxy()}
            >
              <IconCheck size={14} />
              <span>保存代理</span>
            </button>
          </div>
        </div>

        <div className="mb-col" style={{ gap: 14 }}>
          <div className="mb-field">
            <span className="mb-label">连接方式</span>
            <div className="mb-segment" role="group" aria-label="代理模式">
              {PROXY_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className="mb-segment-btn"
                  aria-pressed={proxyMode === m.value}
                  onClick={() => {
                    setProxyMode(m.value);
                    if (m.value === 'socks5') setProxyScheme('socks5');
                    else if (m.value === 'http' && proxyScheme === 'socks5') setProxyScheme('http');
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {isCustomProxy ? (
            <div className="mb-grid-2">
              <div className="mb-cell mb-field">
                <label className="mb-label" htmlFor="cfg-proxy-scheme">
                  协议类型
                </label>
                <select
                  id="cfg-proxy-scheme"
                  className="mb-select mb-input--mono"
                  value={proxyMode === 'socks5' ? 'socks5' : proxyScheme}
                  disabled={proxyMode === 'socks5'}
                  onChange={(e) => setProxyScheme(e.target.value)}
                >
                  <option value="http">HTTP</option>
                  <option value="https">HTTPS</option>
                  <option value="socks5">SOCKS5</option>
                </select>
              </div>

              <div className="mb-cell mb-field">
                <label className="mb-label" htmlFor="cfg-proxy-host">
                  代理地址与端口
                </label>
                <div className="mb-row" style={{ flexWrap: 'nowrap' }}>
                  <input
                    id="cfg-proxy-host"
                    className="mb-input mb-input--mono"
                    placeholder="127.0.0.1"
                    value={proxyHost}
                    onChange={(e) => setProxyHost(e.target.value)}
                  />
                  <input
                    aria-label="代理端口"
                    type="number"
                    min={1}
                    max={65535}
                    className="mb-input mb-input--mono"
                    style={{ width: 108, flexShrink: 0 }}
                    placeholder="7890"
                    value={proxyPort}
                    onChange={(e) => setProxyPort(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-cell mb-field">
                <label className="mb-label" htmlFor="cfg-proxy-user">
                  <span>用户名（可选）</span>
                  {data.proxy.has_auth && !authEdited && (
                    <span className="mb-label-hint">已保存</span>
                  )}
                </label>
                <input
                  id="cfg-proxy-user"
                  className="mb-input"
                  placeholder={data.proxy.has_auth && !authEdited ? '留空保持原账号' : '不需要验证可留空'}
                  value={proxyUser}
                  onChange={(e) => {
                    setProxyUser(e.target.value);
                    setAuthEdited(true);
                  }}
                />
              </div>

              <div className="mb-cell mb-field">
                <label className="mb-label" htmlFor="cfg-proxy-pass">
                  密码（可选）
                </label>
                <input
                  id="cfg-proxy-pass"
                  type="password"
                  className="mb-input"
                  placeholder={data.proxy.has_auth && !authEdited ? '••••••••（留空不变）' : '不需要验证可留空'}
                  value={proxyPass}
                  onChange={(e) => {
                    setProxyPass(e.target.value);
                    setAuthEdited(true);
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="mb-banner">
              {proxyMode === 'system'
                ? '自动跟随系统代理设置（支持 Clash / TUN 等常见代理工具，切换节点后自动重连）。'
                : '直接连接网络，不使用系统代理。'}
            </div>
          )}

          {proxyTestMsg && (
            <div className={`mb-banner ${proxyTestMsg.ok ? 'mb-banner--ok' : 'mb-banner--error'}`}>
              {proxyTestMsg.text}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Desktop Tray OR Plugin Background & Battery */}
      {supportsTray ? (
        <section className="mb-section">
          <div className="mb-section-head">
            <h2 className="mb-section-title">桌面托盘与开机自启</h2>
          </div>

          <div className="mb-card">
            <div className="mb-switch-row">
              <div className="mb-switch-copy">
                <span className="mb-switch-title">最小化时收起到右下角托盘</span>
                <span className="mb-switch-desc">点击最小化后隐藏到任务栏托盘，双击图标可重新打开窗口。</span>
              </div>
              <MechanicalSwitch
                checked={minTray}
                label="最小化时收起到右下角托盘"
                onChange={(v) => void handleToggleBg({ minimizeToTray: v })}
              />
            </div>

            <div className="mb-switch-row">
              <div className="mb-switch-copy">
                <span className="mb-switch-title">点关闭按钮时继续在后台运行</span>
                <span className="mb-switch-desc">关闭窗口不会中断酒馆聊天；右键托盘图标可彻底退出。</span>
              </div>
              <MechanicalSwitch
                checked={closeTray}
                label="点关闭按钮时继续在后台运行"
                onChange={(v) => void handleToggleBg({ closeToTray: v })}
              />
            </div>

            <div className="mb-switch-row">
              <div className="mb-switch-copy">
                <span className="mb-switch-title">开机自动启动</span>
                <span className="mb-switch-desc">登录 Windows 时自动启动，无需管理员权限。</span>
              </div>
              <MechanicalSwitch
                checked={autoStart}
                label="开机自动启动"
                onChange={(v) => void handleToggleBg({ autoStartEnabled: v })}
              />
            </div>

            <div className="mb-switch-row">
              <div className="mb-switch-copy">
                <span className="mb-switch-title">软件打开后自动启动服务</span>
                <span className="mb-switch-desc">随开机自启后自动开启本地连接并恢复上次使用的账号。</span>
              </div>
              <MechanicalSwitch
                checked={autoService}
                label="软件打开后自动启动服务"
                onChange={(v) => void handleToggleBg({ autoStartService: v })}
              />
            </div>
          </div>
        </section>
      ) : (
        <section className="mb-section">
          <div className="mb-section-head">
            <h2 className="mb-section-title">后台运行与省电</h2>
            <StatusBadge
              label={
                wakeLockSupported
                  ? wakeLockStatus?.held
                    ? '防休眠锁已生效'
                    : '支持防休眠锁'
                  : '当前环境无需防休眠锁'
              }
              tone={wakeLockSupported ? (wakeLockStatus?.held ? 'ok' : 'brand') : 'idle'}
            />
          </div>

          <div className="mb-col" style={{ gap: 14 }}>
            <div className="mb-card">
              <div className="mb-switch-row">
                <div className="mb-switch-copy">
                  <span className="mb-switch-title">随酒馆启动自动开启服务</span>
                  <span className="mb-switch-desc">
                    打开 SillyTavern 时在后台自动启动，无需每次手动点开始。
                  </span>
                </div>
                <MechanicalSwitch
                  checked={autoService}
                  label="随酒馆启动自动开启服务"
                  onChange={(v) => void handleUpdateKeepalive({ autoStartService: v })}
                />
              </div>

              <div className="mb-switch-row">
                <div className="mb-switch-copy">
                  <span className="mb-switch-title">发消息时自动唤醒</span>
                  <span className="mb-switch-desc">
                    服务休眠或被手机系统清理后，酒馆发来新消息时自动重启并继续回复。
                  </span>
                </div>
                <MechanicalSwitch
                  checked={lazyWake}
                  label="发消息时自动唤醒"
                  onChange={(v) => void handleUpdateKeepalive({ lazyWakeEnabled: v })}
                />
              </div>
            </div>

            <div className="mb-grid-2">
              <div className="mb-cell mb-field">
                <div className="mb-label">
                  <span>闲置自动休眠（省内存）</span>
                  <span className="mb-label-hint">{idleSleep > 0 ? `${idleSleep} 分钟` : '已关闭'}</span>
                </div>
                <div className="mb-segment" role="group" aria-label="闲置自动休眠">
                  {IDLE_SLEEP_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="mb-segment-btn"
                      aria-pressed={idleSleep === opt.value}
                      onClick={() => void handleUpdateKeepalive({ idleSleepMinutes: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="mb-muted" style={{ fontSize: 12 }}>
                  长时间不聊天时自动休眠以释放内存，下次发消息时再自动唤醒。
                </span>
              </div>

              <div className="mb-cell mb-field">
                <div className="mb-label">
                  <span>手机防休眠模式（仅 Termux）</span>
                  <span className="mb-label-hint">
                    {wakeLockSupported ? '可用' : '仅手机端生效'}
                  </span>
                </div>
                <div className="mb-segment" role="group" aria-label="手机防休眠模式">
                  {WAKELOCK_MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="mb-segment-btn"
                      aria-pressed={wakeLockMode === opt.value}
                      onClick={() => void handleUpdateKeepalive({ wakeLockMode: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="mb-muted" style={{ fontSize: 12 }}>
                  {wakeLockSupported
                    ? `防休眠功能可用${wakeLockStatus?.held ? `（当前生效中，处理 ${wakeLockStatus.activeRequests} 条对话）` : '（当前空闲）'}。`
                    : isTermux
                      ? '检测到 Termux 环境，安装 termux-api 后即可开启防锁屏休眠。'
                      : `当前在 ${data.hostCapabilities?.osLabel || '电脑端'} 运行，无需手机防休眠锁。`}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
