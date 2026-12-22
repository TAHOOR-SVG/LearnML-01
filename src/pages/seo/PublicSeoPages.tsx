import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Code2,
  FlaskConical,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import { CURRICULUM_MODULES_META } from '../../learning/curriculum';

const SITE_ORIGIN = 'https://learnbitofficial.netlify.app';

const GUIDE_LINKS = [
  { to: '/machine-learning', label: 'Machine Learning Guide' },
  { to: '/machine-learning-syllabus', label: '16-Module Syllabus' },
  { to: '/machine-learning-experiments', label: 'Interactive Labs' },
  { to: '/machine-learning-certification', label: 'Certification' },
  { to: '/python-for-machine-learning', label: 'Python for ML' },
  { to: '/ai-and-machine-learning', label: 'AI vs ML vs DL' },
];

interface SeoShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  activePath: string;
  children: React.ReactNode;
}

const SeoPageShell: React.FC<SeoShellProps> = ({
  eyebrow,
  title,
  subtitle,
  activePath,
  children,
}) => (
  <article className="max-w-[960px] mx-auto py-6 sm:py-10 space-y-8">
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#5C5A76]">
      <Link to="/" className="hover:text-[#6842FA] font-medium">
        Home
      </Link>
      <span aria-hidden="true">/</span>
      <span className="text-[#141329] font-semibold">{eyebrow}</span>
    </nav>

    <header className="bg-white rounded-[24px] border border-[#E4E0F0] p-6 sm:p-10 space-y-4">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6842FA] font-bold">
        {eyebrow}
      </p>
      <h1 className="font-serif text-[34px] sm:text-[46px] leading-[1.08] text-[#141329]">
        {title}
      </h1>
      <p className="text-[15px] sm:text-[16px] text-[#4B4962] leading-relaxed max-w-2xl">
        {subtitle}
      </p>
      <div className="pt-2 flex flex-wrap gap-3">
        <Link
          to="/signup"
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[12px] bg-[#6842FA] hover:bg-[#522EE0] text-white text-sm font-semibold transition-colors"
        >
          <span>Start Learning Free</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
        <Link
          to="/machine-learning-syllabus"
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-[12px] border border-[#E4E0F0] bg-[#FCFAF6] hover:border-[#6842FA] text-[#141329] text-sm font-semibold transition-colors"
        >
          <span>Explore Full Syllabus</span>
        </Link>
      </div>
    </header>

    <div className="space-y-6">{children}</div>

    <aside className="bg-[#FCFAF6] rounded-[20px] border border-[#E4E0F0] p-5 sm:p-6 space-y-3">
      <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5C5A76] font-bold">
        Explore Learnbit Guides
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
        {GUIDE_LINKS.map((item) => {
          const isCurrent = item.to === activePath;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-3.5 py-2.5 rounded-[10px] border text-sm font-medium transition-colors ${
                isCurrent
                  ? 'border-[#6842FA] bg-[#F1EDFF] text-[#6842FA] font-semibold'
                  : 'border-[#E4E0F0] bg-white text-[#141329] hover:border-[#6842FA]'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </aside>
  </article>
);

function buildBreadcrumbJsonLd(name: string, path: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name, item: `${SITE_ORIGIN}${path}` },
    ],
  };
}

export const MachineLearningGuidePage: React.FC = () => {
  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: 'Machine Learning Foundations and Applications',
        description:
          'A free, self-paced 16-module curriculum covering AI fundamentals, Python, mathematics, preprocessing, supervised and unsupervised learning, deep learning, NLP, computer vision, GenAI, RL, deployment, and responsible AI.',
        provider: {
          '@type': 'Organization',
          name: 'Learnbit',
          url: SITE_ORIGIN,
        },
        isAccessibleForFree: true,
      },
      buildBreadcrumbJsonLd('Machine Learning Guide', '/machine-learning'),
    ],
    [],
  );

  return (
    <>
      <SeoHead
        title="Learn Machine Learning Step by Step · Learnbit"
        description="Master Machine Learning free with 16 structured modules, 136 visual lessons, browser ML experiments, Python practice, and an independent final assessment."
        canonicalPath="/machine-learning"
        ogType="article"
        jsonLd={jsonLd}
      />
      <SeoPageShell
        eyebrow="Machine Learning Guide"
        title="Learn Machine Learning, bit by bit."
        subtitle="A calm, practical pathway from first principles to working models—combining visual intuition, hands-on browser labs, Python exercises, and honest evaluation."
        activePath="/machine-learning"
      >
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <BookOpen className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">1. Foundations &amp; Data Thinking</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Start with how AI, Machine Learning, and Deep Learning relate, then build fluency in datasets, features, labels, Python, and essential linear algebra and probability.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <FlaskConical className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">2. Classical ML &amp; Evaluation</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Train regression, classification, and clustering models while avoiding data leakage and overfitting using cross-validation, precision, recall, F1, and confusion matrices.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <Layers className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">3. Deep Learning, NLP &amp; Vision</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Explore forward propagation, ReLU activations, convolution dimensions, text vectorisation, modern attention, and how generative AI and reinforcement learning work conceptually.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">4. Deployment &amp; Responsible AI</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Finish by moving from notebooks to applications, monitoring drift, and designing fair, transparent, and safe ML systems.
            </p>
          </div>
        </section>
      </SeoPageShell>
    </>
  );
};

