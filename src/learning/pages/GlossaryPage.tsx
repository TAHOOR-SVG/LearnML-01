import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Search,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { GLOSSARY_ENTRIES } from '../glossary/glossaryData';
import { useAcademyProgress } from '../hooks/useAcademyProgress';
import { pushRecentGlossaryTerm } from '../services/curriculumStorage';
import type { GlossaryEntry } from '../types/curriculum';
import {
  EmptyState,
  ExperimentPanel,
  PageHeader,
} from '../../components/ui/DesignSystem';

const CATEGORIES: ('All' | GlossaryEntry['category'])[] = [
  'All',
  'Foundations',
  'Data & Math',
  'Algorithms',
  'Evaluation',
  'Deep Learning & NLP',
  'Vision, GenAI & RL',
  'Deployment & Ethics',
];

export const GlossaryPage: React.FC = () => {
  usePageTitle(
    'ML Glossary',
    'Searchable 100+ Machine Learning terms with plain-English explanations, Hinglish notes, formulas, and lesson links.',
  );

  const [searchParams] = useSearchParams();
  const focusedTermId = searchParams.get('term');

  const { progress, bookmarks, toggleSavedBookmark } = useAcademyProgress();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | GlossaryEntry['category']>('All');
  const [letter, setLetter] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...GLOSSARY_ENTRIES]
      .sort((a, b) => a.term.localeCompare(b.term))
      .filter((entry) => {
        if (category !== 'All' && entry.category !== category) return false;
        if (
          letter !== 'ALL' &&
          !entry.term.toUpperCase().startsWith(letter)
        ) {
          return false;
        }
        if (!q) return true;
        return (
          entry.term.toLowerCase().includes(q) ||
          entry.definition.toLowerCase().includes(q) ||
          (entry.hinglish?.toLowerCase().includes(q) ?? false)
        );
      });
  }, [query, category, letter]);

  const recentEntries = useMemo(
    () =>
      progress.recentGlossaryIds
        .map((id) => GLOSSARY_ENTRIES.find((g) => g.id === id))
        .filter((x): x is GlossaryEntry => Boolean(x))
        .slice(0, 6),
    [progress.recentGlossaryIds],
  );

  const handleCopy = async (entry: GlossaryEntry) => {
    try {
      await navigator.clipboard.writeText(`${entry.term}: ${entry.definition}`);
      setCopiedId(entry.id);
      pushRecentGlossaryTerm(entry.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore sandbox clipboard errors
    }
  };

  return (
    <div className="space-y-6 anim-fade-lift">
      <div>
        <Link
          to="/learn"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Learning Academy</span>
        </Link>
      </div>

      <PageHeader
        kicker={`Glossary · ${GLOSSARY_ENTRIES.length} Essential ML Terms`}
        titleBefore="Machine Learning"
        titleAccent="glossary"
        subtitle="Look up any algorithm, metric, neural concept, or GenAI term in clear English or Hinglish and jump directly to its chapter."
      />

      {/* Search & Filters */}
      <ExperimentPanel className="space-y-4 py-4 sm:py-5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#52615D] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter terms (e.g. Precision, Cosine Similarity, Backpropagation, RAG)…"
            className="w-full rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] focus:bg-white pl-10 pr-4 py-2.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57] min-h-[44px]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-[8px] border text-xs font-semibold cursor-pointer ${
                category === cat
                  ? 'bg-[#086B57] border-[#075447] text-white'
                  : 'bg-white border-[#DCE4DF] text-[#334155] hover:border-[#086B57]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* A-Z quick bar */}
        <div className="flex flex-wrap items-center gap-1 pt-1">
          {['ALL', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')].map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setLetter(ch)}
              className={`px-2 py-1 rounded-[6px] font-mono text-[11px] font-bold cursor-pointer ${
                letter === ch
                  ? 'bg-[#C4EF91] border border-[#94C66A] text-[#143A25]'
                  : 'text-[#52615D] hover:bg-[#F9FAF7]'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </ExperimentPanel>

      {recentEntries.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-bold text-[#52615D]">Recently viewed:</span>
          {recentEntries.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setQuery(r.term)}
              className="px-2.5 py-1 rounded-[8px] border border-[#DCE4DF] bg-white hover:border-[#086B57] font-semibold text-[#14213D] cursor-pointer"
            >
              {r.term}
            </button>
          ))}
        </div>
      ) : null}

      <p className="text-xs font-mono text-[#52615D] tabular-nums">
        Showing {filtered.length} of {GLOSSARY_ENTRIES.length} terms
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching terms"
          description="Try clearing your category filter or searching another Machine Learning keyword."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((entry) => {
            const isSaved = bookmarks.some(
              (b) => b.id === `glossary:${entry.id}`,
            );
            const highlighted = focusedTermId === entry.id;
            return (
              <article
                key={entry.id}
                className={`rounded-[18px] border p-5 space-y-3 bg-white transition-all ${
                  highlighted
                    ? 'border-[#086B57] ring-2 ring-[#086B57]/20'
                    : 'border-[#DCE4DF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#086B57]">
                      {entry.category}
                    </span>
                    <h2 className="text-lg font-extrabold text-[#14213D]">
                      {entry.term}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopy(entry)}
                      aria-label={`Copy ${entry.term} definition`}
                      className="p-2 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] hover:border-[#086B57] text-[#334155] cursor-pointer"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-[#086B57]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        pushRecentGlossaryTerm(entry.id);
                        toggleSavedBookmark({
                          id: `glossary:${entry.id}`,
                          kind: 'glossary',
                          title: entry.term,
                          subtitle: entry.category,
                          route: `/learn/glossary?term=${encodeURIComponent(entry.id)}`,
                          formulaExpression: entry.formula,
                        });
                      }}
                      aria-label={`Bookmark ${entry.term}`}
                      className={`p-2 rounded-[8px] border cursor-pointer ${
                        isSaved
                          ? 'bg-[#C4EF91] border-[#94C66A] text-[#143A25]'
                          : 'bg-[#F9FAF7] border-[#DCE4DF] text-[#334155] hover:border-[#086B57]'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#334155] leading-relaxed">
                  {entry.definition}
                </p>

                {entry.formula ? (
                  <div className="rounded-[9px] border border-[#CEC2EF] bg-[#F0EBFF]/60 px-3 py-1.5 font-mono text-xs font-bold text-[#14213D]">
                    {entry.formula}
                  </div>
                ) : null}

                {entry.example ? (
                  <p className="text-xs text-[#52615D]">
                    <strong className="text-[#14213D]">Example:</strong> {entry.example}
                  </p>
                ) : null}

                {entry.hinglish ? (
                  <p className="rounded-[9px] border border-[#BCD2C7] bg-[#E8F6F0]/55 px-3 py-2 text-xs text-[#143A25]">
                    <strong className="font-mono uppercase mr-1">Hinglish:</strong>
                    {entry.hinglish}
                  </p>
                ) : null}

                <div className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between gap-2 text-xs">
                  <Link
                    to={`/learn/${entry.lessonLink.moduleId}/${entry.lessonLink.lessonId}`}
                    onClick={() => pushRecentGlossaryTerm(entry.id)}
                    className="inline-flex items-center gap-1 font-bold text-[#086B57] hover:underline"
                  >
                    <span>Study in {entry.lessonLink.label}</span>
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
