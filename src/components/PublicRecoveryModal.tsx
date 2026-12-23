import React, { useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, X } from 'lucide-react';
import type { RecoveryCategory } from '../server/admin/adminTypes';

const CATEGORIES: Array<{ value: RecoveryCategory; label: string }> = [
  { value: 'FORGOT_PASSWORD', label: 'Forgot password / reset not working' },
  { value: 'RESET_EMAIL_NOT_RECEIVED', label: 'Reset email not received' },
  { value: 'EXPIRED_RESET_LINK', label: 'Expired reset link' },
  { value: 'GOOGLE_LOGIN_FAILURE', label: 'Google sign-in issue' },
  { value: 'EMAIL_VERIFICATION', label: 'Email verification help' },
  { value: 'ACCOUNT_RESTRICTED', label: 'Account restricted / suspended' },
  { value: 'OTHER', label: 'Other sign-in issue' },
];

export const PublicRecoveryModal: React.FC<{
  open: boolean;
  onClose: () => void;
  defaultEmail?: string;
}> = ({ open, onClose, defaultEmail = '' }) => {
  const [email, setEmail] = useState(defaultEmail);
  const [fullName, setFullName] = useState('');
  const [institution, setInstitution] = useState('');
  const [category, setCategory] = useState<RecoveryCategory>('FORGOT_PASSWORD');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  useEffect(() => {
    if (defaultEmail) setEmail(defaultEmail);
  }, [defaultEmail]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/recovery-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim() || undefined,
          institution: institution.trim() || undefined,
          category,
          description: description.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setError(body.error || 'Could not submit your request. Please try again.');
        return;
      }
      setSubmittedMsg(
        body.message ||
          'If an account matches your submission, our support team will review your request and follow up via email.',
      );
    } catch {
      setError('Unable to reach the recovery service right now. Please try again shortly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account access help"
    >
      <div className="fixed inset-0 bg-[#141329]/45 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-md bg-white border border-[#E4E0F0] rounded-[20px] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E0F0] flex items-center justify-between bg-[#FCFAF6]">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">Need Help Signing In?</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help dialog"
            className="p-1.5 rounded-lg text-[#5C5A76] hover:bg-[#F5F2FB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {submittedMsg ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-11 h-11 mx-auto rounded-full bg-[#F3FCDD] border border-[#C9E9A8] flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-[#087F5B]" />
              </div>
              <p className="text-sm text-[#363450] leading-relaxed">{submittedMsg}</p>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[42px] rounded-[10px] bg-[#141329] text-white text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <p className="text-xs text-[#5C5A76] leading-relaxed">
                Send a request to the Learnbit support team. For your security, never enter your password, OTP, or reset link here.
              </p>

              {error && (
                <div role="alert" className="rounded-[10px] border border-[#F5C6D6] bg-[#FDECF3] px-3 py-2 text-xs text-[#9F1239]">
                  {error}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#141329]">Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[40px] rounded-[10px] border border-[#CBC4E3] bg-[#FCFAF6] px-3 text-sm text-[#141329]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#141329]">Full Name (optional)</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[40px] rounded-[10px] border border-[#CBC4E3] bg-[#FCFAF6] px-3 text-sm text-[#141329]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#141329]">Institution (optional)</span>
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="w-full min-h-[40px] rounded-[10px] border border-[#CBC4E3] bg-[#FCFAF6] px-3 text-sm text-[#141329]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#141329]">Issue Type</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RecoveryCategory)}
                  className="w-full min-h-[40px] rounded-[10px] border border-[#CBC4E3] bg-white px-3 text-xs text-[#141329]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#141329]">How can we help?</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={600}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Briefly describe the sign-in issue (min 10 characters)…"
                  className="w-full rounded-[10px] border border-[#CBC4E3] bg-[#FCFAF6] p-3 text-xs text-[#141329]"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-[10px] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-[10px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Submitting…' : 'Send Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
