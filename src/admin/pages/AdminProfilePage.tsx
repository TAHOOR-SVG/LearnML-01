import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  KeyRound,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  UserCircle2,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import type { MetricsTimeRange } from '../../server/admin/adminTypes';

export function AdminProfilePage() {
  const { adminUser, preferences, updatePreferences, signOutAdmin } = useAdminAuth();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(Boolean(preferences.sidebarCollapsed));
  const [compactTables, setCompactTables] = useState(Boolean(preferences.compactTables));
  const [defaultDateRange, setDefaultDateRange] = useState<MetricsTimeRange>(preferences.defaultDateRange);
  const [defaultPageSize, setDefaultPageSize] = useState<10 | 25 | 50 | 100>(preferences.defaultPageSize);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSavePreferences = async () => {
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      await updatePreferences({
        sidebarCollapsed,
        compactTables,
        defaultDateRange,
        defaultPageSize,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
          Admin Profile & Preferences
        </h1>
        <p className="text-sm text-[#5C5A76] mt-1">
          Inspect your read-only authorization claims and configure isolated interface preferences.
        </p>
      </div>

      {/* Identity & Role (Read-only) */}
      <section className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#F1EDFF] border border-[#CBC4E3] flex items-center justify-center shrink-0">
              <UserCircle2 className="w-6 h-6 text-[#522EE0]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#141329]">{adminUser?.displayName || 'Administrator'}</h2>
              <p className="text-xs text-[#5C5A76]">{adminUser?.email || 'Email not provided'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#FDECF3] hover:bg-[#FAD6E5] border border-[#F5C6D6] text-xs font-semibold text-[#B91C1C] cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E4E0F0] text-xs">
          <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
            <span className="text-[#5C5A76]">Admin UID</span>
            <div className="font-mono font-semibold text-[#141329] mt-1 break-all">{adminUser?.uid}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
            <span className="text-[#5C5A76]">Assigned Role</span>
            <div className="font-mono font-semibold text-[#522EE0] mt-1">{adminUser?.role}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
            <span className="text-[#5C5A76]">Backend Persistence</span>
            <div className="font-mono font-semibold text-[#141329] mt-1">{adminUser?.storagePersistenceMode}</div>
          </div>
        </div>
      </section>

      {/* Isolated UI Preferences */}
      <section className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#522EE0]" />
          <h2 className="text-base font-bold text-[#141329]">Interface Preferences</h2>
        </div>
        <p className="text-xs text-[#5C5A76]">
          These display preferences are stored separately from role and permission records and cannot modify your access level.
        </p>

        {saveError && (
          <div role="alert" className="p-3 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">
            {saveError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="text-xs font-medium text-[#363450] space-y-1.5">
            <span>Default Dashboard Range</span>
            <select
              value={defaultDateRange}
              onChange={(e) => setDefaultDateRange(e.target.value as MetricsTimeRange)}
              className="w-full px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
          </label>
          <label className="text-xs font-medium text-[#363450] space-y-1.5">
            <span>Default Directory Page Size</span>
            <select
              value={defaultPageSize}
              onChange={(e) => setDefaultPageSize(Number(e.target.value) as 10 | 25 | 50 | 100)}
              className="w-full px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
            >
              <option value={10}>10 rows</option>
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
            </select>
          </label>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] cursor-pointer">
            <div>
              <span className="text-sm font-semibold text-[#141329] block">Collapse sidebar by default</span>
              <span className="text-xs text-[#5C5A76]">Start desktop sessions with the compact icon sidebar.</span>
            </div>
            <input
              type="checkbox"
              checked={sidebarCollapsed}
              onChange={(e) => setSidebarCollapsed(e.target.checked)}
              className="w-4 h-4 rounded border-[#CBC4E3] text-[#6842FA]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] cursor-pointer">
            <div>
              <span className="text-sm font-semibold text-[#141329] block">Compact data tables</span>
              <span className="text-xs text-[#5C5A76]">Show slightly denser row spacing on desktop tables.</span>
            </div>
            <input
              type="checkbox"
              checked={compactTables}
              onChange={(e) => setCompactTables(e.target.checked)}
              className="w-4 h-4 rounded border-[#CBC4E3] text-[#6842FA]"
            />
          </label>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSavePreferences()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : null}
            {saving ? 'Saving…' : savedNotice ? 'Preferences saved' : 'Save preferences'}
          </button>
        </div>
      </section>

      {/* Granted Permissions (Read-only) */}
      <section className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#141329] inline-flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#522EE0]" />
            Effective Permissions (Read-only)
          </h2>
          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F3FCDD] text-[#087F5B] border border-[#C9E9A8]">
            <ShieldCheck className="w-3 h-3" />
            Server enforced
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(adminUser?.permissions || []).map((perm) => (
            <span
              key={perm}
              className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-[#F5F2FB] border border-[#E4E0F0] text-[#363450]"
            >
              {perm}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
