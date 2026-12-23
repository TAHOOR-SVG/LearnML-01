import { useLiveRefresh } from '../services/liveRefresh';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, LifeBuoy, Plus, Send, Star } from 'lucide-react';
import { useAuth } from '../services/AuthContext';
import { fetchWithAuthRetry } from '../services/authFetch';
import { usePageTitle } from '../hooks/usePageTitle';
import type { SupportCategory, SupportPriority, SupportTicket } from '../server/admin/adminTypes';

type StudentTicket = Omit<SupportTicket, 'internalNotes'>;

const CATEGORIES: Array<{ value: SupportCategory; label: string }> = [
  { value: 'ACCOUNT_ACCESS', label: 'Account & Sign-In' },
  { value: 'EXAM_ISSUE', label: 'Examination Issue' },
  { value: 'CERTIFICATE_QUERY', label: 'Certificate Query' },
  { value: 'CURRICULUM_CONTENT', label: 'Curriculum / Lesson Feedback' },
  { value: 'TECHNICAL_BUG', label: 'Technical Bug' },
  { value: 'GENERAL', label: 'General Question' },
];

export const SupportPage: React.FC<{ createMode?: boolean }> = ({ createMode = false }) => {
  usePageTitle('Help & Support', 'Contact the Learnbit support team and track your requests.');
  const { ticketId } = useParams<{ ticketId?: string }>();
  const navigate = useNavigate();
  const { firebaseUser, user } = useAuth();

  const [tickets, setTickets] = useState<StudentTicket[]>([]);
  const [activeTicket, setActiveTicket] = useState<StudentTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create form
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportCategory>('GENERAL');
  const [priority, setPriority] = useState<SupportPriority>('MEDIUM');
  const [message, setMessage] = useState('');

  // Reply & rating
  const [replyText, setReplyText] = useState('');
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async (background=false) => {
    if (!firebaseUser) return;
    if (!background) setLoading(true);
    setError('');
    try {
      const { response } = await fetchWithAuthRetry('/api/support/tickets', { method: 'GET' }, { user: firebaseUser });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load support tickets.');
      }
      const data = (await response.json()) as { tickets?: StudentTicket[] };
      setTickets(Array.isArray(data.tickets) ? data.tickets : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support requests.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  const loadDetail = useCallback(
    async (id: string, background=false) => {
      if (!firebaseUser) return;
      if (!background) setLoading(true);
      setError('');
      try {
        const { response } = await fetchWithAuthRetry(
          `/api/support/tickets/${encodeURIComponent(id)}`,
          { method: 'GET' },
          { user: firebaseUser },
        );
        if (!response.ok) {
          throw new Error('Support ticket not found.');
        }
        const data = (await response.json()) as { ticket: StudentTicket };
        setActiveTicket(data.ticket);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not open ticket.');
      } finally {
        setLoading(false);
      }
    },
    [firebaseUser],
  );

  useEffect(() => {
    if (ticketId) {
      void loadDetail(ticketId);
    } else if (!createMode) {
      void loadList();
    } else {
      setLoading(false);
    }
  }, [ticketId, createMode, loadDetail, loadList]);

  useLiveRefresh('support', () => ticketId ? loadDetail(ticketId,true) : createMode ? undefined : loadList(true), 35);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setBusy(true);
    setError('');
    try {
      const { response } = await fetchWithAuthRetry(
        '/api/support/tickets',
        {
          method: 'POST',
          body: JSON.stringify({
            subject: subject.trim(),
            category,
            priority,
            message: message.trim(),
            studentName: user?.displayName || firebaseUser.displayName || 'Learnbit Learner',
            studentEmail: user?.email || firebaseUser.email || '',
          }),
        },
        { user: firebaseUser },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string; ticket?: StudentTicket };
      if (!response.ok || !data.ticket) {
        throw new Error(data.error || 'Could not create ticket.');
      }
      navigate(`/support/${encodeURIComponent(data.ticket.ticketId)}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeTicket || !replyText.trim()) return;
    setBusy(true);
    setError('');
    try {
      const { response } = await fetchWithAuthRetry(
        `/api/support/tickets/${encodeURIComponent(activeTicket.ticketId)}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({
            message: replyText.trim(),
            studentName: user?.displayName || firebaseUser.displayName || 'Learner',
          }),
        },
        { user: firebaseUser },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string; ticket?: StudentTicket };
      if (!response.ok || !data.ticket) throw new Error(data.error || 'Failed to send reply.');
      setActiveTicket(data.ticket);
      setReplyText('');
      setNotice('Reply sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async () => {
    if (!firebaseUser || !activeTicket) return;
    setBusy(true);
    setError('');
    try {
      const { response } = await fetchWithAuthRetry(
        `/api/support/tickets/${encodeURIComponent(activeTicket.ticketId)}/resolve-rating`,
        { method: 'POST', body: JSON.stringify({ rating }) },
        { user: firebaseUser },
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string; ticket?: StudentTicket };
      if (!response.ok || !data.ticket) throw new Error(data.error || 'Failed to close ticket.');
      setActiveTicket(data.ticket);
      setNotice('Thank you! Your ticket has been marked resolved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve ticket.');
    } finally {
      setBusy(false);
    }
  };

  if (createMode) {
    return (
      <div className="max-w-[700px] mx-auto py-4 sm:py-8 space-y-6">
        <Link to="/support" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#522EE0] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Help & Support
        </Link>
        <div className="bg-white rounded-[20px] border border-[#E4E0F0] p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="font-serif text-[30px] leading-tight text-[#141329]">New Support Request</h1>
            <p className="text-sm text-[#5C5A76] mt-1">
              Share your question or issue and our team will reply right here.
            </p>
          </div>
          {error && (
            <div className="rounded-[12px] border border-[#F5C6D6] bg-[#FDECF3] p-3.5 text-xs text-[#9F1239]">{error}</div>
          )}
          <form onSubmit={handleCreate} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#141329]">Subject</span>
              <input
                type="text"
                required
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of your request"
                className="w-full min-h-[42px] rounded-[10px] border border-[#CBC4E3] bg-[#FCFAF6] px-3.5 text-sm text-[#141329]"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#141329]">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportCategory)}
                  className="w-full min-h-[42px] rounded-[10px] border border-[#CBC4E3] bg-white px-3 text-xs text-[#141329]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#141329]">Priority</span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as SupportPriority)}
                  className="w-full min-h-[42px] rounded-[10px] border border-[#CBC4E3] bg-white px-3 text-xs text-[#141329]"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#141329]">Details</span>
              <textarea
                required
                rows={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe what happened, including any certificate or attempt ID if relevant…"
                className="w-full rounded-[10px] border border-[#CBC4E3] bg-[#FCFAF6] p-3.5 text-sm text-[#141329]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Link
                to="/support"
                className="px-4 py-2.5 rounded-[10px] border border-[#E4E0F0] text-xs font-semibold text-[#363450]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-[10px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Submitting…' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (ticketId) {
    return (
      <div className="max-w-[820px] mx-auto py-4 sm:py-8 space-y-5">
        <Link to="/support" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#522EE0] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Support Tickets
        </Link>
        {notice && (
          <div className="rounded-[12px] border border-[#C9E9A8] bg-[#F3FCDD] px-4 py-3 text-xs font-semibold text-[#087F5B]">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-[12px] border border-[#F5C6D6] bg-[#FDECF3] px-4 py-3 text-xs text-[#9F1239]">
            {error}
          </div>
        )}
        {loading ? (
          <div className="h-48 rounded-[20px] bg-white border border-[#E4E0F0] animate-pulse" />
        ) : activeTicket ? (
          <div className="bg-white rounded-[20px] border border-[#E4E0F0] overflow-hidden divide-y divide-[#E4E0F0]">
            <div className="p-6 bg-[#FCFAF6] space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                <span className="px-2 py-0.5 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3]">
                  {activeTicket.status.replace(/_/g, ' ')}
                </span>
                <span className="text-[#5C5A76]">{activeTicket.category.replace(/_/g, ' ')}</span>
                <span className="text-[#5C5A76]">· {activeTicket.ticketId}</span>
              </div>
              <h1 className="text-xl font-bold text-[#141329]">{activeTicket.subject}</h1>
            </div>

            <div className="p-6 space-y-3">
              {activeTicket.messages.map((m) => {
                const isTeam = m.senderRole === 'admin';
                return (
                  <div
                    key={m.messageId}
                    className={`p-4 rounded-[16px] border max-w-[90%] ${
                      isTeam ? 'mr-auto bg-[#F1EDFF] border-[#CBC4E3]' : 'ml-auto bg-[#FCFAF6] border-[#E4E0F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[11px] mb-1">
                      <span className="font-bold text-[#141329]">{isTeam ? 'Learnbit Support' : 'You'}</span>
                      <span className="font-mono text-[#5C5A76]">{new Date(m.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-sm text-[#363450] whitespace-pre-wrap">{m.message}</p>
                  </div>
                );
              })}
            </div>

            {activeTicket.status !== 'CLOSED' && (
              <form onSubmit={handleReply} className="p-5 flex flex-col sm:flex-row gap-2">
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply…"
                  className="flex-1 rounded-[10px] border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
                />
                <button
                  type="submit"
                  disabled={busy || !replyText.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#6842FA] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> Reply
                </button>
              </form>
            )}

            {activeTicket.status !== 'RESOLVED' && activeTicket.status !== 'CLOSED' && (
              <div className="p-5 bg-[#FCFAF6] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#363450]">
                  <span>Issue solved? Rate support:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${star <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBC4E3]'}`}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResolve()}
                  className="px-3.5 py-2 rounded-[10px] bg-[#F3FCDD] hover:bg-[#E6F9C3] border border-[#C9E9A8] text-xs font-semibold text-[#087F5B] cursor-pointer"
                >
                  Mark as Resolved
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="max-w-[860px] mx-auto py-4 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-[32px] leading-tight text-[#141329]">Help & Support</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Track your requests or start a new conversation with the Learnbit team.
          </p>
        </div>
        <Link
          to="/support/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> New Request
        </Link>
      </div>

      {error && (
        <div className="rounded-[12px] border border-[#F5C6D6] bg-[#FDECF3] p-4 text-xs text-[#9F1239]">{error}</div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 rounded-[16px] bg-white border border-[#E4E0F0] animate-pulse" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="bg-white rounded-[20px] border border-[#E4E0F0] p-12 text-center space-y-3">
          <LifeBuoy className="w-8 h-8 text-[#6842FA] mx-auto" />
          <h2 className="text-base font-bold text-[#141329]">No support requests yet</h2>
          <p className="text-xs text-[#5C5A76] max-w-sm mx-auto">
            Questions about lessons, examinations, or certificates? Open a request and we will help you out.
          </p>
          <Link
            to="/support/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329]"
          >
            <Plus className="w-3.5 h-3.5" /> Create Request
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-[20px] border border-[#E4E0F0] divide-y divide-[#E4E0F0] overflow-hidden">
          {tickets.map((t) => (
            <Link
              key={t.ticketId}
              to={`/support/${encodeURIComponent(t.ticketId)}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-5 hover:bg-[#FCFAF6] transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-bold text-[#141329] truncate">{t.subject}</div>
                <div className="text-xs text-[#5C5A76]">
                  {t.category.replace(/_/g, ' ')} · Updated {new Date(t.updatedAt).toLocaleString('en-IN')}
                </div>
              </div>
              <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3] w-fit shrink-0">
                {t.status.replace(/_/g, ' ')}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
