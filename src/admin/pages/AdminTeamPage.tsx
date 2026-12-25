import { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, RefreshCw, Shield, Trash2 } from 'lucide-react';
import {
  createAdminTeamMember,
  fetchAdminTeam,
  revokeAdminTeamMember,
  updateAdminTeamMember,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { ActionDrawer, ConfirmActionModal, StatusBadge } from '../components/AdminActionPrimitives';
import type { AdminMembership, AdminMembershipStatus, AdminRole } from '../../server/admin/adminTypes';

export function AdminTeamPage() {
  const { hasPermission, adminUser } = useAdminAuth();
  const canManage = hasPermission('admins.manage');

  const [members, setMembers] = useState<AdminMembership[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([
    'SUPER_ADMIN',
    'SUPPORT_ADMIN',
    'CERTIFICATE_ADMIN',
    'CONTENT_ADMIN',
    'VIEWER',
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMembership | null>(null);
  const [form, setForm] = useState({
    uid: '',
    email: '',
    displayName: '',
    role: 'SUPPORT_ADMIN' as AdminRole,
    status: 'ACTIVE' as AdminMembershipStatus,
    notes: '',
  });
  const [revokeTarget, setRevokeTarget] = useState<AdminMembership | null>(null);
  const [busy, setBusy] = useState(false);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminTeam();
      setMembers(res.members || []);
      if (res.availableRoles?.length) setRoles(res.availableRoles);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin team.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh('account system', load, 120);

  const openCreate = () => {
    setEditing(null);
    setForm({ uid: '', email: '', displayName: '', role: 'SUPPORT_ADMIN', status: 'ACTIVE', notes: '' });
    setDrawerOpen(true);
  };

  const openEdit = (m: AdminMembership) => {
    setEditing(m);
    setForm({
      uid: m.uid,
      email: m.email,
      displayName: m.displayName || '',
      role: m.role,
      status: m.status,
      notes: m.notes || '',
    });
    setDrawerOpen(true);
  };

  const handleSave = async () => {
    setBusy(true);
    try {
      if (editing) {
        await updateAdminTeamMember(editing.uid, {
          role: form.role,
          status: form.status,
          displayName: form.displayName.trim() || undefined,
          notes: form.notes.trim() || undefined,
        });
        showToast('success', 'Team member updated.');
      } else {
        if (!form.uid.trim() || !form.email.trim()) {
          showToast('error', 'Firebase UID and verified email are required.');
          setBusy(false);
          return;
        }
        await createAdminTeamMember({
          uid: form.uid.trim(),
          email: form.email.trim(),
          displayName: form.displayName.trim() || undefined,
          role: form.role,
          status: form.status,
          notes: form.notes.trim() || undefined,
        });
        showToast('success', 'Administrator added and audited.');
      }
      setDrawerOpen(false);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Operation denied by server policy.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      await revokeAdminTeamMember(revokeTarget.uid);
      setRevokeTarget(null);
      showToast('success', 'Administrator access revoked.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to revoke member.');
    } finally {
      setBusy(false);
    }
  };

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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Admin Team & Roles</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Server-authoritative RBAC memberships. Bootstrap Super Admin and the last active Super Admin are protected against removal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Member
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl bg-[#F5F2FB] animate-pulse" />)}
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5C5A76]">No admin team records returned.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FCFAF6] border-b border-[#E4E0F0] text-left text-[11px] font-mono uppercase text-[#5C5A76]">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Assigned</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0F0]">
                {members.map((m) => (
                  <tr key={m.uid} className="hover:bg-[#FCFAF6]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#6842FA] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#141329] flex items-center gap-2">
                            {m.displayName || m.email}
                            {m.uid === adminUser?.uid && (
                              <span className="text-[10px] font-mono text-[#522EE0]">(You)</span>
                            )}
                          </div>
                          <div className="text-xs text-[#5C5A76] truncate">{m.email}</div>
                          <div className="text-[10px] font-mono text-[#5C5A76]">UID: {m.uid}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={m.role} tone="violet" />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={m.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-[#5C5A76] whitespace-nowrap">
                      {new Date(m.assignedAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {canManage ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E0F0] hover:bg-[#F5F2FB] text-xs font-semibold text-[#363450] cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          {m.status !== 'REVOKED' && m.uid !== adminUser?.uid && (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(m)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#F5C6D6] hover:bg-[#FDECF3] text-xs font-semibold text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Revoke
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[#5C5A76]">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ActionDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Team Member' : 'Add Admin Team Member'}
        subtitle="Changes are enforced server-side and recorded in the audit log."
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#CBC4E3] text-xs font-semibold text-[#363450] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Saving…' : editing ? 'Save Changes' : 'Add Member'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {!editing && (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#363450]">Firebase UID</span>
                <input
                  type="text"
                  value={form.uid}
                  onChange={(e) => setForm((f) => ({ ...f, uid: e.target.value }))}
                  className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm font-mono text-[#141329]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#363450]">Verified Email</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
                />
              </label>
            </>
          )}
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Display Name</span>
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Role</span>
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as AdminRole }))}
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
            >
              {roles.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Membership Status</span>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as AdminMembershipStatus }))}
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
            >
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Internal Notes</span>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
        </div>
      </ActionDrawer>

      <ConfirmActionModal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="Revoke Administrator Access"
        description={`Immediately revoke panel access for ${revokeTarget?.email}. Server guards prevent revoking bootstrap or the last active Super Admin.`}
        confirmLabel="Revoke Access"
        danger
        loading={busy}
        onConfirm={() => void handleRevoke()}
      />
    </div>
  );
}
