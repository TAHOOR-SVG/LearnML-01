import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useAcademyProgress } from '../../learning/hooks/useAcademyProgress';
import {
  ExperimentPanel,
  PrimaryLinkButton,
  ResultPanel,
} from '../../components/ui/DesignSystem';
import { VISUALISER_CATALOG, VISUALISER_CATEGORIES } from '../registry/catalog';
import { readVisualiserStorage, toggleBookmarkVisualiser } from '../services/visualiserStorage';
import { MiniVisualiserPreview } from '../components/MiniVisualiserPreview';
import type { VisualiserCategory, VisualiserSlug } from '../types/visualiser';

type FilterTab = 'all' | 'Beginner' | 'Intermediate' | 'Advanced' | 'recent' | 'bookmarked';

const HERO_DEMO_POINTS = [
  { x: 1, y: 38 },
  { x: 2, y: 49 },
  { x: 3, y: 56 },
  { x: 4, y: 71 },
  { x: 5, y: 80 },
  { x: 6, y: 92 },
];

export const VisualiseHubPage: React.FC = () => {
  usePageTitle(
    'Visualise — Interactive Algorithm Studio',
    'Change the data, adjust the parameters and watch each algorithm work, one step at a time.',
  );
  const { progress } = useAcademyProgress();
  const isHinglish = progress.language === 'hinglish';

  const [store, setStore] = useState(() => readVisualiserStorage());
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<VisualiserCategory | 'All'>('All');

  // Compact interactive Hero mini-demonstration (real MSE calculation)
  const [heroSlope, setHeroSlope] = useState(8);
  const [heroIntercept, setHeroIntercept] = useState(32);

  const heroMse = useMemo(() => {
    const sumSq = HERO_DEMO_POINTS.reduce((acc, p) => {
      const pred = heroSlope * p.x + heroIntercept;
      return acc + (p.y - pred) ** 2;
    }, 0);
    return sumSq / HERO_DEMO_POINTS.length;
  }, [heroSlope, heroIntercept]);

  const snapBestHero = () => {
    // True OLS on HERO_DEMO_POINTS: slope ≈ 10.69, intercept ≈ 26.93
    setHeroSlope(10.7);
    setHeroIntercept(26.9);
  };

  const resetHero = () => {
    setHeroSlope(6.5);
    setHeroIntercept(38);
  };

  const filteredVisualisers = useMemo(() => {
    return VISUALISER_CATALOG.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (filterTab === 'Beginner' || filterTab === 'Intermediate' || filterTab === 'Advanced') {
        return item.difficulty === filterTab;
      }
      if (filterTab === 'recent') {
        return store.recentlyExploredSlugs.includes(item.slug);
      }
      if (filterTab === 'bookmarked') {
        return store.bookmarkedSlugs.includes(item.slug);
      }
      return true;
    });
  }, [categoryFilter, filterTab, store.bookmarkedSlugs, store.recentlyExploredSlugs]);

  const handleToggleBookmark = (slug: VisualiserSlug) => {
    setStore(toggleBookmarkVisualiser(slug));
  };

  return (
    <div className="space-y-4 sm:space-y-7 anim-fade-lift">
      {/* Studio Hero with Live Mini Interactive Visualiser */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-center pb-4 sm:pb-5 border-b border-[#DCE4DF]">
        <div className="lg:col-span-7 space-y-2.5 sm:space-y-3.5">
          <p className="hidden sm:block text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#086B57]">
            Interactive Algorithm Visualisation Studio · 15 Labs
          </p>
          <h1 className="text-[28px] sm:text-[48px] font-extrabold tracking-[-0.03em] text-[#14213D] leading-[1.06]">
            See how machines{' '}
            <span className="editorial-accent">think.</span>
          </h1>
          <p className="text-sm sm:text-[17px] text-[#334155] leading-snug sm:leading-relaxed max-w-xl">
            {isHinglish
              ? 'Data badlein aur har ML algorithm ko step-by-step kaam karte dekhein.'
              : 'Adjust the data and watch each algorithm learn one step at a time.'}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5 sm:pt-1">
            <PrimaryLinkButton to="/visualise/linear-regression">
              <span>Explore Linear Regression</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </PrimaryLinkButton>
            <Link
              to="/visualise/gradient-descent"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-sm font-semibold text-[#14213D] hover:border-[#086B57] min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Open 3D Gradient Descent</span>
            </Link>
          </div>
        </div>

        {/* Live Interactive Mini Line-Fitter inside Hero */}
        <ResultPanel tone="mint" className="lg:col-span-5 space-y-2 sm:space-y-3 !py-3 !px-3.5 sm:!py-4 sm:!px-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Try it · Fit the Line
            </span>
            <span className="px-2 py-0.5 rounded-[6px] border border-[#BCD2C7] bg-white font-mono text-xs font-bold text-[#14213D] tabular-nums whitespace-nowrap shrink-0">
              MSE {heroMse.toFixed(1)}
            </span>
          </div>

          <svg
            viewBox="0 0 280 138"
            className="w-full h-28 sm:h-36 rounded-[12px] border border-[#BCD2C7] bg-white"
            role="img"
            aria-label="Live interactive scatter plot showing residuals to fitted regression line"
          >
            <line x1="28" y1="120" x2="262" y2="120" stroke="#DCE4DF" strokeWidth="1.5" />
            <line x1="28" y1="14" x2="28" y2="120" stroke="#DCE4DF" strokeWidth="1.5" />
            {(() => {
              const xToPx = (x: number) => 36 + (x / 7) * 214;
              const yToPx = (y: number) => 116 - ((y - 25) / 75) * 96;
              const y1 = heroSlope * 0.5 + heroIntercept;
              const y2 = heroSlope * 6.5 + heroIntercept;
              return (
                <>
                  <line
                    x1={xToPx(0.5)}
                    y1={yToPx(y1)}
                    x2={xToPx(6.5)}
                    y2={yToPx(y2)}
                    stroke="#086B57"
                    strokeWidth="2.5"
                  />
                  {HERO_DEMO_POINTS.map((p) => {
                    const px = xToPx(p.x);
                    const py = yToPx(p.y);
                    const predPy = yToPx(heroSlope * p.x + heroIntercept);
                    return (
                      <g key={p.x}>
                        <line
                          x1={px}
                          y1={py}
                          x2={px}
                          y2={predPy}
                          stroke="#B45309"
                          strokeWidth="1.5"
                          strokeDasharray="3 2"
                        />
                        <circle cx={px} cy={py} r="4.5" fill="#14213D" />
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>

          <div className="space-y-1.5 text-xs">
            <label className="flex items-center justify-between gap-3">
              <span className="font-mono font-semibold text-[#14213D] shrink-0">
                Slope {heroSlope.toFixed(1)}
              </span>
              <input
                type="range"
                min={2}
                max={16}
                step={0.1}
                value={heroSlope}
                onChange={(e) => setHeroSlope(Number(e.target.value))}
                aria-label="Adjust slope in studio preview"
                className="w-full accent-[#086B57] cursor-pointer"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={snapBestHero}
                className="cta-lime inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer"
              >
                <Play className="w-3 h-3" aria-hidden="true" />
                <span>Fit Least-Squares Line</span>
              </button>
              <button
                type="button"
                onClick={resetHero}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#BCD2C7] bg-white text-xs font-semibold text-[#14213D] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </ResultPanel>
      </section>

      {/* Filters & Category Strip: compact single-row scroll + dropdown on mobile */}
      <ExperimentPanel className="space-y-2.5 sm:space-y-3.5 !p-3 sm:!p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 md:flex-wrap"
            role="group"
            aria-label="Filter visualisers"
          >
            {(
              [
                ['all', `All (${VISUALISER_CATALOG.length})`],
                ['Beginner', 'Beginner'],
                ['Intermediate', 'Intermediate'],
                ['Advanced', 'Advanced'],
                ['recent', `Recent (${store.recentlyExploredSlugs.length})`],
                ['bookmarked', `Saved (${store.bookmarkedSlugs.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterTab(key)}
                className={`px-3 py-1.5 rounded-[9px] border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  filterTab === key
                    ? 'bg-[#086B57] border-[#075447] text-white'
                    : 'bg-white border-[#DCE4DF] text-[#14213D] hover:border-[#086B57]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 md:justify-end">
            <label className="md:hidden flex-1">
              <span className="sr-only">Filter by category</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as VisualiserCategory | 'All')}
                className="w-full rounded-[9px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 text-xs font-semibold text-[#14213D]"
              >
                <option value="All">All Categories</option>
                {VISUALISER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
            <div className="text-[11px] sm:text-xs font-mono text-[#52615D] whitespace-nowrap shrink-0">
              {store.completedChallengeIds.length} solved
            </div>
          </div>
        </div>

        <div className="hidden md:flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`px-2.5 py-1 rounded-[7px] text-xs font-semibold border cursor-pointer ${
              categoryFilter === 'All'
                ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25] font-bold'
                : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#52615D] hover:text-[#14213D]'
            }`}
          >
            All Categories
          </button>
          {VISUALISER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-[7px] text-xs font-semibold border cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25] font-bold'
                  : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#52615D] hover:text-[#14213D]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </ExperimentPanel>

      {/* Studio Card Grid */}
      {filteredVisualisers.length === 0 ? (
        <ExperimentPanel className="text-center py-10 space-y-3">
          <Sliders className="w-8 h-8 text-[#086B57] mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-[#14213D]">
            No visualisers match that filter yet.
          </p>
          <p className="text-xs text-[#52615D]">
            Explore any algorithm card to record it in Recently Explored, or click Bookmark inside a studio.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterTab('all');
              setCategoryFilter('All');
            }}
            className="cta-lime px-4 py-2 rounded-[10px] text-xs font-bold cursor-pointer"
          >
            Show All Visualisers
          </button>
        </ExperimentPanel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVisualisers.map((item) => {
            const bookmarked = store.bookmarkedSlugs.includes(item.slug);
            const lesson = item.relatedLessons[0];
            return (
              <article
                key={item.slug}
                className="group rounded-[16px] border border-[#DCE4DF] bg-white p-4 flex flex-col justify-between gap-3 hover:border-[#086B57] hover:-translate-y-0.5 transition-all"
              >
                <div className="space-y-3">
                  <MiniVisualiserPreview slug={item.slug} />

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded-[6px] border border-[#DCE4DF] bg-[#F9FAF7] font-bold text-[#086B57]">
                      {item.category}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#52615D]">{item.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#52615D]">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {item.estimatedMinutes}m
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base sm:text-[17px] font-extrabold text-[#14213D] leading-snug">
                        {item.name}
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(item.slug)}
                        aria-label={bookmarked ? `Remove ${item.name} bookmark` : `Bookmark ${item.name}`}
                        aria-pressed={bookmarked}
                        className={`p-1.5 rounded-[8px] border cursor-pointer shrink-0 ${
                          bookmarked
                            ? 'border-[#086B57] bg-[#E8F6F0] text-[#086B57]'
                            : 'border-[#DCE4DF] text-[#52615D] hover:text-[#14213D]'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      {isHinglish ? item.hinglishExplanation : item.oneLineExplanation}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between gap-2">
                  {lesson ? (
                    <Link
                      to={`/learn/${lesson.moduleId}/${lesson.lessonId}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52615D] hover:text-[#086B57] truncate"
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#086B57]" aria-hidden="true" />
                      <span className="truncate">
                        M{lesson.moduleNumber}: {lesson.title}
                      </span>
                    </Link>
                  ) : (
                    <span />
                  )}

                  <Link
                    to={item.route}
                    className="cta-lime inline-flex items-center gap-1 px-3 py-1.5 rounded-[9px] text-xs font-bold shrink-0"
                  >
                    <span>Explore</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
