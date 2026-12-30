import React, { useEffect, useMemo, useState } from 'react';
import { host } from '../bridge/host';
import type { BootstrapPayload, ModelRecord } from '../bridge/types';
import { IconRefresh, IconSearch } from '../components/Icons';
import { MechanicalSwitch, StatusBadge, type StatusTone } from '../components/Primitives';

interface ModelsPageProps {
  data: BootstrapPayload;
  models: ModelRecord[];
  onReloadModels: () => Promise<void>;
  onModelsUpdated: (next: ModelRecord[]) => void;
  onNotify: (msg: string, tone?: 'brand' | 'ok' | 'error') => void;
  onGleam: () => void;
}

type FilterKey = 'all' | 'visible' | 'hidden' | 'degraded';

function modelStatusMeta(rec: ModelRecord, nowMs: number): { label: string; tone: StatusTone } {
  if (rec.hidden || rec.status === 'hidden') return { label: '已隐藏', tone: 'idle' };
  const cooldownSec =
    rec.cooldown_until_ms && rec.cooldown_until_ms > nowMs
      ? Math.ceil((rec.cooldown_until_ms - nowMs) / 1000)
      : 0;
  switch (rec.status) {
    case 'available':
      return { label: '可用', tone: 'ok' };
    case 'unverified':
      return { label: '待使用', tone: 'brand' };
    case 'rate_limited':
      return { label: cooldownSec > 0 ? `冷却中 ${cooldownSec}s` : '暂时限流', tone: 'warn' };
    case 'temporarily_unavailable':
      return { label: cooldownSec > 0 ? `暂不可用 ${cooldownSec}s` : '暂不可用', tone: 'warn' };
    case 'permission_denied':
      return { label: '无权使用', tone: 'error' };
    case 'retired':
      return { label: '已下线', tone: 'idle' };
    default:
      return { label: rec.status || '未知', tone: 'idle' };
  }
}

