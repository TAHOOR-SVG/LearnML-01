import { useLiveRefresh } from '../../services/liveRefresh';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileEdit,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Search,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  UserCircle2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { BittyMascot } from '../../brand/BittyMascot';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  fetchAdminNavCounts,
  fetchAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  type AdminNavCounts,
} from '../services/adminApi';
import type { AdminInAppNotification } from '../../server/admin/adminTypes';
import { CommandPaletteModal } from './CommandPaletteModal';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  badgeKey?: keyof AdminNavCounts;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'OVERVIEW',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.read' },
      { to: '/admin/revenue', label: 'Revenue', icon: IndianRupee, permission: 'system.manage' },
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, permission: 'analytics.read' },
      { to: '/admin/activity', label: 'Activity', icon: Activity, permission: 'dashboard.read' },
    ],
  },
  {
    id: 'people',
    label: 'PEOPLE',
    items: [
      { to: '/admin/users', label: 'Users', icon: Users, permission: 'users.read' },
      { to: '/admin/recovery', label: 'Account Recovery', icon: KeyRound, permission: 'support.read', badgeKey: 'pendingRecoveryRequests' },
      { to: '/admin/team', label: 'Admin Team', icon: UserCog, permission: 'admins.read' },
    ],
  },
  {
    id: 'academics',
    label: 'ACADEMICS',
    items: [
      { to: '/admin/certificates', label: 'Certificates', icon: Award, permission: 'certificates.read' },
      { to: '/admin/corrections', label: 'Correction Requests', icon: FileEdit, permission: 'certificates.read', badgeKey: 'pendingCorrections' },
      { to: '/admin/examinations', label: 'Examinations', icon: ClipboardCheck, permission: 'examinations.read' },
      { to: '/admin/content', label: 'Learning Content', icon: BookOpen, permission: 'content.read' },
    ],
  },
  {
    id: 'communication',
    label: 'COMMUNICATION',
    items: [
      { to: '/admin/support', label: 'Support', icon: MessageSquare, permission: 'support.read', badgeKey: 'openSupportTickets' },
      { to: '/admin/notifications', label: 'Notifications', icon: Send, permission: 'notifications.read' },
      { to: '/admin/announcements', label: 'Announcements', icon: Megaphone, permission: 'notifications.read' },
    ],
  },
  {
    id: 'operations',
    label: 'OPERATIONS',
    items: [
      { to: '/admin/ai', label: 'Bitty AI', icon: Sparkles, permission: 'system.read' },
      { to: '/admin/python', label: 'Python Runtime', icon: Terminal, permission: 'system.read' },
      { to: '/admin/reports', label: 'Reports', icon: FileSpreadsheet, permission: 'analytics.read' },
    ],
  },
  {
    id: 'system',
    label: 'SYSTEM',
    items: [
      { to: '/admin/platform', label: 'Platform Controls', icon: SlidersHorizontal, permission: 'system.read' },
      { to: '/admin/security', label: 'Security', icon: ShieldAlert, permission: 'audit.read' },
      { to: '/admin/system', label: 'System Health', icon: Server, permission: 'system.read' },
      { to: '/admin/audit', label: 'Audit Logs', icon: ShieldCheck, permission: 'audit.read' },
      { to: '/admin/profile', label: 'Profile', icon: UserCircle2, permission: 'dashboard.read' },
    ],
  },
];

const ROUTE_TITLES: Array<{ match: (p: string) => boolean; label: string }> = [
  { match: (p) => p.startsWith('/admin/analytics'), label: 'Analytics' },
  { match: (p) => p.startsWith('/admin/users/'), label: 'User Workspace' },
  { match: (p) => p.startsWith('/admin/users'), label: 'Users' },
  { match: (p) => p.startsWith('/admin/recovery'), label: 'Account Recovery' },
  { match: (p) => p.startsWith('/admin/team'), label: 'Admin Team' },
  { match: (p) => p.startsWith('/admin/certificates/'), label: 'Certificate Detail' },
  { match: (p) => p.startsWith('/admin/certificates'), label: 'Certificates' },
  { match: (p) => p.startsWith('/admin/corrections'), label: 'Correction Requests' },
  { match: (p) => p.startsWith('/admin/examinations'), label: 'Examinations' },
  { match: (p) => p.startsWith('/admin/content'), label: 'Learning Content' },
  { match: (p) => p.startsWith('/admin/support'), label: 'Support' },
  { match: (p) => p.startsWith('/admin/notifications'), label: 'Notifications' },
  { match: (p) => p.startsWith('/admin/announcements'), label: 'Announcements' },
  { match: (p) => p.startsWith('/admin/ai'), label: 'Bitty AI' },
  { match: (p) => p.startsWith('/admin/python'), label: 'Python Runtime' },
  { match: (p) => p.startsWith('/admin/reports'), label: 'Reports' },
  { match: (p) => p.startsWith('/admin/revenue'), label: 'Revenue' },
  { match: (p) => p.startsWith('/admin/platform'), label: 'Platform Controls' },
  { match: (p) => p.startsWith('/admin/security'), label: 'Security' },
  { match: (p) => p.startsWith('/admin/activity'), label: 'Activity' },
  { match: (p) => p.startsWith('/admin/audit'), label: 'Audit Logs' },
  { match: (p) => p.startsWith('/admin/system'), label: 'System Health' },
  { match: (p) => p.startsWith('/admin/profile'), label: 'Profile' },
  { match: () => true, label: 'Dashboard' },
];

