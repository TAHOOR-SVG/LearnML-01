import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ExternalLink,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import QRCode from 'qrcode';
import { ExperimentPanel, PageHeader } from '../components/ui/DesignSystem';
import { usePageTitle } from '../hooks/usePageTitle';
import type { Digits, Film, Spam } from '../models/live';

const LIVE_URL = 'https://ml-learn.netlify.app/';
const GITHUB_URL = 'https://github.com/TAHOOR-SVG/LearnML-01';

export function AboutPage() {
  usePageTitle(
    'About LearnML',
    'Student attribution, trained ML models, dataset citations, privacy guarantees, and QR access.',
  );

  const [liveQrUrl, setLiveQrUrl] = useState<string>('');
  const [githubQrUrl, setGithubQrUrl] = useState<string>('');
  const [digitStats, setDigitStats] = useState<Digits['stats'] | null>(null);
  const [smsMeta, setSmsMeta] = useState<{
    stats: Spam['stats'];
    vocabCount: number;
  } | null>(null);
  const [filmCount, setFilmCount] = useState<number | null>(null);

  useEffect(() => {
    QRCode.toDataURL(LIVE_URL, {
      width: 168,
      margin: 2,
      color: { dark: '#14213D', light: '#FFFFFF' },
    })
      .then(setLiveQrUrl)
      .catch(() => {});

    QRCode.toDataURL(GITHUB_URL, {
      width: 168,
      margin: 2,
      color: { dark: '#14213D', light: '#FFFFFF' },
    })
      .then(setGithubQrUrl)
      .catch(() => {});

    fetch('/models/digits.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Digits | null) => {
        if (d?.stats) setDigitStats(d.stats);
      })
      .catch(() => {});

    fetch('/models/sms.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Spam | null) => {
        if (s?.stats && s?.vocab) {
          setSmsMeta({
            stats: s.stats,
            vocabCount: Object.keys(s.vocab).length,
          });
        }
      })
      .catch(() => {});

    fetch('/models/films.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((f: Film[] | null) => {
        if (Array.isArray(f)) setFilmCount(f.length);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Project Attribution & Model Documentation"
        titleBefore="Behind"
        titleAccent="LearnML."
        subtitle="Task 02 · AI & Machine Learning Internship · InAmigos Foundation"
      />

      {/* Attribution + Privacy Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ExperimentPanel className="space-y-4">
          <div className="flex items-center gap-2.5 text-[#086B57]">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-[#14213D]">
              Student &amp; Internship Attribution
            </h2>
          </div>
          <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-1 text-sm text-[#334155]">
            <p className="font-extrabold text-[#14213D] text-base">
              Mulla Tahoor Irfan
            </p>
            <p className="font-medium text-[#14213D]">
              Third Year – Electronics &amp; Computer Science
            </p>
            <p className="text-[#334155]">
              Anjuman-I-Islam’s Kalsekar Technical Campus
            </p>
            <p className="pt-1 text-xs font-mono font-semibold text-[#086B57]">
              AI &amp; Machine Learning Internship · InAmigos Foundation · Task 02
            </p>
          </div>
          <div className="space-y-2.5 text-sm text-[#334155] leading-relaxed">
            <p>
              <strong className="text-[#14213D]">
                Privacy &amp; Browser Execution:
              </strong>{' '}
              All machine learning inference, canvas preprocessing, model
              training, CSV export, and PDF report generation run 100% locally
              inside your browser. Drawings and messages are never uploaded to
              any external server.
            </p>
            <p className="text-xs text-[#52615D]">
              <strong className="text-[#14213D]">
                Independent educational disclaimer:
              </strong>{' '}
              LearnML is an independent student educational project created for
              the AI &amp; Machine Learning Internship (Task 02 — How Machines
              Learn) and does not imply official institutional partnership. Its
              models are educational demonstrations only and must not be used for
              real-world fraud, security, or automated screening decisions.
            </p>
          </div>
        </ExperimentPanel>

        {/* Dataset & Model Summary */}
        <ExperimentPanel className="space-y-4">
          <div className="flex items-center gap-2.5 text-[#086B57]">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-lg font-extrabold text-[#14213D]">
              Datasets &amp; Live Models
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5">
              <p className="font-bold text-[#14213D]">
                <a
                  href="https://yann.lecun.com/exdb/mnist/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#086B57] hover:underline"
                >
                  MNIST Handwritten Digits
                </a>{' '}
                · LeCun, Cortes &amp; Burges
              </p>
              <p className="text-xs text-[#334155] mt-1">
                Two-hidden-layer neural network (784 → 96 → 48 → 10) trained on{' '}
                {digitStats ? digitStats.train.toLocaleString('en-US') : '60,000'}{' '}
                images;{' '}
                {digitStats
                  ? `${(digitStats.accuracy * 100).toFixed(2)}% test accuracy (${digitStats.test.toLocaleString('en-US')} images)`
                  : '97.51% test accuracy'}
                .
              </p>
            </div>

            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5">
              <p className="font-bold text-[#14213D]">
                <a
                  href="https://doi.org/10.24432/C5CC84"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#086B57] hover:underline"
                >
                  UCI SMS Spam Collection
                </a>{' '}
                · Almeida &amp; Hidalgo
              </p>
              <p className="text-xs text-[#334155] mt-1">
                TF-IDF + Multinomial Naive Bayes over{' '}
                {smsMeta ? smsMeta.vocabCount.toLocaleString('en-US') : '7,722'}{' '}
                tokens, trained on{' '}
                {smsMeta ? smsMeta.stats.train.toLocaleString('en-US') : '4,103'}{' '}
                deduplicated messages;{' '}
                {smsMeta
                  ? `${(smsMeta.stats.accuracy * 100).toFixed(2)}% test accuracy`
                  : '98.34% test accuracy'}
                .
              </p>
            </div>

            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5">
              <p className="font-bold text-[#14213D]">
                <a
                  download="MovieLens.txt"
                  href="/models/MovieLens.txt"
                  className="text-[#086B57] hover:underline"
                >
                  MovieLens latest-small (Dataset Terms)
                </a>{' '}
                ·{' '}
                <a
                  href="https://doi.org/10.1145/2827872"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#086B57] hover:underline"
                >
                  Harper &amp; Konstan (2015)
                </a>
              </p>
              <p className="text-xs text-[#334155] mt-1">
                Content-based cosine similarity across{' '}
                {filmCount ? filmCount.toLocaleString('en-US') : '9,708'} films
                with genre vectors and MovieLens rating counts under research-use
                terms.
              </p>
            </div>

            <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5">
              <p className="font-bold text-[#14213D]">
                Interactive Browser Models (KNN &amp; Fruit Logistic Regression)
              </p>
              <p className="text-xs text-[#334155] mt-1">
                Real-time Euclidean K-Nearest Neighbours decision mapping and
                120-epoch L2-regularized Logistic Regression with leakage-free
                training splits.
              </p>
            </div>
          </div>
        </ExperimentPanel>
      </div>

      {/* Genuine Scannable QR Codes */}
      <ExperimentPanel className="space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#14213D]">
            Scan to Open Live Platform &amp; Source Code
          </h2>
          <p className="text-sm text-[#334155] mt-0.5">
            Scan either QR code with your phone camera or open the links
            directly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            {
              title: 'Live LearnML Website',
              url: LIVE_URL,
              qr: liveQrUrl,
              alt: 'QR code linking to https://ml-learn.netlify.app/',
            },
            {
              title: 'GitHub Repository (LearnML-01)',
              url: GITHUB_URL,
              qr: githubQrUrl,
              alt: 'QR code linking to https://github.com/TAHOOR-SVG/LearnML-01',
            },
          ].map((item) => (
            <div
              key={item.url}
              className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 flex flex-col sm:flex-row items-center gap-4"
            >
              <div className="w-36 h-36 rounded-[12px] border border-[#DCE4DF] bg-white p-2 flex items-center justify-center shrink-0">
                {item.qr ? (
                  <img
                    src={item.qr}
                    alt={item.alt}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs font-mono text-[#52615D]">
                    Generating QR…
                  </span>
                )}
              </div>
              <div className="text-center sm:text-left min-w-0 space-y-2">
                <p className="text-xs font-mono font-bold text-[#086B57]">
                  Verified QR Link
                </p>
                <h3 className="text-base font-extrabold text-[#14213D]">
                  {item.title}
                </h3>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#086B57] hover:underline break-all"
                >
                  <span>{item.url}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </ExperimentPanel>

      {/* Bottom Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/experiments"
          className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 flex items-center justify-between gap-3 hover:border-[#086B57] transition-colors shadow-[0_2px_10px_rgba(20,33,61,0.03)]"
        >
          <div>
            <p className="text-xs font-mono font-semibold text-[#086B57]">
              Hands-On Labs
            </p>
            <p className="text-base font-extrabold text-[#14213D]">
              Open Experiments
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
        </Link>

        <Link
          to="/playground"
          className="rounded-[16px] border border-[#DCE4DF] bg-white p-5 flex items-center justify-between gap-3 hover:border-[#086B57] transition-colors shadow-[0_2px_10px_rgba(20,33,61,0.03)]"
        >
          <div>
            <p className="text-xs font-mono font-semibold text-[#086B57]">
              Visual Classifier
            </p>
            <p className="text-base font-extrabold text-[#14213D]">
              Open KNN Playground
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
