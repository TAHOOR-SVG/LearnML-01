import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Trash2,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useAcademyProgress } from '../hooks/useAcademyProgress';
import { removeBookmark } from '../services/curriculumStorage';
import type { LessonBookmark } from '../types/curriculum';
import {
  EmptyState,
  PageHeader,
  PrimaryLinkButton,
  Tabs,
} from '../../components/ui/DesignSystem';

export const BookmarksPage: React.FC = () => {
  usePageTitle(
    'Saved Bookmarks',
    'Quick access to saved Machine Learning lessons, key glossary definitions, and formulas.',
  );

  const { bookmarks } = useAcademyProgress();
  const [tab, setTab] = useState<'all' | LessonBookmark['kind']>('all');

  const items = useMemo(
    () =>
      tab === 'all' ? bookmarks : bookmarks.filter((b) => b.kind === tab),
    [bookmarks, tab],
  );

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
        kicker="Personal Study Shelf"
        titleBefore="Saved"
        titleAccent="bookmarks"
        subtitle="Lessons, glossary definitions, and key formulas saved locally in your browser."
      />

      <Tabs
        items={[
          { id: 'all', label: `All (${bookmarks.length})` },
          { id: 'lesson', label: 'Lessons' },
          { id: 'glossary', label: 'Glossary Terms' },
          { id: 'formula', label: 'Formulas' },
        ]}
        activeId={tab}
        onChange={(id) => setTab(id as 'all' | LessonBookmark['kind'])}
      />

      {items.length === 0 ? (
        <EmptyState
          illustration={<Bookmark className="w-10 h-10 text-[#086B57]" />}
          title="No bookmarks saved yet"
          description="Tap the Bookmark or Save Formula button inside any lesson or glossary card to pin important concepts right here."
          action={
            <PrimaryLinkButton to="/learn">
              Explore 16 Modules
            </PrimaryLinkButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-[6px] border border-[#BCD2C7] bg-[#E8F6F0] font-mono text-[10px] font-bold uppercase text-[#075447]">
                    {item.kind}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBookmark(item.id)}
                    aria-label={`Remove ${item.title} bookmark`}
                    className="p-1.5 rounded-[8px] text-[#52615D] hover:text-[#B91C1C] hover:bg-[#FCEBF2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <h2 className="text-base font-extrabold text-[#14213D]">
                  {item.title}
                </h2>
                <p className="text-xs text-[#52615D]">{item.subtitle}</p>
                {item.formulaExpression ? (
                  <div className="rounded-[9px] border border-[#CEC2EF] bg-[#F0EBFF]/60 px-3 py-2 font-mono text-xs font-bold text-[#14213D]">
                    {item.formulaExpression}
                  </div>
                ) : null}
              </div>

              <div className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between text-xs">
                <span className="font-mono text-[#52615D]">
                  Saved {new Date(item.savedAtIso).toLocaleDateString()}
                </span>
                <Link
                  to={item.route}
                  className="inline-flex items-center gap-1 font-bold text-[#086B57] hover:underline"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
