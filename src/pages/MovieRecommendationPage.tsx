import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Film as FilmIcon,
  GitCompare,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ExperimentShell } from '../components/ExperimentShell';
import { Load } from '../components/Studio';
import { recommend, type Film } from '../models/live';
import {
  markGuidedStep,
  pushRecentMovie,
  readRecentMovies,
} from '../services/storage';
import { saveHistoryRecord } from '../services/historyDb';
import {
  PrimaryButton,
  SecondaryButton,
  ToastBanner,
} from '../components/ui/DesignSystem';

const GENRE_FILTER_CHIPS = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Thriller',
  'Sci-Fi',
  'Animation',
  'Romance',
];

const FEATURED_TITLES = [
  'Inception (2010)',
  'Toy Story (1995)',
  'Titanic (1997)',
  'Matrix, The (1999)',
  'Spirited Away (Sen to Chihiro no kamikakushi) (2001)',
  'Dark Knight, The (2008)',
];

function GenreArtwork({ genres }: { genres: string[] }) {
  const primary = genres[0] || 'Film';
  const palette: Record<string, { bg: string; border: string; accent: string }> = {
    Action: { bg: '#E8F6F0', border: '#BCD2C7', accent: '#086B57' },
    Adventure: { bg: '#EAF2FF', border: '#C5D8F5', accent: '#1E3A8A' },
    Comedy: { bg: '#FFF6D9', border: '#E5CF8B', accent: '#92400E' },
    Drama: { bg: '#F0EBFF', border: '#CEC2EF', accent: '#5B21B6' },
    Thriller: { bg: '#FFF0E3', border: '#E8C5AB', accent: '#B45309' },
    'Sci-Fi': { bg: '#E8F6F0', border: '#BCD2C7', accent: '#086B57' },
    Animation: { bg: '#C4EF91', border: '#94C66A', accent: '#143A25' },
    Romance: { bg: '#FCEBF2', border: '#EABBC9', accent: '#9D174D' },
  };
  const colors = palette[primary] || {
    bg: '#F0EBFF',
    border: '#CEC2EF',
    accent: '#5B21B6',
  };
  return (
    <div
      className="w-12 h-14 rounded-[10px] border flex flex-col items-center justify-center shrink-0"
      style={{ backgroundColor: colors.bg, borderColor: colors.border }}
      aria-hidden="true"
    >
      <FilmIcon className="w-4 h-4" style={{ color: colors.accent }} />
      <span
        className="mt-1 text-[9px] font-mono font-bold px-1 truncate max-w-[44px]"
        style={{ color: colors.accent }}
      >
        {primary.slice(0, 5)}
      </span>
    </div>
  );
}

interface BaselineSnapshot {
  pickedTitles: string[];
  era: number;
  results: { title: string; score: number; rank: number }[];
}

