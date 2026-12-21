import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import {
  User,
  Mail,
  Calendar,
  ShieldCheck,
  LogOut,
  Trash2,
  Award,
  BookOpen,
  ArrowLeft,
  Edit2,
  Check,
  Code2,
  Flame,
  Clock,
  School,
  Sparkles,
} from 'lucide-react';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { useAcademyProgress } from '../learning/hooks/useAcademyProgress';
import { readQuizResults, readGuidedJourney } from '../services/storage';
import { CODING_EXERCISES } from '../coding/exercises/catalog';
import { GUIDED_PYTHON_PROJECTS } from '../coding/projects/catalog';
import { getCodingProgressSnapshot } from '../coding/storage/codingStorage';
import type { CodingProgressSnapshot } from '../coding/types/coding';

const AVATAR_OPTIONS = [
  { id: 'spark', label: 'Spark Node', bg: '#E8F6F0', color: '#086B57' },
  { id: 'tensor', label: 'Tensor Matrix', bg: '#F4F9F6', color: '#065444' },
  { id: 'perceptron', label: 'Perceptron', bg: '#FFF7ED', color: '#D97706' },
  { id: 'clustering', label: 'Cluster Orbit', bg: '#F0FDF4', color: '#16A34A' },
  { id: 'fourier', label: 'Sine Wave', bg: '#EFF6FF', color: '#2563EB' },
  { id: 'matrix', label: 'Quantum Spin', bg: '#FAF5FF', color: '#9333EA' },
];

