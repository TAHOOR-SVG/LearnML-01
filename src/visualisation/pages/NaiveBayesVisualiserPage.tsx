import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { getVisualiserBySlug } from '../registry/catalog';
import {
  buildNaiveBayesSteps,
  classifyWithNaiveBayes,
  DEFAULT_NB_CORPUS,
  SAMPLE_NB_QUERIES,
  trainMultinomialNaiveBayes,
  type CorpusMessage,
  type MessageClass,
} from '../algorithms/naiveBayesText';
import { useSimulationEngine } from '../hooks/useSimulationEngine';
import {
  VisualiserLayout,
  type ChallengeEvalResult,
  type WhatIfScenarioSpec,
} from '../components/VisualiserLayout';
import { PrimaryButton, SecondaryButton } from '../../components/ui/DesignSystem';

export const NaiveBayesVisualiserPage: React.FC = () => {
  const meta = getVisualiserBySlug('naive-bayes')!;

  const [corpus, setCorpus] = useState<CorpusMessage[]>(DEFAULT_NB_CORPUS);
  const [alpha, setAlpha] = useState<number>(1.0);
  const [queryText, setQueryText] = useState<string>(SAMPLE_NB_QUERIES[0]);
  const [newMsgText, setNewMsgText] = useState<string>('');
  const [newMsgLabel, setNewMsgLabel] = useState<MessageClass>('spam');

  const model = useMemo(() => trainMultinomialNaiveBayes(corpus, alpha), [corpus, alpha]);
  const steps = useMemo(() => buildNaiveBayesSteps(model, queryText), [model, queryText]);
  const engine = useSimulationEngine({ steps, baseIntervalMs: 520 });

  const fullPrediction = useMemo(() => classifyWithNaiveBayes(model, queryText), [model, queryText]);
  const activePred = engine.currentStep?.state ?? fullPrediction;

  const handleAddCorpusRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMsgText.trim()) return;
    setCorpus((prev) => [
      { id: `nb-${Date.now()}`, text: newMsgText.trim(), label: newMsgLabel },
      ...prev,
    ]);
    setNewMsgText('');
  };

  const handleReset = () => {
    setCorpus(DEFAULT_NB_CORPUS);
    setAlpha(1.0);
    setQueryText(SAMPLE_NB_QUERIES[0]);
  };

  const evaluateChallenge = (challengeId: string): ChallengeEvalResult => {
    if (challengeId === 'nb-zero-prob-trap') {
      const hasUnseen = fullPrediction.tokenBreakdown.some((t) => !t.inVocab);
      if (hasUnseen && alpha >= 0.5 && fullPrediction.probSpam !== null) {
        return {
          challengeId,
          passed: true,
          feedback: `Unseen token handled smoothly with Laplace α=${alpha.toFixed(1)} (no zero collapse)!`,
        };
      }
      return {
        challengeId,
        passed: false,
        feedback: `Include an unseen word (e.g. "quantum") in the test sentence and ensure Laplace α ≥ 0.5 prevents collapse (try α=0 first to see the trap!).`,
      };
    }
    if (challengeId === 'nb-flip-message') {
      const modified = corpus.length !== DEFAULT_NB_CORPUS.length || corpus.some((c, i) => c.text !== DEFAULT_NB_CORPUS[i]?.text);
      return {
        challengeId,
        passed: modified,
        feedback: modified
          ? `Corpus updated (${corpus.length} examples) — probabilities recomputed immediately from your data.`
          : 'Add or remove a training message in the corpus list below to shift word evidence!',
      };
    }
    return { challengeId, passed: false };
  };

  const whatIfScenarios: WhatIfScenarioSpec[] = [
    {
      id: 'nb-laplace-zero',
      title: 'What happens if Laplace smoothing α drops to 0.0 on an unseen word?',
      question: 'Testing "Urgent claim bonus quantum prize" when "quantum" never appeared in training:',
      options: [
        'Unseen words are ignored automatically',
        'Multiplying by P("quantum"|class)=0 collapses the entire class probability to 0%',
        'Spam and Ham both become 50%',
      ],
      correctAnswerIndex: 1,
      applyModification: () => {
        setQueryText(SAMPLE_NB_QUERIES[2]);
        setAlpha(0);
      },
      restoreBaseline: () => {
        setAlpha(1.0);
        setQueryText(SAMPLE_NB_QUERIES[0]);
      },
      explainResult: () =>
        `With α=0, P("quantum"|Spam)=0 AND P("quantum"|Ham)=0—wiping out all evidence from "urgent", "claim", and "prize". Setting α=1.0 prevents zero-probability collapse.`,
    },
  ];

  const canvasContent = (
    <div className="space-y-4">
      {/* Educational Scope Note */}
      <div className="rounded-[10px] border border-[#C5D8F5] bg-[#EAF2FF]/70 px-3 py-2 text-xs text-[#1E3A8A] flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Editable Educational Corpus:</strong> Inspect exact word counts &amp; smoothing live. For the 5,500+ UCI SMS model, visit{' '}
          <Link to="/experiments/spam-detection" className="underline font-bold">
            SMS Spam Lab
          </Link>.
        </span>
      </div>

      {/* Zero-prob warning if alpha === 0 triggered collapse */}
      {activePred.zeroCollapsedSpam || activePred.zeroCollapsedHam ? (
        <div className="rounded-[10px] border border-[#E8C5AB] bg-[#FFF0E3] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#9A3412]">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Zero-Probability Collapse (α = {alpha.toFixed(1)}):</strong> An unseen or zero-count token multiplied probability to 0. Increase Laplace smoothing α above 0!
          </span>
        </div>
      ) : null}

      {/* Token Evidence Bar Chart */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
            Token-by-Token Log-Odds Evidence ({activePred.tokenBreakdown.length} tokens evaluated)
          </p>
          <span className="text-[11px] font-mono text-[#52615D]">
            +Right = Pushes Spam · -Left = Pushes Ham
          </span>
        </div>

        {activePred.tokenBreakdown.length === 0 ? (
          <p className="text-xs text-[#52615D]">Type words or press Next Step to inspect token scores.</p>
        ) : (
          <div className="space-y-2">
            {activePred.tokenBreakdown.map((tok, i) => {
              const clamped = Math.max(-3.5, Math.min(3.5, tok.logOddsSpamMinusHam));
              const pct = (Math.abs(clamped) / 3.5) * 48;
              const leansSpam = tok.logOddsSpamMinusHam >= 0;
              return (
                <div key={`${tok.token}-${i}`} className="grid grid-cols-12 items-center gap-2 text-xs font-mono">
                  <div className="col-span-3 truncate font-bold text-[#14213D]">
                    {tok.token}
                    {!tok.inVocab ? (
                      <span className="ml-1 text-[10px] text-[#9A3412]">(new)</span>
                    ) : null}
                  </div>
                  <div className="col-span-6 h-5 bg-[#F9FAF7] rounded relative flex items-center border border-[#DCE4DF]">
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#94A3B8]" />
                    <div
                      className={`h-3.5 rounded-sm ${leansSpam ? 'bg-[#B45309]' : 'bg-[#086B57]'}`}
                      style={{
                        width: `${pct}%`,
                        marginLeft: leansSpam ? '50%' : `${50 - pct}%`,
                      }}
                    />
                  </div>
                  <div className="col-span-3 text-right text-[11px] text-[#475569]">
                    S:{tok.spamCount} / H:{tok.hamCount}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Editable Mini Training Corpus */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-white p-4 space-y-2.5">
        <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
          Editable Training Messages ({model.docCounts.spam} Spam · {model.docCounts.ham} Ham · |V|={model.vocabSize})
        </p>
        <form onSubmit={handleAddCorpusRow} className="flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            value={newMsgText}
            onChange={(e) => setNewMsgText(e.target.value)}
            placeholder="Add training message…"
            className="flex-1 min-w-[180px] rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5"
          />
          <select
            value={newMsgLabel}
            onChange={(e) => setNewMsgLabel(e.target.value as MessageClass)}
            className="rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2 py-1.5 font-bold"
          >
            <option value="spam">Spam</option>
            <option value="ham">Ham (Safe)</option>
          </select>
          <PrimaryButton type="submit" size="sm">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </PrimaryButton>
        </form>

        <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
          {corpus.map((msg) => (
            <div
              key={msg.id}
              className="flex items-center justify-between gap-2 rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] px-2.5 py-1.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase shrink-0 ${
                    msg.label === 'spam'
                      ? 'bg-[#FFF0E3] text-[#9A3412]'
                      : 'bg-[#E8F6F0] text-[#086B57]'
                  }`}
                >
                  {msg.label}
                </span>
                <span className="truncate text-[#14213D]">{msg.text}</span>
              </div>
              <button
                type="button"
                aria-label="Remove training message"
                onClick={() => corpus.length > 2 && setCorpus((c) => c.filter((x) => x.id !== msg.id))}
                className="text-[#52615D] hover:text-[#DC2626] shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const controlsContent = (
    <div className="space-y-3 text-xs">
      <label className="block space-y-1">
        <span className="font-bold text-[#14213D]">Test Message to Classify</span>
        <textarea
          rows={2}
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          className="w-full rounded-[8px] border border-[#DCE4DF] bg-[#F9FAF7] p-2 font-mono text-xs"
        />
      </label>

      <div className="flex flex-wrap gap-1.5">
        {SAMPLE_NB_QUERIES.map((q, idx) => (
          <button
            key={q}
            type="button"
            onClick={() => setQueryText(q)}
            className="px-2 py-1 rounded-[7px] border border-[#DCE4DF] bg-white hover:border-[#086B57] font-semibold text-[11px] cursor-pointer"
          >
            Sample #{idx + 1}
          </button>
        ))}
      </div>

      <label className="block space-y-1 pt-2 border-t border-[#DCE4DF]">
        <div className="flex justify-between font-bold text-[#14213D]">
          <span>Laplace Smoothing (α)</span>
          <span className="font-mono text-[#086B57]">{alpha.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={3}
          step={0.5}
          value={alpha}
          onChange={(e) => setAlpha(Number(e.target.value))}
          className="w-full accent-[#086B57]"
        />
        <p className="text-[11px] text-[#52615D]">
          Set α = 0 to test zero-probability collapse on unseen tokens
        </p>
      </label>

      <SecondaryButton size="sm" onClick={handleReset} className="w-full">
        Reset Corpus &amp; Smoothing
      </SecondaryButton>
    </div>
  );

  const liveCalculationContent = (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[#BCD2C7] bg-white p-3 space-y-1 font-mono text-xs">
        <p className="text-[#52615D]">Predicted Class:</p>
        <p className="text-base font-extrabold text-[#14213D]">
          {activePred.predictedClass.toUpperCase()}
        </p>
        <div className="pt-1 space-y-1">
          <p className="text-[#9A3412]">
            P(Spam | msg):{' '}
            <strong>
              {activePred.probSpam !== null ? `${(activePred.probSpam * 100).toFixed(1)}%` : '0% (Collapsed)'}
            </strong>
          </p>
          <p className="text-[#086B57]">
            P(Ham | msg):{' '}
            <strong>
              {activePred.probHam !== null ? `${(activePred.probHam * 100).toFixed(1)}%` : '0% (Collapsed)'}
            </strong>
          </p>
        </div>
      </div>

      <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-2.5 font-mono text-[11px] space-y-1 text-[#334155]">
        <p>
          log Score(Spam):{' '}
          <strong>
            {Number.isFinite(activePred.logScoreSpam) ? activePred.logScoreSpam.toFixed(2) : '-∞'}
          </strong>
        </p>
        <p>
          log Score(Ham):{' '}
          <strong>
            {Number.isFinite(activePred.logScoreHam) ? activePred.logScoreHam.toFixed(2) : '-∞'}
          </strong>
        </p>
      </div>
    </div>
  );

  return (
    <VisualiserLayout
      meta={meta}
      canvasContent={canvasContent}
      legendContent={
        <div className="flex flex-wrap gap-4 text-[11px] font-mono">
          <span>Amber bar = Pushes toward Spam</span>
          <span>Green bar = Pushes toward Ham</span>
          <span>Formula uses log-space sums to prevent underflow</span>
        </div>
      }
      controlsContent={controlsContent}
      liveCalculationContent={liveCalculationContent}
      engine={engine}
      currentStep={engine.currentStep}
      onResetCustom={handleReset}
      evaluateChallenge={evaluateChallenge}
      currentSnapshotParams={{
        alpha,
        corpusSize: corpus.length,
        query: queryText.slice(0, 22),
      }}
      currentSnapshotMetrics={{
        Prediction: activePred.predictedClass.toUpperCase(),
        SpamProb:
          activePred.probSpam !== null ? `${(activePred.probSpam * 100).toFixed(1)}%` : 'Collapsed',
        HamProb:
          activePred.probHam !== null ? `${(activePred.probHam * 100).toFixed(1)}%` : 'Collapsed',
      }}
      whatIfScenarios={whatIfScenarios}
    />
  );
};
