import { useLiveRefresh, useLiveRefreshConnectivity } from '../../services/liveRefresh';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpDown,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Eye,
  Lock,
  RefreshCw,
  Search,
  ServerCrash,
  SlidersHorizontal,
  Users,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AdminApiError, fetchAdminUsers } from '../services/adminApi';
import type { AdminUsersListResponse } from '../../server/admin/adminTypes';

const PAGE_SIZE_OPTIONS: Array<10 | 25 | 50 | 100> = [10, 25, 50, 100];

function connectionBadge(
  status: 'connected' | 'not_configured' | 'permission_denied' | 'unavailable' | undefined,
): { label: string; cls: string } {
  switch (status) {
    case 'connected':
      return { label: 'Connected', cls: 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]' };
    case 'permission_denied':
      return { label: 'Permission Denied', cls: 'bg-[#FDECF3] text-[#9F1239] border-[#F5C6D6]' };
    case 'not_configured':
      return { label: 'Not Configured', cls: 'bg-[#FFF1E6] text-[#B45309] border-[#F4CFAF]' };
    case 'unavailable':
      return { label: 'Unavailable', cls: 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]' };
    default:
      return { label: 'Unknown', cls: 'bg-[#F5F2FB] text-[#5C5A76] border-[#E4E0F0]' };
  }
}

function formatIstTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export function AdminUsersPage() {
  const { preferences } = useAdminAuth();
  const liveConnectivity = useLiveRefreshConnectivity();

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [certifiedOnly, setCertifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'createdAt' | 'lastActiveAt' | 'displayName'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [limit, setLimit] = useState<10 | 25 | 50 | 100>(preferences.defaultPageSize || 25);
  const [page, setPage] = useState(1);
  const [authStartPageToken, setAuthStartPageToken] = useState<string | undefined>(undefined);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [data, setData] = useState<AdminUsersListResponse | null>(null);
  const dataRef = useRef<AdminUsersListResponse | null>(null);
  dataRef.current = data;

  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    code?: string;
    httpStatus?: number;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Debounced search
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1);
      setAuthStartPageToken(undefined);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadUsers = useCallback(
    async (background = false, overrideAuthToken?: string) => {
      const hasExistingRows = Boolean(dataRef.current);
      if (background || hasExistingRows) {
        setRefreshing(true);
      } else {
        setInitialLoading(true);
      }
      setErrorState(null);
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
          authStartPageToken: overrideAuthToken !== undefined ? overrideAuthToken : authStartPageToken,
        });
        setData(res);
      } catch (err) {
        if (err instanceof AdminApiError) {
          setErrorState({ message: err.message, code: err.code, httpStatus: err.status });
        } else {
          setErrorState({
            message: err instanceof Error ? err.message : 'Unable to load users directory.',
          });
        }
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [authStartPageToken, certifiedOnly, limit, page, role, searchQuery, sortBy, sortOrder, status],
  );

  useLiveRefresh('users certificate account', () => loadUsers(true), 90);

  useEffect(() => {
    void loadUsers(false);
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
  const ds = data?.discoveryStatus;
  const hasFilters = Boolean(searchQuery || role !== 'all' || status !== 'all' || certifiedOnly);

  const authBadge = connectionBadge(ds?.authConnectionStatus);
  const firestoreBadge = connectionBadge(ds?.firestoreConnectionStatus);
  const blobsBadge = connectionBadge(ds?.blobsConnectionStatus);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
            Users Directory
          </h1>
          <p className="text-sm text-[#5C5A76] mt-1">
            Authoritative multi-source accounts, learning activity, and certificates merged by UID.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono ${
              liveConnectivity === 'connected'
                ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                : liveConnectivity === 'polling_fallback'
                  ? 'bg-[#FFF7DA] text-[#B45309] border-[#F3D999]'
                  : 'bg-[#F5F2FB] text-[#5C5A76] border-[#E4E0F0]'
            }`}
          >
            {liveConnectivity === 'offline' ? (
              <WifiOff className="w-3 h-3" />
            ) : (
              <Wifi className="w-3 h-3" />
            )}
            {liveConnectivity === 'connected'
              ? 'Live Sync'
              : liveConnectivity === 'polling_fallback'
                ? 'Polling Fallback'
                : 'Offline'}
          </span>
          <button
            type="button"
            onClick={() => void loadUsers(true)}
            disabled={initialLoading || refreshing}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${initialLoading || refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing…' : 'Sync / Refresh'}
          </button>
        </div>
      </div>

      {/* Synchronization Status Panel */}
      {ds && (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Database className="w-4 h-4 text-[#522EE0]" />
              <span className="text-xs font-bold text-[#141329]">Multi-Source Discovery Status</span>
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                  ds.isComplete
                    ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                    : 'bg-[#FFF7DA] text-[#B45309] border-[#F3D999]'
                }`}
              >
                {ds.isComplete ? 'Complete Sync' : 'Partial Discovery'}
              </span>
              {ds.environmentMode && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F5F2FB] border border-[#E4E0F0] text-[#5C5A76]">
                  Env: {ds.environmentMode}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-[#5C5A76]">
              Last Sync: {formatIstTime(ds.lastSuccessfulSyncAt || ds.lastAttemptedSyncAt)} (IST)
            </div>
          </div>

          {/* Connection status badges */}
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span className={`px-2.5 py-1 rounded-lg border ${authBadge.cls}`}>
              Firebase Auth: {authBadge.label}
            </span>
            <span className={`px-2.5 py-1 rounded-lg border ${firestoreBadge.cls}`}>
              Firestore Users: {firestoreBadge.label}
            </span>
            <span className={`px-2.5 py-1 rounded-lg border ${blobsBadge.cls}`}>
              Durable Blobs: {blobsBadge.label}
            </span>
          </div>

          {/* Source UID counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[11px]">
            {[
              ['Directory', ds.blobDirectoryCount],
              ['Auth IAM', ds.authAccountsCount ?? 0],
              ['Firestore', ds.firestoreUsersCount ?? 0],
              ['Cert Owners', ds.certOwnerCount ?? ds.certStoreDiscoveredUids ?? 0],
              ['Exams', ds.examAttemptsUidsCount ?? 0],
              ['Progress', ds.progressUidsCount ?? 0],
              ['Support', ds.supportTicketsUidsCount ?? 0],
              ['Total Unique', ds.totalUniqueUids ?? data?.total ?? 0],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="px-2.5 py-1.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] flex items-center justify-between gap-1"
              >
                <span className="text-[#5C5A76] truncate">{label}</span>
                <span className="font-mono font-bold text-[#141329] tabular-nums">{val}</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#363450] leading-relaxed">{ds.message}</p>

          {ds.recoveryGuidance && (
            <div className="p-2.5 rounded-xl bg-[#FFF7DA] border border-[#F3D999] flex items-start gap-2 text-xs text-[#7C3A06]">
              <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{ds.recoveryGuidance}</span>
            </div>
          )}

          {(ds.nextAuthPageToken || authStartPageToken) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E4E0F0] text-xs">
              <span className="text-[#5C5A76]">
                {ds.nextAuthPageToken
                  ? 'More Firebase Auth accounts exist beyond this Auth sync batch.'
                  : 'Viewing a continued Firebase Auth discovery batch.'}
              </span>
              <div className="flex items-center gap-2">
                {authStartPageToken && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStartPageToken(undefined);
                      setPage(1);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#E4E0F0] text-[#363450] hover:bg-[#F5F2FB] font-semibold cursor-pointer"
                  >
                    Reset to First Batch
                  </button>
                )}
                {ds.nextAuthPageToken && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStartPageToken(ds.nextAuthPageToken || undefined);
                      setPage(1);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#6842FA] hover:bg-[#522EE0] text-white font-semibold cursor-pointer"
                  >
                    Load Next Auth Batch
                  </button>
                )}
              </div>
            </div>
          )}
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

      {/* Explicit Error Banner (preserved alongside any existing rows on background refresh) */}
      {errorState && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] flex items-start gap-3 text-sm text-[#9F1239]"
        >
          {errorState.httpStatus === 403 ? (
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          ) : errorState.httpStatus === 503 || errorState.code === 'storage_unavailable' ? (
            <ServerCrash className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="font-semibold">
              {errorState.httpStatus === 403
                ? 'Permission Denied (403)'
                : errorState.httpStatus === 503 || errorState.code === 'storage_unavailable'
                  ? 'Durable Storage Unavailable (503)'
                  : 'Unable to Synchronize Users Directory'}
            </div>
            <p className="text-xs leading-relaxed">{errorState.message}</p>
          </div>
        </div>
      )}

      {/* Results Area */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {initialLoading && !data ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-[#F5F2FB] animate-pulse" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-center justify-center">
              {errorState?.httpStatus === 403 ? (
                <Lock className="w-5 h-5 text-[#9F1239]" />
              ) : errorState?.httpStatus === 503 ? (
                <ServerCrash className="w-5 h-5 text-[#B91C1C]" />
              ) : (
                <Users className="w-5 h-5 text-[#5C5A76]" />
              )}
            </div>
            <h2 className="text-base font-bold text-[#141329]">
              {errorState
                ? 'Directory Unavailable'
                : hasFilters
                  ? 'No accounts match your search or filters'
                  : ds?.isComplete
                    ? 'Zero confirmed accounts found'
                    : ds?.authConnectionStatus === 'not_configured' ||
                        ds?.firestoreConnectionStatus === 'not_configured'
                      ? 'Configuration required for complete user discovery'
                      : 'No matching records in connected sources'}
            </h2>
            <p className="text-xs text-[#5C5A76] max-w-md mx-auto mt-1 leading-relaxed">
              {errorState
                ? 'Resolve the service error above and click Sync / Refresh.'
                : hasFilters
                  ? 'Clear or adjust your search query, role, status, or certification filter.'
                  : ds?.isComplete
                    ? 'All connected sources responded cleanly and currently contain 0 user records.'
                    : ds?.recoveryGuidance ||
                      'See the synchronization status panel above. Missing IAM or Firestore configuration can hide accounts that exist only in Auth.'}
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
                    <tr
                      key={u.uid}
                      className={`hover:bg-[#FCFAF6] transition-colors ${preferences.compactTables ? 'text-xs' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#141329]">{u.displayName || 'Learner'}</div>
                        <div className="text-xs text-[#5C5A76] truncate max-w-[240px]">
                          {u.email || 'Email not synced'}
                        </div>
                        {Array.isArray(u.providerIds) && u.providerIds.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {u.providerIds.map((pid) => (
                              <span
                                key={pid}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F5F2FB] border border-[#E4E0F0] text-[#5C5A76]"
                              >
                                {pid}
                              </span>
                            ))}
                          </div>
                        )}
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
              disabled={page <= 1 || initialLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E0F0] text-[#363450] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages || initialLoading}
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
