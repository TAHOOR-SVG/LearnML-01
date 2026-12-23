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
import { ActionDrawer, StatusBadge } from '../components/AdminActionPrimitives';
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
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-xs font-semibold ${
            toast.kind === 'success'
              ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
              : 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Announcements</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Schedule dismissible global banners or notices across the Learnbit student platform.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Announcement
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#5C5A76]">Loading announcements…</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Megaphone className="w-7 h-7 text-[#6842FA] mx-auto" />
            <p className="text-sm text-[#5C5A76]">No global banner or dialog announcements configured yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E0F0]">
            {items.map((item) => (
              <div key={item.notificationId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={item.status || 'published'} />
                    <StatusBadge label={item.displayMode || 'banner'} tone="violet" />
                    <StatusBadge label={item.type} tone="neutral" />
                    {item.pinned && <StatusBadge label="pinned" tone="amber" />}
                  </div>
                  <div className="text-base font-bold text-[#141329]">{item.title}</div>
                  <p className="text-xs text-[#363450] max-w-2xl">{item.message}</p>
                  <div className="text-[11px] font-mono text-[#5C5A76] flex flex-wrap gap-3">
                    {item.publishAt && <span>Starts: {new Date(item.publishAt).toLocaleString('en-IN')}</span>}
                    {item.expiresAt && <span>Expires: {new Date(item.expiresAt).toLocaleString('en-IN')}</span>}
                    {item.linkUrl && <span>Link: {item.linkUrl}</span>}
                  </div>
                </div>
                {canManage && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleTogglePin(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E0F0] hover:bg-[#FFF7DA] text-xs font-semibold text-[#363450] cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5" /> {item.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    {item.status !== 'archived' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleArchive(item.notificationId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E0F0] hover:bg-[#F5F2FB] text-xs font-semibold text-[#363450] cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(item.notificationId)}
                      className="p-1.5 rounded-lg text-[#5C5A76] hover:bg-[#FDECF3] hover:text-[#B91C1C] cursor-pointer"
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
        title="New Global Announcement"
        subtitle="Displays as a dismissible banner on student-facing screens during the scheduled window."
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreate()}
              className="px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Create Announcement'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">Display Mode</span>
              <select
                value={form.displayMode}
                onChange={(e) => setForm((f) => ({ ...f, displayMode: e.target.value as 'banner' | 'dialog' }))}
                className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-xs text-[#141329]"
              >
                <option value="banner">Global Banner</option>
                <option value="dialog">Dialog Notice</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'draft' | 'published' }))}
                className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-xs text-[#141329]"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Title</span>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Message</span>
            <textarea
              rows={3}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">Publish At (optional)</span>
              <input
                type="datetime-local"
                value={form.publishAt}
                onChange={(e) => setForm((f) => ({ ...f, publishAt: e.target.value }))}
                className="w-full rounded-xl border border-[#CBC4E3] px-2.5 py-2 text-xs text-[#141329]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">Expires At (optional)</span>
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                className="w-full rounded-xl border border-[#CBC4E3] px-2.5 py-2 text-xs text-[#141329]"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Internal Link Path (optional)</span>
            <input
              type="text"
              placeholder="/certificates"
              value={form.linkUrl}
              onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-xs text-[#141329]"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#363450] cursor-pointer">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))}
            />
            Pin this announcement above others
          </label>
        </div>
      </ActionDrawer>
    </div>
  );
}
