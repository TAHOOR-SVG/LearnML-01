import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Info,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { fetchAdminUsers } from '../services/adminApi';
import type { AdminUsersListResponse } from '../../server/admin/adminTypes';

const PAGE_SIZE_OPTIONS: Array<10 | 25 | 50 | 100> = [10, 25, 50, 100];

export function AdminUsersPage() {
  const { preferences } = useAdminAuth();

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [certifiedOnly, setCertifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'createdAt' | 'lastActiveAt' | 'displayName'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [limit, setLimit] = useState<10 | 25 | 50 | 100>(preferences.defaultPageSize || 25);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [data, setData] = useState<AdminUsersListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Debounced search
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadUsers = useCallback(async (background=false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUsers({
        search: searchQuery,
        role,
        status,
        certifiedOnly,
        sortBy,
        sortOrder,
        page,
        limit,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users directory.');
    } finally {
      setLoading(false);
    }
  }, [certifiedOnly, limit, page, role, searchQuery, sortBy, sortOrder, status]);

  useLiveRefresh('users certificate account', () => loadUsers(true), 90);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleCopy = (value: string, key: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleSort = (field: 'createdAt' | 'lastActiveAt' | 'displayName') => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const users = data?.users || [];
  const totalPages = data?.totalPages || 1;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
            Users Directory
          </h1>
          <p className="text-sm text-[#5C5A76] mt-1">
            Accounts, learning activity and certificates matched by user ID.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Honest Discovery Banner */}
      {data?.discoveryStatus && (
        <div className="p-3.5 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-start gap-2.5 text-xs text-[#363450]">
          <Info className="w-4 h-4 text-[#522EE0] shrink-0 mt-0.5" />
          <p className="leading-relaxed">{data.discoveryStatus.message}</p>
        </div>
      )}

      {/* Search & Controls */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5C5A76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search UID, email, name, or certificate ID…"
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329] placeholder:text-[#5C5A76]/70 focus:outline-none focus:border-[#6842FA] focus:bg-white"
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((p) => !p)}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer sm:w-auto"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#522EE0]" />
            Filters
            {(role !== 'all' || status !== 'all' || certifiedOnly) && (
              <span className="w-2 h-2 rounded-full bg-[#6842FA]" />
            )}
          </button>
        </div>

        {filtersOpen && (
          <div className="pt-3 border-t border-[#E4E0F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="text-xs font-medium text-[#5C5A76] space-y-1">
              <span>Role</span>
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
              >
                <option value="all">All roles</option>
                <option value="student">Student</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="text-xs font-medium text-[#5C5A76] space-y-1">
              <span>Account Status</span>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
            <label className="text-xs font-medium text-[#5C5A76] space-y-1">
              <span>Page Size</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value) as 10 | 25 | 50 | 100);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
              >
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} per page
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#363450] cursor-pointer">
                <input
                  type="checkbox"
                  checked={certifiedOnly}
                  onChange={(e) => {
                    setCertifiedOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded border-[#CBC4E3] text-[#6842FA] focus:ring-[#6842FA]"
                />
                Certified learners only
              </label>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239]">
          {error}
        </div>
      )}

      {/* Results Area */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-[#F5F2FB] animate-pulse" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-center justify-center">
              <Users className="w-5 h-5 text-[#5C5A76]" />
            </div>
            <h2 className="text-base font-bold text-[#141329]">{data?.discoveryStatus?.firebaseAuthListAvailable ? 'No matching accounts' : 'No matching records in connected sources'}</h2>
            <p className="text-xs text-[#5C5A76] max-w-md mx-auto mt-1">
              {searchQuery || role !== 'all' || status !== 'all' || certifiedOnly
                ? 'Try adjusting your search or filter criteria.'
                : 'See the connection status above. Missing sources can hide existing accounts.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FCFAF6] border-b border-[#E4E0F0] text-[11px] font-mono uppercase tracking-wider text-[#5C5A76]">
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('displayName')}
                        className="inline-flex items-center gap-1 hover:text-[#141329] cursor-pointer"
                      >
                        Learner
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4">UID</th>
                    <th className="py-3 px-4">Role / Status</th>
                    <th className="py-3 px-4">Certs</th>
                    <th className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('lastActiveAt')}
                        className="inline-flex items-center gap-1 hover:text-[#141329] cursor-pointer"
                      >
                        Last Active
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0F0] text-sm">
                  {users.map((u) => (
                    <tr key={u.uid} className={`hover:bg-[#FCFAF6] transition-colors ${preferences.compactTables ? 'text-xs' : ''}`}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#141329]">{u.displayName || 'Learner'}</div>
                        <div className="text-xs text-[#5C5A76] truncate max-w-[220px]">
                          {u.email || 'Email not synced'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleCopy(u.uid, `uid-${u.uid}`)}
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-[#363450] hover:text-[#522EE0] cursor-pointer"
                          title="Copy UID"
                        >
                          <span className="truncate max-w-[120px]">{u.uid}</span>
                          {copiedId === `uid-${u.uid}` ? (
                            <Check className="w-3 h-3 text-[#087F5B]" />
                          ) : (
                            <Copy className="w-3 h-3 text-[#5C5A76]" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]">
                            {u.role}
                          </span>
                          <span
                            className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                              u.status === 'active'
                                ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                                : 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
                            }`}
                          >
                            {u.status}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {u.certificatesCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#087F5B]">
                            <Award className="w-3.5 h-3.5" />
                            {u.certificatesCount}
                          </span>
                        ) : (
                          <span className="text-xs font-mono text-[#5C5A76]">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#5C5A76]">
                        {u.lastActiveAt
                          ? new Date(u.lastActiveAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          to={`/admin/users/${encodeURIComponent(u.uid)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F2FB] hover:bg-[#F1EDFF] border border-[#E4E0F0] text-xs font-semibold text-[#522EE0] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#E4E0F0]">
              {users.map((u) => (
                <div key={u.uid} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#141329] truncate">
                        {u.displayName || 'Learner'}
                      </div>
                      <div className="text-xs text-[#5C5A76] truncate">
                        {u.email || u.uid}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border shrink-0 ${
                        u.status === 'active'
                          ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                          : 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
                      }`}
                    >
                      {u.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C5A76]">
                    <span className="font-mono">{u.role} · {u.certificatesCount} cert(s)</span>
                    <Link
                      to={`/admin/users/${encodeURIComponent(u.uid)}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F1EDFF] border border-[#CBC4E3] text-xs font-semibold text-[#522EE0]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-[#E4E0F0] bg-[#FCFAF6] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C5A76]">
          <span className="font-mono">
            {data ? `${data.total} record(s) · Page ${data.page} of ${totalPages}` : '—'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E0F0] text-[#363450] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E0F0] text-[#363450] disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
