import { useCallback, useEffect, useState } from 'react';
import { Bell, RefreshCw, Send, Trash2 } from 'lucide-react';
import {
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  fetchAdminAnnouncements,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { StatusBadge } from '../components/AdminActionPrimitives';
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
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Notifications</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Compose targeted learner inbox notifications with live preview. Links are validated server-side as internal paths.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {canSend && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#141329]">Send Inbox Notification</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#363450]">Audience</span>
                <select
                  value={form.targetAudience}
                  onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value as typeof f.targetAudience }))}
                  className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-xs text-[#141329]"
                >
                  <option value="ALL">All Learners</option>
                  <option value="ACTIVE">Active Learners</option>
                  <option value="CERTIFIED">Certified Learners</option>
                  <option value="USER">Specific User UID</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#363450]">Type</span>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PlatformNotification['type'] }))}
                  className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-xs text-[#141329]"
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
                <span className="text-xs font-semibold text-[#363450]">Target Firebase UID</span>
                <input
                  type="text"
                  value={form.targetUid}
                  onChange={(e) => setForm((f) => ({ ...f, targetUid: e.target.value }))}
                  className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-xs font-mono text-[#141329]"
                />
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">Title</span>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., New Python Lab Added"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#363450]">Internal Link URL (optional)</span>
                <input
                  type="text"
                  value={form.linkUrl}
                  onChange={(e) => setForm((f) => ({ ...f, linkUrl: e.target.value }))}
                  placeholder="/learn"
                  className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-xs text-[#141329]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#363450]">Link Text (optional)</span>
                <input
                  type="text"
                  value={form.linkText}
                  onChange={(e) => setForm((f) => ({ ...f, linkText: e.target.value }))}
                  placeholder="Explore now"
                  className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-xs text-[#141329]"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSend()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> {busy ? 'Sending…' : 'Send Notification'}
            </button>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-5 bg-[#FCFAF6] border border-[#E4E0F0] rounded-2xl p-6 space-y-3 self-start">
            <div className="text-xs font-mono uppercase text-[#5C5A76]">Learner Inbox Preview</div>
            <div className="bg-white border border-[#CBC4E3] rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#6842FA]" />
                <StatusBadge label={form.type} tone="violet" />
                <span className="text-[10px] font-mono text-[#5C5A76] ml-auto">{form.targetAudience}</span>
              </div>
              <div className="text-sm font-bold text-[#141329]">{form.title || 'Notification Title'}</div>
              <p className="text-xs text-[#363450] leading-relaxed">{form.message || 'Your message preview will appear here.'}</p>
              {form.linkUrl && (
                <span className="inline-block text-xs font-semibold text-[#522EE0]">
                  {form.linkText || 'Open link'} →
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sent History */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E0F0] bg-[#FCFAF6] text-xs font-bold text-[#141329]">
          Sent Inbox Notifications ({items.length})
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#5C5A76]">Loading…</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5C5A76]">No inbox notifications sent yet.</div>
        ) : (
          <div className="divide-y divide-[#E4E0F0]">
            {items.map((n) => (
              <div key={n.notificationId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={n.type} tone="violet" />
                    <StatusBadge label={n.targetAudience} tone="neutral" />
                    {n.targetUid && <span className="text-[10px] font-mono text-[#5C5A76]">{n.targetUid}</span>}
                  </div>
                  <div className="text-sm font-semibold text-[#141329]">{n.title}</div>
                  <p className="text-xs text-[#5C5A76] line-clamp-2">{n.message}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] font-mono text-[#5C5A76]">
                    {new Date(n.createdAt).toLocaleDateString('en-IN')}
                  </span>
                  {canSend && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(n.notificationId)}
                      className="p-1.5 rounded-lg text-[#5C5A76] hover:bg-[#FDECF3] hover:text-[#B91C1C] cursor-pointer"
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
