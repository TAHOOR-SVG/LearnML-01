import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, RefreshCw, Search, Send } from 'lucide-react';
import { useLiveRefresh } from '../../services/liveRefresh';
import {
  addAdminTicketInternalNote,
  fetchAdminSupportTicketDetail,
  fetchAdminSupportTickets,
  replyAdminSupportTicket,
  updateAdminTicketStatus,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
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

  const loadList = useCallback(async (background = false) => {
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

  const loadTicket = useCallback(async (id: string, background = false) => {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      showToast('success', 'Internal note saved.');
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
      showToast('success', `Ticket moved to ${next.replace(/_/g, ' ').toLowerCase()}.`);
      await loadList();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusy(false);
    }
  };

  const mobileShowingThread = Boolean(ticketId);

  return (
    <div className="space-y-5">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Support"
        description={`${summary.open} open · ${summary.inReview} in review · ${summary.resolved} resolved · ${summary.total} total`}
        actions={
          <button type="button" onClick={() => void loadList()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Queue */}
        <div className={`${mobileShowingThread ? 'hidden lg:block' : 'block'} lg:col-span-4 ${ADMIN_SURFACE} overflow-hidden`}>
          <div className="p-3.5 border-b border-[#EAE8F2] space-y-2.5 bg-[#FAF9FC]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A87A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tickets"
                className={`${ADMIN_INPUT} pl-8 py-1.5`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${ADMIN_SELECT} w-full py-1.5`}
              aria-label="Filter ticket status"
            >
              {STATUS_FILTERS.map((s) => (
                <option key={s} value={s}>{s === 'all' ? 'All statuses' : s.replace(/_/g, ' ').toLowerCase()}</option>
              ))}
            </select>
          </div>
          <div className="divide-y divide-[#EFEDF5] max-h-[620px] overflow-y-auto">
            {loadingList ? (
              <div className="p-6 text-center text-[13px] text-[#7D7A94]">Loading inbox…</div>
            ) : tickets.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#7D7A94]">No tickets match this filter.</div>
            ) : (
              tickets.map((t) => {
                const isActive = activeTicket?.ticketId === t.ticketId;
                return (
                  <button
                    key={t.ticketId}
                    type="button"
                    onClick={() => navigate(`/admin/support/${encodeURIComponent(t.ticketId)}`)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isActive ? 'bg-[#F5F3FF]' : 'hover:bg-[#FAF9FC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <StatusBadge label={t.status} />
                      <StatusBadge label={t.priority} tone={t.priority === 'URGENT' || t.priority === 'HIGH' ? 'rose' : 'neutral'} />
                    </div>
                    <div className="text-[13px] font-semibold text-[#141329] truncate">{t.subject}</div>
                    <div className="text-[12px] text-[#7D7A94] truncate mt-0.5">{t.studentName || t.studentEmail}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Thread */}
        <div className={`${mobileShowingThread ? 'block' : 'hidden lg:block'} lg:col-span-8 ${ADMIN_SURFACE} overflow-hidden`}>
          {loadingDetail ? (
            <div className="p-12 text-center text-[13px] text-[#7D7A94]">Loading conversation…</div>
          ) : !activeTicket ? (
            <div className="p-12 text-center text-[13px] text-[#7D7A94]">Select a support ticket from the inbox.</div>
          ) : (
            <div className="divide-y divide-[#EAE8F2]">
              <div className="p-5 space-y-3 bg-[#FAF9FC]">
                <div className="lg:hidden">
                  <button
                    type="button"
                    onClick={() => navigate('/admin/support')}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-[#4C2DD8] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to inbox
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <StatusBadge label={activeTicket.status} />
                      <StatusBadge label={activeTicket.category} tone="violet" />
                      <StatusBadge label={activeTicket.priority} />
                    </div>
                    <h2 className="text-[17px] font-semibold text-[#141329]">{activeTicket.subject}</h2>
                    <div className="text-[12px] text-[#64617A] mt-0.5">
                      <Link
                        to={`/admin/users/${encodeURIComponent(activeTicket.uid)}`}
                        className="font-medium text-[#4C2DD8] hover:underline"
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
                      className={ADMIN_SELECT}
                      aria-label="Update ticket status"
                    >
                      {STATUS_FILTERS.filter((s) => s !== 'all').map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ').toLowerCase()}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Conversation */}
              <div className="p-5 space-y-3 max-h-[380px] overflow-y-auto">
                {activeTicket.messages.map((m) => {
                  const isAdmin = m.senderRole === 'admin';
                  return (
                    <div
                      key={m.messageId}
                      className={`p-3.5 rounded-xl border max-w-[90%] ${
                        isAdmin
                          ? 'ml-auto bg-[#F5F3FF] border-[#DDD6FE]'
                          : 'mr-auto bg-[#FAF9FC] border-[#EAE8F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[12px] mb-1">
                        <span className="font-semibold text-[#141329]">
                          {m.senderName} <span className="font-normal text-[#7D7A94]">· {isAdmin ? 'Team' : 'Learner'}</span>
                        </span>
                        <span className="text-[#8A87A0] tabular-nums">{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                      </div>
                      <p className="text-[13px] text-[#3B3854] whitespace-pre-wrap leading-relaxed">{m.message}</p>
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
                        className="px-2.5 py-1 rounded-md bg-[#F5F3FA] hover:bg-[#ECE8F6] text-[12px] font-medium text-[#4B4863] cursor-pointer"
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
                      className={`${ADMIN_INPUT} flex-1`}
                    />
                    <button
                      type="button"
                      disabled={busy || !replyText.trim()}
                      onClick={() => void handleReply()}
                      className={`${ADMIN_BTN_ACCENT} sm:self-end`}
                    >
                      <Send className="w-3.5 h-3.5" /> Send reply
                    </button>
                  </div>
                </div>
              )}

              {/* Internal Notes */}
              <div className="p-4 bg-[#FFFBEB]/60 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowInternalPanel((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#B45309] cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Internal notes ({activeTicket.internalNotes?.length || 0}) — staff only
                </button>
                {showInternalPanel && (
                  <div className="space-y-2.5">
                    {(activeTicket.internalNotes || []).map((n) => (
                      <div key={n.noteId} className="p-3 rounded-lg bg-white border border-[#FDE68A] text-[12px]">
                        <div className="flex justify-between gap-2 mb-1">
                          <span className="font-semibold text-[#92400E]">{n.authorName}</span>
                          <span className="text-[#8A87A0] tabular-nums">{new Date(n.createdAt).toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-[#3B3854] whitespace-pre-wrap">{n.note}</p>
                      </div>
                    ))}
                    {canReply && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={internalNoteText}
                          onChange={(e) => setInternalNoteText(e.target.value)}
                          placeholder="Add staff-only note…"
                          className={`${ADMIN_INPUT} flex-1 border-[#FDE68A]`}
                        />
                        <button
                          type="button"
                          disabled={busy || !internalNoteText.trim()}
                          onClick={() => void handleAddInternalNote()}
                          className={ADMIN_BTN_PRIMARY}
                        >
                          Save note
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
