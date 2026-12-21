import React, { useState } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { useAuth, getFriendlyAuthError } from '../services/AuthContext';

interface DeleteAccountModalProps {
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  open,
  onClose,
  onDeleted,
}) => {
  const { user, deleteAccount } = useAuth();
  const [confirmWord, setConfirmWord] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open || !user) return null;

  const hasPasswordProvider = user.providerIds.includes('password');
  const hasGoogleProvider = user.providerIds.includes('google.com');
  const isWordConfirmed = confirmWord.trim().toUpperCase() === 'DELETE';

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isWordConfirmed || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await deleteAccount({
        currentPassword: hasPasswordProvider ? currentPassword : undefined,
        useGoogleReauth: !hasPasswordProvider && hasGoogleProvider,
      });
      onClose();
      onDeleted();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] max-w-md w-full p-6 sm:p-8 shadow-[0_20px_50px_rgba(20,33,61,0.18)] space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute top-5 right-5 p-2 text-[#52615D] hover:text-[#14213D] rounded-full hover:bg-[#F9FAF7] transition-colors disabled:opacity-40 cursor-pointer"
          aria-label="Cancel account deletion"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="w-12 h-12 rounded-[14px] bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center text-[#991B1B]">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h2 id="delete-account-modal-title" className="text-xl font-extrabold text-[#14213D] tracking-tight">
            Permanently Delete Account
          </h2>
          <p className="text-xs text-[#52615D] leading-relaxed">
            This removes your Firebase login, profile, cloud lessons, study notes, quiz history, saved projects, AI chats, and browser caches. This action cannot be undone.
          </p>
          <p className="text-[11px] text-[#52615D] leading-relaxed bg-[#F9FAF7] border border-[#DCE4DF] rounded-[12px] p-3">
            Note: Public verification IDs for any already-issued certificates remain verifiable for credential integrity unless you request revocation.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleConfirmDelete} className="space-y-4">
          {hasPasswordProvider && (
            <div className="space-y-1.5">
              <label
                htmlFor="delete-account-password"
                className="block text-xs font-semibold text-[#14213D]"
              >
                Current Password
              </label>
              <input
                id="delete-account-password"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your password to verify"
                className="w-full min-h-[42px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] focus:bg-white"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="delete-account-confirm-word"
              className="block text-xs font-semibold text-[#14213D]"
            >
              Type <span className="font-mono font-bold text-[#991B1B]">DELETE</span> to confirm
            </label>
            <input
              id="delete-account-confirm-word"
              type="text"
              required
              autoComplete="off"
              value={confirmWord}
              onChange={(e) => setConfirmWord(e.target.value)}
              placeholder="DELETE"
              className="w-full min-h-[42px] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 text-sm font-mono text-[#14213D] focus:outline-none focus:border-[#991B1B] focus:bg-white"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#334155] hover:border-[#086B57] cursor-pointer disabled:opacity-50"
            >
              Keep Account
            </button>
            <button
              type="submit"
              disabled={!isWordConfirmed || submitting || (hasPasswordProvider && !currentPassword)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Deleting…</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {!hasPasswordProvider && hasGoogleProvider
                      ? 'Verify with Google & Delete'
                      : 'Delete Forever'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