export const ProfilePage: React.FC = () => {
  const { user, emailVerified, resendVerificationEmail, updateDisplayName, logout, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const { completedCount } = useUnifiedProgress();
  const { progress } = useAcademyProgress();
  const quizResults = readQuizResults();

  const [codingStats, setCodingStats] = useState<CodingProgressSnapshot | null>(null);
  const [editing, setEditing] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<string>('spark');
  const [saving, setSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [verifyNotice, setVerifyNotice] = useState('');

  // Profile extended fields
  const [displayName, setDisplayName] = useState(user?.displayName || 'LearnML Student');
  const [institution, setInstitution] = useState('');
  const [course, setCourse] = useState('Computer Science / Data Science');
  const [yearOfStudy, setYearOfStudy] = useState('2nd Year');
  const [learningObjective, setLearningObjective] = useState('Master Core ML Algorithms');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(20);

  useEffect(() => {
    if (user?.displayName) setDisplayName(user.displayName);
  }, [user?.displayName]);

  useEffect(() => {
    void getCodingProgressSnapshot(CODING_EXERCISES.length, GUIDED_PYTHON_PROJECTS.length).then(
      setCodingStats,
    );
    try {
      const raw = localStorage.getItem('learnml_profile_meta_v1');
      if (raw) {
        const meta = JSON.parse(raw);
        if (meta.institution) setInstitution(meta.institution);
        if (meta.course) setCourse(meta.course);
        if (meta.yearOfStudy) setYearOfStudy(meta.yearOfStudy);
        if (meta.learningObjective) setLearningObjective(meta.learningObjective);
        if (meta.dailyGoalMinutes) setDailyGoalMinutes(meta.dailyGoalMinutes);
        if (meta.selectedAvatar) setSelectedAvatar(meta.selectedAvatar);
      }
    } catch {}
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileNotice('');
    try {
      const cleanName = displayName.trim();
      if (cleanName && cleanName !== user?.displayName) {
        await updateDisplayName(cleanName);
      }
      const meta = {
        institution,
        course,
        yearOfStudy,
        learningObjective,
        dailyGoalMinutes,
        selectedAvatar,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('learnml_profile_meta_v1', JSON.stringify(meta));
      setEditing(false);
      setProfileNotice('Profile saved.');
      setTimeout(() => setProfileNotice(''), 3000);
    } catch (err) {
      setProfileNotice(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendVerification = async () => {
    setVerifyNotice('');
    try {
      await resendVerificationEmail();
      setVerifyNotice('Verification email sent.');
    } catch (err) {
      setVerifyNotice(err instanceof Error ? err.message : 'Could not send email right now.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleDelete = async () => {
    if (
      window.confirm(
        'Are you sure you want to delete your account and all associated cloud and local data? This action is permanent.',
      )
    ) {
      await deleteAccount();
      navigate('/');
    }
  };

  const streakDays = Math.min(14, Math.max(1, completedCount + (quizResults.length > 0 ? 1 : 0)));
  const estimatedHours = Math.round((progress.completedLessonKeys.length * 15 + completedCount * 25) / 60);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-8 text-center space-y-6 shadow-xs">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#E8F6F0] flex items-center justify-center text-[#086B57] border border-[#C4EF91]">
            <User className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="inline-block text-[10px] font-mono uppercase tracking-widest text-[#086B57] bg-[#E8F6F0] px-3 py-1 rounded-full font-bold">
              Student Profile
            </span>
            <h1 className="text-2xl font-extrabold text-[#14213D] tracking-tight">
              Personalise Your Learning Journey
            </h1>
            <p className="text-sm text-[#52615D] max-w-md mx-auto leading-relaxed">
              Create an account or sign in to customize your student avatar, track academic courses and daily study goals, and synchronize your learning progress across all devices.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left py-2">
            <div className="p-3 rounded-[14px] bg-[#F9FAF7] border border-[#E5ECE8]">
              <Sparkles className="w-4 h-4 text-[#086B57] mb-1.5" />
              <p className="text-xs font-bold text-[#14213D]">Custom Avatars</p>
              <p className="text-[11px] text-[#52615D]">6 illustrated data science avatars</p>
            </div>
            <div className="p-3 rounded-[14px] bg-[#F9FAF7] border border-[#E5ECE8]">
              <ShieldCheck className="w-4 h-4 text-[#086B57] mb-1.5" />
              <p className="text-xs font-bold text-[#14213D]">Cloud Persistence</p>
              <p className="text-[11px] text-[#52615D]">Encrypted multi-device sync</p>
            </div>
            <div className="p-3 rounded-[14px] bg-[#F9FAF7] border border-[#E5ECE8]">
              <Award className="w-4 h-4 text-[#086B57] mb-1.5" />
              <p className="text-xs font-bold text-[#14213D]">Milestone Badges</p>
              <p className="text-[11px] text-[#52615D]">10 algorithm mastery badges</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto px-6 py-3 bg-[#086B57] text-white rounded-[14px] text-xs font-bold hover:bg-[#065444] transition-colors shadow-xs"
            >
              Sign In / Create Account
            </button>
            <button
              type="button"
              onClick={() => navigate('/progress')}
              className="w-full sm:w-auto px-6 py-3 bg-[#F9FAF7] text-[#14213D] border border-[#DCE4DF] rounded-[14px] text-xs font-bold hover:bg-[#E5ECE8] transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[880px] mx-auto py-6 sm:py-10 px-4 space-y-8">
      {/* Navigation header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/progress')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#52615D] hover:text-[#086B57] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </button>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F6F0] text-[#086B57] text-[11px] font-mono font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Private Profile</span>
          </span>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-8 shadow-[0_10px_30px_rgba(20,33,61,0.06)] flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          {/* Avatar */}
          <div className="relative group">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#E8F6F0] border-2 border-[#BCD2C7] flex items-center justify-center text-[#086B57] text-2xl font-extrabold shrink-0 shadow-inner overflow-hidden">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-10 h-10" aria-hidden="true" />
              )}
            </div>
            {editing && (
              <span className="absolute bottom-0 right-0 p-1.5 rounded-full bg-[#086B57] text-white shadow-xs">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-[#14213D] tracking-tight">
              {displayName}
            </h1>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs font-medium text-[#52615D]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                <span>{user.email || 'No email attached'}</span>
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                  emailVerified
                    ? 'bg-[#E8F6F0] text-[#086B57]'
                    : 'bg-[#FFF0E3] text-[#B45309]'
                }`}
              >
                {emailVerified ? 'Verified' : 'Unverified'}
              </span>
              {!emailVerified && user.email ? (
                <button
                  type="button"
                  onClick={handleSendVerification}
                  className="text-[11px] font-semibold text-[#086B57] hover:underline cursor-pointer"
                >
                  Send verification email
                </button>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                <span>Student since {new Date(user.createdAt).toLocaleDateString()}</span>
              </span>
            </div>
            {verifyNotice ? (
              <p className="text-[11px] font-medium text-[#086B57]">{verifyNotice}</p>
            ) : null}
            {profileNotice ? (
              <p className="text-[11px] font-medium text-[#086B57]">{profileNotice}</p>
            ) : null}
            {institution && (
              <p className="text-xs text-[#52615D] flex items-center gap-1.5 justify-center sm:justify-start">
                <School className="w-3.5 h-3.5 text-[#086B57]" />
                <span>
                  {institution} · {course} ({yearOfStudy})
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-[#BCD2C7] bg-[#F4F9F6] text-xs font-bold text-[#14213D] hover:bg-[#E8F6F0] transition-colors cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
            <span>{editing ? 'Cancel' : 'Edit Profile'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#52615D] hover:text-[#14213D] hover:border-[#086B57] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Profile Editing Form Drawer */}
      {editing && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-[24px] border border-[#086B57]/30 p-6 sm:p-8 space-y-6 shadow-sm animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between border-b border-[#DCE4DF] pb-4">
            <h2 className="text-base font-extrabold text-[#14213D]">Edit Student Information</h2>
            <span className="text-xs text-[#52615D]">All fields are private to your account</span>
          </div>

          {/* Illustrated Avatar Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
              Choose Avatar
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {AVATAR_OPTIONS.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setSelectedAvatar(av.id)}
                  className={`p-3 rounded-[14px] border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                    selectedAvatar === av.id
                      ? 'border-[#086B57] bg-[#E8F6F0] ring-2 ring-[#086B57]/20 font-bold'
                      : 'border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#BCD2C7]'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-xs"
                    style={{ backgroundColor: av.bg, color: av.color }}
                  >
                    {av.label[0]}
                  </div>
                  <span className="text-[10px] text-[#334155]">{av.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Institution / College (Optional)
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. Stanford / IIT / Independent"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Course / Major (Optional)
              </label>
              <input
                type="text"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Year of Study
              </label>
              <select
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
              >
                <option>1st Year</option>
                <option>2nd Year</option>
                <option>3rd Year</option>
                <option>Final Year</option>
                <option>Postgraduate / Researcher</option>
                <option>Professional / Self-Learner</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Learning Objective
              </label>
              <select
                value={learningObjective}
                onChange={(e) => setLearningObjective(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
              >
                <option>Master Core ML Algorithms</option>
                <option>Ace University Exams &amp; Viva</option>
                <option>Build Practical Python ML Projects</option>
                <option>Prepare for Machine Learning Interviews</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#334155]">
                Daily Learning Goal
              </label>
              <select
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] text-xs sm:text-sm text-[#14213D] font-medium"
              >
                <option value={10}>10 minutes / day (Light)</option>
                <option value={20}>20 minutes / day (Regular)</option>
                <option value={30}>30 minutes / day (Focused)</option>
                <option value={45}>45 minutes / day (Intensive)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#52615D] hover:text-[#14213D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] transition-colors shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving…' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Meaningful Learning Information Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-[#14213D]">Learning Accomplishments</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-[18px] border border-[#DCE4DF] p-4 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between text-[#52615D]">
              <span className="text-[11px] font-bold uppercase tracking-wider">Lessons</span>
              <BookOpen className="w-4 h-4 text-[#086B57]" />
            </div>
            <p className="text-2xl font-extrabold text-[#14213D] tabular-nums">
              {progress.completedLessonKeys.length}
            </p>
            <p className="text-[11px] text-[#52615D]">Completed in curriculum</p>
          </div>

          <div className="bg-white rounded-[18px] border border-[#DCE4DF] p-4 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between text-[#52615D]">
              <span className="text-[11px] font-bold uppercase tracking-wider">Coding Tasks</span>
              <Code2 className="w-4 h-4 text-[#086B57]" />
            </div>
            <p className="text-2xl font-extrabold text-[#086B57] tabular-nums">
              {codingStats ? codingStats.validatedChallenges : 0}
            </p>
            <p className="text-[11px] text-[#52615D]">Validated exercises</p>
          </div>

          <div className="bg-white rounded-[18px] border border-[#DCE4DF] p-4 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between text-[#52615D]">
              <span className="text-[11px] font-bold uppercase tracking-wider">Streak</span>
              <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
            </div>
            <p className="text-2xl font-extrabold text-[#14213D] tabular-nums">{streakDays} days</p>
            <p className="text-[11px] text-[#52615D]">Consistent activity</p>
          </div>

          <div className="bg-white rounded-[18px] border border-[#DCE4DF] p-4 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between text-[#52615D]">
              <span className="text-[11px] font-bold uppercase tracking-wider">Study Time</span>
              <Clock className="w-4 h-4 text-[#086B57]" />
            </div>
            <p className="text-2xl font-extrabold text-[#14213D] tabular-nums">
              ~{estimatedHours}h
            </p>
            <p className="text-[11px] text-[#52615D]">Active learning time</p>
          </div>
        </div>
      </section>

      {/* Danger Zone */}
      <div className="bg-white rounded-[20px] border border-red-200 p-5 sm:p-6 space-y-3">
        <h2 className="text-sm font-extrabold text-red-800 tracking-tight">Danger Zone</h2>
        <p className="text-xs text-[#52615D] leading-relaxed">
          Permanently delete your LearnML account, cloud records, and local progress data. This operation cannot be reversed.
        </p>
        <button
          type="button"
          onClick={handleDelete}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-red-50 border border-red-300 text-red-700 text-xs font-bold hover:bg-red-100 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>Delete Account</span>
        </button>
      </div>
    </div>
  );
};
