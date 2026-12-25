import { useCallback, useEffect, useState } from 'react';
import { Bell, RefreshCw, Send, Trash2 } from 'lucide-react';
import {
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  fetchAdminAnnouncements,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SUBTLE_SURFACE,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { PlatformNotification } from '../../server/admin/adminTypes';

export function AdminNotificationsPage() {
  const { hasPermission } = useAdminAuth();
  const canSend = hasPermission('notifications.create');

  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    targetAudience: 'ALL' as 'ALL' | 'CERTIFIED' | 'ACTIVE' | 'USER',
    targetUid: '',
    type: 'INFO' as PlatformNotification['type'],
    title: '',
    message: '',
    linkUrl: '',
    linkText: '',
  });

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminAnnouncements();
      setItems((res.notifications || []).filter((n) => (n.displayMode || 'inbox') === 'inbox'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh('notification platform', load, 90);

  const handleSend = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      showToast('error', 'Title and message are required.');
      return;
    }
    if (form.targetAudience === 'USER' && !form.targetUid.trim()) {
      showToast('error', 'Enter a target Firebase UID.');
      return;
    }
    setBusy(true);
    try {
      await createAdminAnnouncement({
        targetAudience: form.targetAudience,
        targetUid: form.targetAudience === 'USER' ? form.targetUid.trim() : undefined,
        type: form.type,
        category: 'announcement',
        title: form.title.trim(),
        message: form.message.trim(),
        linkUrl: form.linkUrl.trim() || undefined,
        linkText: form.linkText.trim() || undefined,
        status: 'published',
        displayMode: 'inbox',
      });
      setForm({ targetAudience: 'ALL', targetUid: '', type: 'INFO', title: '', message: '', linkUrl: '', linkText: '' });
      showToast('success', 'Notification delivered to inbox.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to send notification.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteAdminAnnouncement(id);
      showToast('success', 'Notification deleted.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete notification.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Notifications"
        description="Send real-time inbox notifications to all learners, certified learners, or an individual UID."
        actions={
          <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {canSend && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-7 ${ADMIN_SURFACE} p-6 space-y-4`}>
            <h2 className="text-[14px] font-semibold text-[#141329]">Compose notification</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#64617A]">Audience</span>
                <select
                  value={form.targetAudience}
                  onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value as typeof f.targetAudience }))}
                  className={`${ADMIN_SELECT} w-full`}
                >
                  <option value="ALL">All learners</option>
                  <option value="ACTIVE">Active learners</option>
                  <option value="CERTIFIED">Certified learners</option>
                  <option value="USER">Specific user UID</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#64617A]">Type</span>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PlatformNotification['type'] }))}
                  className={`${ADMIN_SELECT} w-full`}
                >
                  <option value="INFO">Info</option>
                  <option value="IMPORTANT">Important</option>
                  <option value="UPDATE">Update</option>
                  <option value="ACHIEVEMENT">Achievement</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>
              </label>
            </div>
            {form.targetAudience === 'USER' && (
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#64617A]">Target Firebase UID</span>
                <input
                  type="text"
                  value={form.targetUid}
                  onChange={(e) => setForm((f) => ({ ...f, targetUid: e.target.value }))}
                  className={`${ADMIN_INPUT} font-mono`}
                />
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#64617A]">Title</span>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., New Python lab added"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#64617A]">Internal link (optional)</span>
                <input
                  type="text"
                  value={form.linkUrl}
                  onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
                  placeholder="/learn"
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#64617A]">Link label (optional)</span>
                <input
                  type="text"
                  value={form.linkText}
                  onChange={(e) => setForm((f) => ({ ...f, linkText: e.target.value }))}
                  placeholder="Explore now"
                  className={ADMIN_INPUT}
                />
              </label>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSend()}
              className={ADMIN_BTN_ACCENT}
            >
              <Send className="w-3.5 h-3.5" /> {busy ? 'Sending…' : 'Send notification'}
            </button>
          </div>

          <div className={`lg:col-span-5 ${ADMIN_SUBTLE_SURFACE} p-6 space-y-3`}>
            <div className="text-[12px] font-medium text-[#64617A]">Learner preview</div>
            <div className={`${ADMIN_SURFACE} p-4 space-y-2`}>
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#5B38F5]" />
                <StatusBadge label={form.type} tone="violet" />
                <span className="text-[11px] text-[#7D7A94] ml-auto capitalize">{form.targetAudience.toLowerCase()}</span>
              </div>
              <div className="text-[14px] font-semibold text-[#141329]">{form.title || 'Notification title'}</div>
              <p className="text-[13px] text-[#4B4863] leading-relaxed">
                {form.message || 'Your message preview will appear here.'}
              </p>
              {form.linkUrl && (
                <span className="inline-block text-[13px] font-medium text-[#4C2DD8]">
                  {form.linkText || 'Open link'} →
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#EAE8F2] bg-[#FAF9FC] text-[13px] font-semibold text-[#141329]">
          Sent history ({items.length})
        </div>
        {loading ? (
          <div className="p-8 text-center text-[13px] text-[#7D7A94]">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-[13px] text-[#7D7A94]">No inbox notifications sent yet.</div>
        ) : (
          <div className="divide-y divide-[#EFEDF5]">
            {items.map((n) => (
              <div key={n.notificationId} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9FC] transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={n.type} tone="violet" />
                    <StatusBadge label={n.targetAudience} tone="neutral" />
                    {n.targetUid && <span className="text-[11px] font-mono text-[#7D7A94]">{n.targetUid}</span>}
                  </div>
                  <div className="text-[13px] font-semibold text-[#141329]">{n.title}</div>
                  <p className="text-[12px] text-[#64617A] line-clamp-2">{n.message}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[12px] text-[#7D7A94] tabular-nums">
                    {new Date(n.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  {canSend && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(n.notificationId)}
                      className="p-1.5 rounded-lg text-[#7D7A94] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
                      aria-label="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
