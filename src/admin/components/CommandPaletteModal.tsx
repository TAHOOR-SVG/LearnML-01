import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileEdit,
  FileSpreadsheet,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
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
import { useAdminAuth } from '../context/AdminAuthContext';
import { searchAdminResources, type AdminSearchResponse } from '../services/adminApi';

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  category: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function CommandPaletteModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { hasPermission, adminUser } = useAdminAuth();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [remote, setRemote] = useState<AdminSearchResponse>({ users: [], certificates: [] });
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setRemote({ users: [], certificates: [] });
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemote({ users: [], certificates: [] });
      setSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchAdminResources(trimmed);
        setRemote(res);
      } catch {
        setRemote({ users: [], certificates: [] });
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => window.clearTimeout(timer);
  }, [open, query]);

  const staticItems = useMemo<PaletteItem[]>(() => {
    const nav: PaletteItem[] = [
      { id: 'nav-dash', label: 'Dashboard', subtitle: 'Overview & KPI telemetry', category: 'Overview', to: '/admin/dashboard', icon: LayoutDashboard },
      { id: 'nav-activity', label: 'Activity', subtitle: 'Platform activity feed', category: 'Overview', to: '/admin/activity', icon: Activity },
    ];
    if (adminUser?.role === 'SUPER_ADMIN' && hasPermission('system.manage')) {
      nav.push({ id: 'nav-revenue', label: 'Revenue & Razorpay', subtitle: 'Payments, launch quota & coupons', category: 'Overview', to: '/admin/revenue', icon: IndianRupee });
    }
    if (hasPermission('analytics.read')) {
      nav.push({ id: 'nav-analytics', label: 'Analytics', subtitle: 'IST cohort & platform analytics', category: 'Overview', to: '/admin/analytics', icon: BarChart3 });
    }
    if (hasPermission('users.read')) {
      nav.push({ id: 'nav-users', label: 'Users', subtitle: 'Learner directory & workspace', category: 'People', to: '/admin/users', icon: Users });
    }
    if (hasPermission('support.read')) {
      nav.push({ id: 'nav-recovery', label: 'Account Recovery', subtitle: 'Recovery requests & reset help', category: 'People', to: '/admin/recovery', icon: KeyRound });
    }
    if (hasPermission('admins.read')) {
      nav.push({ id: 'nav-team', label: 'Admin Team', subtitle: 'Roles & access management', category: 'People', to: '/admin/team', icon: UserCog });
    }
    if (hasPermission('certificates.read')) {
      nav.push({ id: 'nav-certs', label: 'Certificates', subtitle: 'Issued credentials & PDFs', category: 'Academics', to: '/admin/certificates', icon: Award });
      nav.push({ id: 'nav-corrections', label: 'Correction Requests', subtitle: 'Name correction queue', category: 'Academics', to: '/admin/corrections', icon: FileEdit });
    }
    if (hasPermission('examinations.read')) {
      nav.push({ id: 'nav-exams', label: 'Examinations', subtitle: 'Attempts & cooldown resets', category: 'Academics', to: '/admin/examinations', icon: ClipboardCheck });
    }
    if (hasPermission('content.read')) {
      nav.push({ id: 'nav-content', label: 'Learning Content', subtitle: 'Lesson metadata overrides', category: 'Academics', to: '/admin/content', icon: BookOpen });
    }
    if (hasPermission('support.read')) {
      nav.push({ id: 'nav-support', label: 'Support', subtitle: 'Student tickets & replies', category: 'Communication', to: '/admin/support', icon: MessageSquare });
    }
    if (hasPermission('notifications.read')) {
      nav.push({ id: 'nav-notifs', label: 'Notifications', subtitle: 'Targeted learner alerts', category: 'Communication', to: '/admin/notifications', icon: Send });
      nav.push({ id: 'nav-announcements', label: 'Announcements', subtitle: 'Global banners & notices', category: 'Communication', to: '/admin/announcements', icon: Megaphone });
    }
    if (hasPermission('system.read')) {
      nav.push({ id: 'nav-ai', label: 'Bitty AI', subtitle: 'Config readiness, latency & limits', category: 'Operations', to: '/admin/ai', icon: Sparkles });
      nav.push({ id: 'nav-python', label: 'Python Runtime', subtitle: 'Pyodide init & error classification', category: 'Operations', to: '/admin/python', icon: Terminal });
    }
    if (hasPermission('analytics.read')) {
      nav.push({ id: 'nav-reports', label: 'Reports', subtitle: '13 exportable operational reports', category: 'Operations', to: '/admin/reports', icon: FileSpreadsheet });
    }
    if (hasPermission('system.read')) {
      nav.push({ id: 'nav-platform', label: 'Platform Controls', subtitle: 'Feature flags & maintenance', category: 'System', to: '/admin/platform', icon: SlidersHorizontal });
      nav.push({ id: 'nav-system', label: 'System Health', subtitle: 'Service readiness checks', category: 'System', to: '/admin/system', icon: Server });
    }
    if (hasPermission('audit.read')) {
      nav.push({ id: 'nav-security', label: 'Security', subtitle: 'Threshold alerts & denial stream', category: 'System', to: '/admin/security', icon: ShieldAlert });
      nav.push({ id: 'nav-audit', label: 'Audit Logs', subtitle: 'Immutable security events', category: 'System', to: '/admin/audit', icon: ShieldCheck });
    }
    nav.push({ id: 'nav-profile', label: 'Profile', subtitle: 'Role permissions & preferences', category: 'System', to: '/admin/profile', icon: UserCircle2 });
    return nav;
  }, [adminUser?.role, hasPermission]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.toLowerCase().trim();
    const matchedNav = staticItems.filter(
      (i) => !q || i.label.toLowerCase().includes(q) || (i.subtitle && i.subtitle.toLowerCase().includes(q)),
    );
    const userItems: PaletteItem[] = remote.users.map((u) => ({
      id: `user-${u.uid}`,
      label: u.displayName || 'Learner',
      subtitle: `${u.email || u.uid} · ${u.role}`,
      category: 'Users',
      to: `/admin/users/${encodeURIComponent(u.uid)}`,
      icon: Users,
    }));
    const certItems: PaletteItem[] = remote.certificates.map((c) => ({
      id: `cert-${c.certificateId}`,
      label: c.certificateId,
      subtitle: `${c.recipientName} · ${c.status}`,
      category: 'Certificates',
      to: `/admin/certificates/${encodeURIComponent(c.certificateId)}`,
      icon: Award,
    }));
    return [...matchedNav, ...userItems, ...certItems];
  }, [query, remote, staticItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  if (!open) return null;

  const handleSelect = (item: PaletteItem) => {
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      handleSelect(items[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141329]/40 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation and search"
    >
      <div
        className="w-full max-w-xl bg-white border border-[#E4E0F0] rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E4E0F0]">
          <Search className="w-4 h-4 text-[#522EE0] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to page, or search UID, email, name, cert ID…"
            className="flex-1 bg-transparent text-sm text-[#141329] placeholder:text-[#5C5A76] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-lg text-[#5C5A76] hover:bg-[#F5F2FB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {searching && (
            <p className="px-3 py-2 text-xs text-[#5C5A76] font-mono">Searching records…</p>
          )}
          {!searching && items.length === 0 ? (
            <p className="px-3 py-8 text-sm text-[#5C5A76] text-center">
              No matching pages, users, or certificates found.
            </p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isActive ? 'bg-[#F1EDFF] text-[#522EE0]' : 'text-[#141329] hover:bg-[#F5F2FB]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 text-[#522EE0]" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{item.label}</div>
                    {item.subtitle && (
                      <div className="text-xs text-[#5C5A76] truncate">{item.subtitle}</div>
                    )}
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#5C5A76] px-1.5 py-0.5 rounded bg-[#F5F2FB] border border-[#E4E0F0]">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#E4E0F0] bg-[#FCFAF6] flex items-center justify-between text-[11px] font-mono text-[#5C5A76]">
          <span>↑↓ Navigate · ↵ Select · Esc Close</span>
          <span>Permission-aware search</span>
        </div>
      </div>
    </div>
  );
}
