import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpDown,
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Lock,
  RefreshCw,
  Search,
  ServerCrash,
  SlidersHorizontal,
  Users,
  Wrench,
} from 'lucide-react';
import { useLiveRefresh, useLiveRefreshConnectivity } from '../../services/liveRefresh';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AdminApiError, fetchAdminUsers } from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminPageHeader,
} from '../components/AdminPageShell';
import type { AdminUsersListResponse } from '../../server/admin/adminTypes';

const PAGE_SIZE_OPTIONS: Array<10 | 25 | 50 | 100> = [10, 25, 50, 100];

function statusLabel(status?: 'connected' | 'not_configured' | 'permission_denied' | 'unavailable'): string {
  switch (status) {
    case 'connected':
      return 'connected';
    case 'permission_denied':
      return 'permission_denied';
    case 'not_configured':
      return 'configuration_required';
    case 'unavailable':
      return 'unavailable';
    default:
      return 'unknown';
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
    timeZone: 'Asia/Kolkata',
  });
}

function initials(name?: string | null, email?: string | null): string {
  const src = (name || email || 'L').trim();
  const parts = src.split(/[\s.@]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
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
  const [syncExpanded, setSyncExpanded] = useState(false);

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

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Users"
        description="Unified learner directory merged by Firebase UID across Auth, Firestore, exams, and certificates."
        actions={
          <button
            type="button"
            onClick={() => void loadUsers(true)}
            disabled={initialLoading || refreshing}
            className={ADMIN_BTN_SECONDARY}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${initialLoading || refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing…' : 'Sync now'}
          </button>
        }
      />

      {/* Compact Source Discovery Summary */}
      {ds && (
        <div className={`${ADMIN_SURFACE} overflow-hidden`}>
          <button
            type="button"
            onClick={() => setSyncExpanded((v) => !v)}
            className="w-full px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAF9FC] transition-colors cursor-pointer text-left"
          >
            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <StatusBadge label={ds.isComplete ? 'healthy' : 'degraded'} />
              <span className="font-medium text-[#141329]">
                {ds.totalUniqueUids ?? data?.total ?? 0} unique learners merged
              </span>
              <span className="text-[#7D7A94] hidden sm:inline">
                Last sync {formatIstTime(ds.lastSuccessfulSyncAt || ds.lastAttemptedSyncAt)} IST
                {liveConnectivity === 'connected' ? ' · Live' : ''}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#64617A]">
              Sources
              {syncExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </button>

          {syncExpanded && (
            <div className="px-5 py-4 border-t border-[#EAE8F2] bg-[#FAF9FC] space-y-3">
              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#4B4863]">
                <span className="inline-flex items-center gap-1.5">
                  Firebase Auth: <StatusBadge label={statusLabel(ds.authConnectionStatus)} />
                </span>
                <span className="inline-flex items-center gap-1.5">
                  Firestore Users: <StatusBadge label={statusLabel(ds.firestoreConnectionStatus)} />
                </span>
                <span className="inline-flex items-center gap-1.5">
                  Durable Store: <StatusBadge label={statusLabel(ds.blobsConnectionStatus)} />
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-x-4 gap-y-2 pt-2 border-t border-[#EAE8F2] text-[12px]">
                {[
                  ['Directory', ds.blobDirectoryCount],
                  ['Auth', ds.authAccountsCount ?? 0],
                  ['Firestore', ds.firestoreUsersCount ?? 0],
                  ['Cert owners', ds.certOwnerCount ?? ds.certStoreDiscoveredUids ?? 0],
                  ['Exams', ds.examAttemptsUidsCount ?? 0],
                  ['Progress', ds.progressUidsCount ?? 0],
                  ['Support', ds.supportTicketsUidsCount ?? 0],
                  ['Unique total', ds.totalUniqueUids ?? data?.total ?? 0],
                ].map(([label, val]) => (
                  <div key={String(label)} className="flex flex-col">
                    <span className="text-[#7D7A94]">{label}</span>
                    <span className="font-semibold text-[#141329] tabular-nums">{val}</span>
                  </div>
                ))}
              </div>
              <p className="text-[12px] text-[#64617A] leading-relaxed">{ds.message}</p>
              {ds.recoveryGuidance && (
                <div className="flex items-start gap-2 text-[12px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                  <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{ds.recoveryGuidance}</span>
                </div>
              )}
              {(ds.nextAuthPageToken || authStartPageToken) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE8F2] text-[12px]">
                  <span className="text-[#64617A]">
                    {ds.nextAuthPageToken
                      ? 'More Firebase Auth accounts exist beyond this batch.'
                      : 'Viewing a continued Firebase Auth batch.'}
                  </span>
                  <div className="flex items-center gap-2">
                    {authStartPageToken && (
                      <button
                        type="button"
                        onClick={() => { setAuthStartPageToken(undefined); setPage(1); }}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        First batch
                      </button>
                    )}
                    {ds.nextAuthPageToken && (
                      <button
                        type="button"
                        onClick={() => { setAuthStartPageToken(ds.nextAuthPageToken || undefined); setPage(1); }}
                        className={ADMIN_BTN_ACCENT}
                      >
                        Next Auth batch
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A87A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, UID, or certificate ID"
              className={`${ADMIN_INPUT} pl-9`}
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((p) => !p)}
            className={ADMIN_BTN_SECONDARY}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
            {(role !== 'all' || status !== 'all' || certifiedOnly) && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#5B38F5]" />
            )}
          </button>
        </div>

        {filtersOpen && (
          <div className={`${ADMIN_SURFACE} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`}>
            <label className="text-[12px] font-medium text-[#64617A] space-y-1">
              <span>Role</span>
              <select
                value={role}
                onChange={(e) => { setRole(e.target.value); setPage(1); }}
                className={`${ADMIN_SELECT} w-full`}
              >
                <option value="all">All roles</option>
                <option value="student">Student</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="text-[12px] font-medium text-[#64617A] space-y-1">
              <span>Status</span>
              <select
                value={status}
                onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                className={`${ADMIN_SELECT} w-full`}
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
            <label className="text-[12px] font-medium text-[#64617A] space-y-1">
              <span>Rows per page</span>
              <select
                value={limit}
                onChange={(e) => { setLimit(Number(e.target.value) as 10 | 25 | 50 | 100); setPage(1); }}
                className={`${ADMIN_SELECT} w-full`}
              >
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>{sz} per page</option>
                ))}
              </select>
            </label>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#3B3854] cursor-pointer">
                <input
                  type="checkbox"
                  checked={certifiedOnly}
                  onChange={(e) => { setCertifiedOnly(e.target.checked); setPage(1); }}
                  className="rounded border-[#DCD9E8] text-[#5B38F5] accent-[#5B38F5]"
                />
                Certified learners only
              </label>
            </div>
          </div>
        )}
      </div>

      {errorState && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3 text-[13px] text-[#B91C1C]"
        >
          {errorState.httpStatus === 403 ? (
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          ) : errorState.httpStatus === 503 || errorState.code === 'storage_unavailable' ? (
            <ServerCrash className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <div className="font-semibold">
              {errorState.httpStatus === 403
                ? 'Permission denied (403)'
                : errorState.httpStatus === 503 || errorState.code === 'storage_unavailable'
                  ? 'Durable storage unavailable (503)'
                  : 'Unable to synchronize users directory'}
            </div>
            <p className="text-[12px]">{errorState.message}</p>
          </div>
        </div>
      )}

      {/* Results Table */}
      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        {initialLoading && !data ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-[#F5F3FA] animate-pulse" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <div className="w-10 h-10 mx-auto mb-3 rounded-lg bg-[#F5F3FA] flex items-center justify-center">
              {errorState?.httpStatus === 403 ? (
                <Lock className="w-5 h-5 text-[#B91C1C]" />
              ) : errorState?.httpStatus === 503 ? (
                <ServerCrash className="w-5 h-5 text-[#B91C1C]" />
              ) : (
                <Users className="w-5 h-5 text-[#7D7A94]" />
              )}
            </div>
            <h2 className="text-[14px] font-semibold text-[#141329]">
              {errorState
                ? 'Directory unavailable'
                : hasFilters
                  ? 'No accounts match your search or filters'
                  : ds?.isComplete
                    ? 'No learner accounts yet'
                    : ds?.authConnectionStatus === 'not_configured' ||
                        ds?.firestoreConnectionStatus === 'not_configured'
                      ? 'Server connection required for complete discovery'
                      : 'No matching records in connected sources'}
            </h2>
            <p className="text-[12px] text-[#7D7A94] max-w-md mx-auto mt-1 leading-relaxed">
              {errorState
                ? 'Resolve the service error above and click Sync now.'
                : hasFilters
                  ? 'Try adjusting your search query, role, status, or certification filter.'
                  : ds?.recoveryGuidance || 'Check the Sources panel above to verify Firebase Auth and Firestore connectivity.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#FAF9FC] border-b border-[#EAE8F2] text-[12px] font-medium text-[#64617A]">
                    <th className="py-3 px-5 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('displayName')}
                        className="inline-flex items-center gap-1 hover:text-[#141329] cursor-pointer"
                      >
                        Learner
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-medium">UID</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Certificates</th>
                    <th className="py-3 px-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('lastActiveAt')}
                        className="inline-flex items-center gap-1 hover:text-[#141329] cursor-pointer"
                      >
                        Last active
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEDF5]">
                  {users.map((u) => (
                    <tr
                      key={u.uid}
                      className={`hover:bg-[#FAF9FC] transition-colors ${preferences.compactTables ? 'text-[12px]' : ''}`}
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#F1EEFF] text-[#4C2DD8] text-[11px] font-semibold flex items-center justify-center shrink-0">
                            {initials(u.displayName, u.email)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-[#141329] truncate max-w-[220px]">
                              {u.displayName || 'Learner'}
                            </div>
                            <div className="text-[12px] text-[#7D7A94] truncate max-w-[240px]">
                              {u.email || 'Email not synced'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleCopy(u.uid, `uid-${u.uid}`)}
                          className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#64617A] hover:text-[#4C2DD8] cursor-pointer"
                          title="Copy UID"
                        >
                          <span className="truncate max-w-[110px]">{u.uid}</span>
                          {copiedId === `uid-${u.uid}` ? (
                            <Check className="w-3 h-3 text-[#047857]" />
                          ) : (
                            <Copy className="w-3 h-3 text-[#A4A1B8]" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[12px] text-[#4B4863] capitalize">{u.role}</span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge label={u.status} />
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        {u.certificatesCount > 0 ? (
                          <span className="inline-flex items-center gap-1 font-medium text-[#047857]">
                            <Award className="w-3.5 h-3.5" />
                            {u.certificatesCount}
                          </span>
                        ) : (
                          <span className="text-[#8A87A0]">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#64617A] tabular-nums whitespace-nowrap">
                        {u.lastActiveAt
                          ? new Date(u.lastActiveAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/users/${encodeURIComponent(u.uid)}`}
                          className="text-[13px] font-medium text-[#4C2DD8] hover:text-[#3A1FC0]"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[#EFEDF5]">
              {users.map((u) => (
                <div key={u.uid} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#F1EEFF] text-[#4C2DD8] text-[11px] font-semibold flex items-center justify-center shrink-0">
                      {initials(u.displayName, u.email)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-[13px] text-[#141329] truncate">
                        {u.displayName || 'Learner'}
                      </div>
                      <div className="text-[12px] text-[#7D7A94] truncate">
                        {u.email || u.uid}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge label={u.status} />
                    <Link
                      to={`/admin/users/${encodeURIComponent(u.uid)}`}
                      className="text-[13px] font-medium text-[#4C2DD8]"
                    >
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="px-5 py-3 border-t border-[#EAE8F2] bg-[#FAF9FC] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#64617A]">
          <span className="tabular-nums">
            {data ? `${data.total} record(s) · Page ${data.page} of ${totalPages}` : '—'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || initialLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={ADMIN_BTN_SECONDARY}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages || initialLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className={ADMIN_BTN_SECONDARY}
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
