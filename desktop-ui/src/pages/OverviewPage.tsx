import React, { useEffect, useState } from 'react';
import { host } from '../bridge/host';
import type { BootstrapPayload, PageId } from '../bridge/types';
import {
  IconCheck,
  IconChevron,
  IconCopy,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconGlobe,
  IconKey,
  IconPlay,
  IconRefresh,
  IconStop,
  IconTrash,
} from '../components/Icons';
import {
  Modal,
  StatusBadge,
  type StatusTone,
  accountStateMeta,
  envSourceLabel,
  formatBytes,
  formatDurationMs,
  proxyModeLabel,
  serviceStateMeta,
} from '../components/Primitives';

interface OverviewPageProps {
  data: BootstrapPayload;
  busy: boolean;
  onRefreshAll: () => Promise<void>;
  onNavigate: (page: PageId) => void;
  onNotify: (msg: string, tone?: 'brand' | 'ok' | 'error') => void;
  onGleam: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  data,
  busy,
  onRefreshAll,
  onNavigate,
  onNotify,
  onGleam,
}) => {
  const svcState = data.serviceStatus.service_state || data.serviceStatus.state || 'not_started';
  const meta = serviceStateMeta(svcState);
  const isRunningLike =
    svcState === 'running' ||
    svcState === 'network_recovering' ||
    svcState === 'runtime_recovering' ||
    svcState === 'reauth_required';
  const isTransitioning = svcState === 'starting' || svcState === 'stopping';

  const activeAccount = data.accounts.find((a) => a.active) ?? data.accounts[0];
  const acctState = data.serviceStatus.account?.state || activeAccount?.state || 'empty';
  const acctMeta = accountStateMeta(acctState);
  const modelCount =
    data.serviceStatus.account?.model_count ??
    data.diagnostics.online_models ??
    activeAccount?.modelCount ??
    0;
  const deviceBound = Boolean(
    data.serviceStatus.account?.device_bound ??
      data.diagnostics.account_device_bound ??
      activeAccount?.deviceBound
  );
  const env = data.diagnostics.account_environment;
  const queue = data.serviceStatus.queue ?? data.diagnostics.queue;
  const endpoint = data.serviceStatus.base_url || `http://127.0.0.1:${data.appSettings.listenPort}/v1`;
  const isPlugin = data.hostCapabilities?.kind === 'st-server-plugin';
  const engine = isPlugin ? (data.hostCapabilities?.engine ?? null) : null;
  const engineInstalled = isPlugin ? Boolean(engine?.installed) : true;
  const engineState = engine?.downloadState || 'idle';
  const engineDownloading = engineState === 'downloading' || engineState === 'verifying';
  const showEngineCard =
    isPlugin &&
    (!engine?.installed ||
      engineState === 'downloading' ||
      engineState === 'verifying' ||
      (engineState === 'failed' && !engine?.installed));
  const gatewayError =
    isPlugin && data.hostCapabilities?.gatewayListening === false ? data.hostCapabilities?.gatewayError : null;

  const [endpointCopied, setEndpointCopied] = useState(false);
  const [pairingVisible, setPairingVisible] = useState(false);
  const [pairingSecret, setPairingSecret] = useState('');
  const [clipSeconds, setClipSeconds] = useState(0);
  const [confirmForget, setConfirmForget] = useState(false);
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [engineBusy, setEngineBusy] = useState(false);

  useEffect(() => {
    if (clipSeconds <= 0) return;
    const t = window.setInterval(() => {
      setClipSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [clipSeconds]);

  const handleStart = async () => {
    setActionBusy(true);
    const res = await host.startService();
    setActionBusy(false);
    if (!res.ok) {
      onNotify(res.error || '无法启动服务。', 'error');
    } else {
      onGleam();
      onNotify('正在启动服务…', 'brand');
      await onRefreshAll();
    }
  };

  const handleStop = async () => {
    setActionBusy(true);
    const res = await host.stopService();
    setActionBusy(false);
    if (!res.ok) {
      onNotify(res.error || '停止服务失败。', 'error');
    } else {
      onGleam();
      onNotify('服务已停止。', 'brand');
      await onRefreshAll();
    }
  };

  const handleRecover = async () => {
    setActionBusy(true);
    const res = await host.recoverService('manual_recover', false);
    setActionBusy(false);
    if (!res.ok) onNotify(res.error || '触发重连失败。', 'error');
    else {
      onGleam();
      onNotify('已尝试重新连接。', 'brand');
      await onRefreshAll();
    }
  };

  const handleCopyEndpoint = async () => {
    const res = await host.copyEndpoint();
    if (res.ok) {
      setEndpointCopied(true);
      onGleam();
      onNotify(`已复制接口地址：${endpoint}`, 'ok');
      window.setTimeout(() => setEndpointCopied(false), 1600);
    } else {
      onNotify(res.error || '复制地址失败。', 'error');
    }
  };

  const handleCopyPairing = async () => {
    const res = await host.copyPairingKey();
    if (res.ok) {
      setClipSeconds(res.result?.expiresInSec ?? 60);
      onGleam();
      onNotify('连接密钥已复制（60 秒后自动清空剪贴板）。', 'ok');
    } else {
      onNotify(res.error || '无法读取连接密钥。', 'error');
    }
  };

  const handleDownloadEngine = async () => {
    setEngineBusy(true);
    const res = await host.downloadEngine();
    setEngineBusy(false);
    if (res.ok) {
      onGleam();
      onNotify('核心组件已安装完成，现在可以启动服务。', 'ok');
      await onRefreshAll();
    } else if (res.error_code === 'cancelled') {
      onNotify('已取消下载。', 'brand');
      await onRefreshAll();
    } else {
      onNotify(res.error || '下载失败，请检查网络或代理设置后重试。', 'error');
      await onRefreshAll();
    }
  };

  const handleCancelEngineDownload = async () => {
    const res = await host.cancelEngineDownload();
    if (res.ok) {
      onNotify(res.result?.cancelled ? '已取消下载。' : '当前没有进行中的下载。', 'brand');
      await onRefreshAll();
    } else {
      onNotify(res.error || '取消下载失败。', 'error');
    }
  };

  const handleRescanEngine = async () => {
    setEngineBusy(true);
    const res = await host.rescanEngine();
    setEngineBusy(false);
    if (res.ok) {
      if (res.result?.installed) {
        onGleam();
        onNotify('已检测到核心组件，现在可以启动服务。', 'ok');
      } else {
        onNotify(`未找到 ${engine?.expectedBinaryName || 'ais-service'}，请确认文件已放入指定文件夹。`, 'brand');
      }
      await onRefreshAll();
    } else {
      onNotify(res.error || '重新扫描失败。', 'error');
    }
  };

  const handleToggleReveal = async () => {
    if (pairingVisible) {
      setPairingVisible(false);
      setPairingSecret('');
      return;
    }
    const res = await host.getPairingKey();
    if (res.ok && res.result?.key) {
      setPairingSecret(res.result.key);
      setPairingVisible(true);
    } else {
      onNotify(res.error || '无法读取连接密钥。', 'error');
    }
  };

  const handleForgetPairing = async () => {
    setConfirmForget(false);
    setPairingVisible(false);
    setPairingSecret('');
    setClipSeconds(0);
    const res = await host.forgetPairing();
    if (res.ok) {
      onNotify('已重置密钥并停止服务，下次启动会生成新密钥。', 'brand');
      await onRefreshAll();
    } else {
      onNotify(res.error || '重置密钥失败。', 'error');
    }
  };

  const handleCancelActive = async () => {
    const res = await host.cancelActiveRequest();
    if (res.ok) {
      onNotify(res.result?.cancelled ? '已中止当前回复。' : '当前没有正在进行的对话。', 'brand');
      await onRefreshAll();
    }
  };

  const handleOfflineAction = async (mode: 'sign_in' | 'sign_out' | 'clear') => {
    const fn =
      mode === 'sign_in'
        ? host.signInOffline()
        : mode === 'sign_out'
          ? host.signOutOffline()
          : host.clearOffline();
    const res = await fn;
    if (res.ok) {
      onNotify(
        mode === 'sign_in'
          ? '已开启 24 小时离线测试模式。'
          : mode === 'sign_out'
            ? '已关闭离线测试模式。'
            : '已清除测试数据。',
        'ok'
      );
      await onRefreshAll();
    } else {
      onNotify(res.error || '操作失败。', 'error');
    }
  };

  const offlineStateText: Record<string, string> = {
    valid: '离线测试已开启，在酒馆选择 ais-session-fixture 即可不联网测试回复。',
    expired: '离线测试已过期，需要时可重新开启。',
    signed_out: '离线测试已关闭。',
    invalid: '离线测试数据异常，请清除后重试。',
    cleared: '不联网时，也可在酒馆选择 ais-offline 测试是否连通。',
  };

  const engineBadgeMeta: { label: string; tone: StatusTone } =
    engineState === 'downloading'
      ? { label: `下载中 ${engine?.progressPercent ?? 0}%`, tone: 'brand' }
      : engineState === 'verifying'
        ? { label: '正在校验文件', tone: 'warn' }
        : engineState === 'failed'
          ? { label: '下载失败', tone: 'error' }
          : engineState === 'cancelled'
            ? { label: '已取消', tone: 'idle' }
            : engine && !engine.supported
              ? { label: '需手动放入', tone: 'warn' }
              : engineInstalled
                ? { label: '已安装', tone: 'ok' }
                : { label: '未安装', tone: 'warn' };

  const detectedPlatformLabel = engine?.platformId || data.hostCapabilities?.platformId || '当前设备';
  const expectedBinaryName = engine?.expectedBinaryName || 'ais-service';

  return (
    <div>
      {/* Clean Page Header */}
      <header className="mb-masthead">
        <div className="mb-masthead-top">
          <div className="mb-masthead-title-row">
            <h1 className="mb-page-title">首页</h1>
            <span className="mb-version-pill">v{data.version}</span>
          </div>
        </div>
        <p className="mb-page-subtitle">
          在本地为 SillyTavern 提供 Google AI Studio 聊天接口，所有登录信息仅加密保存在本机。
        </p>
      </header>

      {/* Engine Onboarding Card (Plugin Mode) */}
      {showEngineCard && (
        <section className="mb-section" aria-label="安装核心组件">
          <div className="mb-section-head">
            <h2 className="mb-section-title">安装核心组件</h2>
            <span className="mb-section-note">
              {data.hostCapabilities?.osLabel || detectedPlatformLabel}
            </span>
          </div>

          <div className="mb-control-bench">
            <div className="mb-bench-left" style={{ gap: 8 }}>
              <div className="mb-bench-title-row">
                <StatusBadge label={engineBadgeMeta.label} tone={engineBadgeMeta.tone} />
                <span className="mb-bench-headline">
                  {engineState === 'downloading'
                    ? '正在下载核心组件…'
                    : engineState === 'verifying'
                      ? '正在校验并安装组件…'
                      : engineState === 'failed'
                        ? '核心组件下载失败'
                        : '首次使用请先安装运行组件'}
                </span>
              </div>

              <div className="mb-row" style={{ gap: 6 }}>
                <span className="mb-tag mb-tag--brand">{detectedPlatformLabel}</span>
                <span className="mb-tag">{expectedBinaryName}</span>
                {engine?.version && <span className="mb-tag">v{engine.version}</span>}
              </div>

              <div className="mb-bench-desc">
                {engine && !engine.supported
                  ? '当前设备架构暂不支持一键下载，请手动将对应程序放入下方文件夹后重新扫描。'
                  : '点击按钮自动下载官方组件并完成安全校验，安装后即可启动服务。'}
              </div>

              {engineDownloading && (
                <div className="mb-col" style={{ gap: 6, marginTop: 4 }}>
                  <div className="mb-row-between" style={{ fontSize: 12 }}>
                    <span className="mb-muted">
                      {engineState === 'verifying'
                        ? '正在校验文件完整性…'
                        : engine?.totalBytes && engine.totalBytes > 0
                          ? `已下载 ${formatBytes(engine.bytesDownloaded)} / ${formatBytes(engine.totalBytes)}`
                          : engine?.bytesDownloaded && engine.bytesDownloaded > 0
                            ? `已下载 ${formatBytes(engine.bytesDownloaded)}`
                            : '正在连接下载服务器…'}
                    </span>
                    <span className="mb-mono mb-muted">
                      {engineState === 'verifying' ? '100%' : `${engine?.progressPercent ?? 0}%`}
                    </span>
                  </div>
                  <div className="mb-progress-track" aria-label="组件下载进度">
                    <div
                      className="mb-progress-fill"
                      style={{
                        width: `${engineState === 'verifying' ? 100 : (engine?.progressPercent ?? 0)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mb-bench-actions">
              {engineDownloading ? (
                <button
                  type="button"
                  className="mb-btn mb-btn--danger"
                  onClick={() => void handleCancelEngineDownload()}
                >
                  取消下载
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="mb-btn mb-btn--primary"
                    disabled={engineBusy || !engine?.supported}
                    onClick={() => void handleDownloadEngine()}
                  >
                    <IconDownload size={15} />
                    <span>{engineState === 'failed' ? '重试下载' : '一键下载安装'}</span>
                  </button>
                  <button
                    type="button"
                    className="mb-btn mb-btn--ghost"
                    disabled={engineBusy}
                    onClick={() => void handleRescanEngine()}
                  >
                    <IconRefresh size={15} />
                    <span>重新扫描</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {(engineState === 'failed' || (engineState !== 'cancelled' && Boolean(engine?.error))) &&
            !engine?.installed && (
              <div className="mb-banner mb-banner--error" style={{ marginTop: 12 }}>
                <div>
                  <strong>下载失败：</strong>
                  {engine?.error || '未能完成下载或校验，请检查代理后重试。'}
                </div>
                <button
                  type="button"
                  className="mb-btn mb-btn--ghost mb-btn--sm"
                  onClick={() => onNavigate('network')}
                >
                  检查代理
                </button>
              </div>
            )}

          {engine?.manualBinDir && (
            <div className="mb-cell mb-col" style={{ gap: 8, marginTop: 12 }}>
              <div className="mb-label">
                <span>手动安装文件夹</span>
                <span className="mb-label-hint">{expectedBinaryName}</span>
              </div>
              <div className="mb-slot">
                <span className="mb-slot-code" title={engine.manualBinDir}>
                  {engine.manualBinDir}
                </span>
                <button
                  type="button"
                  className="mb-btn mb-btn--ghost mb-btn--sm"
                  disabled={engineBusy || engineDownloading}
                  onClick={() => void handleRescanEngine()}
                >
                  <IconRefresh size={13} />
                  <span>重新扫描</span>
                </button>
              </div>
              <span className="mb-muted" style={{ fontSize: 12 }}>
                如网络不便，可手动将 <span className="mb-mono">{expectedBinaryName}</span> 放入此文件夹后点击「重新扫描」。
              </span>
            </div>
          )}
        </section>
      )}

      {/* Primary Service Control Card */}
      <section className="mb-section">
        <div className={`mb-control-bench mb-control-bench--${meta.tone}`}>
          <div className="mb-bench-left">
            <div className="mb-bench-title-row">
              <StatusBadge label={meta.label} tone={meta.tone} />
              <span className="mb-bench-headline">
                {svcState === 'running'
                  ? endpoint
                  : svcState === 'reauth_required'
                    ? '当前账号需要重新登录'
                    : meta.label}
              </span>
            </div>
            <div className="mb-bench-desc">
              {isPlugin && !engineInstalled
                ? '请先在上方安装运行组件，安装完成后即可启动服务。'
                : data.serviceStatus.sleeping
                  ? '服务当前处于省电休眠状态；在酒馆发新消息时会自动唤醒。'
                  : meta.detail}
            </div>
          </div>

          <div className="mb-bench-actions">
            {!isRunningLike ? (
              <button
                type="button"
                className="mb-btn mb-btn--primary mb-btn--lg"
                disabled={isTransitioning || actionBusy || busy || (isPlugin && !engineInstalled)}
                title={isPlugin && !engineInstalled ? '请先安装运行组件' : undefined}
                onClick={handleStart}
              >
                <IconPlay size={15} />
                <span>启动服务</span>
              </button>
            ) : (
              <button
                type="button"
                className="mb-btn mb-btn--lg"
                disabled={isTransitioning || actionBusy || busy}
                onClick={handleStop}
              >
                <IconStop size={14} />
                <span>停止服务</span>
              </button>
            )}

            {(svcState === 'network_recovering' ||
              svcState === 'runtime_recovering' ||
              svcState === 'fatal_error') && (
              <button
                type="button"
                className="mb-btn mb-btn--ghost"
                disabled={actionBusy}
                onClick={handleRecover}
              >
                <IconRefresh size={15} />
                <span>立即重连</span>
              </button>
            )}

            {svcState === 'reauth_required' && (
              <button
                type="button"
                className="mb-btn mb-btn--primary"
                onClick={() => onNavigate('accounts')}
              >
                <IconKey size={15} />
                <span>重新导入账号</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Status Cards */}
        <div className="mb-grid-4" style={{ marginTop: 14 }}>
          <div className="mb-metric">
            <div className="mb-metric-label">当前账号</div>
            <div className="mb-metric-value" style={{ fontFamily: 'var(--mb-font-body)' }}>
              {activeAccount ? activeAccount.displayName : '未添加'}
            </div>
            <div className="mb-metric-sub">
              {acctMeta.label} · {modelCount} 个可用模型
            </div>
          </div>

          <div className="mb-metric">
            <div className="mb-metric-label">
              <IconGlobe size={13} />
              <span>网络地区</span>
            </div>
            <div className="mb-metric-value">{env?.timezone || '待检测'}</div>
            <div className="mb-metric-sub">
              {env?.locale ? `${env.locale} · ${envSourceLabel(env.timezone_source)}` : '登录后自动识别'}
            </div>
          </div>

          <div className="mb-metric">
            <div className="mb-metric-label">对话任务</div>
            <div className="mb-metric-value" style={{ fontFamily: 'var(--mb-font-body)' }}>
              {queue ? `${queue.running} 进行中 · ${queue.queued} 等待` : '0 进行中 · 0 等待'}
            </div>
            <div className="mb-metric-sub">
              {queue?.current_model ? `正在回复：${queue.current_model}` : `累计已完成 ${data.diagnostics.successful ?? 0} 次对话`}
            </div>
          </div>

          <div className="mb-metric">
            <div className="mb-metric-label">运行时长</div>
            <div className="mb-metric-value" style={{ fontFamily: 'var(--mb-font-body)' }}>
              {isRunningLike
                ? formatDurationMs(data.serviceStatus.uptime_ms ?? data.diagnostics.uptime_ms)
                : '未运行'}
            </div>
            <div className="mb-metric-sub">代理：{proxyModeLabel(data.proxy.mode)}</div>
          </div>
        </div>

        {gatewayError && (
          <div className="mb-banner mb-banner--error" style={{ marginTop: 14 }}>
            <div>
              <strong>端口被占用：</strong>
              {gatewayError.message || '当前本地端口已被其他程序占用，请在设置中更换一个端口。'}
            </div>
            <button
              type="button"
              className="mb-btn mb-btn--ghost mb-btn--sm"
              onClick={() => onNavigate('network')}
            >
              更换端口
            </button>
          </div>
        )}

        {deviceBound && (
          <div className="mb-banner mb-banner--warn" style={{ marginTop: 14 }}>
            <div>
              <strong>短期登录提示：</strong>
              当前 Cookie 绑定了原浏览器，大约 2 小时后可能会失效，失效后重新导入即可；想要更持久，建议用 Firefox 或无痕模式登录 AI Studio 后再导出。
            </div>
            <button
              type="button"
              className="mb-btn mb-btn--ghost mb-btn--sm"
              onClick={() => onNavigate('accounts')}
            >
              管理账号
            </button>
          </div>
        )}

        {queue && queue.running > 0 && (
          <div className="mb-banner mb-banner--brand" style={{ marginTop: 12 }}>
            <div>
              正在使用 <span className="mb-mono">{queue.current_model || '模型'}</span> 生成回复
              {queue.queued > 0 ? `，后面还有 ${queue.queued} 条等待中。` : '。'}
            </div>
            <button type="button" className="mb-btn mb-btn--danger mb-btn--sm" onClick={handleCancelActive}>
              停止生成
            </button>
          </div>
        )}
      </section>

      {/* Connection & Pairing */}
      <section className="mb-section">
        <div className="mb-section-head">
          <h2 className="mb-section-title">连接酒馆</h2>
          <span className="mb-section-note">酒馆中选「自定义 (Custom)」接口 · 仅本机可用</span>
        </div>

        <div className="mb-grid-2">
          <div className="mb-cell mb-col">
            <div className="mb-label">
              <span>接口地址（API URL）</span>
              <span className="mb-label-hint">
                端口 {data.serviceStatus.listen_port || data.appSettings.listenPort}
              </span>
            </div>
            <div className="mb-slot">
              <span className="mb-slot-code">{endpoint}</span>
              <button type="button" className="mb-btn mb-btn--sm" onClick={handleCopyEndpoint}>
                {endpointCopied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                <span>{endpointCopied ? '已复制' : '复制地址'}</span>
              </button>
            </div>
            <div className="mb-row-between">
              <span className="mb-muted" style={{ fontSize: 12 }}>
                填入酒馆自定义接口地址，并开启流式传输。
              </span>
              <button
                type="button"
                className="mb-btn mb-btn--ghost mb-btn--sm"
                onClick={() => onNavigate('network')}
              >
                修改端口
              </button>
            </div>
          </div>

          <div className="mb-cell mb-col">
            <div className="mb-label">
              <span>连接密钥（API Key）</span>
              <span className="mb-label-hint">
                {clipSeconds > 0 ? `${clipSeconds} 秒后自动清空剪贴板` : '仅本机加密保存'}
              </span>
            </div>
            <div className="mb-slot">
              <span className={`mb-slot-code ${!pairingVisible ? 'mb-slot-code--muted' : ''}`}>
                {pairingVisible ? pairingSecret : '••••••••••••••••••••••••••••••••••••••••••'}
              </span>
              <button
                type="button"
                className="mb-btn mb-btn--ghost mb-btn--sm"
                aria-label={pairingVisible ? '隐藏密钥' : '查看密钥'}
                onClick={handleToggleReveal}
              >
                {pairingVisible ? <IconEyeOff size={14} /> : <IconEye size={14} />}
              </button>
              <button type="button" className="mb-btn mb-btn--primary mb-btn--sm" onClick={handleCopyPairing}>
                <IconCopy size={14} />
                <span>复制密钥</span>
              </button>
            </div>
            {clipSeconds > 0 && (
              <div className="mb-progress-track" aria-label="剪贴板清理倒计时">
                <div className="mb-progress-fill" style={{ width: `${(clipSeconds / 60) * 100}%` }} />
              </div>
            )}
            <div className="mb-row-between">
              <span className="mb-muted" style={{ fontSize: 12 }}>
                粘贴到酒馆的 API Key 栏位即可（不是 Cookie）。
              </span>
              <button
                type="button"
                className="mb-btn mb-btn--danger mb-btn--sm"
                onClick={() => setConfirmForget(true)}
              >
                <IconTrash size={13} />
                <span>重置密钥</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Offline Self-Test */}
      <section className="mb-section">
        <div className="mb-accordion">
          <button
            type="button"
            className="mb-accordion-trigger"
            aria-expanded={offlineOpen}
            onClick={() => setOfflineOpen((v) => !v)}
          >
            <div className="mb-row">
              <span>离线测试模式</span>
              <StatusBadge
                label={data.offlineSession.state === 'valid' ? '已开启' : '未开启'}
                tone={data.offlineSession.state === 'valid' ? 'brand' : 'idle'}
              />
            </div>
            <IconChevron open={offlineOpen} size={15} />
          </button>
          {offlineOpen && (
            <div className="mb-accordion-body">
              <p className="mb-muted" style={{ margin: '12px 0', fontSize: 13 }}>
                {offlineStateText[data.offlineSession.state] || offlineStateText.cleared}
              </p>
              <div className="mb-row">
                <button
                  type="button"
                  className="mb-btn mb-btn--sm"
                  onClick={() => handleOfflineAction('sign_in')}
                >
                  开启离线测试
                </button>
                <button
                  type="button"
                  className="mb-btn mb-btn--ghost mb-btn--sm"
                  onClick={() => handleOfflineAction('sign_out')}
                >
                  关闭测试
                </button>
                <button
                  type="button"
                  className="mb-btn mb-btn--danger mb-btn--sm"
                  onClick={() => handleOfflineAction('clear')}
                >
                  清除测试数据
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <Modal
        open={confirmForget}
        title="重置连接密钥并停止服务？"
        onClose={() => setConfirmForget(false)}
        footer={
          <>
            <button type="button" className="mb-btn mb-btn--ghost" onClick={() => setConfirmForget(false)}>
              取消
            </button>
            <button type="button" className="mb-btn mb-btn--danger" onClick={handleForgetPairing}>
              确认重置
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--mb-ink-secondary)', lineHeight: 1.6 }}>
          重置后会立即停止服务并作废当前密钥。下次启动将生成新密钥，届时需在酒馆重新粘贴。
        </p>
      </Modal>
    </div>
  );
};