export const ModelsPage: React.FC<ModelsPageProps> = ({
  data,
  models,
  onReloadModels,
  onModelsUpdated,
  onNotify,
  onGleam,
}) => {
  const activeAccount = data.accounts.find((a) => a.active) ?? data.accounts[0];
  const svcState = data.serviceStatus.service_state || data.serviceStatus.state || 'not_started';
  const isRunningLike =
    svcState === 'running' ||
    svcState === 'network_recovering' ||
    svcState === 'runtime_recovering' ||
    svcState === 'reauth_required';

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const hasCooldown = models.some((m) => m.cooldown_until_ms && m.cooldown_until_ms > Date.now());
    if (!hasCooldown) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [models]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((m) => {
      if (filter === 'visible' && m.hidden) return false;
      if (filter === 'hidden' && !m.hidden) return false;
      if (
        filter === 'degraded' &&
        !['rate_limited', 'permission_denied', 'temporarily_unavailable', 'retired'].includes(m.status)
      ) {
        return false;
      }
      if (!q) return true;
      return m.id.toLowerCase().includes(q) || (m.display_name || '').toLowerCase().includes(q);
    });
  }, [models, query, filter]);

  const visibleCount = models.filter((m) => !m.hidden).length;
  const hiddenCount = models.length - visibleCount;

  const handleToggleVisible = async (rec: ModelRecord, nextVisible: boolean) => {
    const acctId = rec.account_id || activeAccount?.id || '';
    const res = await host.setModelHidden(acctId, rec.id, !nextVisible);
    if (!res.ok) {
      onNotify(res.error || '更新显示状态失败。', 'error');
      return;
    }
    if (Array.isArray(res.result?.models)) {
      onModelsUpdated(res.result.models);
    } else {
      await onReloadModels();
    }
    onGleam();
    onNotify(`${rec.display_name || rec.id} ${nextVisible ? '已显示在酒馆列表中' : '已从酒馆列表中隐藏'}。`, 'ok');
  };

  const handleRefreshCatalog = async () => {
    if (!isRunningLike) {
      onNotify('请先在「首页」启动服务后再刷新列表。', 'error');
      return;
    }
    setBusy(true);
    const res = await host.refreshActiveAccount();
    await onReloadModels();
    setBusy(false);
    if (res.ok) {
      onGleam();
      onNotify('正在刷新模型列表，请稍候。', 'ok');
    } else {
      onNotify(res.error || '刷新失败。', 'error');
    }
  };

  const handleResetStates = async (includeHidden: boolean) => {
    if (!isRunningLike) return;
    setBusy(true);
    const res = await host.resetModelStates(activeAccount?.id || '', includeHidden);
    setBusy(false);
    if (res.ok) {
      if (Array.isArray(res.result)) onModelsUpdated(res.result);
      else await onReloadModels();
      onGleam();
      onNotify(includeHidden ? '已恢复显示全部模型。' : '已解除模型冷却状态。', 'ok');
    } else {
      onNotify(res.error || '操作失败。', 'error');
    }
  };

  return (
    <div>
      <header className="mb-masthead">
        <div className="mb-masthead-top">
          <div className="mb-masthead-title-row">
            <h1 className="mb-page-title">模型列表</h1>
            <span className="mb-version-pill">
              显示 {visibleCount} / 共 {models.length}
            </span>
          </div>
          {activeAccount && (
            <span className="mb-section-note">当前账号：{activeAccount.displayName}</span>
          )}
        </div>
        <p className="mb-page-subtitle">
          开关控制哪些模型会出现在酒馆下拉列表中，同时可查看是否支持识图、思考等功能。
        </p>
        <div className="mb-masthead-actions">
          <button
            type="button"
            className="mb-btn mb-btn--primary"
            disabled={!isRunningLike || busy}
            onClick={() => void handleRefreshCatalog()}
          >
            <IconRefresh size={15} />
            <span>刷新列表</span>
          </button>
          <button
            type="button"
            className="mb-btn mb-btn--ghost"
            disabled={!isRunningLike || busy || models.length === 0}
            onClick={() => void handleResetStates(false)}
          >
            解除冷却
          </button>
          {hiddenCount > 0 && (
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              disabled={!isRunningLike || busy}
              onClick={() => void handleResetStates(true)}
            >
              全部显示 ({hiddenCount})
            </button>
          )}
        </div>
      </header>

      <section className="mb-section">
        <div className="mb-row-between" style={{ marginBottom: 14 }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}>
            <span
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--mb-ink-muted)',
                pointerEvents: 'none',
                display: 'flex',
              }}
            >
              <IconSearch size={15} />
            </span>
            <input
              type="search"
              className="mb-input"
              style={{ paddingLeft: 38, borderRadius: 9999 }}
              placeholder="搜索模型名称…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="mb-segment" role="group" aria-label="模型筛选">
            {(
              [
                ['all', `全部 (${models.length})`],
                ['visible', `已显示 (${visibleCount})`],
                ['hidden', `已隐藏 (${hiddenCount})`],
                ['degraded', '不可用'],
              ] as [FilterKey, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className="mb-segment-btn"
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {!isRunningLike ? (
          <div className="mb-empty">
            <div style={{ color: 'var(--mb-ink-primary)', fontWeight: 500 }}>服务尚未启动</div>
            <div style={{ fontSize: 13 }}>请先在「首页」启动服务，账号连接成功后会自动加载模型列表。</div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mb-empty">
            <div style={{ color: 'var(--mb-ink-primary)', fontWeight: 500 }}>
              {models.length === 0 ? '暂无可用模型' : '没有找到匹配的模型'}
            </div>
            <div style={{ fontSize: 13 }}>
              {models.length === 0
                ? '请确认已在「账号」页导入有效的 Google AI Studio 登录信息。'
                : '试试清空搜索词或切换上方筛选标签。'}
            </div>
          </div>
        ) : (
          <div className="mb-table-wrap">
            <table className="mb-table mb-table--models">
              <thead>
                <tr>
                  <th>模型</th>
                  <th>支持功能</th>
                  <th>状态</th>
                  <th style={{ textAlign: 'right' }}>在酒馆显示</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => {
                  const st = modelStatusMeta(m, nowMs);
                  const caps = m.capabilities ?? {};
                  return (
                    <tr key={m.id}>
                      <td className="mb-model-cell-name">
                        <div style={{ color: 'var(--mb-ink-primary)', fontWeight: 500 }}>
                          {m.display_name || m.id}
                        </div>
                        {m.display_name && m.display_name !== m.id && (
                          <div className="mb-mono mb-muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                            {m.id}
                          </div>
                        )}
                        {m.last_error && (
                          <div style={{ fontSize: 11.5, color: 'var(--mb-status-error-text)', marginTop: 2 }}>
                            {m.last_error}
                          </div>
                        )}
                      </td>
                      <td className="mb-model-cell-caps">
                        <div className="mb-row" style={{ gap: 5 }}>
                          {caps.vision && <span className="mb-tag">识图</span>}
                          {caps.thinking && <span className="mb-tag mb-tag--brand">思考</span>}
                          {caps.tools && <span className="mb-tag">工具</span>}
                          {(caps.structured_output || caps.json_mode) && <span className="mb-tag">JSON</span>}
                          {!caps.tools &&
                            !caps.thinking &&
                            !caps.vision &&
                            !caps.structured_output &&
                            !caps.json_mode && <span className="mb-muted">基础对话</span>}
                        </div>
                      </td>
                      <td className="mb-model-cell-status">
                        <StatusBadge label={st.label} tone={st.tone} />
                      </td>
                      <td className="mb-model-cell-toggle" style={{ textAlign: 'right' }}>
                        <MechanicalSwitch
                          checked={!m.hidden}
                          label={`切换 ${m.display_name || m.id} 在酒馆中的显示`}
                          onChange={(next) => void handleToggleVisible(m, next)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