export const MachineLearningSyllabusPage: React.FC = () => {
  const totalLessons = useMemo(
    () => CURRICULUM_MODULES_META.reduce((sum, m) => sum + m.lessonSummaries.length, 0),
    [],
  );
  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: 'Learnbit Machine Learning Syllabus',
        description: `${CURRICULUM_MODULES_META.length} structured modules and ${totalLessons} self-paced lessons spanning AI fundamentals, Python, math, classical ML, deep learning, NLP, vision, GenAI, RL, MLOps, and responsible AI.`,
        provider: { '@type': 'Organization', name: 'Learnbit', url: SITE_ORIGIN },
        isAccessibleForFree: true,
      },
      buildBreadcrumbJsonLd('Machine Learning Syllabus', '/machine-learning-syllabus'),
    ],
    [totalLessons],
  );

  return (
    <>
      <SeoHead
        title="16-Module Machine Learning Syllabus · Learnbit"
        description={`Browse all ${CURRICULUM_MODULES_META.length} modules and ${totalLessons} lessons in Learnbit’s free Machine Learning curriculum—from AI fundamentals to Responsible AI.`}
        canonicalPath="/machine-learning-syllabus"
        ogType="article"
        jsonLd={jsonLd}
      />
      <SeoPageShell
        eyebrow="Curriculum Syllabus"
        title={`${CURRICULUM_MODULES_META.length} modules. ${totalLessons} bite-sized lessons.`}
        subtitle="Designed to move smoothly from plain-language intuition to Python workflows, mathematical clarity, and real-world ML engineering."
        activePath="/machine-learning-syllabus"
      >
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {CURRICULUM_MODULES_META.map((mod, idx) => (
            <div
              key={mod.id}
              className="bg-white rounded-[16px] border border-[#E4E0F0] p-4 sm:p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#6842FA]">
                  Module {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-[11px] font-mono text-[#5C5A76]">
                  {mod.lessonSummaries.length} lessons
                </span>
              </div>
              <h2 className="text-base font-bold text-[#141329] leading-snug">{mod.title}</h2>
              <p className="text-xs text-[#4B4962] leading-relaxed">{mod.description}</p>
            </div>
          ))}
        </section>
      </SeoPageShell>
    </>
  );
};

export const MachineLearningExperimentsPage: React.FC = () => {
  const jsonLd = useMemo(
    () => buildBreadcrumbJsonLd('ML Experiments', '/machine-learning-experiments'),
    [],
  );

  return (
    <>
      <SeoHead
        title="Interactive ML Experiments & Labs · Learnbit"
        description="Explore handwritten digit recognition, SMS spam detection, and content-based movie recommendation labs directly inside your browser with Learnbit."
        canonicalPath="/machine-learning-experiments"
        ogType="article"
        jsonLd={jsonLd}
      />
      <SeoPageShell
        eyebrow="Interactive Labs"
        title="See models think inside your browser."
        subtitle="Learnbit pairs theory with fast, client-side interactive labs so you can inspect activations, word weights, and similarity scores without installing anything."
        activePath="/machine-learning-experiments"
      >
        <section className="space-y-4">
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#141329]">Handwritten Digit Recognition (MNIST)</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Draw digits on a canvas, watch the 28×28 grayscale grid update in real time, and run inference through a compact feedforward neural network directly in JavaScript.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#141329]">SMS Spam Detection (UCI Corpus)</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Type any message and inspect word-by-word contributions showing which tokens push the classifier toward spam or legitimate mail using a normalized linear text model.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 sm:p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#141329]">Movie Recommendation (MovieLens Genres)</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Pick films you like and observe how <strong>content-based cosine similarity over genre vectors</strong> ranks candidate movies from the catalog.
            </p>
          </div>
        </section>
      </SeoPageShell>
    </>
  );
};

export const MachineLearningCertificationPage: React.FC = () => {
  const jsonLd = useMemo(
    () => buildBreadcrumbJsonLd('ML Certification', '/machine-learning-certification'),
    [],
  );

  return (
    <>
      <SeoHead
        title="Machine Learning Certificate of Achievement · Learnbit"
        description="Earn a free, verifiable Learnbit Certificate of Achievement by scoring 80%+ on the 50-question, 60-minute online Final Assessment."
        canonicalPath="/machine-learning-certification"
        ogType="article"
        jsonLd={jsonLd}
      />
      <SeoPageShell
        eyebrow="Certification"
        title="Demonstrate proficiency with a Learnbit certificate."
        subtitle="Issued by Learnbit to recognise demonstrated proficiency through its final assessment. Free to attempt—no hidden paywalls or mandatory course lock-in."
        activePath="/machine-learning-certification"
      >
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-1.5">
            <Award className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">Assessment Format</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              50 randomized questions drawn from a 208-question bank, 60-minute timer, 100 total marks, no negative marking, and an 80% passing threshold.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-1.5">
            <ShieldCheck className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">Retests &amp; Integrity</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              Online unproctored examination completed under the Learnbit student honour pledge. 30-minute cooldown between attempts and up to 3 attempts in any 24-hour window.
            </p>
          </div>
        </section>

        <section className="bg-[#FCFAF6] rounded-[18px] border border-[#E4E0F0] p-5 sm:p-6 space-y-3 text-sm text-[#4B4962] leading-relaxed">
          <p>
            <strong>Important disclosure:</strong> Learnbit is an independent educational project, not an accredited university, and does not award academic degrees. Certificates recognise passing Learnbit’s final assessment.
          </p>
          <p>
            Already have a Verification ID?{' '}
            <Link to="/verify" className="text-[#6842FA] font-semibold hover:underline">
              Verify a certificate →
            </Link>
          </p>
        </section>
      </SeoPageShell>
    </>
  );
};

export const PythonForMlPage: React.FC = () => {
  const jsonLd = useMemo(
    () => buildBreadcrumbJsonLd('Python for Machine Learning', '/python-for-machine-learning'),
    [],
  );

  return (
    <>
      <SeoHead
        title="Python for Machine Learning Basics · Learnbit"
        description="Learn essential Python syntax, lists, functions, NumPy arrays, pandas DataFrames, and scikit-learn workflows for Machine Learning on Learnbit."
        canonicalPath="/python-for-machine-learning"
        ogType="article"
        jsonLd={jsonLd}
      />
      <SeoPageShell
        eyebrow="Python for ML"
        title="Practical Python built for data and models."
        subtitle="You do not need every corner of Python to start Machine Learning. Focus on clean data structures, vectorized thinking, and readable evaluation loops."
        activePath="/python-for-machine-learning"
      >
        <section className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#6842FA]">
            <Code2 className="w-5 h-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#141329]">Core Building Blocks</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#4B4962] leading-relaxed list-disc pl-5">
            <li>
              <strong>Core Python:</strong> variables, numeric types, lists, dictionaries, conditionals, loops, and small reusable functions.
            </li>
            <li>
              <strong>Numerical computing (NumPy):</strong> array shapes, reshaping, axis reductions, dot products, and matrix multiplication.
            </li>
            <li>
              <strong>Tabular handling (pandas):</strong> loading CSV files, inspecting missing values, selecting features, and summarizing distributions.
            </li>
            <li>
              <strong>Modeling (scikit-learn):</strong> clean train/test splits, fitting scalers only on training data, evaluating metrics, and cross-validation.
            </li>
          </ul>
        </section>
      </SeoPageShell>
    </>
  );
};

export const AiAndMlGuidePage: React.FC = () => {
  const jsonLd = useMemo(
    () => buildBreadcrumbJsonLd('AI and Machine Learning', '/ai-and-machine-learning'),
    [],
  );

  return (
    <>
      <SeoHead
        title="AI vs Machine Learning vs Deep Learning · Learnbit"
        description="Understand the clear difference between Artificial Intelligence, Machine Learning, and Deep Learning with everyday examples on Learnbit."
        canonicalPath="/ai-and-machine-learning"
        ogType="article"
        jsonLd={jsonLd}
      />
      <SeoPageShell
        eyebrow="AI & ML Fundamentals"
        title="AI, Machine Learning, and Deep Learning—explained simply."
        subtitle="These three terms are often used interchangeably, but they describe nested layers of how software makes decisions from rules and data."
        activePath="/ai-and-machine-learning"
      >
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <Sparkles className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">Artificial Intelligence</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              The broad field of building computer systems that perform tasks requiring human-like reasoning, search, perception, or language—including classic rule-based engines.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <FlaskConical className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">Machine Learning</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              A subset of AI where algorithms learn patterns directly from labeled or unlabeled data instead of relying on hand-written if/else rules.
            </p>
          </div>
          <div className="bg-white rounded-[18px] border border-[#E4E0F0] p-5 space-y-2">
            <Layers className="w-5 h-5 text-[#6842FA]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141329]">Deep Learning</h2>
            <p className="text-sm text-[#4B4962] leading-relaxed">
              A subset of ML that uses multi-layer neural networks to automatically learn hierarchical representations from raw pixels, audio, or text.
            </p>
          </div>
        </section>
      </SeoPageShell>
    </>
  );
};
