import { useLiveRefresh } from '../services/liveRefresh';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info, Megaphone, X } from 'lucide-react';
import type { PlatformNotification, PublicPlatformStatus } from '../server/admin/adminTypes';

const DISMISS_PREFIX = 'learnbit_banner_dismissed:';

function isSafeInternalLink(url?: string): boolean {
  return Boolean(url && url.startsWith('/') && !url.startsWith('//'));
}

export const PlatformBanner: React.FC = () => {
  const [status, setStatus] = useState<PublicPlatformStatus | null>(null);
  const [notice, setNotice] = useState<PlatformNotification | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const [revision,refresh] = useState(0);
  useLiveRefresh('platform',()=>refresh(n=>n+1));
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [stRes, anRes] = await Promise.all([
          fetch('/api/platform/status', { headers: { Accept: 'application/json' } }),
          fetch('/api/announcements/active', { headers: { Accept: 'application/json' } }),
        ]);
        if (cancelled) return;
        if (stRes.ok) {
          const ct = stRes.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            setStatus((await stRes.json()) as PublicPlatformStatus);
          }
        }
        if (anRes.ok) {
          const ct = anRes.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const data = (await anRes.json()) as { announcements?: PlatformNotification[] };
            const first = (data.announcements || []).find((a) => a.displayMode === 'banner' || !a.displayMode);
            setNotice(first ?? null);
          }
        }
      } catch {
        // Non-blocking banner fetch
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [revision]);

  if (status?.maintenanceMode && status.maintenanceMessage) {
    return (
      <div className="bg-[#FFF7DA] border-b border-[#F3D999] text-[#7C3A06] text-xs font-medium px-4 py-2.5 no-print">
        <div className="max-w-[1200px] mx-auto flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{status.maintenanceMessage}</span>
        </div>
      </div>
    );
  }

  // Prefer scheduled global announcement if present; otherwise quick status banner
  const activeKey = notice
    ? `${notice.notificationId}:${notice.version ?? 1}`
    : status?.announcement?.active && status.announcement.message
      ? `status:${status.updatedAt}`
      : null;

  if (!activeKey) return null;

  try {
    if (dismissedKey === activeKey || localStorage.getItem(DISMISS_PREFIX + activeKey) === '1') {
      return null;
    }
  } catch {
    if (dismissedKey === activeKey) return null;
  }

  const handleDismiss = () => {
    setDismissedKey(activeKey);
    try {
      localStorage.setItem(DISMISS_PREFIX + activeKey, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const title = notice ? notice.title : '';
  const message = notice ? notice.message : status!.announcement.message;
  const linkUrl = notice ? notice.linkUrl : status?.announcement.linkUrl;
  const linkText = notice ? notice.linkText : status?.announcement.linkText;
  const level = notice
    ? notice.type === 'MAINTENANCE' || notice.type === 'IMPORTANT'
      ? 'warning'
      : 'info'
    : status!.announcement.level;

  const toneClass =
    level === 'alert'
      ? 'bg-[#FDECF3] border-[#F5C6D6] text-[#9F1239]'
      : level === 'warning'
        ? 'bg-[#FFF7DA] border-[#F3D999] text-[#7C3A06]'
        : 'bg-[#F1EDFF] border-[#CBC4E3] text-[#363450]';

  const Icon = level === 'alert' || level === 'warning' ? Megaphone : Info;

  return (
    <div className={`border-b text-xs px-4 py-2.5 no-print ${toneClass}`}>
      <div className="max-w-[1200px] mx-auto flex items-center gap-2.5">
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <p className="flex-1 min-w-0">
          {title && <strong className="font-bold mr-1.5">{title}:</strong>}
          <span>{message}</span>
          {isSafeInternalLink(linkUrl) && (
            <Link to={linkUrl!} className="ml-2 font-bold underline whitespace-nowrap">
              {linkText || 'Learn more'}
            </Link>
          )}
        </p>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss announcement"
          className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
