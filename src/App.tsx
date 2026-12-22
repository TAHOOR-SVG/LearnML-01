import { lazy, Suspense } from 'react';
import {
  BrowserRouter as WebRouter,
  HashRouter,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AskLearnMLProvider } from './services/AskLearnMLContext';
import { AskLearnMLDrawer } from './components/AskLearnMLDrawer';
import { MainLayout } from './layouts/MainLayout';
import { ScrollRestoration } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './services/AuthContext';
import { MigrationModal } from './components/MigrationModal';
import { MobileUIProvider } from './components/mobile/MobileUIContext';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAUpdateToast } from './components/PWAUpdateToast';
import { BittyMascot } from './brand/BittyMascot';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage })),
);
const ExploreHubPage = lazy(() =>
  import('./pages/ExploreHubPage').then((m) => ({ default: m.ExploreHubPage })),
);
const MyProgressPage = lazy(() =>
  import('./pages/MyProgressPage').then((m) => ({ default: m.MyProgressPage })),
);
const LearnAcademyPage = lazy(() =>
  import('./learning/pages/LearnAcademyPage').then((m) => ({
    default: m.LearnAcademyPage,
  })),
);
const OnboardingPage = lazy(() =>
  import('./learning/pages/OnboardingPage').then((m) => ({
    default: m.OnboardingPage,
  })),
);
const LessonReaderPage = lazy(() =>
  import('./learning/pages/LessonReaderPage').then((m) => ({
    default: m.LessonReaderPage,
  })),
);
const GlossaryPage = lazy(() =>
  import('./learning/pages/GlossaryPage').then((m) => ({
    default: m.GlossaryPage,
  })),
);
const BookmarksPage = lazy(() =>
  import('./learning/pages/BookmarksPage').then((m) => ({
    default: m.BookmarksPage,
  })),
);
const NotesPage = lazy(() =>
  import('./learning/pages/NotesPage').then((m) => ({
    default: m.NotesPage,
  })),
);
const RevisionPage = lazy(() =>
  import('./learning/pages/RevisionPage').then((m) => ({
    default: m.RevisionPage,
  })),
);
const ExperimentsPage = lazy(() =>
  import('./pages/ExperimentsPage').then((m) => ({
    default: m.ExperimentsPage,
  })),
);
const DigitRecognitionPage = lazy(() =>
  import('./pages/DigitRecognitionPage').then((m) => ({
    default: m.DigitRecognitionPage,
  })),
);
const SpamDetectionPage = lazy(() =>
  import('./pages/SpamDetectionPage').then((m) => ({
    default: m.SpamDetectionPage,
  })),
);
const MovieRecommendationPage = lazy(() =>
  import('./pages/MovieRecommendationPage').then((m) => ({
    default: m.MovieRecommendationPage,
  })),
);
const PlaygroundPage = lazy(() =>
  import('./pages/PlaygroundPage').then((m) => ({ default: m.PlaygroundPage })),
);
const TrainModelPage = lazy(() =>
  import('./pages/TrainModelPage').then((m) => ({ default: m.TrainModelPage })),
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const QuizPage = lazy(() =>
  import('./pages/QuizPage').then((m) => ({ default: m.QuizPage })),
);
const MockInterviewPage = lazy(() =>
  import('./pages/MockInterviewPage').then((m) => ({ default: m.MockInterviewPage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })),
);
const Recap = lazy(() =>
  import('./components/Journey').then((m) => ({ default: m.Recap })),
);
const VisualiseHubPage = lazy(() =>
  import('./visualisation/pages/VisualiseHubPage').then((m) => ({
    default: m.VisualiseHubPage,
  })),
);
const LinearRegressionVisualiserPage = lazy(() =>
  import('./visualisation/pages/LinearRegressionVisualiserPage').then((m) => ({
    default: m.LinearRegressionVisualiserPage,
  })),
);
const LogisticRegressionVisualiserPage = lazy(() =>
  import('./visualisation/pages/LogisticRegressionVisualiserPage').then((m) => ({
    default: m.LogisticRegressionVisualiserPage,
  })),
);
const KnnVisualiserPage = lazy(() =>
  import('./visualisation/pages/KnnVisualiserPage').then((m) => ({
    default: m.KnnVisualiserPage,
  })),
);
const DecisionTreeVisualiserPage = lazy(() =>
  import('./visualisation/pages/DecisionTreeVisualiserPage').then((m) => ({
    default: m.DecisionTreeVisualiserPage,
  })),
);
const RandomForestVisualiserPage = lazy(() =>
  import('./visualisation/pages/RandomForestVisualiserPage').then((m) => ({
    default: m.RandomForestVisualiserPage,
  })),
);
const KMeansVisualiserPage = lazy(() =>
  import('./visualisation/pages/KMeansVisualiserPage').then((m) => ({
    default: m.KMeansVisualiserPage,
  })),
);
const SvmVisualiserPage = lazy(() =>
  import('./visualisation/pages/SvmVisualiserPage').then((m) => ({
    default: m.SvmVisualiserPage,
  })),
);
const NaiveBayesVisualiserPage = lazy(() =>
  import('./visualisation/pages/NaiveBayesVisualiserPage').then((m) => ({
    default: m.NaiveBayesVisualiserPage,
  })),
);
const GradientDescentVisualiserPage = lazy(() =>
  import('./visualisation/pages/GradientDescentVisualiserPage').then((m) => ({
    default: m.GradientDescentVisualiserPage,
  })),
);
const NeuralNetworkVisualiserPage = lazy(() =>
  import('./visualisation/pages/NeuralNetworkVisualiserPage').then((m) => ({
    default: m.NeuralNetworkVisualiserPage,
  })),
);
const ConvolutionVisualiserPage = lazy(() =>
  import('./visualisation/pages/ConvolutionVisualiserPage').then((m) => ({
    default: m.ConvolutionVisualiserPage,
  })),
);
const PcaVisualiserPage = lazy(() =>
  import('./visualisation/pages/PcaVisualiserPage').then((m) => ({
    default: m.PcaVisualiserPage,
  })),
);
const ReinforcementLearningVisualiserPage = lazy(() =>
  import('./visualisation/pages/ReinforcementLearningVisualiserPage').then((m) => ({
    default: m.ReinforcementLearningVisualiserPage,
  })),
);
const AttentionVisualiserPage = lazy(() =>
  import('./visualisation/pages/AttentionVisualiserPage').then((m) => ({
    default: m.AttentionVisualiserPage,
  })),
);
const MathematicsLabPage = lazy(() =>
  import('./visualisation/pages/MathematicsLabPage').then((m) => ({
    default: m.MathematicsLabPage,
  })),
);
const StudioShell = lazy(() =>
  import('./studio/pages/StudioShell').then((m) => ({ default: m.StudioShell })),
);
const StudioHubPage = lazy(() =>
  import('./studio/pages/StudioHubPage').then((m) => ({ default: m.StudioHubPage })),
);
const SampleDatasetsPage = lazy(() =>
  import('./studio/pages/SampleDatasetsPage').then((m) => ({ default: m.SampleDatasetsPage })),
);
const StudioWorkspacePage = lazy(() =>
  import('./studio/pages/StudioWorkspacePage').then((m) => ({ default: m.StudioWorkspacePage })),
);
const ModelComparePage = lazy(() =>
  import('./studio/pages/ModelComparePage').then((m) => ({ default: m.ModelComparePage })),
);
const PredictionStudioPage = lazy(() =>
  import('./studio/pages/PredictionStudioPage').then((m) => ({ default: m.PredictionStudioPage })),
);
const WhatIfSimulatorPage = lazy(() =>
  import('./studio/pages/WhatIfSimulatorPage').then((m) => ({ default: m.WhatIfSimulatorPage })),
);
const ProjectsPage = lazy(() =>
  import('./studio/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const PythonPlaygroundPage = lazy(() =>
  import('./coding/pages/PythonPlaygroundPage').then((m) => ({
    default: m.PythonPlaygroundPage,
  })),
);
const NotebookPage = lazy(() =>
  import('./coding/pages/NotebookPage').then((m) => ({
    default: m.NotebookPage,
  })),
);
const GuidedProjectsPage = lazy(() =>
  import('./coding/pages/GuidedProjectsPage').then((m) => ({
    default: m.GuidedProjectsPage,
  })),
);
const GuidedProjectWorkspacePage = lazy(() =>
  import('./coding/pages/GuidedProjectWorkspacePage').then((m) => ({
    default: m.GuidedProjectWorkspacePage,
  })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({
    default: m.VerifyEmailPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const CertificatesPage = lazy(() =>
  import('./pages/certificates/CertificatesPage').then((m) => ({
    default: m.CertificatesPage,
  })),
);
const FinalExamPage = lazy(() =>
  import('./pages/certificates/FinalExamPage').then((m) => ({
    default: m.FinalExamPage,
  })),
);
const ExamResultPage = lazy(() =>
  import('./pages/certificates/ExamResultPage').then((m) => ({
    default: m.ExamResultPage,
  })),
);
const MyCertificatesPage = lazy(() =>
  import('./pages/certificates/MyCertificatesPage').then((m) => ({
    default: m.MyCertificatesPage,
  })),
);
const VerifyCertificatePage = lazy(() =>
  import('./pages/certificates/VerifyCertificatePage').then((m) => ({
    default: m.VerifyCertificatePage,
  })),
);
const MachineLearningGuidePage = lazy(() =>
  import('./pages/seo/PublicSeoPages').then((m) => ({
    default: m.MachineLearningGuidePage,
  })),
);
const MachineLearningSyllabusPage = lazy(() =>
  import('./pages/seo/PublicSeoPages').then((m) => ({
    default: m.MachineLearningSyllabusPage,
  })),
);
const MachineLearningExperimentsPage = lazy(() =>
  import('./pages/seo/PublicSeoPages').then((m) => ({
    default: m.MachineLearningExperimentsPage,
  })),
);
const MachineLearningCertificationPage = lazy(() =>
  import('./pages/seo/PublicSeoPages').then((m) => ({
    default: m.MachineLearningCertificationPage,
  })),
);
const PythonForMlPage = lazy(() =>
  import('./pages/seo/PublicSeoPages').then((m) => ({
    default: m.PythonForMlPage,
  })),
);
const AiAndMlGuidePage = lazy(() =>
  import('./pages/seo/PublicSeoPages').then((m) => ({
    default: m.AiAndMlGuidePage,
  })),
);
const OwnerReviewPage = import.meta.env.DEV
  ? lazy(() =>
      import('./pages/dev/OwnerReviewPage').then((m) => ({
        default: m.OwnerReviewPage,
      })),
    )
  : null;
const QaFinalExamPage = import.meta.env.DEV
  ? lazy(() =>
      import('./pages/dev/qaExamClient').then((m) => ({
        default: m.QaFinalExamPage,
      })),
    )
  : null;
const QaExamResultPage = import.meta.env.DEV
  ? lazy(() =>
      import('./pages/dev/qaExamClient').then((m) => ({
        default: m.QaExamResultPage,
      })),
    )
  : null;

const BrowserRouter = location.protocol === 'file:' ? HashRouter : WebRouter;

function RouteFallback() {
  return (
    <div className="max-w-[1200px] mx-auto py-16 flex flex-col items-center justify-center gap-3 text-center">
      <BittyMascot expression="happy" animation="blink" size={56} />
      <p className="text-sm font-mono font-medium text-[#5C5A76]">
        Loading Learnbit…
      </p>
    </div>
  );
}

function AuthenticatedTutor() {
  const { firebaseUser } = useAuth();
  const { pathname } = useLocation();
  if (!firebaseUser) return null;
  if (pathname.startsWith('/certificates/final-exam')) return null;
  return <AskLearnMLDrawer />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AskLearnMLProvider>
          <MobileUIProvider>
            <ScrollRestoration />
            <OfflineIndicator />
            <MainLayout>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/verify" element={<VerifyCertificatePage />} />
                <Route path="/verify/:verificationId" element={<VerifyCertificatePage />} />
                <Route path="/machine-learning" element={<MachineLearningGuidePage />} />
                <Route path="/machine-learning-syllabus" element={<MachineLearningSyllabusPage />} />
                <Route path="/machine-learning-experiments" element={<MachineLearningExperimentsPage />} />
                <Route path="/machine-learning-certification" element={<MachineLearningCertificationPage />} />
                <Route path="/python-for-machine-learning" element={<PythonForMlPage />} />
                <Route path="/ai-and-machine-learning" element={<AiAndMlGuidePage />} />
                {import.meta.env.DEV && OwnerReviewPage && (
                  <Route path="/owner-review" element={<OwnerReviewPage />} />
                )}
                {import.meta.env.DEV && QaFinalExamPage && (
                  <Route path="/owner-review/qa-exam" element={<QaFinalExamPage />} />
                )}
                {import.meta.env.DEV && QaExamResultPage && (
                  <Route path="/owner-review/qa-results/:attemptId" element={<QaExamResultPage />} />
                )}

                {/* Protected Student Routes */}
                <Route path="/certificates" element={<ProtectedRoute><CertificatesPage /></ProtectedRoute>} />
                <Route path="/certificates/my-certificates" element={<ProtectedRoute><MyCertificatesPage /></ProtectedRoute>} />
                <Route path="/certificates/final-exam/:courseId" element={<ProtectedRoute><FinalExamPage /></ProtectedRoute>} />
                <Route path="/certificates/results/:attemptId" element={<ProtectedRoute><ExamResultPage /></ProtectedRoute>} />
                <Route path="/explore" element={<ProtectedRoute><ExploreHubPage /></ProtectedRoute>} />
                <Route path="/progress" element={<ProtectedRoute><MyProgressPage /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                <Route path="/recap" element={<ProtectedRoute><Recap /></ProtectedRoute>} />
                <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
                <Route path="/learn" element={<ProtectedRoute><LearnAcademyPage /></ProtectedRoute>} />
                <Route path="/learn/glossary" element={<ProtectedRoute><GlossaryPage /></ProtectedRoute>} />
                <Route path="/learn/bookmarks" element={<ProtectedRoute><BookmarksPage /></ProtectedRoute>} />
                <Route path="/learn/notes" element={<ProtectedRoute><NotesPage /></ProtectedRoute>} />
                <Route path="/learn/revision" element={<ProtectedRoute><RevisionPage /></ProtectedRoute>} />
                <Route path="/learn/:moduleId" element={<ProtectedRoute><LessonReaderPage /></ProtectedRoute>} />
                <Route path="/learn/:moduleId/:lessonId" element={<ProtectedRoute><LessonReaderPage /></ProtectedRoute>} />
                <Route path="/visualise" element={<ProtectedRoute><VisualiseHubPage /></ProtectedRoute>} />
                <Route path="/visualise/linear-regression" element={<ProtectedRoute><LinearRegressionVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/logistic-regression" element={<ProtectedRoute><LogisticRegressionVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/knn" element={<ProtectedRoute><KnnVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/decision-tree" element={<ProtectedRoute><DecisionTreeVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/random-forest" element={<ProtectedRoute><RandomForestVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/k-means" element={<ProtectedRoute><KMeansVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/svm" element={<ProtectedRoute><SvmVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/naive-bayes" element={<ProtectedRoute><NaiveBayesVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/gradient-descent" element={<ProtectedRoute><GradientDescentVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/neural-network" element={<ProtectedRoute><NeuralNetworkVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/convolution" element={<ProtectedRoute><ConvolutionVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/pca" element={<ProtectedRoute><PcaVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/reinforcement-learning" element={<ProtectedRoute><ReinforcementLearningVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/attention" element={<ProtectedRoute><AttentionVisualiserPage /></ProtectedRoute>} />
                <Route path="/visualise/mathematics" element={<ProtectedRoute><MathematicsLabPage /></ProtectedRoute>} />
                <Route path="/studio" element={<ProtectedRoute><StudioShell /></ProtectedRoute>}>
                  <Route index element={<StudioHubPage />} />
                  <Route path="datasets" element={<SampleDatasetsPage />} />
                  <Route path="workspace" element={<StudioWorkspacePage />} />
                  <Route path="compare" element={<ModelComparePage />} />
                  <Route path="predict" element={<PredictionStudioPage />} />
                  <Route path="what-if" element={<WhatIfSimulatorPage />} />
                  <Route path="projects" element={<ProjectsPage />} />
                </Route>
                <Route path="/build/python" element={<ProtectedRoute><PythonPlaygroundPage /></ProtectedRoute>} />
                <Route path="/build/notebook" element={<ProtectedRoute><NotebookPage /></ProtectedRoute>} />
                <Route path="/build/projects" element={<ProtectedRoute><GuidedProjectsPage /></ProtectedRoute>} />
                <Route path="/build/projects/:projectId" element={<ProtectedRoute><GuidedProjectWorkspacePage /></ProtectedRoute>} />
                <Route path="/experiments" element={<ProtectedRoute><ExperimentsPage /></ProtectedRoute>} />
                <Route path="/experiments/movie-recommendation" element={<ProtectedRoute><MovieRecommendationPage /></ProtectedRoute>} />
                <Route path="/experiments/spam-detection" element={<ProtectedRoute><SpamDetectionPage /></ProtectedRoute>} />
                <Route path="/experiments/digit-recognition" element={<ProtectedRoute><DigitRecognitionPage /></ProtectedRoute>} />
                <Route path="/playground" element={<ProtectedRoute><PlaygroundPage /></ProtectedRoute>} />
                <Route path="/train" element={<ProtectedRoute><TrainModelPage /></ProtectedRoute>} />
                <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
                <Route path="/quiz" element={<ProtectedRoute><QuizPage /></ProtectedRoute>} />
                <Route path="/practice/interview" element={<ProtectedRoute><MockInterviewPage /></ProtectedRoute>} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
            </MainLayout>
            <AuthenticatedTutor />
            <MigrationModal />
            <PWAUpdateToast />
          </MobileUIProvider>
        </AskLearnMLProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
