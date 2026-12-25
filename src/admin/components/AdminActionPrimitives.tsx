import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type StatusTone = 'neutral' | 'violet' | 'emerald' | 'amber' | 'rose';

const TONE_MAP: Record<StatusTone, string> = {
  neutral: 'bg-[#F3F2F7] text-[#45425C]',
  violet: 'bg-[#F1EEFF] text-[#4C2DD8]',
  emerald: 'bg-[#ECFDF5] text-[#047857]',
  amber: 'bg-[#FFFBEB] text-[#B45309]',
  rose: 'bg-[#FEF2F2] text-[#B91C1C]',
};

const DOT_MAP: Record<StatusTone, string> = {
  neutral: 'bg-[#7D7A94]',
  violet: 'bg-[#5B38F5]',
  emerald: 'bg-[#059669]',
  amber: 'bg-[#D97706]',
  rose: 'bg-[#DC2626]',
};

export function inferStatusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (['valid', 'active', 'approved', 'passed', 'published', 'resolved', 'success', 'request_accepted', 'healthy', 'captured'].includes(s)) {
    return 'emerald';
  }
  if (['pending', 'in_review', 'information_required', 'waiting_on_student', 'warning', 'draft', 'scheduled', 'temporary_restriction', 'rate_limited', 'degraded', 'configuration_required'].includes(s)) {
    return 'amber';
  }
  if (['revoked', 'suspended', 'rejected', 'failed', 'failed_retryable', 'suspension', 'urgent', 'high', 'closed', 'provider_unavailable', 'unavailable', 'permission_denied', 'refunded'].includes(s)) {
    return 'rose';
  }
  if (['in_progress', 'processing', 'superseded', 'open', 'super_admin', 'not_tested'].includes(s)) {
    return 'violet';
  }
  return 'neutral';
}

function formatStatusText(raw: string): string {
  const cleaned = raw.replace(/_/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function StatusBadge({
  label,
  tone,
  className = '',
}: {
  label: string;
  tone?: StatusTone;
  className?: string;
}) {
  const resolved = tone ?? inferStatusTone(label);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${TONE_MAP[resolved]} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_MAP[resolved]}`} aria-hidden="true" />
      {formatStatusText(label)}
    </span>
  );
}

export function ActionDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[#141329]/40 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-lg bg-white h-full border-l border-[#E4E0F0] shadow-xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#E4E0F0] flex items-start justify-between gap-3 bg-[#FCFAF6]">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#141329] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#5C5A76] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-[#5C5A76] hover:bg-[#F5F2FB] hover:text-[#141329] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[#E4E0F0] bg-[#FCFAF6] flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmActionModal({
  open,
  onClose,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  loading = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, loading]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-[#141329]/45 backdrop-blur-[1px]"
        onClick={() => !loading && onClose()}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md bg-white border border-[#E4E0F0] rounded-2xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E0F0] flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#141329]">{title}</h2>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#5C5A76] hover:bg-[#F5F2FB] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          {description && <p className="text-sm text-[#5C5A76] leading-relaxed">{description}</p>}
          {children}
        </div>
        <div className="px-5 py-3.5 border-t border-[#E4E0F0] bg-[#FCFAF6] flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 border ${
              danger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B] border-[#991B1B] text-white'
                : 'bg-[#C1FA48] hover:bg-[#B4F236] border-[#89C217] text-[#141329]'
            }`}
          >
            {loading ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StatusTimeline({
  entries,
}: {
  entries: Array<{ at: string; actorRole: 'student' | 'admin' | 'system'; action: string; message?: string }>;
}) {
  if (!entries || entries.length === 0) {
    return <p className="text-xs text-[#5C5A76]">No timeline events recorded yet.</p>;
  }
  return (
    <ol className="relative border-l border-[#E4E0F0] ml-2 space-y-4 pl-4">
      {entries.map((item, idx) => (
        <li key={`${item.at}-${idx}`} className="relative">
          <span
            className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border-2 border-white ${
              item.actorRole === 'admin'
                ? 'bg-[#6842FA]'
                : item.actorRole === 'student'
                  ? 'bg-[#087F5B]'
                  : 'bg-[#5C5A76]'
            }`}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#141329] capitalize">
              {item.action.replace(/_/g, ' ')}
            </span>
            <span className="text-[10px] font-mono uppercase text-[#5C5A76]">{item.actorRole}</span>
            <span className="text-[10px] font-mono text-[#5C5A76]">
              {new Date(item.at).toLocaleString('en-IN')}
            </span>
          </div>
          {item.message && (
            <p className="text-xs text-[#363450] mt-1 leading-relaxed">{item.message}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
