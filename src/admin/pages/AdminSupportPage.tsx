import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, RefreshCw, Send, Search } from 'lucide-react';
import {
  addAdminTicketInternalNote,
  fetchAdminSupportTicketDetail,
  fetchAdminSupportTickets,
  replyAdminSupportTicket,
  updateAdminTicketStatus,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { StatusBadge } from '../components/AdminActionPrimitives';
import type { SupportTicket, SupportTicketStatus } from '../../server/admin/adminTypes';

const STATUS_FILTERS: Array<SupportTicketStatus | 'all'> = [
  'all',
  'OPEN',
  'IN_REVIEW',
  'WAITING_ON_STUDENT',
  'RESOLVED',
  'CLOSED',
];

const QUICK_REPLIES = [
  'Thank you for reaching out. We are reviewing your request and will update you shortly.',
  'Could you please confirm your registered email address and any related certificate or attempt ID?',
  'We have resolved this issue on your account. Please refresh Learnbit and let us know if anything else is needed.',
];

export function AdminSupportPage() {
  const { ticketId } = useParams<{ ticketId?: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useAdminAuth();
  const canReply = hasPermission('support.reply');
  const canResolve = hasPermission('support.resolve');

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [summary, setSummary] = useState({ open: 0, inReview: 0, resolved: 0, total: 0 });
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [replyText, setReplyText] = useState('');
  const [internalNoteText, setInternalNoteText] = useState('');
  const [showInternalPanel, setShowInternalPanel] = useState(true);
  const [busy, setBusy] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadList = useCallback(async (background=false) => {
    if (!background) setLoadingList(true);
    setError(null);
    try {
      const res = await fetchAdminSupportTickets({ status: statusFilter, search, limit: 50 });
      setTickets(res.tickets || []);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support inbox.');
    } finally {
      setLoadingList(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadTicket = useCallback(async (id: string, background=false) => {
    if (!background) setLoadingDetail(true);
    try {
      const res = await fetchAdminSupportTicketDetail(id);
      setActiveTicket(res.ticket);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to open ticket.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (ticketId) {
      void loadTicket(ticketId);
    } else if (tickets.length > 0 && window.innerWidth >= 1024) {
      setActiveTicket(tickets[0]);
    } else {
      setActiveTicket(null);
    }
  }, [ticketId, loadTicket, tickets.length]);

  useLiveRefresh('support', () => Promise.all([
    loadList(true),
    ticketId || activeTicket?.ticketId ? loadTicket(ticketId || activeTicket!.ticketId, true) : undefined,
  ]), 35);

  const handleReply = async () => {
    if (!activeTicket || !replyText.trim()) return;
    setBusy(true);
    try {
      const res = await replyAdminSupportTicket(activeTicket.ticketId, replyText.trim());
      setActiveTicket(res.ticket);
      setReplyText('');
      showToast('success', 'Reply sent and learner notified.');
      await loadList();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddInternalNote = async () => {
    if (!activeTicket || !internalNoteText.trim()) return;
    setBusy(true);
    try {
      const res = await addAdminTicketInternalNote(activeTicket.ticketId, internalNoteText.trim());
      setActiveTicket(res.ticket);
      setInternalNoteText('');
      showToast('success', 'Internal note saved (hidden from learner).');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save internal note.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (next: SupportTicketStatus) => {
    if (!activeTicket) return;
    setBusy(true);
    try {
      const res = await updateAdminTicketStatus(activeTicket.ticketId, next);
      setActiveTicket(res.ticket);
      showToast('success', `Ticket moved to ${next.replace(/_/g, ' ')}.`);
      await loadList();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusy(false);
    }
  };

  const mobileShowingThread = Boolean(ticketId);

  return (
    <div className="space-y-4">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-xs font-semibold ${
            toast.kind === 'success'
              ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
              : 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Support Desk</h1>
          <p className="text-xs text-[#5C5A76] mt-0.5">
            {summary.open} open · {summary.inReview} in review · {summary.resolved} resolved · {summary.total} total
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadList()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Ticket Queue List */}
        <div className={`${mobileShowingThread ? 'hidden lg:block' : 'block'} lg:col-span-4 bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden`}>
          <div className="p-3 border-b border-[#E4E0F0] space-y-2.5 bg-[#FCFAF6]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5C5A76] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tickets…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-[#CBC4E3] text-xs text-[#141329]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg bg-white border border-[#CBC4E3] px-2.5 py-1.5 text-xs text-[#141329]"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s} value={s}>{s === 'all' ? 'All statuses' : s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div className="divide-y divide-[#E4E0F0] max-h-[620px] overflow-y-auto">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-[#5C5A76]">Loading inbox…</div>
            ) : tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5C5A76]">No tickets match this filter.</div>
            ) : (
              tickets.map((t) => {
                const isActive = activeTicket?.ticketId === t.ticketId;
                return (
                  <button
                    key={t.ticketId}
                    type="button"
                    onClick={() => navigate(`/admin/support/${encodeURIComponent(t.ticketId)}`)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      isActive ? 'bg-[#F1EDFF]/70' : 'hover:bg-[#FCFAF6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <StatusBadge label={t.status} />
                      <StatusBadge label={t.priority} tone={t.priority === 'URGENT' || t.priority === 'HIGH' ? 'rose' : 'neutral'} />
                    </div>
                    <div className="text-sm font-semibold text-[#141329] truncate">{t.subject}</div>
                    <div className="text-xs text-[#5C5A76] truncate mt-0.5">{t.studentName || t.studentEmail}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Thread Detail */}
        <div className={`${mobileShowingThread ? 'block' : 'hidden lg:block'} lg:col-span-8 bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden`}>
          {loadingDetail ? (
            <div className="p-12 text-center text-xs text-[#5C5A76]">Loading conversation…</div>
          ) : !activeTicket ? (
            <div className="p-12 text-center text-sm text-[#5C5A76]">Select a support ticket from the inbox.</div>
          ) : (
            <div className="divide-y divide-[#E4E0F0]">
              {/* Header */}
              <div className="p-5 space-y-3 bg-[#FCFAF6]">
                <div className="flex items-center justify-between gap-2 lg:hidden">
                  <button
                    type="button"
                    onClick={() => navigate('/admin/support')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#522EE0]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to inbox
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <StatusBadge label={activeTicket.status} />
                      <StatusBadge label={activeTicket.category} tone="violet" />
                      <StatusBadge label={activeTicket.priority} />
                    </div>
                    <h2 className="text-lg font-bold text-[#141329]">{activeTicket.subject}</h2>
                    <div className="text-xs text-[#5C5A76] mt-0.5">
                      <Link
                        to={`/admin/users/${encodeURIComponent(activeTicket.uid)}`}
                        className="font-semibold text-[#522EE0] hover:underline"
                      >
                        {activeTicket.studentName || activeTicket.studentEmail}
                      </Link>{' '}
                      · {activeTicket.studentEmail} · <span className="font-mono">{activeTicket.ticketId}</span>
                    </div>
                  </div>
                  {canResolve && (
                    <select
                      disabled={busy}
                      value={activeTicket.status}
                      onChange={(e) => void handleStatusChange(e.target.value as SupportTicketStatus)}
                      className="rounded-xl bg-white border border-[#CBC4E3] px-3 py-1.5 text-xs font-semibold text-[#141329]"
                    >
                      {STATUS_FILTERS.filter((s) => s !== 'all').map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Public Thread */}
              <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto">
                {activeTicket.messages.map((m) => {
                  const isAdmin = m.senderRole === 'admin';
                  return (
                    <div
                      key={m.messageId}
                      className={`p-3.5 rounded-2xl border max-w-[90%] ${
                        isAdmin
                          ? 'ml-auto bg-[#F1EDFF] border-[#CBC4E3]'
                          : 'mr-auto bg-[#FCFAF6] border-[#E4E0F0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px] mb-1">
                        <span className="font-bold text-[#141329]">
                          {m.senderName} ({isAdmin ? 'Learnbit Team' : 'Learner'})
                        </span>
                        <span className="font-mono text-[#5C5A76]">{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="text-sm text-[#363450] whitespace-pre-wrap">{m.message}</p>
                    </div>
                  );
                })}
              </div>

              {/* Reply Composer */}
              {canReply && (
                <div className="p-4 space-y-2.5 bg-white">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REPLIES.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setReplyText(tpl)}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F2FB] hover:bg-[#EDE8FC] border border-[#E4E0F0] text-[11px] font-medium text-[#363450] cursor-pointer"
                      >
                        Template {i + 1}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Reply to learner (visible to learner)…"
                      className="flex-1 rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
                    />
                    <button
                      type="button"
                      disabled={busy || !replyText.trim()}
                      onClick={() => void handleReply()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" /> Send Reply
                    </button>
                  </div>
                </div>
              )}

              {/* Internal Notes Panel */}
              <div className="p-4 bg-[#FFF7DA]/40 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowInternalPanel((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3A06] cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Internal Notes Only ({activeTicket.internalNotes?.length || 0}) — Never visible to student
                </button>
                {showInternalPanel && (
                  <div className="space-y-2.5">
                    {(activeTicket.internalNotes || []).map((n) => (
                      <div key={n.noteId} className="p-3 rounded-xl bg-white border border-[#F3D999] text-xs">
                        <div className="flex justify-between gap-2 mb-1">
                          <span className="font-semibold text-[#7C3A06]">{n.authorName}</span>
                          <span className="font-mono text-[#5C5A76]">{new Date(n.createdAt).toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-[#363450] whitespace-pre-wrap">{n.note}</p>
                      </div>
                    ))}
                    {canReply && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={internalNoteText}
                          onChange={(e) => setInternalNoteText(e.target.value)}
                          placeholder="Add internal staff-only note…"
                          className="flex-1 rounded-xl bg-white border border-[#F3D999] px-3 py-2 text-xs text-[#141329]"
                        />
                        <button
                          type="button"
                          disabled={busy || !internalNoteText.trim()}
                          onClick={() => void handleAddInternalNote()}
                          className="px-3.5 py-2 rounded-xl bg-[#7C3A06] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Save Note
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
