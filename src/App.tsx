import {
  BrowserRouter as WebRouter,
  HashRouter,
  Route,
  Routes,
} from "react-router-dom";
import { MainLayout } from "./layouts/MainLayout";
import { ScrollRestoration } from "./components/Footer";
import { Recap } from "./components/Journey";
import { HomePage } from "./pages/HomePage";
import { LearnPage } from "./pages/LearnPage";
import { ExperimentsPage } from "./pages/ExperimentsPage";
import { MovieRecommendationPage } from "./pages/MovieRecommendationPage";
import { SpamDetectionPage } from "./pages/SpamDetectionPage";
import { DigitRecognitionPage } from "./pages/DigitRecognitionPage";
import { PlaygroundPage } from "./pages/PlaygroundPage";
import { lazy, Suspense } from "react";
const QuizPage = lazy(() =>
  import("./pages/QuizPage").then((m) => ({ default: m.QuizPage })),
);
import { AboutPage } from "./pages/AboutPage";
import { NotFoundPage } from "./pages/NotFoundPage";

const BrowserRouter = location.protocol === "file:" ? HashRouter : WebRouter;
export default function App() {
  return (
    <BrowserRouter>
      <ScrollRestoration />
      <MainLayout>
        <Routes>
          <Route path="/recap" element={<Recap />} />
          <Route path="/" element={<HomePage />} />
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
          <Route
            path="/quiz"
            element={
              <Suspense fallback={<p>Loading quiz…</p>}>
                <QuizPage />
              </Suspense>
            }
          />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}
