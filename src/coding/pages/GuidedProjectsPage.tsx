import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Code2, Sparkles } from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { GUIDED_PYTHON_PROJECTS } from '../projects/catalog';
import { listProjectProgress } from '../storage/codingStorage';
import type { CodingDifficulty, ProjectProgress } from '../types/coding';

const FILTERS: ('All' | CodingDifficulty)[] = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const GuidedProjectsPage: React.FC = () => {
  usePageTitle(
    'Guided Python ML Projects — Learnbit',
    'Build 10 complete real-world Machine Learning projects step by step in Python inside your browser.',
  );

  const [filter, setFilter] = useState<'All' | CodingDifficulty>('All');
  const [progressMap, setProgressMap] = useState<Record<string, ProjectProgress>>({});

  useEffect(() => {
    void listProjectProgress().then((items) => {
      const next: Record<string, ProjectProgress> = {};
      items.forEach((p) => {
        next[p.projectId] = p;
      });
      setProgressMap(next);
    });
  }, []);

  const filtered = useMemo(
    () =>
      filter === 'All'
        ? GUIDED_PYTHON_PROJECTS
        : GUIDED_PYTHON_PROJECTS.filter((p) => p.difficulty === filter),
    [filter],
  );

  return (
    <div className="space-y-6 pb-16">
      <div>
        <Link
          to="/build/python"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#086B57] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Python Playground
        </Link>
      </div>

      <header className="space-y-3 max-w-2xl">
        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#086B57]">
          Guided Python Projects
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#14213D]">
          Build real ML projects step by step.
        </h1>
        <p className="text-sm sm:text-base text-[#52615D] leading-relaxed">
          Ten focused end-to-end projects covering data cleaning, visualisation, classification, regression, clustering, NLP, recommendation, and 8×8 digit recognition.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => setFilter(level)}
            className={`px-4 h-9 rounded-[10px] text-xs font-semibold border transition-colors ${
              filter === level
                ? 'bg-[#086B57] text-white border-[#086B57]'
                : 'bg-white text-[#334155] border-[#DCE4DF] hover:border-[#086B57]'
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((project) => {
          const prog = progressMap[project.id];
          const doneSteps = prog?.completedStepIds.length ?? 0;
          return (
            <article
              key={project.id}
              className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 flex flex-col gap-3.5 hover:border-[#086B57] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#52615D]">
                    <span>PROJECT {project.number}</span>
                    <span>·</span>
                    <span className="text-[#086B57] font-semibold">
                      {project.difficulty}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {project.estimatedMinutes} min
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#14213D]">
                    {project.title}
                  </h2>
                </div>
                {prog?.completed && (
                  <CheckCircle2 className="w-5 h-5 text-[#086B57] shrink-0" />
                )}
              </div>

              <p className="text-sm text-[#52615D] leading-relaxed">
                {project.shortDescription}
              </p>

              <div className="text-[11px] font-mono text-[#52615D] bg-[#F9FAF7] border border-[#E5ECE8] rounded-[10px] px-3 py-2">
                Dataset: {project.datasetLabel}
              </div>

              <div className="mt-auto pt-1 flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/build/projects/${project.id}`}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444]"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {doneSteps > 0 && !prog?.completed
                    ? `Resume (${doneSteps}/${project.steps.length})`
                    : prog?.completed
                      ? 'Open Project'
                      : 'Start Project'}
                </Link>

                {project.relatedStudioProjectId && (
                  <Link
                    to={`/studio?project=${project.relatedStudioProjectId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#52615D] hover:text-[#086B57]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    No-Code Mode
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
