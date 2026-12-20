import { lazy, Suspense } from 'react';
import {
  BrowserRouter as WebRouter,
  HashRouter,
  Route,
  Routes,
} from 'react-router-dom';
import { ScrollRestoration } from './components/Footer';
import { MainLayout } from './layouts/MainLayout';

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
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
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
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

import { AuthProvider } from './services/AuthContext';
import { MigrationModal } from './components/MigrationModal';

const BrowserRouter = location.protocol === 'file:' ? HashRouter : WebRouter;

function RouteFallback() {
  return (
    <div className="max-w-[1200px] mx-auto py-12 text-center text-sm font-mono text-[#52615D]">
      Loading learning lab…
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollRestoration />
        <MainLayout>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExploreHubPage />} />
              <Route path="/progress" element={<MyProgressPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/recap" element={<Recap />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/learn" element={<LearnAcademyPage />} />
              <Route path="/learn/glossary" element={<GlossaryPage />} />
              <Route path="/learn/bookmarks" element={<BookmarksPage />} />
              <Route path="/learn/notes" element={<NotesPage />} />
              <Route path="/learn/revision" element={<RevisionPage />} />
              <Route path="/learn/:moduleId" element={<LessonReaderPage />} />
              <Route
                path="/learn/:moduleId/:lessonId"
                element={<LessonReaderPage />}
              />
              <Route path="/visualise" element={<VisualiseHubPage />} />
              <Route path="/visualise/linear-regression" element={<LinearRegressionVisualiserPage />} />
              <Route path="/visualise/logistic-regression" element={<LogisticRegressionVisualiserPage />} />
              <Route path="/visualise/knn" element={<KnnVisualiserPage />} />
              <Route path="/visualise/decision-tree" element={<DecisionTreeVisualiserPage />} />
              <Route path="/visualise/random-forest" element={<RandomForestVisualiserPage />} />
              <Route path="/visualise/k-means" element={<KMeansVisualiserPage />} />
              <Route path="/visualise/svm" element={<SvmVisualiserPage />} />
              <Route path="/visualise/naive-bayes" element={<NaiveBayesVisualiserPage />} />
              <Route path="/visualise/gradient-descent" element={<GradientDescentVisualiserPage />} />
              <Route path="/visualise/neural-network" element={<NeuralNetworkVisualiserPage />} />
              <Route path="/visualise/convolution" element={<ConvolutionVisualiserPage />} />
              <Route path="/visualise/pca" element={<PcaVisualiserPage />} />
              <Route path="/visualise/reinforcement-learning" element={<ReinforcementLearningVisualiserPage />} />
              <Route path="/visualise/attention" element={<AttentionVisualiserPage />} />
              <Route path="/visualise/mathematics" element={<MathematicsLabPage />} />
              <Route path="/studio" element={<StudioShell />}>
                <Route index element={<StudioHubPage />} />
                <Route path="datasets" element={<SampleDatasetsPage />} />
                <Route path="workspace" element={<StudioWorkspacePage />} />
                <Route path="compare" element={<ModelComparePage />} />
                <Route path="predict" element={<PredictionStudioPage />} />
                <Route path="what-if" element={<WhatIfSimulatorPage />} />
                <Route path="projects" element={<ProjectsPage />} />
              </Route>
              <Route path="/build/python" element={<PythonPlaygroundPage />} />
              <Route path="/build/notebook" element={<NotebookPage />} />
              <Route path="/build/projects" element={<GuidedProjectsPage />} />
              <Route
                path="/build/projects/:projectId"
                element={<GuidedProjectWorkspacePage />}
              />
              <Route path="/experiments" element={<ExperimentsPage />} />
              <Route
                path="/experiments/movie-recommendation"
                element={<MovieRecommendationPage />}
              />
              <Route
                path="/experiments/spam-detection"
                element={<SpamDetectionPage />}
              />
              <Route
                path="/experiments/digit-recognition"
                element={<DigitRecognitionPage />}
              />
              <Route path="/playground" element={<PlaygroundPage />} />
              <Route path="/train" element={<TrainModelPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/quiz" element={<QuizPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </MainLayout>
        <MigrationModal />
      </AuthProvider>
    </BrowserRouter>
  );
}
