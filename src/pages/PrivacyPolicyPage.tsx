import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="max-w-[820px] mx-auto py-6 sm:py-10 space-y-8">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#086B57] hover:underline mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
          </div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#086B57] font-semibold">
            Privacy Policy
          </p>
        </div>
        <h1 className="font-serif text-[38px] sm:text-[44px] leading-[1.08] text-[#14213D]">
          Your learning data, clearly explained.
        </h1>
        <p className="mt-3 text-sm text-[#52615D]">
          Draft policy describing how LearnML handles account data, browser storage, cloud sync, and optional AI tutoring. Please review before public production launch.
        </p>
      </div>

      <div className="bg-white border border-[#DCE4DF] rounded-[20px] p-6 sm:p-8 space-y-7 text-sm text-[#334155] leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">1. Account Information We Collect</h2>
          <p>
            LearnML requires an account to access lessons, interactive labs, Python projects, quizzes, and the AI tutor. When you register with email/password or Google Sign-In via Firebase Authentication, we store your display name, email address, unique account ID, and optional profile photo URL to identify your personal workspace.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">2. Learning Progress &amp; Cloud Synchronisation</h2>
          <p>
            Lesson completion, bookmarks, notes, quiz history, saved ML Studio experiments, and Python project states are stored inside your browser (localStorage / IndexedDB) and synced to your private Firebase Firestore account record when cloud sync is available. Security rules restrict access so only your signed-in account can read or update your private records.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">3. Local Browser Execution &amp; Uploaded Datasets</h2>
          <p>
            Interactive visualisations, ML Studio model training, and the Pyodide Python environment run directly in your browser. CSV/Excel files you upload inside ML Studio are processed locally for your experiments and are never uploaded to the Ask LearnML AI service as raw dataset rows.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">4. Ask LearnML AI Tutor (External Processing)</h2>
          <p>
            When you explicitly submit a question, request a progressive hint, generate practice questions, or start a mock interview, your prompt and minimal page context (such as current lesson title, algorithm name, or aggregate model metrics) are sent through LearnML&apos;s server endpoint to Google Gemini for response generation. Code snippets are only sent when you review and approve the sharing prompt. Cloud storage of AI chat history is optional and controlled inside Ask LearnML preferences.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">5. What We Do Not Do</h2>
          <p>
            LearnML does not sell student data, serve third-party advertising trackers, expose server API keys to the browser, or create institutional profiles. Daily AI usage counts are maintained per signed-in account solely to keep the service fair and reliable.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">6. Managing or Deleting Your Data</h2>
          <p>
            You can clear local and cloud AI chat history from the Ask LearnML drawer, export your progress as a report, update your display name in Profile, or permanently delete your account inside{' '}
            <Link to="/settings" className="text-[#086B57] font-semibold hover:underline">
              Account Settings
            </Link>
            . Note that deleting your account removes your Firebase Auth record and profile document; clearing browser storage removes local copies on that device.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#14213D]">7. Updates &amp; Contact</h2>
          <p>
            LearnML is an independent educational project created by Tahoor Mulla. For project documentation, dataset attributions, or issue reports, visit the{' '}
            <a
              href="https://github.com/TAHOOR-SVG/LearnML-01"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#086B57] font-semibold hover:underline"
            >
              LearnML GitHub repository
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
};