function formatRoleLabel(role: string): string {
  return role
    .split('_')
    .map((p) => p.charAt(0) + p.slice(1).toLowerCase())
    .join(' ');
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const {
    adminUser,
    preferences,
    hasPermission,
    signOutAdmin,
    updatePreferences,
    inactivityWarning,
    inactivityLocked,
    acknowledgeInactivity,
  } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(Boolean(preferences.sidebarCollapsed));
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminInAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [navCounts, setNavCounts] = useState<AdminNavCounts>({
    pendingCorrections: 0,
    openSupportTickets: 0,
    pendingRecoveryRequests: 0,
  });

  useEffect(() => {
    setCollapsed(Boolean(preferences.sidebarCollapsed));
  }, [preferences.sidebarCollapsed]);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const [res, counts] = await Promise.all([
        fetchAdminNotifications(),
        fetchAdminNavCounts().catch(() => ({
          pendingCorrections: 0,
          openSupportTickets: 0,
          pendingRecoveryRequests: 0,
        })),
      ]);
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
      setNavCounts(counts);
    } catch {
      // Non-blocking badge update
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useLiveRefresh('certificate support users account', loadNotifications, 90);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setNotifOpen(false);
        setMoreSheetOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => (item.to !== '/admin/revenue' || adminUser?.role === 'SUPER_ADMIN') && (!item.permission || hasPermission(item.permission))),
  })).filter((g) => g.items.length > 0);

  const currentBreadcrumb =
    ROUTE_TITLES.find((entry) => entry.match(location.pathname))?.label || 'Dashboard';

  const handleToggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    void updatePreferences({ sidebarCollapsed: next }).catch(() => undefined);
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleMarkRead = async (n: AdminInAppNotification) => {
    if (!n.read) {
      setNotifications((prev) =>
        prev.map((item) => (item.notificationId === n.notificationId ? { ...item, read: true } : item)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      await markAdminNotificationRead(n.notificationId).catch(() => undefined);
    }
    setNotifOpen(false);
    if (n.linkTo) navigate(n.linkTo);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    setUnreadCount(0);
    await markAllAdminNotificationsRead().catch(() => undefined);
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    navigate('/admin/login', { replace: true });
  };

  const displayName = adminUser?.displayName || 'Administrator';
  const roleLabel = adminUser ? formatRoleLabel(adminUser.role) : 'Admin';
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'A';

  const renderGroups = (isMobile = false) => (
    <div className="space-y-4">
      {visibleGroups.map((group) => {
        const isGroupClosed = !collapsed && !isMobile && Boolean(collapsedGroups[group.id]);
        return (
          <div key={group.id}>
            {(!collapsed || isMobile) && (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-3 mb-1.5 text-[10px] font-mono font-semibold tracking-wider text-[#5C5A76] hover:text-[#141329] cursor-pointer"
              >
                <span>{group.label}</span>
                {isMobile ? null : isGroupClosed ? (
                  <ChevronRight className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            )}
            {!isGroupClosed && (
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const badge = item.badgeKey ? navCounts[item.badgeKey] : 0;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => isMobile && setMobileDrawerOpen(false)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                          collapsed && !isMobile ? 'justify-center' : ''
                        } ${
                          isActive
                            ? 'bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]'
                            : 'text-[#363450] hover:bg-[#F5F2FB] hover:text-[#141329] border border-transparent'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!collapsed || isMobile) && (
                        <>
                          <span className="truncate flex-1">{item.label}</span>
                          {badge > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#6842FA] text-white text-[10px] font-mono font-semibold leading-none">
                              {badge > 99 ? '99+' : badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FCFAF6] text-[#141329] flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#E4E0F0] transition-[width] duration-200 shrink-0 z-30 ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
        aria-label="Admin navigation"
      >
        <div className="h-16 px-4 border-b border-[#E4E0F0] flex items-center justify-between gap-2">
          <Link
            to="/admin/dashboard"
            className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'justify-center w-full' : ''}`}
          >
            <BittyMascot expression="happy" size={28} />
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[15px] tracking-tight text-[#141329]">Learnbit</span>
                  <span className="text-[10px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]">
                    Admin
                  </span>
                </div>
                <p className="text-[11px] text-[#5C5A76] truncate">Operations Console</p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-[#5C5A76] hover:text-[#141329] hover:bg-[#F5F2FB] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 p-3 overflow-y-auto">{renderGroups(false)}</nav>

        <div className="p-3 border-t border-[#E4E0F0] space-y-1">
          {collapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center p-2.5 rounded-xl text-[#5C5A76] hover:text-[#141329] hover:bg-[#F5F2FB] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
          <Link
            to="/"
            title={collapsed ? 'Return to Learnbit' : undefined}
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-[#5C5A76] hover:text-[#141329] hover:bg-[#F5F2FB] transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Return to Learnbit</span>}
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title={collapsed ? 'Sign out' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-[#B91C1C] hover:bg-[#FDECF3] transition-colors cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate">Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-[#E4E0F0] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-xl text-[#363450] hover:bg-[#F5F2FB] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <Link to="/admin/dashboard" className="text-[#5C5A76] hover:text-[#141329] hidden sm:inline">
                Admin
              </Link>
              <span className="text-[#CBC4E3] hidden sm:inline">/</span>
              <span className="font-semibold text-[#141329] truncate">{currentBreadcrumb}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#F5F2FB] hover:bg-[#E4E0F0]/70 border border-[#E4E0F0] text-[#5C5A76] text-xs font-medium transition-colors cursor-pointer"
              aria-label="Open quick search"
            >
              <Search className="w-3.5 h-3.5 text-[#522EE0]" />
              <span className="hidden md:inline">Search…</span>
              <kbd className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E4E0F0] text-[#5C5A76]">
                ⌘K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) void loadNotifications();
                }}
                aria-label="Admin notifications"
                className="relative p-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-[#363450] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#6842FA] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 w-[min(340px,calc(100vw-2rem))] bg-white border border-[#E4E0F0] rounded-2xl shadow-lg z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E4E0F0] flex items-center justify-between gap-2 bg-[#FCFAF6]">
                      <span className="text-sm font-semibold text-[#141329]">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleMarkAllRead()}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#522EE0] hover:underline cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E0F0]">
                      {notifLoading && notifications.length === 0 ? (
                        <p className="p-5 text-xs text-[#5C5A76] text-center">Loading alerts…</p>
                      ) : notifications.length === 0 ? (
                        <p className="p-6 text-xs text-[#5C5A76] text-center">
                          You are all caught up. No active alerts right now.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.notificationId}
                            type="button"
                            onClick={() => void handleMarkRead(n)}
                            className={`w-full text-left px-4 py-3 hover:bg-[#F5F2FB] transition-colors cursor-pointer ${
                              !n.read ? 'bg-[#F1EDFF]/40' : 'bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <span className="text-xs font-semibold text-[#141329] leading-snug">{n.title}</span>
                              {!n.read && <span className="w-2 h-2 rounded-full bg-[#6842FA] shrink-0 mt-1" />}
                            </div>
                            <p className="text-xs text-[#5C5A76] leading-relaxed">{n.message}</p>
                            <span className="block mt-1 text-[10px] font-mono text-[#5C5A76]">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <Link
              to="/admin/profile"
              className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl hover:bg-[#F5F2FB] border border-[#E4E0F0] transition-colors"
              title={`${displayName} (${roleLabel})`}
            >
              <span className="w-7 h-7 rounded-lg bg-[#6842FA] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <span className="hidden xl:flex flex-col leading-tight max-w-[140px]">
                <span className="text-xs font-semibold text-[#141329] truncate">{displayName}</span>
                <span className="text-[10px] font-mono text-[#5C5A76] truncate">{roleLabel}</span>
              </span>
            </Link>
          </div>
        </header>

        {inactivityWarning && !inactivityLocked && (
          <div className="bg-[#FFF7DA] border-b border-[#F3D999] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7C3A06]">
            <span className="font-medium">Your admin session will lock soon due to inactivity.</span>
            <button
              type="button"
              onClick={acknowledgeInactivity}
              className="px-3 py-1 rounded-lg bg-white border border-[#E8C574] font-semibold text-[#141329] hover:bg-[#FCFAF6] cursor-pointer"
            >
              Keep working
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-8 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#141329]/40"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#E4E0F0] flex flex-col shadow-xl">
            <div className="h-16 px-4 border-b border-[#E4E0F0] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BittyMascot expression="happy" size={28} />
                <span className="font-bold text-base text-[#141329]">Learnbit Admin</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#5C5A76] hover:bg-[#F5F2FB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 overflow-y-auto">{renderGroups(true)}</nav>
            <div className="p-3 border-t border-[#E4E0F0] space-y-1">
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#5C5A76] hover:bg-[#F5F2FB]"
              >
                <ArrowLeft className="w-4 h-4" />
                Return to Learnbit
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#B91C1C] hover:bg-[#FDECF3] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile admin navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E4E0F0] grid grid-cols-5 safe-bottom-pad"
      >
        <NavLink
          to="/admin/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium ${
              isActive ? 'text-[#522EE0]' : 'text-[#5C5A76]'
            }`
          }
        >
          <LayoutDashboard className="w-4 h-4" />
          <span className="truncate">Dashboard</span>
        </NavLink>
        <NavLink
          to="/admin/users"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium ${
              isActive ? 'text-[#522EE0]' : 'text-[#5C5A76]'
            }`
          }
        >
          <Users className="w-4 h-4" />
          <span className="truncate">Users</span>
        </NavLink>
        <NavLink
          to="/admin/support"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium ${
              isActive ? 'text-[#522EE0]' : 'text-[#5C5A76]'
            }`
          }
        >
          <MessageSquare className="w-4 h-4" />
          <span className="truncate">Support</span>
        </NavLink>
        <NavLink
          to="/admin/certificates"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium ${
              isActive ? 'text-[#522EE0]' : 'text-[#5C5A76]'
            }`
          }
        >
          <Award className="w-4 h-4" />
          <span className="truncate">Certs</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMoreSheetOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium text-[#5C5A76] cursor-pointer"
        >
          <MoreHorizontal className="w-4 h-4" />
          <span className="truncate">More</span>
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex items-end">
          <div className="fixed inset-0 bg-[#141329]/40" onClick={() => setMoreSheetOpen(false)} aria-hidden="true" />
          <div className="relative w-full max-h-[80dvh] overflow-y-auto overscroll-contain bg-white rounded-t-2xl border-t border-[#E4E0F0] p-4 space-y-2 shadow-xl">
            <div className="flex items-center justify-between px-2 pb-2 border-b border-[#E4E0F0] mb-2">
              <span className="text-sm font-semibold text-[#141329]">Admin Operations</span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-lg text-[#5C5A76] hover:bg-[#F5F2FB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {visibleGroups.flatMap((g) => g.items).map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMoreSheetOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#141329] hover:bg-[#F5F2FB]"
                >
                  <Icon className="w-4 h-4 text-[#522EE0]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="border-t border-[#E4E0F0] pt-2 mt-2 space-y-1">
              <Link
                to="/"
                onClick={() => setMoreSheetOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#5C5A76] hover:bg-[#F5F2FB]"
              >
                <ArrowLeft className="w-4 h-4" />
                Return to Learnbit
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#B91C1C] hover:bg-[#FDECF3] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inactivity Lock Overlay */}
      {inactivityLocked && (
        <div className="fixed inset-0 z-50 bg-[#141329]/50 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="max-w-sm w-full bg-white border border-[#E4E0F0] rounded-2xl p-7 text-center shadow-xl">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-[#F1EDFF] border border-[#CBC4E3] flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#522EE0]" />
            </div>
            <h2 className="text-lg font-bold text-[#141329] mb-2">Session locked</h2>
            <p className="text-sm text-[#5C5A76] mb-6">
              For security, your admin console paused after 30 minutes of inactivity.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={acknowledgeInactivity}
                className="w-full py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold cursor-pointer"
              >
                Resume & re-verify session
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full py-2.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-[#363450] text-sm font-medium cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <CommandPaletteModal open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

