import React, { useState } from 'react';
import { host } from '../bridge/host';
import type { AccountRecord, BootstrapPayload } from '../bridge/types';
import {
  IconEdit,
  IconExternal,
  IconKey,
  IconRefresh,
  IconShield,
  IconTrash,
  IconUpload,
} from '../components/Icons';
import { Modal, StatusBadge, accountStateMeta, formatTime } from '../components/Primitives';

interface AccountsPageProps {
  data: BootstrapPayload;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string, tone?: 'brand' | 'ok' | 'error') => void;
  onGleam: () => void;
}

export const AccountsPage: React.FC<AccountsPageProps> = ({
  data,
  onRefreshAll,
  onNotify,
  onGleam,
}) => {
  const accounts = data.accounts;
  const activeAccount = accounts.find((a) => a.active) ?? accounts[0];
  const svcState = data.serviceStatus.service_state || data.serviceStatus.state || 'not_started';
  const isRunningLike =
    svcState === 'running' ||
    svcState === 'network_recovering' ||
    svcState === 'runtime_recovering' ||
    svcState === 'reauth_required';

  const [busyId, setBusyId] = useState<string | null>(null);
  const [cookieModalOpen, setCookieModalOpen] = useState(false);
  const [cookieMode, setCookieMode] = useState<'add' | 'update'>('add');
  const [cookieName, setCookieName] = useState('');
  const [cookieText, setCookieText] = useState('');
  const [cookieVisible, setCookieVisible] = useState(false);

  const [fileImportModalOpen, setFileImportModalOpen] = useState(false);
  const [fileImportMode, setFileImportMode] = useState<'add' | 'update'>('add');
  const [fileDisplayName, setFileDisplayName] = useState('');

  const [renameTarget, setRenameTarget] = useState<AccountRecord | null>(null);
  const [renameInput, setRenameInput] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AccountRecord | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busySwitchTarget, setBusySwitchTarget] = useState<AccountRecord | null>(null);
  const [deviceBoundDialog, setDeviceBoundDialog] = useState(false);

  const handleImportCookie = async () => {
    const trimmed = cookieText.trim();
    if (!trimmed) {
      onNotify('请先粘贴 Google AI Studio 的 Cookie 或导出的 JSON 内容。', 'error');
      return;
    }
    setBusyId('import_cookie');
    const addAsNew = accounts.length === 0 || cookieMode === 'add';
    const res = await host.importAccountText(trimmed, addAsNew, cookieName.trim());
    setBusyId(null);
    setCookieText('');
    if (!res.ok) {
      onNotify(res.error || '无法识别登录内容，请确认是从 Google AI Studio 导出的有效 Cookie。', 'error');
      return;
    }
    setCookieModalOpen(false);
    setCookieName('');
    onGleam();
    onNotify(addAsNew ? '已添加新账号。' : '已更新当前账号的登录信息。', 'ok');
    if (res.result?.deviceBound) setDeviceBoundDialog(true);
    await onRefreshAll();
  };

  const handleImportFile = async (addAsNew: boolean, displayName: string) => {
    setFileImportModalOpen(false);
    setBusyId('import_file');
    const res = await host.importAccountFile(addAsNew, displayName.trim());
    setBusyId(null);
    if (!res.ok) {
      onNotify(res.error || '导入文件失败。', 'error');
      return;
    }
    if (res.result?.cancelled) return;
    setFileDisplayName('');
    onGleam();
    onNotify(addAsNew ? '已从文件添加新账号。' : '已从文件更新当前账号。', 'ok');
    if (res.result?.deviceBound) setDeviceBoundDialog(true);
    await onRefreshAll();
  };

  const handleSwitch = async (acct: AccountRecord, forceCancel = false) => {
    setBusyId(acct.id);
    const res = await host.switchAccount(acct.id, forceCancel);
    setBusyId(null);
    if (!res.ok) {
      if (res.error_code === 'busy' && !forceCancel) {
        setBusySwitchTarget(acct);
        return;
      }
      onNotify(res.error || '切换账号失败。', 'error');
      return;
    }
    setBusySwitchTarget(null);
    onGleam();
    onNotify(`已切换为「${acct.displayName}」。`, 'ok');
    await onRefreshAll();
  };

  const handleVerify = async (acct: AccountRecord) => {
    if (!isRunningLike) {
      onNotify('请先在「首页」启动服务后再检查账号状态。', 'error');
      return;
    }
    setBusyId(acct.id);
    const res = acct.active ? await host.refreshActiveAccount() : await host.verifyAccount(acct.id);
    setBusyId(null);
    if (!res.ok) {
      onNotify(res.error || '检查账号失败。', 'error');
    } else {
      onGleam();
      onNotify(`已刷新「${acct.displayName}」的登录状态与模型列表。`, 'ok');
      await onRefreshAll();
    }
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameInput.trim()) return;
    setBusyId(renameTarget.id);
    const res = await host.renameAccount(renameTarget.id, renameInput.trim());
    setBusyId(null);
    if (!res.ok) {
      onNotify(res.error || '改名失败。', 'error');
      return;
    }
    setRenameTarget(null);
    onNotify('备注名已更新。', 'ok');
    await onRefreshAll();
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const name = deleteTarget.displayName;
    setBusyId(deleteTarget.id);
    const res = await host.deleteAccount(deleteTarget.id, true);
    setBusyId(null);
    setDeleteTarget(null);
    if (!res.ok) {
      onNotify(res.error || '删除账号失败。', 'error');
      return;
    }
    onNotify(`已移除账号「${name}」。`, 'brand');
    await onRefreshAll();
  };

  const handleClearCache = async (acct: AccountRecord) => {
    if (!isRunningLike) {
      onNotify('请先启动服务后再清理缓存。', 'error');
      return;
    }
    const res = await host.clearAccountCache(acct.id);
    if (res.ok) {
      onGleam();
      onNotify(`已清理「${acct.displayName}」的临时对话缓存。`, 'ok');
    } else {
      onNotify(res.error || '清理缓存失败。', 'error');
    }
  };

  const handleClearAll = async () => {
    setConfirmClearAll(false);
    setBusyId('clear_all');
    const res = await host.clearAllAccounts();
    setBusyId(null);
    if (res.ok) {
      onNotify('已清空全部账号记录与缓存。', 'brand');
      await onRefreshAll();
    } else {
      onNotify(res.error || '清空失败。', 'error');
    }
  };

  return (
    <div>
      <header className="mb-masthead">
        <div className="mb-masthead-top">
          <div className="mb-masthead-title-row">
            <h1 className="mb-page-title">账号管理</h1>
            <span className="mb-version-pill">仅保存在本机</span>
          </div>
        </div>
        <p className="mb-page-subtitle">
          支持导入浏览器导出的 Google AI Studio 登录文件（JSON / cookies.txt），或直接粘贴 Cookie 文本。
        </p>
        <div className="mb-masthead-actions">
          <button
            type="button"
            className="mb-btn mb-btn--primary"
            disabled={busyId !== null}
            onClick={() => {
              if (accounts.length === 0) {
                void handleImportFile(true, '');
              } else {
                setFileImportMode('add');
                setFileImportModalOpen(true);
              }
            }}
          >
            <IconUpload size={15} />
            <span>从文件导入</span>
          </button>
          <button
            type="button"
            className="mb-btn"
            disabled={busyId !== null}
            onClick={() => {
              setCookieMode('add');
              setCookieText('');
              setCookieName('');
              setCookieVisible(false);
              setCookieModalOpen(true);
            }}
          >
            <IconKey size={15} />
            <span>粘贴 Cookie</span>
          </button>
          <button
            type="button"
            className="mb-btn mb-btn--ghost"
            onClick={() => void host.openExternal('https://aistudio.google.com/')}
          >
            <IconExternal size={15} />
            <span>打开 AI Studio 登录</span>
          </button>
        </div>
      </header>

      {(data.indexUnreadable || data.migrationError) && (
        <section className="mb-section">
          <div className="mb-banner mb-banner--error">
            <div>
              {data.indexUnreadable
                ? '本地账号列表读取异常，可点击下方「清空全部账号」重置后重新导入。'
                : `旧版本账号迁移时出现提示（${data.migrationError}），原有文件已保留。`}
            </div>
          </div>
        </section>
      )}

      {/* Account List */}
      <section className="mb-section">
        <div className="mb-section-head">
          <h2 className="mb-section-title">已添加的账号（{accounts.length}）</h2>
          {activeAccount && (
            <div className="mb-row">
              <button
                type="button"
                className="mb-btn mb-btn--sm"
                disabled={!isRunningLike || busyId !== null}
                onClick={() => void handleVerify(activeAccount)}
              >
                <IconRefresh size={14} />
                <span>刷新状态与模型</span>
              </button>
              <button
                type="button"
                className="mb-btn mb-btn--ghost mb-btn--sm"
                disabled={!isRunningLike || busyId !== null}
                onClick={() => void handleClearCache(activeAccount)}
              >
                <span>清理缓存</span>
              </button>
            </div>
          )}
        </div>

        {accounts.length === 0 ? (
          <div className="mb-empty">
            <IconShield size={24} />
            <div style={{ color: 'var(--mb-ink-primary)', fontWeight: 500 }}>还没有添加 Google 账号</div>
            <div style={{ fontSize: 13, maxWidth: '48ch' }}>
              在浏览器登录 Google AI Studio 后，导出 Cookie 文件或复制 Cookie 文本导入即可。数据只保存在你自己的设备里。
            </div>
          </div>
        ) : (
          <div className="mb-list">
            {accounts.map((acct) => {
              const liveState =
                acct.active && data.serviceStatus.account?.state
                  ? data.serviceStatus.account.state
                  : acct.state;
              const liveModels =
                acct.active && typeof data.serviceStatus.account?.model_count === 'number'
                  ? data.serviceStatus.account.model_count
                  : acct.modelCount;
              const st = accountStateMeta(liveState);
              const isBusy = busyId === acct.id;

              return (
                <div
                  key={acct.id}
                  className={`mb-list-row ${acct.active ? 'mb-list-row--active' : ''}`}
                >
                  <div className="mb-col" style={{ gap: 6, minWidth: 0, flex: 1 }}>
                    <div className="mb-row" style={{ gap: 8 }}>
                      <span style={{ fontWeight: 500, fontSize: 14.5, color: 'var(--mb-ink-primary)' }}>
                        {acct.displayName}
                      </span>
                      {acct.active && <span className="mb-tag mb-tag--brand">使用中</span>}
                      <StatusBadge label={st.label} tone={st.tone} />
                      {acct.deviceBound && (
                        <span className="mb-tag mb-tag--warn" title="此登录方式大约 2 小时后可能失效">
                          短期有效 (~2小时)
                        </span>
                      )}
                    </div>
                    <div className="mb-row mb-muted" style={{ fontSize: 12, gap: 14 }}>
                      <span>{liveModels} 个可用模型</span>
                      <span>上次检查 {formatTime(acct.lastVerifiedAtMs)}</span>
                      {acct.lastError && (
                        <span style={{ color: 'var(--mb-status-error-text)' }}>错误：{acct.lastError}</span>
                      )}
                    </div>
                  </div>

                  <div className="mb-row" style={{ gap: 6 }}>
                    {!acct.active && (
                      <button
                        type="button"
                        className="mb-btn mb-btn--primary mb-btn--sm"
                        disabled={isBusy}
                        onClick={() => void handleSwitch(acct, false)}
                      >
                        切换使用
                      </button>
                    )}
                    <button
                      type="button"
                      className="mb-btn mb-btn--ghost mb-btn--sm"
                      disabled={!isRunningLike || isBusy}
                      onClick={() => void handleVerify(acct)}
                      title="检查登录状态并刷新模型"
                    >
                      <IconRefresh size={13} />
                      <span>检查</span>
                    </button>
                    <button
                      type="button"
                      className="mb-btn mb-btn--ghost mb-btn--sm"
                      disabled={isBusy}
                      onClick={() => {
                        setRenameTarget(acct);
                        setRenameInput(acct.displayName);
                      }}
                      title="修改备注名"
                    >
                      <IconEdit size={13} />
                    </button>
                    <button
                      type="button"
                      className="mb-btn mb-btn--danger mb-btn--sm"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(acct)}
                      title="删除账号"
                    >
                      <IconTrash size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Danger Zone */}
      {accounts.length > 0 && (
        <section className="mb-section">
          <div className="mb-card mb-card--padded mb-row-between">
            <div className="mb-col" style={{ gap: 3 }}>
              <span style={{ fontWeight: 500, fontSize: 14 }}>清空所有账号</span>
              <span className="mb-muted" style={{ fontSize: 12.5 }}>
                移除所有已保存的登录信息与临时缓存（不会删除你原本导出的文件）。
              </span>
            </div>
            <button
              type="button"
              className="mb-btn mb-btn--danger mb-btn--sm"
              disabled={busyId !== null}
              onClick={() => setConfirmClearAll(true)}
            >
              <IconTrash size={14} />
              <span>清空全部账号</span>
            </button>
          </div>
        </section>
      )}

      {/* Cookie Input Modal */}
      <Modal
        open={cookieModalOpen}
        title="粘贴 Cookie 登录"
        onClose={() => {
          setCookieModalOpen(false);
          setCookieText('');
        }}
        footer={
          <>
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              onClick={() => {
                setCookieModalOpen(false);
                setCookieText('');
              }}
            >
              取消
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              disabled={busyId === 'import_cookie' || !cookieText.trim()}
              onClick={() => void handleImportCookie()}
            >
              保存并导入
            </button>
          </>
        }
      >
        <div className="mb-banner">
          登录信息仅加密保存在你的设备上，启动服务后直接连接 Google AI Studio。
        </div>
        {accounts.length > 0 && (
          <div className="mb-field">
            <span className="mb-label">导入方式</span>
            <div className="mb-segment" role="group" aria-label="导入方式">
              <button
                type="button"
                className="mb-segment-btn"
                aria-pressed={cookieMode === 'add'}
                onClick={() => setCookieMode('add')}
              >
                添加为新账号
              </button>
              <button
                type="button"
                className="mb-segment-btn"
                aria-pressed={cookieMode === 'update'}
                onClick={() => setCookieMode('update')}
              >
                覆盖当前账号
              </button>
            </div>
          </div>
        )}
        {(accounts.length === 0 || cookieMode === 'add') && (
          <div className="mb-field">
            <label className="mb-label" htmlFor="acct-name-input">
              <span>账号备注（可选）</span>
              <span className="mb-label-hint">留空自动命名</span>
            </label>
            <input
              id="acct-name-input"
              className="mb-input"
              maxLength={64}
              placeholder="例如：主号 / 备用号"
              value={cookieName}
              onChange={(e) => setCookieName(e.target.value)}
            />
          </div>
        )}
        <div className="mb-field">
          <div className="mb-label">
            <label htmlFor="acct-cookie-input">Cookie 或 JSON 内容</label>
            <button
              type="button"
              className="mb-btn mb-btn--ghost mb-btn--sm"
              onClick={() => setCookieVisible((v) => !v)}
            >
              {cookieVisible ? '隐藏内容' : '显示明文'}
            </button>
          </div>
          {cookieVisible ? (
            <textarea
              id="acct-cookie-input"
              className="mb-textarea mb-textarea--mono"
              placeholder="在此粘贴 Cookie 文本或导出的 JSON..."
              value={cookieText}
              onChange={(e) => setCookieText(e.target.value)}
              spellCheck={false}
              autoComplete="off"
            />
          ) : (
            <input
              id="acct-cookie-input"
              type="password"
              className="mb-input mb-input--mono"
              placeholder="在此粘贴 Cookie（默认打码隐藏）"
              value={cookieText}
              onChange={(e) => setCookieText(e.target.value)}
              autoComplete="off"
            />
          )}
        </div>
      </Modal>

      {/* File Import Mode Modal */}
      <Modal
        open={fileImportModalOpen}
        title="从文件导入账号"
        onClose={() => setFileImportModalOpen(false)}
        footer={
          <>
            <button type="button" className="mb-btn mb-btn--ghost" onClick={() => setFileImportModalOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              onClick={() => void handleImportFile(fileImportMode === 'add', fileDisplayName)}
            >
              选择文件
            </button>
          </>
        }
      >
        <div className="mb-field">
          <span className="mb-label">导入方式</span>
          <div className="mb-segment">
            <button
              type="button"
              className="mb-segment-btn"
              aria-pressed={fileImportMode === 'add'}
              onClick={() => setFileImportMode('add')}
            >
              添加为新账号
            </button>
            <button
              type="button"
              className="mb-segment-btn"
              aria-pressed={fileImportMode === 'update'}
              onClick={() => setFileImportMode('update')}
            >
              覆盖当前账号
            </button>
          </div>
        </div>
        {fileImportMode === 'add' && (
          <div className="mb-field">
            <label className="mb-label" htmlFor="file-acct-name">
              账号备注（可选）
            </label>
            <input
              id="file-acct-name"
              className="mb-input"
              maxLength={64}
              placeholder="留空自动命名"
              value={fileDisplayName}
              onChange={(e) => setFileDisplayName(e.target.value)}
            />
          </div>
        )}
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={renameTarget !== null}
        title="修改账号备注"
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <button type="button" className="mb-btn mb-btn--ghost" onClick={() => setRenameTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              disabled={!renameInput.trim()}
              onClick={() => void handleRenameSubmit()}
            >
              保存
            </button>
          </>
        }
      >
        <div className="mb-field">
          <label className="mb-label" htmlFor="rename-acct-input">
            新备注名
          </label>
          <input
            id="rename-acct-input"
            className="mb-input"
            maxLength={64}
            value={renameInput}
            onChange={(e) => setRenameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleRenameSubmit();
            }}
          />
        </div>
      </Modal>

      {/* Delete Single Account Confirm */}
      <Modal
        open={deleteTarget !== null}
        title={`移除账号「${deleteTarget?.displayName ?? ''}」？`}
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button type="button" className="mb-btn mb-btn--ghost" onClick={() => setDeleteTarget(null)}>
              取消
            </button>
            <button type="button" className="mb-btn mb-btn--danger" onClick={() => void handleDeleteConfirm()}>
              确认移除
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--mb-ink-secondary)', lineHeight: 1.6 }}>
          将删除该账号在本机保存的登录信息。如果正在使用它，会自动切换到其他已保存的账号。
        </p>
      </Modal>

      {/* Busy Switch Confirm */}
      <Modal
        open={busySwitchTarget !== null}
        title="当前正在回复中"
        onClose={() => setBusySwitchTarget(null)}
        footer={
          <>
            <button type="button" className="mb-btn mb-btn--ghost" onClick={() => setBusySwitchTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              onClick={() => busySwitchTarget && void handleSwitch(busySwitchTarget, true)}
            >
              中止当前回复并切换
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--mb-ink-secondary)', lineHeight: 1.6 }}>
          当前账号还有对话正在生成，是否中止它并立即切换到「{busySwitchTarget?.displayName}」？
        </p>
      </Modal>

      {/* Clear All Accounts Confirm */}
      <Modal
        open={confirmClearAll}
        title="清空所有账号？"
        onClose={() => setConfirmClearAll(false)}
        footer={
          <>
            <button type="button" className="mb-btn mb-btn--ghost" onClick={() => setConfirmClearAll(false)}>
              取消
            </button>
            <button type="button" className="mb-btn mb-btn--danger" onClick={() => void handleClearAll()}>
              确认清空
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--mb-ink-secondary)', lineHeight: 1.6 }}>
          将删除所有已保存的账号和缓存。你电脑里自己保存的原始导出文件不受影响。
        </p>
      </Modal>

      {/* Device Bound Session Notice */}
      <Modal
        open={deviceBoundDialog}
        title="短期登录提醒"
        onClose={() => setDeviceBoundDialog(false)}
        footer={
          <button type="button" className="mb-btn mb-btn--primary" onClick={() => setDeviceBoundDialog(false)}>
            知道了
          </button>
        }
      >
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--mb-ink-secondary)', lineHeight: 1.65 }}>
          这份 Cookie 绑定了原浏览器，大约 2 小时后可能会失效，失效后重新导入即可；如果希望登录状态保持更久，建议改用 Firefox 或无痕窗口登录 Google AI Studio 后再导出。
        </p>
      </Modal>
    </div>
  );
};
