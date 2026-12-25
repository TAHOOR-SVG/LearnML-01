import { useCallback, useEffect, useState } from 'react';
import { Archive, Megaphone, Pin, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { PlatformNotification } from '../../server/admin/adminTypes';

export function AdminAnnouncementsPage() {
  const { hasPermission } = useAdminAuth();
  const canManage = hasPermission('notifications.publish');

  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'UPDATE' as PlatformNotification['type'],
    displayMode: 'banner' as 'banner' | 'dialog',
    status: 'published' as 'draft' | 'published',
    pinned: false,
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

  useLiveRefresh('platform', load, 90);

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
        category: 'announcement',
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
      setForm({
        title: '', message: '', type: 'UPDATE', displayMode: 'banner', status: 'published',
        pinned: false, linkUrl: '', linkText: '', publishAt: '', expiresAt: '',
      });
      showToast('success', 'Global announcement saved.');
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

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Announcements"
        description="Schedule dismissible global banners or dialog notices shown live on the student platform."
        actions={
          <>
            <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {canManage && (
              <button type="button" onClick={() => setDrawerOpen(true)} className={ADMIN_BTN_ACCENT}>
                <Plus className="w-3.5 h-3.5" /> New announcement
              </button>
            )}
          </>
        }
      />

      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        {loading ? (
          <div className="p-8 text-center text-[13px] text-[#7D7A94]">Loading announcements…</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Megaphone className="w-6 h-6 text-[#8A87A0] mx-auto" />
            <p className="text-[13px] text-[#7D7A94]">No global announcements configured yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFEDF5]">
            {items.map((item) => (
              <div key={item.notificationId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF9FC] transition-colors">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={item.status || 'published'} />
                    <StatusBadge label={item.displayMode || 'banner'} tone="violet" />
                    <StatusBadge label={item.type} tone="neutral" />
                    {item.pinned && <StatusBadge label="pinned" tone="amber" />}
                  </div>
                  <div className="text-[15px] font-semibold text-[#141329]">{item.title}</div>
                  <p className="text-[13px] text-[#4B4863] max-w-2xl leading-relaxed">{item.message}</p>
                  {(item.publishAt || item.expiresAt || item.linkUrl) && (
                    <div className="text-[12px] text-[#7D7A94] flex flex-wrap gap-3 tabular-nums">
                      {item.publishAt && <span>Starts {new Date(item.publishAt).toLocaleString('en-IN')}</span>}
                      {item.expiresAt && <span>Expires {new Date(item.expiresAt).toLocaleString('en-IN')}</span>}
                      {item.linkUrl && <span className="font-mono">{item.linkUrl}</span>}
                    </div>
                  )}
                </div>
                {canManage && (
                  <div className="flex items-center gap-2 shrink-0">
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
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ActionDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="New global announcement"
        subtitle="Displays as a dismissible banner or dialog on student-facing screens."
        footer={
          <>
            <button type="button" onClick={() => setDrawerOpen(false)} className={ADMIN_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={() => void handleCreate()} className={ADMIN_BTN_ACCENT}>
              {busy ? 'Saving…' : 'Create announcement'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Display mode</span>
              <select
                value={form.displayMode}
                onChange={(e) => setForm((f) => ({ ...f, displayMode: e.target.value as 'banner' | 'dialog' }))}
                className={`${ADMIN_SELECT} w-full`}
              >
                <option value="banner">Global banner</option>
                <option value="dialog">Dialog notice</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'draft' | 'published' }))}
                className={`${ADMIN_SELECT} w-full`}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Title</span>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Message</span>
            <textarea
              rows={3}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </label>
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
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Internal link path (optional)</span>
            <input
              type="text"
              placeholder="/certificates"
              value={form.linkUrl}
              onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="inline-flex items-center gap-2 text-[13px] text-[#3B3854] cursor-pointer">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))}
              className="accent-[#5B38F5]"
            />
            Pin this announcement above others
          </label>
        </div>
      </ActionDrawer>
    </div>
  );
}
