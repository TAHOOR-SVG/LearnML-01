import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="max-w-[820px] mx-auto py-6 sm:py-10 space-y-8">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6842FA] hover:underline mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#F1EDFF] border border-[#D2C6FC] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
          </div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-semibold">
            Privacy Policy
          </p>
        </div>
        <h1 className="font-serif text-[38px] sm:text-[44px] leading-[1.08] text-[#141329]">
          Your learning data, clearly explained.
        </h1>
        <p className="mt-3 text-sm text-[#52615D]">
          How Learnbit handles your account details, session persistence, browser storage, cloud progress, certifications, and optional AI tutoring.
        </p>
      </div>

      <div className="bg-white border border-[#DCE4DF] rounded-[20px] p-6 sm:p-8 space-y-7 text-sm text-[#334155] leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">1. Account Information &amp; Sessions</h2>
          <p>
            Learnbit requires a signed-in account to save learning progress, access interactive labs, and take formal assessments. When you register with email/password or Google Sign-In via Firebase Authentication, we store your display name, email address, unique user ID, and optional profile photo URL. You may choose persistent browser sessions or shared-device session persistence that signs out when the browser tab closes, and you can revoke all active sessions anytime in Settings.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">Payment information</h2>
          <p>Razorpay processes checkout. Learnbit records the account UID, reference, amount, payment status, payment ID, coupon and refund information for access, support and reconciliation. We do not store card numbers or UPI PINs. See our <Link className="underline" to="/refunds">refund and delivery policy</Link> or <Link className="underline" to="/contact">contact support</Link>.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">2. Learning Progress &amp; Cloud Synchronisation</h2>
          <p>
            Lesson progress, bookmarks, notes, quiz history, and saved ML Studio or Python project state are cached locally in your browser and synced to your private Cloud Firestore profile. Firestore security rules enforce strict owner-only access so only your signed-in account can read or update your personal learning records.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">3. Local Browser Execution &amp; Uploaded Datasets</h2>
          <p>
            Interactive visualisations, ML Studio training, and the Pyodide Python environment execute directly inside your browser. CSV or Excel files you load into ML Studio remain on your device and are never uploaded as raw dataset rows to the Ask Bitty AI service.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">4. Ask Bitty AI Tutor</h2>
          <p>
            When you submit a tutoring question, request a hint, generate practice questions, or run a mock interview, your prompt and minimal screen context are routed through Learnbit&apos;s server endpoint to Google Gemini. Code snippets are sent only when you choose to include them. Ask Bitty is automatically paused server-side during an active certification assessment.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">5. What We Do Not Do</h2>
          <p>
            Learnbit does not sell learner data, embed third-party advertising trackers, expose server API keys to the browser, or build institutional surveillance profiles.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">6. Certificates &amp; Public Verification</h2>
          <p>
            Earned certificates can be verified at <span className="font-mono text-xs">/verify/:verificationId</span>. To protect learner privacy, public verification responds strictly to exact Verification IDs, is marked <span className="font-mono text-xs">noindex</span> for search engines, never publishes a searchable directory, and returns only your confirmed certificate name, course title, issue date, issuer, validity status, and your score only if you choose to make it public.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">7. Exporting &amp; Deleting Your Data</h2>
          <p>
            You may export a complete archive of your learning progress, notes, bookmarks, and revision schedule, or permanently delete your account after fresh reauthentication inside{' '}
            <Link to="/settings" className="text-[#6842FA] font-semibold hover:underline">
              Account Settings
            </Link>
            . Account deletion removes your Firebase Authentication account, private Firestore records, active session tokens, and local device caches.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#141329]">8. Stewardship &amp; Attribution</h2>
          <p>
            Learnbit is independently created and maintained by Tahoor Mulla. Learn more about the platform&apos;s educational approach and dataset attributions on the{' '}
            <Link to="/about" className="text-[#6842FA] font-semibold hover:underline">
              About Learnbit
            </Link>{' '}
            page.
          </p>
        </section>
      </div>
    </div>
  );
};
