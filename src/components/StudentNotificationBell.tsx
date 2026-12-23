import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { fetchWithAuthRetry } from '../services/authFetch';

interface NoticeItem {
  notificationId: string;
  read: boolean;
}

export const StudentNotificationBell: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [unread, setUnread] = useState(0);

  const loadUnread = useCallback(async () => {
    if (!firebaseUser) {
      setUnread(0);
      return;
    }
    try {
      const { response } = await fetchWithAuthRetry('/api/notifications', { method: 'GET' }, { user: firebaseUser });
      if (!response.ok) return;
      const data = (await response.json()) as { notifications?: NoticeItem[] };
      const list = Array.isArray(data.notifications) ? data.notifications : [];
      setUnread(list.filter((n) => !n.read).length);
    } catch {
      // Quietly fail in header bell so navigation stays resilient
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadUnread();
    const timer = window.setInterval(() => void loadUnread(), 60_000);
    return () => window.clearInterval(timer);
  }, [loadUnread]);

  if (!firebaseUser) return null;

  return (
    <Link
      to="/notifications"
      aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
      title="Notifications"
      className="relative w-9 h-9 rounded-[10px] border border-[#E4E0F0] bg-white hover:border-[#6842FA] hover:bg-[#F1EDFF] text-[#363450] hover:text-[#6842FA] inline-flex items-center justify-center transition-colors shrink-0"
    >
      <Bell className="w-4 h-4" aria-hidden="true" />
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#6842FA] text-white text-[10px] font-mono font-bold leading-none inline-flex items-center justify-center">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
};
