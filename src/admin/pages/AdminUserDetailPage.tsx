import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  Edit3,
  Flag,
  History,
  IndianRupee,
  Info,
  KeyRound,
  LogOut,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { LearnerAccessControl } from '../../billing/LearnerAccessControl';
import {
  AdminApiError,
  addAdminUserNote,
  archiveAdminUserNote,
  createAdminAnnouncement,
  createUserRestriction,
  fetchAdminUserDetail,
  fetchUserRestrictions,
  revokeAdminUserSessions,
  revokeUserRestriction,
  sendAdminPasswordReset,
  setAdminUserAiRestricted,
  setAdminUserFlag,
  setAdminUserStatus,
  updateAdminUserNote,
  updateAdminUserProfile,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import {
  ActionDrawer,
  ConfirmActionModal,
  StatusBadge,
} from '../components/AdminActionPrimitives';
import type {
  AccountRestriction,
  AccountRestrictionCategory,
  AdminUserDetailResponse,
  AdminUserNote,
} from '../../server/admin/adminTypes';

type DetailTab = 'overview' | 'learning' | 'exams' | 'certificates' | 'billing' | 'restrictions' | 'notes' | 'activity';

const TABS: Array<{ id: DetailTab; label: string; icon: React.ComponentType<{ className?: string }>; superAdminOnly?: boolean }> = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'exams', label: 'Examinations', icon: ClipboardCheck },
  { id: 'certificates', label: 'Certificates', icon: Award },
  { id: 'billing', label: 'Payments & Access', icon: IndianRupee, superAdminOnly: true },
  { id: 'restrictions', label: 'Restrictions', icon: ShieldAlert },
  { id: 'notes', label: 'Internal Notes', icon: MessageSquarePlus },
  { id: 'activity', label: 'Activity', icon: History },
];

const RESTRICTION_CATEGORIES: Array<{ value: AccountRestrictionCategory; label: string }> = [
  { value: 'temporary_restriction', label: 'Temporary Restriction' },
  { value: 'suspension', label: 'Account Suspension' },
  { value: 'exam_restriction', label: 'Examination Restriction' },
  { value: 'certificate_restriction', label: 'Certificate Restriction' },
  { value: 'ai_restriction', label: 'Ask Bitty AI Restriction' },
  { value: 'python_restriction', label: 'Python Workspace Restriction' },
  { value: 'review_flag', label: 'Review Flag' },
];

