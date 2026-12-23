import { useLiveRefresh } from '../services/liveRefresh';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { fetchWithAuthRetry } from '../services/authFetch';
import { usePageTitle } from '../hooks/usePageTitle';
import type { UserNotificationItem } from '../server/admin/adminTypes';

function isSafeInternalLink(url?: string): boolean {
  return Boolean(url && url.startsWith('/') && !url.startsWith('//'));
}

export const NotificationsPage: React.FC = () => {
  usePageTitle('Notifications', 'View updates and account notices from Learnbit.');
  const { firebaseUser } = useAuth();

  const [items, setItems] = useState<UserNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (background=false) => {
    if (!firebaseUser) return;
    if (!background) setLoading(true);
    setError('');
    try {
      const { response } = await fetchWithAuthRetry('/api/notifications', { method: 'GET' }, { user: firebaseUser });
      if (!response.ok) throw new Error('Could not load notifications.');
      const data = (await response.json()) as { notifications?: UserNotificationItem[] };
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useLiveRefresh('*', () => load(true), 60);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (notificationId: string) => {
    if (!firebaseUser) return;
    setItems((prev) => prev.map((n) => (n.notificationId === notificationId ? { ...n, read: true } : n)));
    await fetchWithAuthRetry(
      '/api/notifications/read',
      { method: 'POST', body: JSON.stringify({ notificationId }) },
      { user: firebaseUser },
    ).catch(() => undefined);
  };

  const markAllRead = async () => {
    if (!firebaseUser) return;
    const ids = items.filter((n) => !n.read).map((n) => n.notificationId);
    if (ids.length === 0) return;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    await fetchWithAuthRetry(
      '/api/notifications/read',
      { method: 'POST', body: JSON.stringify({ notificationIds: ids }) },
      { user: firebaseUser },
    ).catch(() => undefined);
  };

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <div className="max-w-[820px] mx-auto py-4 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-[32px] leading-tight text-[#141329]">Notifications</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}` : 'You are all caught up.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#F1EDFF] hover:bg-[#E7E0FF] border border-[#CBC4E3] text-xs font-semibold text-[#522EE0] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" /> Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-white border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] border border-[#F5C6D6] bg-[#FDECF3] p-4 text-xs text-[#9F1239]">{error}</div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-[16px] bg-white border border-[#E4E0F0] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-[20px] border border-[#E4E0F0] p-12 text-center space-y-2">
          <Bell className="w-7 h-7 text-[#6842FA] mx-auto" />
          <h2 className="text-base font-bold text-[#141329]">No notifications yet</h2>
          <p className="text-xs text-[#5C5A76]">
            Certificate updates, support replies, and important Learnbit notices will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <article
              key={n.notificationId}
              className={`rounded-[16px] border p-5 transition-colors ${
                n.read ? 'bg-white border-[#E4E0F0]' : 'bg-[#F1EDFF]/50 border-[#CBC4E3]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!n.read && <span className="w-2 h-2 rounded-full bg-[#6842FA]" aria-hidden="true" />}
                    <h2 className="text-sm font-bold text-[#141329]">{n.title}</h2>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white border border-[#E4E0F0] text-[#5C5A76]">
                      {n.type}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#363450] leading-relaxed">{n.message}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="text-[11px] font-mono text-[#5C5A76]">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </span>
                    {isSafeInternalLink(n.linkUrl) && (
                      <Link
                        to={n.linkUrl!}
                        onClick={() => !n.read && void markRead(n.notificationId)}
                        className="text-xs font-semibold text-[#522EE0] hover:underline"
                      >
                        {n.linkText || 'View details'} →
                      </Link>
                    )}
                  </div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markRead(n.notificationId)}
                    className="text-xs font-semibold text-[#522EE0] hover:underline cursor-pointer shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
