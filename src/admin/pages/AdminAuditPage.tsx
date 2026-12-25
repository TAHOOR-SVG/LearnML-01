import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { fetchAdminAuditLogs } from '../services/adminApi';
import { useLiveRefresh } from '../../services/liveRefresh';
import type { AdminAuditEvent } from '../../server/admin/adminTypes';

export function AdminAuditPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [outcome, setOutcome] = useState('all');
  const [action, setAction] = useState('all');
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<AdminAuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminAuditEvent | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAuditLogs({
        page,
        limit: 25,
        outcome,
        action,
        search,
      });
      setEvents(res.events || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load security audit logs.');
    } finally {
      setLoading(false);
    }
  }, [action, outcome, page, search]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  useLiveRefresh('users account certificate support examination billing platform system', loadAudit, 120);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase px-2 py-0.5 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3] mb-2">
            <Lock className="w-3 h-3" />
            Immutable Server Trail
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
            Security Audit Logs
          </h1>
          <p className="text-sm text-[#5C5A76] mt-1">
            Append-only administrative security events written exclusively by the server.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAudit()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5C5A76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search actor, action, or target ID…"
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329] placeholder:text-[#5C5A76]/70 focus:outline-none focus:border-[#6842FA] focus:bg-white"
          />
        </div>
        <select
          value={outcome}
          onChange={(e) => {
            setOutcome(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by outcome"
          className="px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
        >
          <option value="all">All outcomes</option>
          <option value="SUCCESS">Success</option>
          <option value="DENIED">Denied</option>
          <option value="ERROR">Error</option>
        </select>
        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by action"
          className="px-3 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329]"
        >
          <option value="all">All actions</option>
          <option value="ADMIN_SESSION_VERIFIED">Session Verified</option>
          <option value="ADMIN_ACCESS_DENIED">Access Denied</option>
          <option value="SETTINGS_UPDATED">Settings Updated</option>
          <option value="USER_SUSPENDED">User Suspended</option>
          <option value="USER_REACTIVATED">User Reactivated</option>
        </select>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239]">
          {error}
        </div>
      )}

      {/* Table / Mobile Cards */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-[#F5F2FB] animate-pulse" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#5C5A76]" />
            </div>
            <h2 className="text-base font-bold text-[#141329]">No security audit events found</h2>
            <p className="text-xs text-[#5C5A76] mt-1">
              Administrator session verifications, denials, and sensitive actions are logged here automatically.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FCFAF6] border-b border-[#E4E0F0] text-[11px] font-mono uppercase tracking-wider text-[#5C5A76]">
                    <th className="py-3 px-4">Timestamp (IST)</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Outcome</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0F0] text-xs">
                  {events.map((ev) => (
                    <tr key={ev.logId} className="hover:bg-[#FCFAF6]">
                      <td className="py-3 px-4 font-mono text-[#5C5A76] whitespace-nowrap">
                        {new Date(ev.timestamp).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#141329]">{ev.action}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#141329]">{ev.actorEmail || ev.actorUid}</div>
                        <div className="text-[10px] font-mono text-[#5C5A76]">{ev.actorRole}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#363450] max-w-[180px] truncate">{ev.targetId}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                            ev.outcome === 'DENIED' || ev.outcome === 'ERROR'
                              ? 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
                              : 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                          }`}
                        >
                          {ev.outcome || 'SUCCESS'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(ev)}
                          className="text-xs font-semibold text-[#522EE0] hover:underline cursor-pointer"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#E4E0F0]">
              {events.map((ev) => (
                <button
                  key={ev.logId}
                  type="button"
                  onClick={() => setSelected(ev)}
                  className="w-full text-left p-4 space-y-1.5 hover:bg-[#FCFAF6] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#141329] truncate">{ev.action}</span>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border shrink-0 ${
                        ev.outcome === 'DENIED' || ev.outcome === 'ERROR'
                          ? 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
                          : 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                      }`}
                    >
                      {ev.outcome || 'SUCCESS'}
                    </span>
                  </div>
                  <div className="text-xs text-[#5C5A76] truncate">
                    {ev.actorEmail || ev.actorUid} → {ev.targetId}
                  </div>
                  <div className="text-[10px] font-mono text-[#5C5A76]">
                    {new Date(ev.timestamp).toLocaleString('en-IN')}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="px-4 py-3 border-t border-[#E4E0F0] bg-[#FCFAF6] flex items-center justify-between text-xs text-[#5C5A76]">
          <span className="font-mono">
            {total} event(s) · Page {page} of {totalPages}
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

      {/* Metadata Inspector Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#141329]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Audit event details"
        >
          <div
            className="w-full max-w-lg bg-white border border-[#E4E0F0] rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E4E0F0] bg-[#FCFAF6] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141329] font-mono">{selected.action}</h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-[#5C5A76] hover:bg-[#E4E0F0]/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[#5C5A76] block">Log ID</span>
                  <span className="font-mono text-[#141329] break-all">{selected.logId}</span>
                </div>
                <div>
                  <span className="text-[#5C5A76] block">Outcome</span>
                  <span className="font-mono font-semibold text-[#141329]">{selected.outcome || 'SUCCESS'}</span>
                </div>
                <div>
                  <span className="text-[#5C5A76] block">Actor UID</span>
                  <span className="font-mono text-[#141329] break-all">{selected.actorUid}</span>
                </div>
                <div>
                  <span className="text-[#5C5A76] block">Actor Role</span>
                  <span className="font-mono text-[#141329]">{selected.actorRole}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[#5C5A76] block">Target</span>
                  <span className="font-mono text-[#141329] break-all">{selected.targetType}: {selected.targetId}</span>
                </div>
              </div>
              {selected.metadata && (
                <div>
                  <span className="text-[#5C5A76] block mb-1">Sanitized Metadata</span>
                  <pre className="p-3 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] font-mono text-[11px] text-[#141329] overflow-x-auto">
                    {JSON.stringify(selected.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
