import React, { useEffect } from 'react';
import { IconClose } from './Icons';

export type StatusTone = 'ok' | 'warn' | 'error' | 'idle' | 'brand';

export function serviceStateMeta(state: string): { label: string; tone: StatusTone; detail: string } {
  switch (state) {
    case 'running':
      return { label: '运行中', tone: 'ok', detail: '服务已就绪，现在可以直接在酒馆里聊天。' };
    case 'starting':
      return { label: '启动中', tone: 'warn', detail: '正在启动本地服务，请稍候…' };
    case 'network_recovering':
      return { label: '重连中', tone: 'warn', detail: '检测到网络变化，正在自动重新连接…' };
    case 'runtime_recovering':
      return { label: '恢复中', tone: 'warn', detail: '服务正在自动恢复，可随时点击停止。' };
    case 'stopping':
      return { label: '停止中', tone: 'warn', detail: '正在等待当前对话结束并停止服务…' };
    case 'reauth_required':
      return { label: '需重新登录', tone: 'error', detail: 'Google 账号登录已过期或受限，请重新导入 Cookie 或切换其他账号。' };
    case 'fatal_error':
    case 'failed':
      return { label: '启动失败', tone: 'error', detail: '服务启动失败，请前往「诊断」查看原因或检查端口设置。' };
    case 'stopped':
      return { label: '已停止', tone: 'idle', detail: '服务已停止，点击「启动服务」即可重新连接酒馆。' };
    default:
      return { label: '未启动', tone: 'idle', detail: '导入 Google AI Studio 账号后，点击「启动服务」即可连接酒馆。' };
  }
}

export function accountStateMeta(state: string): { label: string; tone: StatusTone } {
  switch (state) {
    case 'online_ready':
      return { label: '正常', tone: 'ok' };
    case 'mock_ready':
      return { label: '测试模式', tone: 'brand' };
    case 'verifying':
      return { label: '检查中', tone: 'warn' };
    case 'saved':
    case 'stored_offline':
    case 'unverified':
      return { label: '已保存', tone: 'idle' };
    case 'expired':
      return { label: '登录过期', tone: 'error' };
    case 'restricted':
      return { label: '账号受限', tone: 'error' };
    case 'rate_limited':
      return { label: '请求频繁', tone: 'warn' };
    case 'network_error':
      return { label: '网络异常', tone: 'warn' };
    case 'runtime_error':
    case 'index_unreadable':
    case 'clear_failed':
    case 'unsynced':
      return { label: '状态异常', tone: 'error' };
    default:
      return { label: '未添加', tone: 'idle' };
  }
}

export function healthValueMeta(val: string): { label: string; tone: StatusTone; text: string } {
  const v = (val || '').toLowerCase();
  if (v === 'ok' || v === 'healthy' || v === 'online_ready' || v === 'ready') {
    return {
      label: v === 'online_ready' ? '已登录' : '正常',
      tone: 'ok',
      text: v === 'online_ready' ? '账号连接正常' : '工作正常',
    };
  }
  if (v === 'assumed_ready') return { label: '待确认', tone: 'brand', text: '暂定可用' };
  if (v.includes('recover') || v === 'verifying' || v === 'degraded' || v === 'rate_limited' || v === 'saved') {
    return {
      label: v === 'saved' ? '待检查' : '恢复中',
      tone: 'warn',
      text: v === 'saved' ? '启动服务后将自动验证' : '正在自动恢复',
    };
  }
  if (v === 'stopped' || v === 'not_started' || v === 'empty' || v === 'idle' || v === '') {
    return { label: '未开启', tone: 'idle', text: '尚未启动' };
  }
  return { label: '异常', tone: 'error', text: val };
}

export function proxyModeLabel(mode?: string): string {
  switch ((mode || 'system').toLowerCase()) {
    case 'system': return '跟随系统';
    case 'direct': return '直连网络';
    case 'http': return 'HTTP 代理';
    case 'socks5': return 'SOCKS5 代理';
    default: return mode || '跟随系统';
  }
}

export function envSourceLabel(source: string): string {
  switch (source) {
    case 'egress': return '自动识别';
    case 'host': return '本机同步';
    case 'os': return '跟随系统';
    case 'fallback': return '默认地区';
    default: return source || '自动识别';
  }
}

export function formatDurationMs(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} 小时 ${m} 分`;
  if (m > 0) return `${m} 分 ${s} 秒`;
  return `${s} 秒`;
}

export function formatTime(ts?: number): string {
  if (!ts || ts <= 0) return '—';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const StatusBadge: React.FC<{ label: string; tone: StatusTone; title?: string }> = ({
  label,
  tone,
  title,
}) => (
  <span className={`mb-status mb-status--${tone}`} title={title}>
    <span className="mb-status-dot" aria-hidden="true" />
    <span>{label}</span>
  </span>
);

export const MechanicalSwitch: React.FC<{
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}> = ({ checked, disabled, label, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    className="mb-switch"
    onClick={() => onChange(!checked)}
  />
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, title, onClose, footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="mb-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="mb-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-modal-head">
          <h3 className="mb-modal-title">{title}</h3>
          <button
            type="button"
            className="mb-btn mb-btn--ghost mb-btn--sm"
            aria-label="关闭窗口"
            onClick={onClose}
          >
            <IconClose size={13} />
          </button>
        </div>
        <div className="mb-modal-body">{children}</div>
        {footer && <div className="mb-modal-foot">{footer}</div>}
      </div>
    </div>
  );
};
