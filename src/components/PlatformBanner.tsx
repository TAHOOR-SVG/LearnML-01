import { useLiveRefresh } from '../services/liveRefresh';
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, Info, Megaphone, X } from 'lucide-react';
import type { PlatformNotification, PublicPlatformStatus } from '../server/admin/adminTypes';

const DISMISS_BANNER_PREFIX = 'learnbit_banner_dismissed:';
const DISMISS_DIALOG_PREFIX = 'learnbit_dialog_dismissed:';

function isSafeInternalLink(url?: string): boolean {
  return Boolean(url && url.startsWith('/') && !url.startsWith('//'));
}

function isDismissed(prefix: string, key: string | null, localStateKey: string | null): boolean {
  if (!key) return true;
  if (localStateKey === key) return true;
  try {
    return localStorage.getItem(prefix + key) === '1';
  } catch {
    return false;
  }
}

export const PlatformBanner: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<PublicPlatformStatus | null>(null);
  const [bannerNotice, setBannerNotice] = useState<PlatformNotification | null>(null);
  const [dialogNotice, setDialogNotice] = useState<PlatformNotification | null>(null);
  const [dismissedBannerKey, setDismissedBannerKey] = useState<string | null>(null);
  const [dismissedDialogKey, setDismissedDialogKey] = useState<string | null>(null);

  const [revision, refresh] = useState(0);
  useLiveRefresh('platform', () => refresh((n) => n + 1), 20);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [stRes, anRes] = await Promise.all([
          fetch('/api/platform/status', { headers: { Accept: 'application/json' }, cache: 'no-store' }),
          fetch('/api/announcements/active', { headers: { Accept: 'application/json' }, cache: 'no-store' }),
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
            const list = data.announcements || [];
            const firstBanner = list.find((a) => a.displayMode === 'banner' || !a.displayMode);
            const firstDialog = list.find((a) => a.displayMode === 'dialog');
            setBannerNotice(firstBanner ?? null);
            setDialogNotice(firstDialog ?? null);
          }
        }
      } catch {
        // Non-blocking announcement fetch
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [revision]);

  const inExamSession = pathname.startsWith('/certificates/final-exam');
  const inAdminArea = pathname.startsWith('/admin');

  const activeDialogKey = dialogNotice
    ? `${dialogNotice.notificationId}:${dialogNotice.version ?? 1}`
    : null;
  const showDialog =
    Boolean(activeDialogKey) &&
    !inExamSession &&
    !inAdminArea &&
    !isDismissed(DISMISS_DIALOG_PREFIX, activeDialogKey, dismissedDialogKey);

  useEffect(() => {
    if (!showDialog || !activeDialogKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDismissedDialogKey(activeDialogKey);
        try {
          localStorage.setItem(DISMISS_DIALOG_PREFIX + activeDialogKey, '1');
        } catch {
          // Ignore storage error
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDialog, activeDialogKey]);

  const dismissDialog = () => {
    if (!activeDialogKey) return;
    setDismissedDialogKey(activeDialogKey);
    try {
      localStorage.setItem(DISMISS_DIALOG_PREFIX + activeDialogKey, '1');
    } catch {
      // Ignore storage error
    }
  };

  const renderUrgentPopup = () => {
    if (!showDialog || !dialogNotice) return null;
    const isUrgent = dialogNotice.type === 'IMPORTANT' || dialogNotice.type === 'MAINTENANCE';
    const isUpdate = dialogNotice.type === 'UPDATE' || dialogNotice.type === 'ACHIEVEMENT';
    const badgeLabel =
      dialogNotice.type === 'MAINTENANCE'
        ? 'Scheduled Notice'
        : dialogNotice.type === 'IMPORTANT'
          ? 'Important Disclaimer'
          : dialogNotice.type === 'UPDATE'
            ? 'Platform Update'
            : 'Announcement';

    return (
      <div
        className="fixed inset-0 z-[70] bg-[#141329]/60 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
        role="dialog"
        aria-modal="true"
        aria-labelledby="urgent-announcement-title"
      >
        <div className="w-full max-w-lg rounded-[22px] bg-[#FCFAF6] border border-[#DFDCE8] shadow-2xl overflow-hidden">
          <div
            className={`px-4 sm:px-6 py-3.5 sm:py-4 border-b flex items-center justify-between gap-3 ${
              dialogNotice.type === 'IMPORTANT'
                ? 'bg-[#FFF5F5] border-[#FECACA] text-[#991B1B]'
                : dialogNotice.type === 'MAINTENANCE'
                  ? 'bg-[#FFF8E6] border-[#F3D999] text-[#7C3A06]'
                  : isUpdate
                    ? 'bg-[#F3EFFF] border-[#D8CFFE] text-[#4C2DD8]'
                    : 'bg-[#F5F4FA] border-[#E6E4EE] text-[#141329]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isUrgent ? (
                <AlertOctagon className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Megaphone className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              <span className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.08em] sm:tracking-[0.14em] leading-snug">
                {badgeLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissDialog}
              aria-label="Close important announcement"
              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            <h2
              id="urgent-announcement-title"
              className="font-serif text-[24px] sm:text-[26px] leading-[1.18] text-[#141329]"
            >
              {dialogNotice.title}
            </h2>
            <p className="text-sm text-[#45425C] leading-relaxed whitespace-pre-line">
              {dialogNotice.message}
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
              {isSafeInternalLink(dialogNotice.linkUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    const dest = dialogNotice.linkUrl!;
                    dismissDialog();
                    navigate(dest);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] border border-[#D4CFE5] bg-white text-xs font-bold text-[#141329] hover:border-[#6842FA] cursor-pointer"
                >
                  <span>{dialogNotice.linkText || 'Open Details'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={dismissDialog}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[12px] bg-[#141329] text-white text-xs font-bold hover:bg-[#6842FA] transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>I Understand</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (status?.maintenanceMode && status.maintenanceMessage) {
    return (
      <>
        <div className="bg-[#FFF7DA] border-b border-[#F3D999] text-[#7C3A06] text-xs font-medium px-4 py-2.5 no-print">
          <div className="max-w-[1200px] mx-auto flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{status.maintenanceMessage}</span>
          </div>
        </div>
        {renderUrgentPopup()}
      </>
    );
  }

  // Prefer scheduled global banner if present; otherwise quick status banner
  const activeBannerKey = bannerNotice
    ? `${bannerNotice.notificationId}:${bannerNotice.version ?? 1}`
    : status?.announcement?.active && status.announcement.message
      ? `status:${status.updatedAt}`
      : null;

  const showBanner =
    Boolean(activeBannerKey) &&
    !isDismissed(DISMISS_BANNER_PREFIX, activeBannerKey, dismissedBannerKey);

  const handleDismissBanner = () => {
    if (!activeBannerKey) return;
    setDismissedBannerKey(activeBannerKey);
    try {
      localStorage.setItem(DISMISS_BANNER_PREFIX + activeBannerKey, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const renderBanner = () => {
    if (!showBanner) return null;
    const title = bannerNotice ? bannerNotice.title : '';
    const message = bannerNotice ? bannerNotice.message : status!.announcement.message;
    const linkUrl = bannerNotice ? bannerNotice.linkUrl : status?.announcement.linkUrl;
    const linkText = bannerNotice ? bannerNotice.linkText : status?.announcement.linkText;
    const level = bannerNotice
      ? bannerNotice.type === 'MAINTENANCE' || bannerNotice.type === 'IMPORTANT'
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
            onClick={handleDismissBanner}
            aria-label="Dismiss announcement"
            className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {renderBanner()}
      {renderUrgentPopup()}
    </>
  );
};
