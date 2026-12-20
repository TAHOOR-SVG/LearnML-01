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
const LearnPage = lazy(() =>
  import('./pages/LearnPage').then((m) => ({ default: m.LearnPage })),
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
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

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
      <ScrollRestoration />
      <MainLayout>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/recap" element={<Recap />} />
            <Route path="/learn" element={<LearnPage />} />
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
    </BrowserRouter>
  );
}
