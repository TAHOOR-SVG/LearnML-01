import { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  Archive,
  CheckCircle2,
  Megaphone,
  Pin,
  Plus,
  RefreshCw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  archiveAdminAnnouncement,
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  fetchAdminAnnouncements,
  updateAdminAnnouncement,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { ActionDrawer, StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { PlatformNotification } from '../../server/admin/adminTypes';

type FilterKind = 'all' | 'dialog' | 'banner';

export function AdminAnnouncementsPage() {
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('notifications.publish');

  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [filterKind, setFilterKind] = useState<FilterKind>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'IMPORTANT' as PlatformNotification['type'],
    displayMode: 'dialog' as 'banner' | 'dialog',
    status: 'published' as 'draft' | 'published',
    pinned: true,
    linkUrl: '',
    linkText: '',
    publishAt: '',
    expiresAt: '',
  });

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminAnnouncements();
      setItems((res.notifications || []).filter((n) => n.displayMode === 'banner' || n.displayMode === 'dialog'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh('platform', load, 30);

  const openComposer = (mode: 'dialog' | 'banner') => {
    setForm({
      title: '',
      message: '',
      type: mode === 'dialog' ? 'IMPORTANT' : 'UPDATE',
      displayMode: mode,
      status: 'published',
      pinned: mode === 'dialog',
      linkUrl: '',
      linkText: '',
      publishAt: '',
      expiresAt: '',
    });
    setDrawerOpen(true);
  };

  const handleCreate = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      showToast('error', 'Title and message are required.');
      return;
    }
    setBusy(true);
    try {
      await createAdminAnnouncement({
        targetAudience: 'ALL',
        type: form.type,
        category: form.type === 'MAINTENANCE' ? 'maintenance' : 'announcement',
        title: form.title.trim(),
        message: form.message.trim(),
        displayMode: form.displayMode,
        status: form.status,
        pinned: form.pinned,
        linkUrl: form.linkUrl.trim() || undefined,
        linkText: form.linkText.trim() || undefined,
        publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : undefined,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
      });
      setDrawerOpen(false);
      showToast(
        'success',
        form.displayMode === 'dialog'
          ? 'Urgent popup / disclaimer published live to all learners.'
          : 'Top banner announcement saved.',
      );
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to create announcement.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePin = async (item: PlatformNotification) => {
    setBusy(true);
    try {
      await updateAdminAnnouncement(item.notificationId, { pinned: !item.pinned });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update pin.');
    } finally {
      setBusy(false);
    }
  };

  const handleRebroadcast = async (item: PlatformNotification) => {
    setBusy(true);
    try {
      await updateAdminAnnouncement(item.notificationId, { status: 'published', pinned: true });
      showToast('success', 'Urgent popup re-broadcasted — learners will see it immediately.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to re-broadcast popup.');
    } finally {
      setBusy(false);
    }
  };

  const handleArchive = async (id: string) => {
    setBusy(true);
    try {
      await archiveAdminAnnouncement(id);
      showToast('success', 'Announcement archived.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to archive.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteAdminAnnouncement(id);
      showToast('success', 'Announcement deleted.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete.');
    } finally {
      setBusy(false);
    }
  };

  const dialogCount = items.filter((i) => i.displayMode === 'dialog').length;
  const bannerCount = items.filter((i) => i.displayMode === 'banner').length;
  const filtered = items.filter((item) =>
    filterKind === 'all' ? true : item.displayMode === filterKind,
  );

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Announcements & Urgent Popups"
        description="Publish real-time top banners or urgent popup / disclaimer modals shown immediately when students open the app."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => openComposer('banner')}
                  className={ADMIN_BTN_SECONDARY}
                >
                  <Plus className="w-3.5 h-3.5" /> New Banner
                </button>
                <button
                  type="button"
                  onClick={() => openComposer('dialog')}
                  className={ADMIN_BTN_ACCENT}
                >
                  <AlertOctagon className="w-3.5 h-3.5" /> New Urgent Popup / Disclaimer
                </button>
              </>
            )}
          </>
        }
      />

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: `All (${items.length})` },
            { id: 'dialog', label: `Urgent Popups & Disclaimers (${dialogCount})` },
            { id: 'banner', label: `Top Banners (${bannerCount})` },
          ] as Array<{ id: FilterKind; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterKind(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
              filterKind === tab.id
                ? 'bg-[#141329] text-white'
                : 'bg-white border border-[#E6E4EE] text-[#64617A] hover:text-[#141329]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        {loading ? (
          <div className="p-8 text-center text-[13px] text-[#7D7A94]">Loading announcements…</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Megaphone className="w-6 h-6 text-[#8A87A0] mx-auto" />
            <p className="text-[13px] text-[#7D7A94]">
              No announcements or urgent popups configured in this view yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFEDF5]">
            {filtered.map((item) => {
              const isDialog = item.displayMode === 'dialog';
              return (
                <div
                  key={item.notificationId}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF9FC] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={item.status || 'published'} />
                      <StatusBadge
                        label={isDialog ? 'Urgent Popup / Disclaimer' : 'Top Banner'}
                        tone={isDialog ? 'rose' : 'violet'}
                      />
                      <StatusBadge label={item.type} tone={item.type === 'IMPORTANT' ? 'amber' : 'neutral'} />
                      {item.pinned && <StatusBadge label="pinned" tone="amber" />}
                      {typeof item.version === 'number' && item.version > 1 && (
                        <span className="text-[11px] font-mono text-[#7D7A94]">v{item.version}</span>
                      )}
                    </div>
                    <div className="text-[15px] font-semibold text-[#141329]">{item.title}</div>
                    <p className="text-[13px] text-[#4B4863] max-w-2xl leading-relaxed whitespace-pre-line">
                      {item.message}
                    </p>
                    {(item.publishAt || item.expiresAt || item.linkUrl) && (
                      <div className="text-[12px] text-[#7D7A94] flex flex-wrap gap-3 tabular-nums">
                        {item.publishAt && <span>Starts {new Date(item.publishAt).toLocaleString('en-IN')}</span>}
                        {item.expiresAt && <span>Expires {new Date(item.expiresAt).toLocaleString('en-IN')}</span>}
                        {item.linkUrl && (
                          <span className="font-mono">
                            {item.linkUrl}
                            {item.linkText ? ` (${item.linkText})` : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isDialog && item.status !== 'archived' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRebroadcast(item)}
                          className={ADMIN_BTN_PRIMARY}
                          title="Increments version so learners see this urgent popup again immediately"
                        >
                          <RotateCw className="w-3.5 h-3.5" /> Re-show Popup
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleTogglePin(item)}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <Pin className="w-3.5 h-3.5" /> {item.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      {item.status !== 'archived' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleArchive(item.notificationId)}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          <Archive className="w-3.5 h-3.5" /> Archive
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(item.notificationId)}
                        className="p-2 rounded-lg text-[#7D7A94] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ActionDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={form.displayMode === 'dialog' ? 'New Urgent Popup / Disclaimer' : 'New Top Banner Announcement'}
        subtitle={
          form.displayMode === 'dialog'
            ? 'Appears immediately as a centered modal popup when students open Learnbit.'
            : 'Displays as a dismissible strip across the top of student screens.'
        }
        footer={
          <>
            <button type="button" onClick={() => setDrawerOpen(false)} className={ADMIN_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={() => void handleCreate()} className={ADMIN_BTN_ACCENT}>
              {busy
                ? 'Publishing…'
                : form.displayMode === 'dialog'
                  ? 'Publish Urgent Popup Now'
                  : 'Publish Banner'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, displayMode: 'dialog', type: 'IMPORTANT', pinned: true }))}
              className={`px-3 py-2.5 rounded-lg border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                form.displayMode === 'dialog'
                  ? 'border-[#5B38F5] bg-[#F5F2FF] text-[#4C2DD8]'
                  : 'border-[#E6E4EE] text-[#64617A]'
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              Urgent Popup / Disclaimer
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, displayMode: 'banner' }))}
              className={`px-3 py-2.5 rounded-lg border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                form.displayMode === 'banner'
                  ? 'border-[#5B38F5] bg-[#F5F2FF] text-[#4C2DD8]'
                  : 'border-[#E6E4EE] text-[#64617A]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              Top Strip Banner
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Severity / Category</span>
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PlatformNotification['type'] }))}
                className={`${ADMIN_SELECT} w-full`}
              >
                <option value="IMPORTANT">Important / Disclaimer</option>
                <option value="MAINTENANCE">Maintenance / Exam Alert</option>
                <option value="UPDATE">Feature / Course Update</option>
                <option value="INFO">General Info</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'draft' | 'published' }))}
                className={`${ADMIN_SELECT} w-full`}
              >
                <option value="published">Published (Live Now)</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Title</span>
            <input
              type="text"
              placeholder={
                form.displayMode === 'dialog'
                  ? 'e.g. Important Certification Disclaimer'
                  : 'e.g. Final Exam Window Open'
              }
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Message / Disclaimer Text</span>
            <textarea
              rows={4}
              placeholder="Write the full urgent notice or disclaimer message students should acknowledge…"
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Action path (optional)</span>
              <input
                type="text"
                placeholder="/certificates"
                value={form.linkUrl}
                onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
                className={ADMIN_INPUT}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Button label (optional)</span>
              <input
                type="text"
                placeholder="Open Certification"
                value={form.linkText}
                onChange={(e) => setForm((f) => ({ ...f, linkText: e.target.value }))}
                className={ADMIN_INPUT}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Publish at (optional)</span>
              <input
                type="datetime-local"
                value={form.publishAt}
                onChange={(e) => setForm((f) => ({ ...f, publishAt: e.target.value }))}
                className={ADMIN_INPUT}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Expires at (optional)</span>
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                className={ADMIN_INPUT}
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] text-[#3B3854] cursor-pointer">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))}
              className="accent-[#5B38F5]"
            />
            Pin above other announcements (priority display)
          </label>

          {/* Live Student Preview inside Drawer */}
          {form.displayMode === 'dialog' && (
            <div className="rounded-xl border border-[#E6E4EE] bg-[#FCFAF6] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FFF5F5] border-b border-[#FECACA] text-[#991B1B] text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
                <AlertOctagon className="w-3.5 h-3.5" />
                Live Popup Preview
              </div>
              <div className="p-4 space-y-2">
                <div className="text-[15px] font-semibold text-[#141329]">
                  {form.title.trim() || 'Urgent Notice Title'}
                </div>
                <p className="text-[12px] text-[#45425C] leading-relaxed whitespace-pre-line">
                  {form.message.trim() || 'Your urgent announcement or disclaimer text will appear here.'}
                </p>
                <div className="pt-1 flex justify-end gap-2">
                  {form.linkUrl.trim().startsWith('/') && (
                    <span className="px-3 py-1 rounded-lg border border-[#D4CFE5] bg-white text-[11px] font-semibold text-[#141329]">
                      {form.linkText.trim() || 'Open Details'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#141329] text-white text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" /> I Understand
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </ActionDrawer>
    </div>
  );
}
