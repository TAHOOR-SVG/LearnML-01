import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import { fetchAdminActivity } from '../services/adminApi';
import { useLiveRefresh } from '../../services/liveRefresh';
import type { AdminActivityEvent } from '../../server/admin/adminTypes';

const CATEGORIES = ['all', 'CERTIFICATE', 'EXAM', 'ACCOUNT', 'SUPPORT', 'SYSTEM'];

export function AdminActivityPage() {
  const [category, setCategory] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<AdminActivityEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminActivity({ page, limit: 25, category, search });
      setEvents(res.events || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform activity.');
    } finally {
      setLoading(false);
    }
  }, [category, page, search]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  useLiveRefresh('*', loadActivity, 90);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
            Platform Activity
          </h1>
          <p className="text-sm text-[#5C5A76] mt-1">
            Operational learner and platform events — separate from immutable security audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadActivity()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C5A76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search events, learner name, or target ID…"
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-sm text-[#141329] placeholder:text-[#5C5A76]/70 focus:outline-none focus:border-[#6842FA] focus:bg-white"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase font-mono whitespace-nowrap cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-[#6842FA] text-white'
                  : 'bg-[#F5F2FB] text-[#5C5A76] hover:text-[#141329]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239]">
          {error}
        </div>
      )}

      {/* Feed */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[#F5F2FB] animate-pulse" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-center justify-center">
              <Activity className="w-5 h-5 text-[#5C5A76]" />
            </div>
            <h2 className="text-base font-bold text-[#141329]">No platform activity found</h2>
            <p className="text-xs text-[#5C5A76] mt-1">
              Verifiable certificates, exam completions, support tickets, and recovery requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E0F0]">
            {events.map((ev) => (
              <div key={ev.eventId} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]">
                      {ev.category}
                    </span>
                    <span className="text-sm font-semibold text-[#141329]">{ev.title}</span>
                  </div>
                  <p className="text-xs text-[#5C5A76] leading-relaxed">{ev.description}</p>
                </div>
                <span className="text-[11px] font-mono text-[#5C5A76] shrink-0">
                  {new Date(ev.timestamp).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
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
    </div>
  );
}
