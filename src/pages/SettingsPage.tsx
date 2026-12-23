import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, getFriendlyAuthError } from '../services/AuthContext';
import {
  Settings,
  Cloud,
  Download,
  ArrowLeft,
  CheckCircle2,
  User,
  Shield,
  Sliders,
  Eye,
  LogOut,
  Trash2,
  KeyRound,
  MonitorOff,
} from 'lucide-react';
import { readLearningProgress, readQuizResults, readGuidedJourney } from '../services/storage';
import {
  readAcademyProgress,
  readBookmarks,
  readStudyNotes,
  readRevisionSchedule,
} from '../learning/services/curriculumStorage';
import { useAskLearnML } from '../services/AskLearnMLContext';
import { DeleteAccountModal } from '../components/DeleteAccountModal';

export const SettingsPage: React.FC = () => {
  const {
    user,
    emailVerified,
    resendVerificationEmail,
    syncStatus,
    logout,
    revokeAllSessions,
    sendPasswordReset,
    changePassword,
  } = useAuth();
  const { preferences: tutorPrefs, setCloudHistoryEnabled, clearAllHistory } = useAskLearnML();
  const [aiCleared, setAiCleared] = useState(false);
  const navigate = useNavigate();
  const [exported, setExported] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [changingPassword, setChangingPassword] = useState(false);

  // Preferences
  const [language, setLanguage] = useState<'English' | 'Hinglish'>('English');
  const [mode, setMode] = useState<'guided' | 'free'>('guided');
  const [dailyGoal, setDailyGoal] = useState('20 mins');
  const [timezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  );

  // Accessibility
  const [reducedMotion, setReducedMotion] = useState(false);
  const [textSize, setTextSize] = useState<'normal' | 'comfortable'>('normal');

  useEffect(() => {
    try {
      const storedLang = localStorage.getItem('learnml_pref_language');
      if (storedLang === 'Hinglish' || storedLang === 'English') setLanguage(storedLang);
      const storedGoal = localStorage.getItem('learnml_pref_goal');
      if (storedGoal) setDailyGoal(storedGoal);
      const storedReduced = localStorage.getItem('learnml_reduced_motion');
      if (storedReduced === 'true') setReducedMotion(true);
      const storedText = localStorage.getItem('learnml_text_size');
      if (storedText === 'comfortable') setTextSize('comfortable');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const hasPasswordProvider = Boolean(user?.providerIds.includes('password'));

  const handleSavePreferences = () => {
    try {
      localStorage.setItem('learnml_pref_language', language);
      localStorage.setItem('learnml_pref_goal', dailyGoal);
      localStorage.setItem('learnml_reduced_motion', String(reducedMotion));
      localStorage.setItem('learnml_text_size', textSize);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      // Ignore storage errors
    }
  };

  const handleExportData = () => {
    try {
      const data = {
        app: 'Learnbit',
        version: '2.0.0',
        user: user
          ? { uid: user.uid, email: user.email, displayName: user.displayName }
          : null,
        learningProgress: readLearningProgress(),
        academyProgress: readAcademyProgress(),
        quizResults: readQuizResults(),
        guidedJourney: readGuidedJourney(),
        studyNotes: readStudyNotes(),
        bookmarks: readBookmarks(),
        revisionSchedule: readRevisionSchedule(),
        exportedAt: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `learnbit-student-data-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExported(true);
      setTimeout(() => setExported(false), 3000);
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    try {
      setResetError('');
      await sendPasswordReset(user.email);
      setResetSent(true);
      setTimeout(() => setResetSent(false), 60000);
    } catch (err) {
      setResetError(getFriendlyAuthError(err));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    if (newPassword.length < 6) {
      setPasswordStatus({ kind: 'err', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordStatus({ kind: 'err', text: 'New password entries do not match.' });
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordStatus({ kind: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setPasswordStatus({ kind: 'err', text: getFriendlyAuthError(err) });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleRevokeAll = async () => {
    setRevokingAll(true);
    try {
      await revokeAllSessions();
      navigate('/login');
    } finally {
      setRevokingAll(false);
    }
  };

  return (
    <div className="max-w-[840px] mx-auto py-6 sm:py-10 px-4 space-y-8">
      <DeleteAccountModal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onDeleted={() => navigate('/')}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/progress')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#52615D] hover:text-[#086B57] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </button>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F6F0] text-[#086B57] text-[11px] font-mono font-bold uppercase tracking-wider">
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Application Settings</span>
        </span>
      </div>

      {savedNotice && (
        <div className="p-3.5 rounded-[14px] bg-[#E8F6F0] border border-[#BCD2C7] text-xs font-bold text-[#086B57] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Preferences successfully updated.</span>
        </div>
      )}

      {/* 1. ACCOUNT SECTION */}
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-8 shadow-[0_8px_30px_rgba(20,33,61,0.05)] space-y-6">
        <div className="flex items-center gap-3 border-b border-[#DCE4DF] pb-4">
          <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] flex items-center justify-center text-[#086B57]">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#14213D]">Account Information</h2>
            <p className="text-xs text-[#52615D]">Authentication, profile and security credentials</p>
          </div>
        </div>

        <div className="space-y-4 divide-y divide-[#DCE4DF]">
          <div className="flex items-center justify-between pt-3 first:pt-0">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">Current User</p>
              <p className="text-sm font-semibold text-[#14213D]">
                {user?.displayName || user?.email || 'Learnbit Student'}
              </p>
            </div>
            {user && (
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="text-xs font-bold text-[#086B57] hover:underline cursor-pointer"
              >
                Edit Profile →
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">Email Verification</p>
              <p className="text-xs text-[#52615D]">
                {emailVerified
                  ? 'Your email address is verified.'
                  : 'Optional — helpful for password recovery, never required for assessments.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!emailVerified && user?.email ? (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await resendVerificationEmail();
                      setVerifySent(true);
                      setTimeout(() => setVerifySent(false), 4000);
                    } catch {
                      // Non-blocking
                    }
                  }}
                  className="px-3 py-1.5 rounded-[10px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-semibold text-[#14213D] hover:bg-[#E8F6F0] cursor-pointer"
                >
                  {verifySent ? 'Verification Sent' : 'Send Verification Email'}
                </button>
              ) : null}
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                  emailVerified
                    ? 'bg-[#E8F6F0] text-[#086B57]'
                    : 'bg-[#FFF0E3] text-[#B45309]'
                }`}
              >
                {emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </div>
          </div>

          {hasPasswordProvider && (
            <div className="pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                  Change Password
                </p>
              </div>
              <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  aria-label="Current password"
                  className="px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs text-[#14213D]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (6+ chars)"
                  aria-label="New password"
                  className="px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs text-[#14213D]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  aria-label="Confirm new password"
                  className="px-3.5 py-2.5 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs text-[#14213D]"
                />
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  {passwordStatus ? (
                    <span
                      className={`text-xs font-medium ${
                        passwordStatus.kind === 'ok' ? 'text-[#086B57]' : 'text-[#991B1B]'
                      }`}
                    >
                      {passwordStatus.text}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#52615D]">
                      Requires your current password for verification.
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="px-4 py-2 rounded-[10px] bg-[#14213D] hover:bg-[#086B57] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {changingPassword ? 'Updating…' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {user?.email && (
            <div className="flex items-center justify-between pt-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">Password Reset</p>
                <p className="text-xs text-[#52615D]">Send a password recovery email to your address</p>
                {resetError && <p role="alert" className="text-xs text-red-700">{resetError}</p>}
              </div>
              <button
                type="button"
                disabled={resetSent} onClick={handlePasswordReset}
                className="px-3.5 py-2 rounded-[10px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] hover:bg-[#E8F6F0] transition-colors cursor-pointer"
              >
                {resetSent ? 'Email Sent ✓' : 'Send Reset Link'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">Sign-in Sessions</p>
              <p className="text-xs text-[#52615D]">
                Sign out of this browser and clear the active server session cache. To invalidate sessions on all other devices globally, change your password above.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={revokingAll}
                onClick={() => void handleRevokeAll()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] hover:bg-[#E8F6F0] transition-colors cursor-pointer disabled:opacity-50"
              >
                <MonitorOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{revokingAll ? 'Signing out…' : 'Sign Out & Clear Session'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#52615D] hover:text-[#14213D] hover:border-[#086B57] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#334155]">Help &amp; Support</p>
              <p className="text-xs text-[#52615D]">
                Need assistance with your account, lessons, exams, or certificates?
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/support')}
              className="px-3.5 py-2 rounded-[10px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] hover:bg-[#E8F6F0] transition-colors cursor-pointer"
            >
              Open Support Desk →
            </button>
          </div>
        </div>
      </div>

      {/* 2. LEARNING PREFERENCES */}
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-8 shadow-[0_8px_30px_rgba(20,33,61,0.05)] space-y-6">
        <div className="flex items-center gap-3 border-b border-[#DCE4DF] pb-4">
          <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] flex items-center justify-center text-[#086B57]">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#14213D]">Learning Preferences</h2>
            <p className="text-xs text-[#52615D]">Customize your curriculum pacing and language</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
              Instruction Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'English' | 'Hinglish')}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
            >
              <option value="English">English (Clear, accessible terminology)</option>
              <option value="Hinglish">Hinglish (Bilingual explanations)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
              Learning Mode
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'guided' | 'free')}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
            >
              <option value="guided">Guided Mode (Step-by-step roadmap)</option>
              <option value="free">Free Exploration (Independent lab access)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
              Daily Learning Goal
            </label>
            <select
              value={dailyGoal}
              onChange={(e) => setDailyGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
            >
              <option value="10 mins">10 minutes / day</option>
              <option value="20 mins">20 minutes / day (Recommended)</option>
              <option value="30 mins">30 minutes / day</option>
              <option value="45 mins">45 minutes / day</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
              Timezone for Streaks
            </label>
            <input
              type="text"
              readOnly
              value={timezone}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#52615D] font-mono cursor-not-allowed"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={handleSavePreferences}
            className="px-5 py-2.5 rounded-[12px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] transition-colors shadow-xs cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </div>

      {/* 3. ACCESSIBILITY */}
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-8 shadow-[0_8px_30px_rgba(20,33,61,0.05)] space-y-6">
        <div className="flex items-center gap-3 border-b border-[#DCE4DF] pb-4">
          <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] flex items-center justify-center text-[#086B57]">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#14213D]">Accessibility &amp; Display</h2>
            <p className="text-xs text-[#52615D]">Comfortable contrast and motion controls</p>
          </div>
        </div>

        <div className="space-y-4 divide-y divide-[#DCE4DF]">
          <div className="flex items-center justify-between pt-3 first:pt-0">
            <div>
              <p className="text-sm font-bold text-[#14213D]">Reduced Motion</p>
              <p className="text-xs text-[#52615D]">Minimize animated canvas transitions and graphs</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReducedMotion((m) => !m);
                handleSavePreferences();
              }}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                reducedMotion ? 'bg-[#086B57]' : 'bg-[#DCE4DF]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  reducedMotion ? 'translate-x-6' : ''
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between pt-4">
            <div>
              <p className="text-sm font-bold text-[#14213D]">Reading Text Size</p>
              <p className="text-xs text-[#52615D]">Adjust typography scale across curriculum lessons</p>
            </div>
            <select
              value={textSize}
              onChange={(e) => {
                setTextSize(e.target.value as 'normal' | 'comfortable');
                handleSavePreferences();
              }}
              className="px-3 py-1.5 rounded-[10px] border border-[#DCE4DF] text-xs font-semibold"
            >
              <option value="normal">Standard (Default)</option>
              <option value="comfortable">Comfortable (+10%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. PRIVACY & DATA MANAGEMENT */}
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-8 shadow-[0_8px_30px_rgba(20,33,61,0.05)] space-y-6">
        <div className="flex items-center gap-3 border-b border-[#DCE4DF] pb-4">
          <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] flex items-center justify-center text-[#086B57]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#14213D]">Privacy &amp; Data Control</h2>
            <p className="text-xs text-[#52615D]">Export or remove your stored records</p>
          </div>
        </div>

        <div className="space-y-4 divide-y divide-[#DCE4DF]">
          <div className="flex items-center justify-between pt-3 first:pt-0">
            <div>
              <p className="text-sm font-bold text-[#14213D]">Cloud Synchronization</p>
              <p className="text-xs text-[#52615D]">
                Current status:{' '}
                <span className="font-mono font-bold uppercase text-[#086B57]">{syncStatus}</span>
              </p>
            </div>
            <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] flex items-center justify-center text-[#086B57]">
              <Cloud className="w-4 h-4" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 gap-3">
            <div>
              <p className="text-sm font-bold text-[#14213D]">Export Personal Learning Archive</p>
              <p className="text-xs text-[#52615D]">
                Download a complete JSON snapshot of your academy lessons, notes, bookmarks, quizzes, and revision schedule.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportData}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[12px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] transition-colors shadow-xs cursor-pointer shrink-0"
            >
              {exported ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Exported</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Export JSON</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between pt-4 gap-3">
            <div>
              <p className="text-sm font-bold text-red-800">Delete Account &amp; Records</p>
              <p className="text-xs text-[#52615D]">
                Permanently purge your account, Firestore subcollections, and browser cache.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-red-50 border border-red-300 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Account</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4B. ASK BITTY AI PRIVACY */}
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-8 shadow-[0_8px_30px_rgba(20,33,61,0.05)] space-y-5">
        <div>
          <h2 className="text-base font-extrabold text-[#14213D]">Ask Bitty Privacy &amp; History</h2>
          <p className="text-xs text-[#52615D] mt-1">
            When live AI is enabled, only your message and minimal learning context (never raw datasets, private notes, or auth tokens) are sent to the server for educational processing.
          </p>
        </div>

        <div className="space-y-4 divide-y divide-[#DCE4DF]">
          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-sm font-bold text-[#14213D]">Sync AI Chat History to Cloud</p>
              <p className="text-xs text-[#52615D]">
                Optional opt-in for signed-in students to continue chats across devices.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={tutorPrefs.cloudHistoryEnabled}
              disabled={!user}
              onClick={() => void setCloudHistoryEnabled(!tutorPrefs.cloudHistoryEnabled)}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer disabled:opacity-40 ${
                tutorPrefs.cloudHistoryEnabled ? 'bg-[#086B57]' : 'bg-[#DCE4DF]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  tutorPrefs.cloudHistoryEnabled ? 'translate-x-6' : ''
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-4">
            <div>
              <p className="text-sm font-bold text-[#14213D]">Clear AI Tutor History</p>
              <p className="text-xs text-[#52615D]">
                Remove saved Ask Bitty conversations from this browser and your account.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await clearAllHistory();
                setAiCleared(true);
                setTimeout(() => setAiCleared(false), 2500);
              }}
              className="px-3.5 py-2 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs font-bold text-[#14213D] hover:border-[#086B57] cursor-pointer shrink-0"
            >
              {aiCleared ? 'Cleared' : 'Clear Chats'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
