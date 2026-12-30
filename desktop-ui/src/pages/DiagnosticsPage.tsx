import React, { useState } from 'react';
import { host } from '../bridge/host';
import type {
  BootstrapPayload,
  ErrorExplanation,
  HealthSnapshot,
  RequestHistoryEntry,
  UpdateStatusSnapshot,
} from '../bridge/types';
import { IconDownload, IconFolder, IconRefresh, IconTrash } from '../components/Icons';
import {
  MechanicalSwitch,
  Modal,
  StatusBadge,
  envSourceLabel,
  formatBytes,
  formatDurationMs,
  formatTime,
  healthValueMeta,
} from '../components/Primitives';

interface DiagnosticsPageProps {
  data: BootstrapPayload;
  health: HealthSnapshot | null;
  history: RequestHistoryEntry[];
  updateStatus: UpdateStatusSnapshot | null;
  onRefreshDiagnostics: (probeNetwork: boolean) => Promise<void>;
  onRefreshHistory: () => Promise<void>;
  onUpdateStatusChange: (next: UpdateStatusSnapshot | null) => void;
  onNotify: (msg: string, tone?: 'brand' | 'ok' | 'error') => void;
  onGleam: () => void;
}

export const DiagnosticsPage: React.FC<DiagnosticsPageProps> = ({
  data,
  health,
  history,
  updateStatus,
  onRefreshDiagnostics,
  onRefreshHistory,
  onUpdateStatusChange,
  onNotify,
  onGleam,
}) => {
  const diag = data.diagnostics;
  const effectiveHealth = health ?? diag.health ?? null;
  const effectiveUpdate = updateStatus ?? data.serviceStatus.update ?? null;
  const supportsAppUpdater = data.hostCapabilities ? data.hostCapabilities.supportsAppUpdater : true;
  const supportsOpenDir = data.hostCapabilities ? data.hostCapabilities.supportsOpenDiagnosticsDir : true;
  const svcState = data.serviceStatus.service_state || data.serviceStatus.state || 'not_started';
  const isRunningLike =
    svcState === 'running' ||
    svcState === 'network_recovering' ||
    svcState === 'runtime_recovering' ||
    svcState === 'reauth_required';

  const [probeNetwork, setProbeNetwork] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedPath, setSavedPath] = useState('');
  const [explainedError, setExplainedError] = useState<ErrorExplanation | null>(null);

  const [updateChannel, setUpdateChannel] = useState(
    effectiveUpdate?.channel || data.appSettings.updateChannel || 'stable'
  );
  const [autoCheck, setAutoCheck] = useState(
    effectiveUpdate?.auto_check_enabled ?? data.appSettings.autoCheckUpdates
  );

  const handleHealthRefresh = async () => {
    setBusy(true);
    await onRefreshDiagnostics(probeNetwork);
    setBusy(false);
    onGleam();
    onNotify('运行状态已刷新。', 'ok');
  };

  const handleExport = async () => {
    setBusy(true);
    const res = await host.saveDiagnostics();
    setBusy(false);
    if (res.ok && res.result?.path) {
      setSavedPath(res.result.path);
      onGleam();
      onNotify(
        supportsOpenDir ? `排障报告已导出至：${res.result.path}` : res.result.path,
        'ok'
      );
    } else {
      onNotify(res.error || '导出排障报告失败。', 'error');
    }
  };

  const handleClearHistory = async () => {
    const res = await host.clearHistory();
    if (res.ok) {
      await onRefreshHistory();
      onNotify('已清空对话记录。', 'brand');
    }
  };

  const handleExplainError = async (code: string) => {
    if (!code) return;
    const res = await host.explainError(code);
    if (res.ok && res.result) {
      setExplainedError(res.result);
    } else {
      onNotify(`错误码：${code}`, 'error');
    }
  };

  const handleCheckUpdate = async () => {
    if (!isRunningLike) {
      onNotify('请先在「首页」启动服务后再检查更新。', 'error');
      return;
    }
    setBusy(true);
    const res = await host.checkUpdates(updateChannel);
    setBusy(false);
    if (res.ok && res.result) {
      onUpdateStatusChange(res.result);
      onGleam();
      if (res.result.info?.update_available) {
        onNotify(`发现新版本 ${res.result.info.latest_version}。`, 'ok');
      } else {
        onNotify(
          `当前已是最新${updateChannel === 'prerelease' ? '测试版' : '稳定版'}（v${data.version}）。`,
          'ok'
        );
      }
    } else {
      onNotify(res.error || '检查更新失败，请确认网络正常。', 'error');
    }
  };

  const handleSaveUpdatePrefs = async (nextChan: string, nextAuto: boolean) => {
    setUpdateChannel(nextChan);
    setAutoCheck(nextAuto);
    const res = await host.configureUpdates(
      nextChan,
      nextAuto,
      data.appSettings.updateCheckIntervalHours || 24
    );
    if (res.ok) {
      onNotify('更新偏好已保存。', 'ok');
    }
  };

  const handleDownloadUpdate = async () => {
    const info = effectiveUpdate?.info;
    if (!info?.asset_url || !info.asset_name) return;
    setBusy(true);
    const res = await host.downloadUpdate(info.asset_url, info.asset_name, info.asset_sha256 || '');
    setBusy(false);
    if (res.ok && res.result) {
      onUpdateStatusChange(res.result);
      onGleam();
      onNotify('已开始后台下载更新包。', 'brand');
    } else {
      onNotify(res.error || '下载更新失败。', 'error');
    }
  };

  const handleCancelDownload = async () => {
    const res = await host.cancelUpdateDownload();
    if (res.ok && res.result) {
      onUpdateStatusChange(res.result);
      onNotify('已取消更新下载。', 'brand');
    }
  };

  const layers: { key: string; name: string; hint: string; val: string }[] = [
    { key: '1', name: '本地接口', hint: '接收酒馆请求的本地端口', val: effectiveHealth?.local_listener || (isRunningLike ? 'ok' : 'stopped') },
    { key: '2', name: '核心服务', hint: '本地主程序运行状态', val: effectiveHealth?.go_core || (isRunningLike ? 'ok' : 'stopped') },
    { key: '3', name: '内部通信', hint: '界面与后台的控制连接', val: effectiveHealth?.control_channel || (isRunningLike ? 'ok' : 'stopped') },
    { key: '4', name: '外部网络', hint: '连接 Google 的网络通道', val: effectiveHealth?.upstream_network || 'idle' },
    { key: '5', name: '账号登录', hint: '当前 Google 账号状态', val: effectiveHealth?.active_account_auth || diag.account_state || 'empty' },
    { key: '6', name: '对话引擎', hint: '模型对话与回复状态', val: effectiveHealth?.generation_runtime || 'idle' },
  ];

  const env = diag.account_environment;
  const heapBytes = diag.memory?.go_heap_objects_bytes;
  const goroutines = diag.memory?.go_goroutines;

  return (
    <div>
      <header className="mb-masthead">
        <div className="mb-masthead-top">
          <h1 className="mb-page-title">{supportsAppUpdater ? '诊断与更新' : '运行诊断'}</h1>
        </div>
        <p className="mb-page-subtitle">
          查看各项运行状态与近期对话统计；导出的排障报告已自动隐藏密码、Cookie 和聊天内容。
        </p>
        <div className="mb-masthead-actions">
          <button
            type="button"
            className="mb-btn mb-btn--primary"
            disabled={busy}
            onClick={() => void handleExport()}
          >
            <IconDownload size={15} />
            <span>导出排障报告</span>
          </button>
          <button
            type="button"
            className="mb-btn"
            disabled={busy}
            onClick={() => void handleHealthRefresh()}
          >
            <IconRefresh size={15} />
            <span>重新检查</span>
          </button>
          {supportsOpenDir && (
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              onClick={() => void host.openDiagnosticsFolder()}
            >
              <IconFolder size={15} />
              <span>打开文件夹</span>
            </button>
          )}
        </div>
      </header>

      {savedPath && (
        <section className="mb-section">
          <div className="mb-banner mb-banner--ok">
            <div>
              {supportsOpenDir ? (
                <>
                  排障报告已保存至：<span className="mb-mono">{savedPath}</span>
                </>
              ) : (
                <span>{savedPath}</span>
              )}
            </div>
            {supportsOpenDir && (
              <button
                type="button"
                className="mb-btn mb-btn--ghost mb-btn--sm"
                onClick={() => void host.openDiagnosticsFolder()}
              >
                打开所在位置
              </button>
            )}
          </div>
        </section>
      )}

      {/* Health Status Cards */}
      <section className="mb-section">
        <div className="mb-section-head">
          <h2 className="mb-section-title">各模块运行状态</h2>
          <div className="mb-row">
            <span className="mb-muted" style={{ fontSize: 12.5 }}>
              同时测试网络连接
            </span>
            <MechanicalSwitch
              checked={probeNetwork}
              label="检查时同时测试网络连接"
              onChange={setProbeNetwork}
            />
          </div>
        </div>

        <div className="mb-grid-3">
          {layers.map((layer) => {
            const m = healthValueMeta(layer.val);
            return (
              <div key={layer.key} className="mb-cell">
                <div className="mb-row-between" style={{ marginBottom: 6 }}>
                  <div style={{ fontWeight: 500, fontSize: 14.5 }}>{layer.name}</div>
                  <StatusBadge label={m.label} tone={m.tone} />
                </div>
                <div className="mb-muted" style={{ fontSize: 12 }}>
                  {layer.hint}
                </div>
              </div>
            );
          })}
        </div>

        {/* Runtime Summary */}
        <div className="mb-grid-4" style={{ marginTop: 14 }}>
          <div className="mb-metric">
            <div className="mb-metric-label">程序版本</div>
            <div className="mb-metric-value">v{data.version}</div>
            <div className="mb-metric-sub">
              {diag.core_version ? diag.core_version.split('/')[0].trim() : '待启动'} · {diag.abi || '64位'}
            </div>
          </div>
          <div className="mb-metric">
            <div className="mb-metric-label">网络地区</div>
            <div className="mb-metric-value">{env?.timezone || '待检测'}</div>
            <div className="mb-metric-sub">
              {env?.locale ? `${env.locale} · ${envSourceLabel(env.timezone_source)}` : '登录后自动识别'}
            </div>
          </div>
          <div className="mb-metric">
            <div className="mb-metric-label">对话统计</div>
            <div className="mb-metric-value">
              {diag.successful ?? 0} / {diag.failed ?? 0} / {diag.cancelled ?? 0}
            </div>
            <div className="mb-metric-sub">成功 / 失败 / 已取消</div>
          </div>
          <div className="mb-metric">
            <div className="mb-metric-label">内存占用</div>
            <div className="mb-metric-value">{heapBytes ? formatBytes(heapBytes) : '—'}</div>
            <div className="mb-metric-sub">
              后台任务 {goroutines ?? '—'} 个
            </div>
          </div>
        </div>
      </section>

      {/* Request History */}
      <section className="mb-section">
        <div className="mb-section-head">
          <h2 className="mb-section-title">近期对话记录</h2>
          <div className="mb-row">
            <span className="mb-section-note">仅记录耗时与用量，不保存聊天内容</span>
            <button
              type="button"
              className="mb-btn mb-btn--ghost mb-btn--sm"
              onClick={() => void onRefreshHistory()}
            >
              <IconRefresh size={13} />
              <span>刷新</span>
            </button>
            {history.length > 0 && (
              <button
                type="button"
                className="mb-btn mb-btn--ghost mb-btn--sm"
                onClick={() => void handleClearHistory()}
              >
                <IconTrash size={13} />
                <span>清空</span>
              </button>
            )}
          </div>
        </div>

        {history.length === 0 ? (
          <div className="mb-empty" style={{ padding: '26px 18px' }}>
            <div style={{ color: 'var(--mb-ink-primary)', fontWeight: 500 }}>还没有对话记录</div>
            <div style={{ fontSize: 12.5 }}>
              在酒馆发送消息后，这里会显示每次响应速度与字数用量，绝不保存你的聊天内容。
            </div>
          </div>
        ) : (
          <div className="mb-table-wrap">
            <table className="mb-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>模型</th>
                  <th>结果</th>
                  <th>首字 / 总耗时</th>
                  <th>Token 用量</th>
                  <th>连接情况</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 25).map((item) => {
                  const ok = item.status === 'completed' || item.status === 'ok';
                  const cancelled = item.status === 'cancelled';
                  return (
                    <tr key={item.request_id}>
                      <td className="mb-mono mb-muted">{formatTime(item.timestamp_ms)}</td>
                      <td className="mb-mono">{item.model_id}</td>
                      <td>
                        {item.error_code ? (
                          <button
                            type="button"
                            className="mb-btn mb-btn--danger mb-btn--sm"
                            style={{ height: 26, padding: '0 10px', fontSize: 11.5 }}
                            onClick={() => void handleExplainError(item.error_code!)}
                          >
                            查看原因
                          </button>
                        ) : (
                          <StatusBadge
                            label={ok ? '成功' : cancelled ? '已取消' : '失败'}
                            tone={ok ? 'ok' : cancelled ? 'warn' : 'error'}
                          />
                        )}
                      </td>
                      <td className="mb-mono">
                        {item.first_byte_ms}ms / {formatDurationMs(item.total_ms)}
                      </td>
                      <td className="mb-mono mb-muted">
                        {item.total_tokens ? `${item.prompt_tokens ?? 0} + ${item.completion_tokens ?? 0}` : '—'}
                      </td>
                      <td className="mb-muted">
                        {item.retried ? `自动重试 ${item.attempts ?? 1} 次` : '一次成功'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* In-App Safe Updates (Desktop Only) */}
      {supportsAppUpdater && (
        <section className="mb-section">
          <div className="mb-section-head">
            <h2 className="mb-section-title">版本更新</h2>
            <div className="mb-row">
              <div className="mb-segment" role="group" aria-label="更新通道">
                <button
                  type="button"
                  className="mb-segment-btn"
                  aria-pressed={updateChannel === 'stable'}
                  onClick={() => void handleSaveUpdatePrefs('stable', autoCheck)}
                >
                  稳定版
                </button>
                <button
                  type="button"
                  className="mb-segment-btn"
                  aria-pressed={updateChannel === 'prerelease'}
                  onClick={() => void handleSaveUpdatePrefs('prerelease', autoCheck)}
                >
                  尝鲜测试版
                </button>
              </div>
              <button
                type="button"
                className="mb-btn mb-btn--sm"
                disabled={!isRunningLike || busy}
                onClick={() => void handleCheckUpdate()}
              >
                <IconRefresh size={14} />
                <span>检查更新</span>
              </button>
            </div>
          </div>

          <div className="mb-control-bench">
            <div className="mb-bench-left">
              <div className="mb-bench-title-row">
                <span className="mb-mono" style={{ fontWeight: 600 }}>
                  v{data.version}
                </span>
                <StatusBadge
                  label={
                    effectiveUpdate?.state === 'available'
                      ? `发现新版 v${effectiveUpdate.info?.latest_version}`
                      : effectiveUpdate?.state === 'downloading'
                        ? `下载中 ${effectiveUpdate.progress_percent ?? 0}%`
                        : effectiveUpdate?.state === 'ready_to_install'
                          ? '已下载待安装'
                          : effectiveUpdate?.state === 'up_to_date'
                            ? '已是最新'
                            : '未检查'
                  }
                  tone={
                    effectiveUpdate?.state === 'available' ||
                    effectiveUpdate?.state === 'ready_to_install'
                      ? 'brand'
                      : effectiveUpdate?.state === 'failed'
                        ? 'error'
                        : effectiveUpdate?.state === 'up_to_date'
                          ? 'ok'
                          : 'idle'
                  }
                />
              </div>
              <div className="mb-bench-desc">
                {effectiveUpdate?.error
                  ? effectiveUpdate.error
                  : effectiveUpdate?.info?.update_available
                    ? `安装包 ${effectiveUpdate.info.asset_name} (${formatBytes(effectiveUpdate.info.asset_size)}) · 下载后自动校验安全性，不会在聊天时强制重启。`
                    : '发现新版本时仅提示，不会静默自动安装。'}
              </div>
              {effectiveUpdate?.state === 'downloading' && (
                <div className="mb-progress-track" style={{ marginTop: 6 }}>
                  <div
                    className="mb-progress-fill"
                    style={{ width: `${effectiveUpdate.progress_percent ?? 0}%` }}
                  />
                </div>
              )}
            </div>

            <div className="mb-bench-actions">
              {effectiveUpdate?.state === 'available' && effectiveUpdate.info?.asset_url && (
                <button
                  type="button"
                  className="mb-btn mb-btn--primary mb-btn--sm"
                  disabled={busy}
                  onClick={() => void handleDownloadUpdate()}
                >
                  <IconDownload size={14} />
                  <span>下载更新</span>
                </button>
              )}
              {effectiveUpdate?.state === 'downloading' && (
                <button
                  type="button"
                  className="mb-btn mb-btn--danger mb-btn--sm"
                  onClick={() => void handleCancelDownload()}
                >
                  取消下载
                </button>
              )}
            </div>
          </div>

          <div className="mb-card" style={{ marginTop: 12 }}>
            <div className="mb-switch-row">
              <div className="mb-switch-copy">
                <span className="mb-switch-title">自动检查新版本</span>
                <span className="mb-switch-desc">每天检查一次更新，有新版本时仅提醒不自动安装。</span>
              </div>
              <MechanicalSwitch
                checked={autoCheck}
                label="自动检查新版本"
                onChange={(v) => void handleSaveUpdatePrefs(updateChannel, v)}
              />
            </div>
          </div>
        </section>
      )}

      <Modal
        open={explainedError !== null}
        title={explainedError?.title || '原因说明'}
        onClose={() => setExplainedError(null)}
        footer={
          <button
            type="button"
            className="mb-btn mb-btn--primary"
            onClick={() => setExplainedError(null)}
          >
            知道了
          </button>
        }
      >
        {explainedError && (
          <div className="mb-col" style={{ gap: 10 }}>
            <div className="mb-row">
              <span className="mb-tag mb-tag--brand">{explainedError.code}</span>
              {explainedError.http_status && <span className="mb-tag">HTTP {explainedError.http_status}</span>}
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.6 }}>{explainedError.message}</p>
            <div className="mb-banner mb-banner--brand">
              <div>
                <strong>建议处理：</strong>
                {explainedError.suggestion}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