export function AdminUserDetailPage() {
  const { uid = '' } = useParams<{ uid: string }>();
  const { adminUser, hasPermission } = useAdminAuth();
  const isSuperAdmin = adminUser?.role === 'SUPER_ADMIN';

  const canEditProfile = hasPermission('users.update_profile');
  const canManageAccess = hasPermission('users.manage_access');
  const canSuspend = hasPermission('users.manage_access');
  const canManageNotes = hasPermission('users.update_profile');
  const canNotify = hasPermission('notifications.create');

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [restrictions, setRestrictions] = useState<AccountRestriction[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Drawers & Modals state
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: '',
    institution: '',
    course: '',
    yearOfStudy: '',
    experienceLevel: '',
    preferredLanguage: 'english',
  });
  const [restrictionDrawerOpen, setRestrictionDrawerOpen] = useState(false);
  const [restrictionForm, setRestrictionForm] = useState<{
    category: AccountRestrictionCategory;
    durationPreset: '1h' | '24h' | '3d' | '7d' | '30d' | 'custom' | 'manual';
    customExpiresAt: string;
    internalReason: string;
    studentReason: string;
  }>({
    category: 'temporary_restriction',
    durationPreset: '24h',
    customExpiresAt: '',
    internalReason: '',
    studentReason: '',
  });
  const [revokeRestrictionTarget, setRevokeRestrictionTarget] = useState<AccountRestriction | null>(null);
  const [revokeRestrictionReason, setRevokeRestrictionReason] = useState('');

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusReason, setStatusReason] = useState('');
  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [revokeSessionsOpen, setRevokeSessionsOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetReason, setResetReason] = useState('');
  const [resetResult, setResetResult] = useState<{ status: string; message: string } | null>(null);

  const [notifyDrawerOpen, setNotifyDrawerOpen] = useState(false);
  const [notifyForm, setNotifyForm] = useState({
    title: '',
    message: '',
    type: 'INFO' as 'INFO' | 'IMPORTANT' | 'UPDATE' | 'ACHIEVEMENT',
    linkUrl: '',
    linkText: '',
  });

  // Notes state
  const [newNoteText, setNewNoteText] = useState('');
  const [editingNote, setEditingNote] = useState<AdminUserNote | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [showArchivedNotes, setShowArchivedNotes] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const loadDetail = useCallback(async () => {
    if (!uid) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    setError(null);
    try {
      const [res, restrRes] = await Promise.all([
        fetchAdminUserDetail(uid),
        fetchUserRestrictions(uid).catch(() => ({ restrictions: [] })),
      ]);
      setDetail(res);
      setRestrictions(restrRes.restrictions || []);
      setEditForm({
        displayName: res.profile.displayName || '',
        institution: res.profile.institution || '',
        course: res.profile.course || '',
        yearOfStudy: res.profile.yearOfStudy || '',
        experienceLevel: res.profile.experienceLevel || '',
        preferredLanguage: res.profile.preferredLanguage || 'english',
      });
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load user workspace.');
      }
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useLiveRefresh('users account certificate examination support billing', loadDetail, 90);

  const copyText = (val: string, key: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleSaveProfile = async () => {
    setSubmitting(true);
    try {
      await updateAdminUserProfile(uid, editForm);
      setEditDrawerOpen(false);
      showToast('success', 'Learner profile updated and audited.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!detail) return;
    const nextStatus = detail.profile.status === 'active' ? 'suspended' : 'active';
    if (nextStatus === 'suspended' && statusReason.trim().length < 5) {
      showToast('error', 'Please enter a reason (min 5 characters) for suspension.');
      return;
    }
    setSubmitting(true);
    try {
      await setAdminUserStatus(uid, nextStatus, statusReason.trim() || undefined);
      setStatusModalOpen(false);
      setStatusReason('');
      showToast('success', `Account ${nextStatus === 'suspended' ? 'suspended' : 'restored'} successfully.`);
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFlag = async () => {
    if (!detail) return;
    const nextFlagged = !detail.profile.flagged;
    setSubmitting(true);
    try {
      await setAdminUserFlag(uid, nextFlagged, flagReason.trim() || undefined);
      setFlagModalOpen(false);
      setFlagReason('');
      showToast('success', nextFlagged ? 'Account flagged for review.' : 'Review flag removed.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update flag.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAiRestricted = async () => {
    if (!detail) return;
    const next = !detail.aiUsage.isRestricted;
    setSubmitting(true);
    try {
      await setAdminUserAiRestricted(uid, next);
      showToast('success', next ? 'Ask Bitty AI access restricted for this user.' : 'Ask Bitty AI access restored.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update AI restriction.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeSessions = async () => {
    setSubmitting(true);
    try {
      const res = await revokeAdminUserSessions(uid);
      setRevokeSessionsOpen(false);
      showToast('success', res.message || 'Session revocation recorded.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (resetReason.trim().length < 5) {
      showToast('error', 'Please enter a brief administrative reason (min 5 characters).');
      return;
    }
    setSubmitting(true);
    setResetResult(null);
    try {
      const res = await sendAdminPasswordReset({ uid, reason: resetReason.trim() });
      setResetResult({ status: res.status, message: res.message });
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to request password reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRestriction = async () => {
    if (restrictionForm.internalReason.trim().length < 5 || restrictionForm.studentReason.trim().length < 5) {
      showToast('error', 'Both internal and student-visible reasons must be at least 5 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await createUserRestriction(uid, {
        category: restrictionForm.category,
        durationPreset: restrictionForm.durationPreset,
        customExpiresAt: restrictionForm.durationPreset === 'custom' ? restrictionForm.customExpiresAt || null : null,
        internalReason: restrictionForm.internalReason.trim(),
        studentReason: restrictionForm.studentReason.trim(),
      });
      setRestrictionDrawerOpen(false);
      setRestrictionForm({
        category: 'temporary_restriction',
        durationPreset: '24h',
        customExpiresAt: '',
        internalReason: '',
        studentReason: '',
      });
      showToast('success', 'Account restriction applied and learner notified.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to apply restriction.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeRestriction = async () => {
    if (!revokeRestrictionTarget) return;
    if (revokeRestrictionReason.trim().length < 3) {
      showToast('error', 'Provide a brief reason for lifting this restriction.');
      return;
    }
    setSubmitting(true);
    try {
      await revokeUserRestriction(uid, revokeRestrictionTarget.restrictionId, revokeRestrictionReason.trim());
      setRevokeRestrictionTarget(null);
      setRevokeRestrictionReason('');
      showToast('success', 'Restriction lifted successfully.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to lift restriction.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddNote = async () => {
    if (newNoteText.trim().length < 3) return;
    setSubmitting(true);
    try {
      await addAdminUserNote(uid, newNoteText.trim());
      setNewNoteText('');
      showToast('success', 'Internal note saved (never visible to learner).');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateNote = async () => {
    if (!editingNote || editingNoteText.trim().length < 3) return;
    setSubmitting(true);
    try {
      await updateAdminUserNote(uid, editingNote.noteId, editingNoteText.trim());
      setEditingNote(null);
      setEditingNoteText('');
      showToast('success', 'Internal note updated with edit history.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveNote = async (noteId: string) => {
    setSubmitting(true);
    try {
      await archiveAdminUserNote(uid, noteId);
      showToast('success', 'Internal note archived.');
      await loadDetail();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to archive note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notifyForm.title.trim() || !notifyForm.message.trim()) {
      showToast('error', 'Title and message are required.');
      return;
    }
    setSubmitting(true);
    try {
      await createAdminAnnouncement({
        targetAudience: 'USER',
        targetUid: uid,
        type: notifyForm.type,
        category: 'account',
        title: notifyForm.title.trim(),
        message: notifyForm.message.trim(),
        linkUrl: notifyForm.linkUrl.trim() || undefined,
        linkText: notifyForm.linkText.trim() || undefined,
        status: 'published',
        displayMode: 'inbox',
      });
      setNotifyDrawerOpen(false);
      setNotifyForm({ title: '', message: '', type: 'INFO', linkUrl: '', linkText: '' });
      showToast('success', 'Notification delivered to learner inbox.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to send notification.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 rounded-lg bg-[#F5F2FB] animate-pulse" />
        <div className="h-32 rounded-2xl bg-white border border-[#E4E0F0] animate-pulse" />
        <div className="h-64 rounded-2xl bg-white border border-[#E4E0F0] animate-pulse" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-md mx-auto my-12 bg-white border border-[#E4E0F0] rounded-2xl p-8 text-center">
        <span className="inline-block text-[11px] font-mono font-semibold uppercase px-2.5 py-1 rounded bg-[#F1EDFF] text-[#522EE0] border border-[#CBC4E3] mb-3">
          404 Not Found
        </span>
        <h1 className="text-xl font-bold text-[#141329] mb-2">User record not found</h1>
        <p className="text-sm text-[#5C5A76] mb-6">
          No learner matching UID <code className="font-mono text-xs">{uid}</code> exists in Learnbit server storage or certification records.
        </p>
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Users
        </Link>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="p-6 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239] space-y-3">
        <p>{error || 'Unable to display user details.'}</p>
        <button
          type="button"
          onClick={() => void loadDetail()}
          className="px-3.5 py-1.5 rounded-lg bg-white border border-[#F5C6D6] text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const p = detail.profile;
  const activeRestrictions = restrictions.filter((r) => r.status === 'active');
  const visibleNotes = (detail.internalNotes || []).filter((n) => (showArchivedNotes ? true : !n.archived));

  return (
    <div className="space-y-5">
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

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5A76] hover:text-[#141329]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Users
        </Link>
        <button
          type="button"
          onClick={() => void loadDetail()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Profile Header + Contextual Operational Actions */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-[#141329] truncate">
                {p.displayName || 'Learner'}
              </h1>
              <StatusBadge label={p.role} tone="violet" />
              <StatusBadge label={p.status} />
              {p.flagged && <StatusBadge label="Flagged" tone="amber" />}
              {detail.aiUsage.isRestricted && <StatusBadge label="AI Restricted" tone="rose" />}
              {activeRestrictions.length > 0 && (
                <StatusBadge label={`${activeRestrictions.length} Active Restriction${activeRestrictions.length > 1 ? 's' : ''}`} tone="amber" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C5A76]">
              {p.email && (
                <button
                  type="button"
                  onClick={() => copyText(p.email, 'email')}
                  className="inline-flex items-center gap-1 hover:text-[#522EE0] cursor-pointer"
                >
                  {p.email}
                  {copiedKey === 'email' ? <Check className="w-3 h-3 text-[#087F5B]" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => copyText(p.uid, 'uid')}
                className="inline-flex items-center gap-1 font-mono hover:text-[#522EE0] cursor-pointer"
              >
                UID: {p.uid}
                {copiedKey === 'uid' ? <Check className="w-3 h-3 text-[#087F5B]" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>
          <div className="text-left sm:text-right text-xs text-[#5C5A76] font-mono shrink-0">
            <div>Source: {p.source === 'directory' ? 'Server Directory' : 'Certification Store'}</div>
            {p.createdAt && (
              <div className="mt-1">
                Joined: {new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
            )}
          </div>
        </div>

        {/* Operational Action Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#E4E0F0]">
          {canEditProfile && (
            <button
              type="button"
              onClick={() => setEditDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#CBC4E3] text-xs font-semibold text-[#141329] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#522EE0]" />
              Edit Profile
            </button>
          )}
          {canManageAccess && (
            <button
              type="button"
              onClick={() => setRestrictionDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF7DA] border border-[#F3D999] text-xs font-semibold text-[#7C3A06] cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Apply Restriction
            </button>
          )}
          {canManageAccess && (
            <button
              type="button"
              onClick={() => setFlagModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              {p.flagged ? 'Remove Flag' : 'Flag Account'}
            </button>
          )}
          {canManageAccess && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleToggleAiRestricted()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {detail.aiUsage.isRestricted ? 'Restore AI Access' : 'Restrict AI Access'}
            </button>
          )}
          {canManageAccess && (
            <button
              type="button"
              onClick={() => {
                setResetResult(null);
                setResetReason('');
                setResetModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F1EDFF] border border-[#CBC4E3] text-xs font-semibold text-[#522EE0] cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Send Password Reset
            </button>
          )}
          {canManageAccess && (
            <button
              type="button"
              onClick={() => setRevokeSessionsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Revoke Sessions
            </button>
          )}
          {canNotify && (
            <button
              type="button"
              onClick={() => setNotifyDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F1EDFF] hover:bg-[#E7E0FF] border border-[#CBC4E3] text-xs font-semibold text-[#522EE0] cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Send Notice
            </button>
          )}
          {canSuspend && (
            <button
              type="button"
              onClick={() => setStatusModalOpen(true)}
              className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                p.status === 'active'
                  ? 'bg-[#FDECF3] hover:bg-[#FAD6E4] border-[#F5C6D6] text-[#B91C1C]'
                  : 'bg-[#F3FCDD] hover:bg-[#E6F9C3] border-[#C9E9A8] text-[#087F5B]'
              }`}
            >
              {p.status === 'active' ? <ShieldAlert className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              {p.status === 'active' ? 'Suspend Account' : 'Restore Account'}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {TABS.filter((t) => !t.superAdminOnly || isSuperAdmin).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#6842FA] text-white'
                  : 'bg-white text-[#363450] border border-[#E4E0F0] hover:bg-[#F5F2FB]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
              {t.id === 'restrictions' && activeRestrictions.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#FFF7DA] text-[#7C3A06]">
                  {activeRestrictions.length}
                </span>
              )}
              {t.id === 'notes' && visibleNotes.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#F5F2FB] text-[#522EE0]">
                  {visibleNotes.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3 text-sm">
              <h2 className="text-sm font-bold text-[#141329] mb-2">Account Profile</h2>
              {[
                ['Display Name', p.displayName || '—'],
                ['Institution', p.institution || 'Not provided'],
                ['Course / Program', p.course || 'Not provided'],
                ['Year of Study', p.yearOfStudy || 'Not provided'],
                ['Experience Level', p.experienceLevel || 'Not provided'],
                ['Preferred Language', p.preferredLanguage || 'English'],
                ['Email Verified', p.emailVerified === undefined ? 'Not permitted / unavailable' : p.emailVerified ? 'Verified' : 'Unverified'],
              ].map(([label, val]) => (
                <div key={label} className="flex justify-between py-2 border-b border-[#E4E0F0] last:border-b-0">
                  <span className="text-[#5C5A76]">{label}</span>
                  <span className="font-medium text-[#141329] capitalize">{val}</span>
                </div>
              ))}
              {Array.isArray(p.providerIds) && p.providerIds.length > 0 && (
                <div className="flex justify-between items-center gap-3 py-2 border-t border-[#E4E0F0]">
                  <span className="text-[#5C5A76]">Linked Providers</span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {p.providerIds.map((pid) => (
                      <span
                        key={pid}
                        className="px-2 py-0.5 rounded bg-[#F5F2FB] border border-[#E4E0F0] font-mono text-[11px] text-[#363450]"
                      >
                        {pid}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4 text-sm">
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-[#141329] mb-2">Ask Bitty Usage (Server Quota)</h2>
                <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
                  <span className="text-[#5C5A76]">Daily Limit</span>
                  <span className="font-mono font-semibold text-[#141329]">{detail.aiUsage.dailyLimit}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
                  <span className="text-[#5C5A76]">Used Today</span>
                  <span className="font-mono font-semibold text-[#141329]">{detail.aiUsage.dailyUsed}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#E4E0F0]">
                  <span className="text-[#5C5A76]">Remaining Today</span>
                  <span className="font-mono font-semibold text-[#087F5B]">{detail.aiUsage.dailyRemaining}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#5C5A76]">AI Access Status</span>
                  <StatusBadge label={detail.aiUsage.isRestricted ? 'restricted' : 'active'} tone={detail.aiUsage.isRestricted ? 'rose' : 'emerald'} />
                </div>
              </div>
              {p.suspensionReason && (
                <div className="p-3.5 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">
                  <div className="font-bold mb-1">Suspension Reason</div>
                  <p>{p.suspensionReason}</p>
                </div>
              )}
              {p.flagged && p.flagReason && (
                <div className="p-3.5 rounded-xl bg-[#FFF7DA] border border-[#F3D999] text-xs text-[#7C3A06]">
                  <div className="font-bold mb-1">Review Flag Reason</div>
                  <p>{p.flagReason}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'learning' && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#141329]">Certification Curriculum Progress</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
                <span className="text-xs text-[#5C5A76]">Completed Lessons</span>
                <div className="text-2xl font-bold font-mono text-[#141329] mt-1">
                  {detail.learning.completedLessonsCount} / {detail.learning.requiredLessonsCount}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
                <span className="text-xs text-[#5C5A76]">Completion %</span>
                <div className="text-2xl font-bold font-mono text-[#522EE0] mt-1">
                  {detail.learning.completionPercent}%
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
                <span className="text-xs text-[#5C5A76]">Confirmed Certificate Name</span>
                <div className="text-sm font-semibold text-[#141329] mt-2">
                  {detail.learning.confirmedCertificateName || 'Not confirmed yet'}
                </div>
              </div>
            </div>
            {detail.learning.dataAvailabilityNote && (
              <div className="p-3.5 rounded-xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-start gap-2.5 text-xs text-[#363450]">
                <Info className="w-4 h-4 text-[#522EE0] shrink-0 mt-0.5" />
                <p>{detail.learning.dataAvailabilityNote}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'exams' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141329]">Formal Examination History</h2>
              <Link to="/admin/examinations" className="text-xs font-semibold text-[#522EE0] hover:underline">
                Open Examination Console
              </Link>
            </div>
            {detail.exams.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C5A76]">No formal examination attempts recorded for this account.</p>
            ) : (
              <div className="divide-y divide-[#E4E0F0]">
                {detail.exams.map((ex) => (
                  <div key={ex.attemptId} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-semibold text-[#141329]">{ex.courseTitle}</div>
                      <div className="text-xs font-mono text-[#5C5A76] mt-0.5">
                        Attempt {ex.attemptId} · {new Date(ex.startedAt).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {ex.scorePercent !== null && (
                        <span className="font-mono font-bold text-[#141329]">{ex.scorePercent}%</span>
                      )}
                      <StatusBadge label={ex.passed ? 'passed' : ex.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'certificates' && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#141329]">Issued Certificates</h2>
            {detail.certificates.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C5A76]">No certificates issued to this account yet.</p>
            ) : (
              <div className="divide-y divide-[#E4E0F0]">
                {detail.certificates.map((cert) => (
                  <div key={cert.certificateId} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-semibold text-[#141329]">{cert.courseTitle}</div>
                      <div className="text-xs font-mono text-[#5C5A76] mt-0.5">
                        {cert.certificateId} · Verify ID: {cert.verificationId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <StatusBadge label={cert.status} />
                      <Link
                        to={`/admin/certificates/${encodeURIComponent(cert.certificateId)}`}
                        className="text-xs font-semibold text-[#522EE0] hover:underline"
                      >
                        Manage
                      </Link>
                      <Link
                        to={`/verify/${encodeURIComponent(cert.verificationId)}`}
                        className="text-xs font-semibold text-[#363450] hover:underline"
                      >
                        Verify
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'billing' && isSuperAdmin && (
          <LearnerAccessControl
            uid={uid}
            onUpdated={(kind, msg) => {
              showToast(kind, msg);
              if (kind === 'success') void loadDetail();
            }}
          />
        )}

        {activeTab === 'restrictions' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141329]">Account Restrictions History</h2>
              {canManageAccess && (
                <button
                  type="button"
                  onClick={() => setRestrictionDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Apply Restriction
                </button>
              )}
            </div>
            {restrictions.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C5A76]">No restrictions have ever been placed on this account.</p>
            ) : (
              <div className="space-y-3">
                {restrictions.map((r) => (
                  <div key={r.restrictionId} className="p-4 rounded-xl border border-[#E4E0F0] bg-[#FCFAF6] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge label={r.category} tone={r.status === 'active' ? 'amber' : 'neutral'} />
                        <StatusBadge label={r.status} tone={r.status === 'active' ? 'rose' : 'emerald'} />
                      </div>
                      {r.status === 'active' && canManageAccess && (
                        <button
                          type="button"
                          onClick={() => {
                            setRevokeRestrictionTarget(r);
                            setRevokeRestrictionReason('');
                          }}
                          className="text-xs font-semibold text-[#522EE0] hover:underline cursor-pointer"
                        >
                          Lift Restriction
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="font-mono uppercase text-[10px] text-[#5C5A76]">Student-visible reason</span>
                        <p className="text-[#141329] mt-0.5">{r.studentReason}</p>
                      </div>
                      <div>
                        <span className="font-mono uppercase text-[10px] text-[#5C5A76]">Internal reason (admin-only)</span>
                        <p className="text-[#363450] mt-0.5">{r.internalReason}</p>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-[#5C5A76] flex flex-wrap gap-3">
                      <span>Applied: {new Date(r.createdAt).toLocaleString('en-IN')}</span>
                      <span>Expires: {r.expiresAt ? new Date(r.expiresAt).toLocaleString('en-IN') : 'Manual lift required'}</span>
                      {r.revokedAt && <span>Lifted: {new Date(r.revokedAt).toLocaleString('en-IN')} ({r.revokeReason})</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#141329]">Internal Staff Notes</h2>
                <p className="text-xs text-[#5C5A76]">Strictly admin-only. Never exposed to the learner or public APIs.</p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#5C5A76] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchivedNotes}
                  onChange={(e) => setShowArchivedNotes(e.target.checked)}
                />
                Show archived
              </label>
            </div>

            {canManageNotes && (
              <div className="space-y-2 p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
                <textarea
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  rows={3}
                  placeholder="Add an internal operational note about this learner..."
                  className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329] focus:outline-none focus:ring-2 focus:ring-[#6842FA]/30"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={submitting || newNoteText.trim().length < 3}
                    onClick={() => void handleAddNote()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6842FA] hover:bg-[#522EE0] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Save Internal Note
                  </button>
                </div>
              </div>
            )}

            {visibleNotes.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C5A76]">No internal notes recorded for this learner.</p>
            ) : (
              <div className="space-y-3">
                {visibleNotes.map((note) => (
                  <div
                    key={note.noteId}
                    className={`p-4 rounded-xl border space-y-2 ${
                      note.archived ? 'bg-[#F5F2FB] border-[#E4E0F0] opacity-75' : 'bg-white border-[#CBC4E3]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#141329]">{note.authorName}</span>
                        <span className="font-mono text-[#5C5A76]">{new Date(note.createdAt).toLocaleString('en-IN')}</span>
                        {note.archived && <StatusBadge label="archived" tone="neutral" />}
                        {note.updatedAt && <span className="font-mono text-[10px] text-[#522EE0]">edited</span>}
                      </div>
                      {canManageNotes && !note.archived && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNote(note);
                              setEditingNoteText(note.content);
                            }}
                            className="inline-flex items-center gap-1 text-[#522EE0] hover:underline cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleArchiveNote(note.noteId)}
                            className="inline-flex items-center gap-1 text-[#5C5A76] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Archive className="w-3 h-3" /> Archive
                          </button>
                        </div>
                      )}
                    </div>
                    {editingNote?.noteId === note.noteId ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          rows={3}
                          className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingNote(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#E4E0F0] text-xs font-semibold text-[#5C5A76] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleUpdateNote()}
                            className="px-3 py-1.5 rounded-lg bg-[#6842FA] text-white text-xs font-semibold cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[#363450] whitespace-pre-wrap">{note.content}</p>
                    )}
                    {note.history && note.history.length > 0 && (
                      <p className="text-[11px] font-mono text-[#5C5A76]">
                        {note.history.length} previous revision{note.history.length > 1 ? 's' : ''} preserved
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#141329]">User-scoped Audit Activity</h2>
            {(detail.auditTrail || []).length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C5A76]">No recent audit trail entries linked to this user.</p>
            ) : (
              <div className="divide-y divide-[#E4E0F0]">
                {detail.auditTrail!.map((ev) => (
                  <div key={ev.eventId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-semibold text-[#522EE0]">{ev.action}</span>
                    </div>
                    <span className="font-mono text-[#5C5A76]">
                      {new Date(ev.timestamp).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Profile Drawer */}
      <ActionDrawer
        open={editDrawerOpen}
        onClose={() => setEditDrawerOpen(false)}
        title="Edit Learner Profile"
        subtitle="Only permitted profile fields can be updated. Roles, exam scores, and certificates are strictly protected."
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditDrawerOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSaveProfile()}
              className="px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving…' : 'Save Profile'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {[
            { key: 'displayName', label: 'Display Name' },
            { key: 'institution', label: 'Institution' },
            { key: 'course', label: 'Course / Program' },
            { key: 'yearOfStudy', label: 'Year of Study' },
            { key: 'experienceLevel', label: 'Experience Level' },
            { key: 'preferredLanguage', label: 'Preferred Language' },
          ].map((field) => (
            <label key={field.key} className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">{field.label}</span>
              <input
                type="text"
                value={editForm[field.key as keyof typeof editForm]}
                onChange={(e) => setEditForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
              />
            </label>
          ))}
        </div>
      </ActionDrawer>

      {/* Apply Restriction Drawer */}
      <ActionDrawer
        open={restrictionDrawerOpen}
        onClose={() => setRestrictionDrawerOpen(false)}
        title="Apply Account Restriction"
        subtitle="Creates a durable, audited restriction with separate internal and student-visible reasons."
        footer={
          <>
            <button
              type="button"
              onClick={() => setRestrictionDrawerOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleAddRestriction()}
              className="px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Applying…' : 'Apply Restriction'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Restriction Category</span>
            <select
              value={restrictionForm.category}
              onChange={(e) => setRestrictionForm((f) => ({ ...f, category: e.target.value as AccountRestrictionCategory }))}
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
            >
              {RESTRICTION_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Duration</span>
            <select
              value={restrictionForm.durationPreset}
              onChange={(e) => setRestrictionForm((f) => ({ ...f, durationPreset: e.target.value as typeof f.durationPreset }))}
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
            >
              <option value="1h">1 Hour</option>
              <option value="24h">24 Hours</option>
              <option value="3d">3 Days</option>
              <option value="7d">7 Days</option>
              <option value="30d">30 Days</option>
              <option value="custom">Custom Expiry</option>
              <option value="manual">Manual Lift Required</option>
            </select>
          </label>
          {restrictionForm.durationPreset === 'custom' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#363450]">Expires At</span>
              <input
                type="datetime-local"
                value={restrictionForm.customExpiresAt}
                onChange={(e) => setRestrictionForm((f) => ({ ...f, customExpiresAt: e.target.value }))}
                className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
              />
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Student-visible Reason</span>
            <textarea
              rows={2}
              value={restrictionForm.studentReason}
              onChange={(e) => setRestrictionForm((f) => ({ ...f, studentReason: e.target.value }))}
              placeholder="Explain clearly and respectfully why this access is restricted."
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Internal Reason (Admin-Only)</span>
            <textarea
              rows={2}
              value={restrictionForm.internalReason}
              onChange={(e) => setRestrictionForm((f) => ({ ...f, internalReason: e.target.value }))}
              placeholder="Internal investigation notes (never shown to learner)."
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
        </div>
      </ActionDrawer>

      {/* Send Notice Drawer */}
      <ActionDrawer
        open={notifyDrawerOpen}
        onClose={() => setNotifyDrawerOpen(false)}
        title="Send Notice to Learner"
        subtitle={`Delivered directly to ${p.displayName || p.email || p.uid}'s notification inbox.`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setNotifyDrawerOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSendNotification()}
              className="px-4 py-2 rounded-xl bg-[#6842FA] hover:bg-[#522EE0] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Sending…' : 'Send Notification'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Notice Type</span>
            <select
              value={notifyForm.type}
              onChange={(e) => setNotifyForm((f) => ({ ...f, type: e.target.value as typeof f.type }))}
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
            >
              <option value="INFO">Information</option>
              <option value="IMPORTANT">Important</option>
              <option value="UPDATE">Update</option>
              <option value="ACHIEVEMENT">Achievement</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Title</span>
            <input
              type="text"
              value={notifyForm.title}
              onChange={(e) => setNotifyForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Message</span>
            <textarea
              rows={4}
              value={notifyForm.message}
              onChange={(e) => setNotifyForm((f) => ({ ...f, message: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Internal Link Path (optional)</span>
            <input
              type="text"
              placeholder="/certificates/mine"
              value={notifyForm.linkUrl}
              onChange={(e) => setNotifyForm((f) => ({ ...f, linkUrl: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
        </div>
      </ActionDrawer>

      {/* Suspend / Restore Confirm Modal */}
      <ConfirmActionModal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={p.status === 'active' ? 'Suspend Account' : 'Restore Account'}
        description={
          p.status === 'active'
            ? 'Suspending blocks protected student operations while keeping public certificate verification intact.'
            : 'Restoring immediately re-enables access to protected Learnbit features.'
        }
        confirmLabel={p.status === 'active' ? 'Suspend Account' : 'Restore Account'}
        danger={p.status === 'active'}
        loading={submitting}
        onConfirm={() => void handleToggleStatus()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Reason {p.status === 'active' ? '(required)' : '(optional)'}</span>
          <textarea
            rows={3}
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
            placeholder="Record reason for audit trail..."
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
      </ConfirmActionModal>

      {/* Flag Confirm Modal */}
      <ConfirmActionModal
        open={flagModalOpen}
        onClose={() => setFlagModalOpen(false)}
        title={p.flagged ? 'Remove Review Flag' : 'Flag Account for Review'}
        confirmLabel={p.flagged ? 'Remove Flag' : 'Flag Account'}
        loading={submitting}
        onConfirm={() => void handleToggleFlag()}
      >
        {!p.flagged && (
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Flag Reason</span>
            <input
              type="text"
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="e.g., Duplicate identity check pending"
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
        )}
      </ConfirmActionModal>

      {/* Lift Restriction Modal */}
      <ConfirmActionModal
        open={Boolean(revokeRestrictionTarget)}
        onClose={() => setRevokeRestrictionTarget(null)}
        title="Lift Restriction"
        description="Removes this restriction immediately and records your reason in the audit log."
        confirmLabel="Lift Restriction"
        loading={submitting}
        onConfirm={() => void handleRevokeRestriction()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Reason</span>
          <input
            type="text"
            value={revokeRestrictionReason}
            onChange={(e) => setRevokeRestrictionReason(e.target.value)}
            placeholder="e.g., Resolved with learner support"
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
      </ConfirmActionModal>

      {/* Revoke Sessions Modal */}
      <ConfirmActionModal
        open={revokeSessionsOpen}
        onClose={() => setRevokeSessionsOpen(false)}
        title="Revoke Active Sessions"
        description="Requests Firebase token revocation for this account so the learner must sign in again. Requires Firebase Admin SDK in production."
        confirmLabel="Revoke Sessions"
        danger
        loading={submitting}
        onConfirm={() => void handleRevokeSessions()}
      />

      {/* Send Password Reset Modal */}
      <ConfirmActionModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Send Password Reset Email"
        description="Dispatches a standard Firebase password reset email to the learner's verified server email address. Raw reset links and tokens are never generated, stored, or displayed here."
        confirmLabel="Dispatch Reset Email"
        loading={submitting}
        onConfirm={() => void handleSendPasswordReset()}
      >
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Administrative Reason (required)</span>
          <textarea
            rows={2}
            value={resetReason}
            onChange={(e) => setResetReason(e.target.value)}
            placeholder="e.g., Learner requested help accessing account"
            className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
        {resetResult && (
          <div className="p-3 rounded-xl bg-[#F5F2FB] border border-[#CBC4E3] space-y-1.5 text-xs">
            <StatusBadge label={resetResult.status} />
            <p className="text-[#363450]">{resetResult.message}</p>
          </div>
        )}
      </ConfirmActionModal>
    </div>
  );
}