function CinemaLab({ films }: { films: Film[] }) {
  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [era, setEra] = useState<number>(0);
  const [picked, setPicked] = useState<Film[]>(() => {
    const initial = films.find((f) => f[0] === 'Inception (2010)');
    return initial ? [initial] : [];
  });
  const [recentTitles, setRecentTitles] = useState<string[]>(() =>
    readRecentMovies(),
  );
  const [baseline, setBaseline] = useState<BaselineSnapshot | null>(null);
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const basePool =
      q.length > 0 || genreFilter !== 'All'
        ? films
        : FEATURED_TITLES.map((t) => films.find((f) => f[0] === t)).filter(
            (x): x is Film => Boolean(x),
          );

    return basePool
      .filter((f) => {
        if (picked.includes(f)) return false;
        if (genreFilter !== 'All' && !f[1].includes(genreFilter)) return false;
        if (q && !f[0].toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, q || genreFilter !== 'All' ? 8 : 6);
  }, [films, query, genreFilter, picked]);

  const recommendations = useMemo(
    () => recommend(films, picked, era),
    [films, picked, era],
  );

  const tasteProfile = useMemo(() => {
    const counts = new Map<string, number>();
    for (const movie of picked) {
      for (const genre of movie[1]) {
        counts.set(genre, (counts.get(genre) || 0) + 1);
      }
    }
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const maxCount = entries[0]?.[1] || 1;
    return entries.map(([genre, count]) => ({
      genre,
      count,
      pct: Math.round((count / maxCount) * 100),
    }));
  }, [picked]);

  const addMovie = (movie: Film) => {
    if (picked.length >= 5 || picked.includes(movie)) return;
    setPicked((prev) => [...prev, movie]);
    setQuery('');
    setRecentTitles(pushRecentMovie(movie[0]));
    markGuidedStep('movies');
  };

  const removeMovie = (movie: Film) => {
    setPicked((prev) => prev.filter((item) => item !== movie));
  };

  const clearAll = () => {
    setPicked([]);
    setQuery('');
    setGenreFilter('All');
    setEra(0);
  };

  const saveBaseline = () => {
    if (!recommendations.length) return;
    setBaseline({
      pickedTitles: picked.map((f) => f[0]),
      era,
      results: recommendations.map((r, i) => ({
        title: r.f[0],
        score: r.score,
        rank: i + 1,
      })),
    });
  };

  const comparison = useMemo(() => {
    if (!baseline) return null;
    const prevByTitle = new Map(baseline.results.map((r) => [r.title, r]));
    const currByTitle = new Map(
      recommendations.map((r, i) => [
        r.f[0],
        { title: r.f[0], score: r.score, rank: i + 1 },
      ]),
    );
    const newlyAdded = recommendations
      .filter((r) => !prevByTitle.has(r.f[0]))
      .map((r) => r.f[0]);
    const removed = baseline.results
      .filter((r) => !currByTitle.has(r.title))
      .map((r) => r.title);
    const shifted = recommendations
      .map((r, i) => {
        const prev = prevByTitle.get(r.f[0]);
        if (!prev) return null;
        return {
          title: r.f[0],
          prevRank: prev.rank,
          currRank: i + 1,
          prevScore: prev.score,
          currScore: r.score,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return { newlyAdded, removed, shifted };
  }, [baseline, recommendations]);

  const handleSaveHistory = async () => {
    if (!picked.length || !recommendations.length) return;
    await saveHistoryRecord({
      type: 'movie',
      inputSummary: `Liked: ${picked.map((f) => f[0]).join(', ')}`,
      prediction: recommendations[0].f[0],
      score: recommendations[0].score,
      comparisonSummary: `Top ${recommendations.length} cosine genre matches (era: ${era || 'All'})`,
    });
    markGuidedStep('movies');
    setSavedMsg('Saved movie preference profile and top match to History.');
    window.setTimeout(() => setSavedMsg(null), 3500);
  };

  const tryItContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#14213D]">
          Your Liked Movies ({picked.length}/5)
        </span>
        <button
          type="button"
          onClick={clearAll}
          className="text-xs font-semibold text-[#086B57] hover:underline min-h-[32px] cursor-pointer"
        >
          Clear preferences
        </button>
      </div>

      {/* Selected chips */}
      <div className="flex flex-wrap gap-2">
        {picked.length === 0 ? (
          <p className="text-xs text-[#52615D]">
            No movies selected yet. Search below or click a genre chip to add up
            to 5 films.
          </p>
        ) : (
          picked.map((movie) => (
            <button
              key={movie[0]}
              type="button"
              onClick={() => removeMovie(movie)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#F0EBFF] border border-[#CEC2EF] text-xs font-semibold text-[#4C1D95] hover:bg-[#e5dcff] min-h-[38px] cursor-pointer"
            >
              <span>{movie[0]}</span>
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ))
        )}
      </div>

      {/* Search bar */}
      {picked.length < 5 ? (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#52615D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search movies"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${films.length.toLocaleString('en-US')} MovieLens films...`}
              className="w-full rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] pl-9 pr-3 py-2.5 text-sm text-[#14213D] placeholder:text-[#52615D]/70 focus:outline-none focus:border-[#086B57] focus:bg-white min-h-[44px]"
            />
          </div>

          {/* Genre filter chips */}
          <div>
            <p className="text-[11px] font-mono text-[#52615D] mb-1.5">
              Filter search by genre:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {['All', ...GENRE_FILTER_CHIPS].map((genre) => {
                const active = genreFilter === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGenreFilter(genre)}
                    className={`px-2.5 py-1 rounded-[8px] border text-xs font-semibold transition-colors min-h-[34px] cursor-pointer ${
                      active
                        ? 'border-[#086B57] bg-[#086B57] text-white'
                        : 'border-[#DCE4DF] bg-white text-[#334155] hover:border-[#086B57] hover:text-[#14213D]'
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Suggestions list */}
          <div className="space-y-1.5">
            {suggestions.map((film) => (
              <button
                key={film[0]}
                type="button"
                onClick={() => addMovie(film)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] hover:bg-white text-left transition-colors min-h-[44px] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-[#14213D] truncate">
                    {film[0]}
                  </p>
                  <p className="text-[11px] text-[#52615D] truncate">
                    {film[1].join(' · ')}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#086B57] shrink-0">
                  + Add
                </span>
              </button>
            ))}
            {suggestions.length === 0 ? (
              <p className="text-xs text-[#52615D] py-2">
                No unpicked movies match that title and genre combination.
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#52615D] bg-[#F9FAF7] border border-[#DCE4DF] rounded-[10px] p-3">
          Maximum 5 picks reached. Remove any chip above to add another movie.
        </p>
      )}

      {/* Recently selected movies */}
      {recentTitles.length > 0 ? (
        <div className="pt-2 border-t border-[#DCE4DF]">
          <p className="text-[11px] font-mono text-[#52615D] mb-1.5">
            Recently selected:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {recentTitles.slice(0, 4).map((title) => {
              const found = films.find((f) => f[0] === title);
              if (!found || picked.includes(found) || picked.length >= 5) {
                return null;
              }
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() => addMovie(found)}
                  className="px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-white text-[11px] font-medium text-[#14213D] hover:border-[#086B57] cursor-pointer"
                >
                  + {title}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );

  const observeContent = (
    <div className="space-y-4">
      {picked.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#14213D]">
            Release year filter
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[0, 1990, 2000, 2010].map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={era === y}
                onClick={() => {
                  setEra(y);
                  markGuidedStep('movies');
                }}
                className={`px-2.5 py-1 rounded-[8px] border text-xs font-mono font-semibold min-h-[34px] cursor-pointer ${
                  era === y
                    ? 'border-[#086B57] bg-[#086B57] text-white'
                    : 'border-[#CEC2EF] bg-white text-[#334155] hover:border-[#086B57]'
                }`}
              >
                {y ? `${y}+` : 'Any year'}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {recommendations.length > 0 ? (
        <div className="space-y-2.5">
          {recommendations.map(({ f, score, shared }, idx) => {
            const title = f[0];
            const isWhyOpen = Boolean(expandedWhy[title]);
            return (
              <div
                key={title}
                className="rounded-[14px] border border-[#CEC2EF] bg-white p-3.5 space-y-2"
              >
                <div className="flex items-start gap-3">
                  <GenreArtwork genres={f[1]} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-[#086B57]">
                          Rank #{idx + 1} · {f[2].toLocaleString('en-US')} ratings
                        </p>
                        <h3 className="text-sm font-bold text-[#14213D]">
                          {title}
                        </h3>
                      </div>
                      <span className="text-base font-extrabold font-mono text-[#086B57] tabular-nums shrink-0">
                        {Math.round(score * 100)}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#52615D]">
                      Shared genres: {shared.join(', ')}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedWhy((prev) => ({
                          ...prev,
                          [title]: !prev[title],
                        }))
                      }
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#086B57] hover:underline cursor-pointer"
                    >
                      <span>Why this movie?</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          isWhyOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {isWhyOpen ? (
                  <div className="rounded-[10px] bg-[#F9FAF7] border border-[#DCE4DF] p-2.5 text-xs text-[#334155] space-y-1">
                    <p>
                      <strong>Cosine similarity ({(score * 100).toFixed(1)}%):</strong>{' '}
                      This film has genres [{f[1].join(', ')}] and overlaps on{' '}
                      <strong>{shared.join(', ')}</strong> with your taste profile.
                    </p>
                    <p>
                      When two films tie on genre direction, the recommender
                      breaks ties using MovieLens popularity ({f[2]} user
                      ratings).
                    </p>
                  </div>
                ) : null}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <SecondaryButton size="sm" onClick={saveBaseline}>
              <GitCompare className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
              <span>Save Baseline for Comparison</span>
            </SecondaryButton>
            <PrimaryButton size="sm" onClick={handleSaveHistory}>
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save to History</span>
            </PrimaryButton>
          </div>
          <ToastBanner message={savedMsg} />
        </div>
      ) : (
        <div className="min-h-[220px] flex flex-col items-center justify-center text-center gap-2 p-4">
          <Sparkles className="w-7 h-7 text-[#086B57]" aria-hidden="true" />
          <p className="text-sm font-bold text-[#14213D]">
            {picked.length
              ? 'No matches for this year filter'
              : 'Pick at least one movie'}
          </p>
          <p className="text-xs text-[#52615D] max-w-xs">
            {picked.length
              ? 'Try lowering the minimum release year filter above.'
              : 'Select any movie on the left to build a genre vector and see top cosine similarity matches.'}
          </p>
        </div>
      )}
    </div>
  );

  const whyContent = (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-extrabold text-[#14213D]">
          Your Visual Preference Profile
        </h3>
        <p className="text-xs text-[#52615D] mt-0.5">
          Every liked film adds +1 to its genres. Cosine similarity measures the
          angle between this profile vector and each candidate movie.
        </p>

        {tasteProfile.length > 0 ? (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {tasteProfile.map((entry) => (
              <div
                key={entry.genre}
                className="rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 flex items-center gap-3"
              >
                <span className="text-xs font-semibold text-[#14213D] w-24 shrink-0 truncate">
                  {entry.genre}
                </span>
                <div className="flex-1 h-2.5 rounded-full bg-white border border-[#DCE4DF] overflow-hidden">
                  <div
                    className="h-full bg-[#086B57] rounded-full transition-all duration-200"
                    style={{ width: `${entry.pct}%` }}
                  />
                </div>
                <span className="text-xs font-mono font-bold text-[#086B57] tabular-nums">
                  ×{entry.count}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#52615D]">
            Select one or more movies to display your genre weight bars.
          </p>
        )}
      </div>

      {/* Baseline Comparison */}
      <div className="pt-4 border-t border-[#DCE4DF] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#14213D]">
              What Happens When Your Preferences Change?
            </h3>
            <p className="text-xs text-[#52615D]">
              Save a baseline recommendation list, then add a contrasting genre
              (like Comedy or Animation) to track new entries and rank shifts.
            </p>
          </div>
          {baseline ? (
            <button
              type="button"
              onClick={() => setBaseline(null)}
              className="text-xs font-semibold text-[#52615D] hover:text-[#14213D] cursor-pointer"
            >
              Clear Baseline
            </button>
          ) : null}
        </div>

        {comparison && baseline ? (
          <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-3 text-xs">
            <p className="text-[#14213D]">
              <strong>Baseline picks:</strong>{' '}
              {baseline.pickedTitles.join(', ')} (Year:{' '}
              {baseline.era || 'Any'})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-[10px] bg-white border border-[#DCE4DF] p-3">
                <p className="font-bold text-[#086B57] mb-1">
                  New Recommendations ({comparison.newlyAdded.length})
                </p>
                {comparison.newlyAdded.length ? (
                  <ul className="space-y-1 text-[#14213D]">
                    {comparison.newlyAdded.map((t) => (
                      <li key={t}>+ {t}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[#52615D]">No new titles entered top 5 yet.</p>
                )}
              </div>
              <div className="rounded-[10px] bg-white border border-[#DCE4DF] p-3">
                <p className="font-bold text-[#B91C1C] mb-1">
                  Dropped Out ({comparison.removed.length})
                </p>
                {comparison.removed.length ? (
                  <ul className="space-y-1 text-[#14213D]">
                    {comparison.removed.map((t) => (
                      <li key={t}>− {t}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[#52615D]">All baseline titles remain.</p>
                )}
              </div>
              <div className="rounded-[10px] bg-white border border-[#DCE4DF] p-3">
                <p className="font-bold text-[#14213D] mb-1">
                  Ranking &amp; Score Shifts
                </p>
                {comparison.shifted.length ? (
                  <ul className="space-y-1 text-[#334155]">
                    {comparison.shifted.map((item) => (
                      <li key={item.title} className="truncate">
                        {item.title}: #{item.prevRank}→#{item.currRank} (
                        {Math.round(item.prevScore * 100)}%→
                        {Math.round(item.currScore * 100)}%)
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[#52615D]">
                    None of the baseline titles overlap with the new top 5.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#52615D] rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] p-3">
            Click &ldquo;Save Baseline for Comparison&rdquo; in Step 03, then
            add or remove a movie to compare the updated top 5 against your
            baseline.
          </p>
        )}
      </div>
    </div>
  );

  const advancedContent = (
    <div className="space-y-2">
      <p>
        This content-based recommender represents each of the{' '}
        {films.length.toLocaleString('en-US')} MovieLens films (catalogue up to
        2018) as a unit-normalized genre indicator vector. Cosine similarity
        computes the dot product between your combined genre profile and each
        candidate film.
      </p>
      <p>
        <strong>Important distinction:</strong> A 92% genre match measures
        mathematical alignment between genre tags — not how much you will
        personally enjoy the film, nor critic ratings or plot quality.
      </p>
    </div>
  );

  return (
    <ExperimentShell
      walkthroughKey="movies-v1"
      headerBadge="Lab 03 · Content-Based Cosine Similarity"
      title="Find your next favourite."
      titleAccent="favourite."
      subtitle="Build a taste profile from your favourite movies and see how cosine similarity ranks 9,708 films by shared genres."
      resultTone="lavender"
      flowSteps={[
        'Liked Movies',
        'Genre Vector Profile',
        'Cosine Similarity',
        'Top 5 Ranked Matches',
      ]}
      understandText="Recommenders turn preferences into numbers. Each movie you pick adds weight to its genres, forming a taste vector compared against thousands of other movies using cosine similarity."
      tryItContent={tryItContent}
      observeContent={observeContent}
      whyContent={whyContent}
      experimentAgainPrompt="Try saving a Sci-Fi baseline, then add 'Toy Story (1995)' to see how Comedy and Animation reshape your recommendations."
      nextLabel="Next · KNN Playground"
      nextTo="/playground"
      advancedTitle="MovieLens Dataset & Cosine Similarity Notes"
      advancedContent={advancedContent}
      walkthroughSteps={[
        {
          target: 'Search & Genre Filter Chips',
          instruction:
            'Search across 9,708 movies or filter by genre to add up to 5 favourite films.',
        },
        {
          target: 'Match Cards & Why This Movie?',
          instruction:
            'Expand "Why this movie?" on any match to inspect shared genres and popularity tie-breakers.',
        },
        {
          target: 'Visual Taste Profile & Baseline Comparison',
          instruction:
            'Save a baseline in Step 03, then add a contrasting movie to track rank and similarity shifts in Step 04.',
        },
      ]}
    />
  );
}

export function MovieRecommendationPage() {
  return (
    <Load<Film[]> file="films">
      {(films) => <CinemaLab films={films} />}
    </Load>
  );
}
