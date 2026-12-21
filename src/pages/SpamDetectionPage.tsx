import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  GitCompare,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ExperimentShell } from '../components/ExperimentShell';
import { Load } from '../components/Studio';
import { SPAM_SAMPLE_MESSAGES } from '../data/spamSamples';
import { classifyDetailed, type Spam } from '../models/live';
import {
  markGuidedStep,
  readSmsSaveOptIn,
  writeSmsSaveOptIn,
} from '../services/storage';
import { saveHistoryRecord } from '../services/historyDb';
import {
  PrimaryButton,
  SecondaryButton,
  ToastBanner,
  Toggle,
} from '../components/ui/DesignSystem';
import { OutcomeCard } from '../components/ui/GuidedWalkthrough';

const CONGRATS_PRIZE = 'Congratulations! You have won a free prize.';
const CONGRATS_ASSIGNMENT = 'Congratulations! You have completed your assignment.';

function SpamLab({ model }: { model: Spam }) {
  const [text, setText] = useState(SPAM_SAMPLE_MESSAGES[1].text);
  const [compareA, setCompareA] = useState(CONGRATS_PRIZE);
  const [compareB, setCompareB] = useState(CONGRATS_ASSIGNMENT);
  const [saveRawOptIn, setSaveRawOptIn] = useState<boolean>(() =>
    readSmsSaveOptIn(),
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const analysis = classifyDetailed(text, model);
  const compResA = classifyDetailed(compareA, model);
  const compResB = classifyDetailed(compareB, model);

  const hasRecognisedWords = analysis.recognisedTokens > 0;
  const isSpam = analysis.score >= 0.5;

  const handleSelectSample = (sampleText: string) => {
    setText(sampleText);
    markGuidedStep('spam');
  };

  const handleTextChange = (next: string) => {
    setText(next);
    if (next.trim().length > 0) {
      markGuidedStep('spam');
    }
  };

  const handleToggleOptIn = (checked: boolean) => {
    setSaveRawOptIn(checked);
    writeSmsSaveOptIn(checked);
  };

  const handleSaveHistory = async () => {
    if (!hasRecognisedWords) return;
    const summaryText = saveRawOptIn
      ? text.trim().slice(0, 140)
      : `Redacted SMS (${analysis.totalWords} words, ${analysis.recognisedTokens} vocabulary tokens)`;
    await saveHistoryRecord({
      type: 'spam',
      inputSummary: summaryText,
      prediction: isSpam ? 'Likely Spam' : 'Probably Not Spam',
      score: analysis.score,
      rawInputOptIn: saveRawOptIn,
      comparisonSummary: `Spam ${(analysis.score * 100).toFixed(1)}% vs Legitimate ${(analysis.legitimateScore * 100).toFixed(1)}%`,
    });
    markGuidedStep('spam');
    setSavedMsg(
      saveRawOptIn
        ? 'Saved message summary and score to Experiment History.'
        : 'Saved score with message text redacted (opt-in is off).',
    );
    window.setTimeout(() => setSavedMsg(null), 3500);
  };

  const tryItContent = (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-[#14213D]">
            Choose a sample category (8 realistic styles)
          </span>
          <button
            type="button"
            onClick={() => setText('')}
            className="text-xs font-semibold text-[#086B57] hover:underline min-h-[32px] px-1 cursor-pointer"
          >
            Clear text
          </button>
        </div>
        <div className="flex sm:grid sm:grid-cols-2 gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {SPAM_SAMPLE_MESSAGES.map((sample) => {
            const active = text === sample.text;
            return (
              <button
                key={sample.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectSample(sample.text)}
                className={`text-left px-3 py-2 rounded-[10px] border text-xs font-semibold transition-colors min-h-[40px] cursor-pointer whitespace-nowrap sm:whitespace-normal shrink-0 ${
                  active
                    ? 'border-[#E8C5AB] bg-[#FFF0E3] text-[#9A3412]'
                    : 'border-[#DCE4DF] bg-[#F9FAF7] text-[#14213D] hover:border-[#086B57]'
                }`}
              >
                {sample.category}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          htmlFor="sms-message-input"
          className="block text-xs font-semibold text-[#14213D] mb-1.5"
        >
          Or type / edit any English SMS message
        </label>
        <textarea
          id="sms-message-input"
          value={text}
          maxLength={500}
          rows={4}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder="Select a category above or write a message to inspect word-by-word weights..."
          className="w-full rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-sm text-[#14213D] placeholder:text-[#52615D]/70 focus:outline-none focus:border-[#086B57] focus:bg-white"
        />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D] tabular-nums">
          <span>
            {text.length}/500 chars · {analysis.totalWords} words ·{' '}
            {analysis.recognisedTokens} recognised tokens
          </span>
          <span>100% browser-side</span>
        </div>
      </div>

      {/* Word-level Highlighting */}
      <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#14213D]">
            Live Word-Highlighting View
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1 text-[#9F1239]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FCEBF2] border border-[#EABBC9]" />
              Spam clue
            </span>
            <span className="inline-flex items-center gap-1 text-[#086B57]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#E8F6F0] border border-[#BCD2C7]" />
              Safe clue
            </span>
            <span className="inline-flex items-center gap-1 text-[#52615D]">
              <span className="w-2.5 h-2.5 rounded-sm bg-white border border-[#DCE4DF]" />
              Neutral
            </span>
          </div>
        </div>

        {text.trim().length === 0 ? (
          <p className="text-xs text-[#52615D] py-2">
            Type or choose a message above to see which words push the classifier
            toward spam or legitimate.
          </p>
        ) : (
          <div className="text-sm leading-7 bg-white rounded-[10px] border border-[#DCE4DF] p-3 break-words">
            {analysis.highlights.map((tok, i) => {
              if (!tok.isWord) {
                return <span key={i}>{tok.text}</span>;
              }
              if (tok.direction === 'spam') {
                return (
                  <mark
                    key={i}
                    title={`Pushes toward Spam (${tok.contribution > 0 ? '+' : ''}${tok.contribution.toFixed(2)})`}
                    className="inline-block rounded px-1.5 mx-0.5 bg-[#FCEBF2] text-[#9F1239] border border-[#EABBC9] font-semibold"
                  >
                    {tok.text}
                  </mark>
                );
              }
              if (tok.direction === 'legitimate') {
                return (
                  <mark
                    key={i}
                    title={`Pushes toward Legitimate (${tok.contribution.toFixed(2)})`}
                    className="inline-block rounded px-1.5 mx-0.5 bg-[#E8F6F0] text-[#075447] border border-[#BCD2C7] font-semibold"
                  >
                    {tok.text}
                  </mark>
                );
              }
              return (
                <span
                  key={i}
                  title="Neutral weight or not in training vocabulary"
                  className="inline-block rounded px-1 mx-0.5 bg-[#F9FAF7] text-[#52615D]"
                >
                  {tok.text}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const observeContent = !hasRecognisedWords ? (
    <div className="min-h-[260px] flex flex-col items-center justify-center text-center gap-3 p-4">
      <AlertTriangle className="w-8 h-8 text-[#B45309]" aria-hidden="true" />
      <p className="text-base font-extrabold text-[#14213D]">
        {text.trim()
          ? 'No recognised vocabulary words found'
          : 'Enter or select a message'}
      </p>
      <p className="text-sm text-[#334155] max-w-xs">
        {text.trim()
          ? 'None of those tokens appeared in the 7,722-word English SMS training vocabulary.'
          : 'Pick one of the 8 sample categories or type your own message to inspect live probabilities.'}
      </p>
    </div>
  ) : (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div
          className={`w-12 h-12 rounded-[12px] flex items-center justify-center shrink-0 border ${
            isSpam
              ? 'bg-[#FCEBF2] border-[#EABBC9] text-[#B91C1C]'
              : 'bg-white border-[#BCD2C7] text-[#086B57]'
          }`}
        >
          {isSpam ? (
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          )}
        </div>
        <div>
          <p className="text-xs font-mono font-semibold text-[#52615D]">
            Classification Result
          </p>
          <h2 className="text-2xl font-extrabold text-[#14213D]">
            {isSpam ? 'Likely Spam' : 'Probably Not Spam'}
          </h2>
        </div>
      </div>

      {/* Dual probability breakdown */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5">
          <p className="text-xs font-semibold text-[#52615D]">Spam Score</p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#B91C1C] tabular-nums font-mono">
            {(analysis.score * 100).toFixed(1)}%
          </p>
          <div className="mt-2 h-2 rounded-full bg-[#FCEBF2] overflow-hidden">
            <div
              className="h-full bg-[#B91C1C] transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(2, analysis.score * 100)}%` }}
            />
          </div>
        </div>
        <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5">
          <p className="text-xs font-semibold text-[#52615D]">
            Legitimate Score
          </p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#086B57] tabular-nums font-mono">
            {(analysis.legitimateScore * 100).toFixed(1)}%
          </p>
          <div className="mt-2 h-2 rounded-full bg-[#E8F6F0] overflow-hidden">
            <div
              className="h-full bg-[#086B57] transition-[width] duration-300 ease-out"
              style={{
                width: `${Math.max(2, analysis.legitimateScore * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Top Influential Words */}
      <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#52615D] tabular-nums">
          <span>Characters: {text.length}</span>
          <span>Recognised tokens: {analysis.recognisedTokens}</span>
        </div>
        <p className="text-xs font-bold text-[#14213D]">
          Top Influential Words
        </p>
        <div className="flex flex-wrap gap-2">
          {analysis.clues.slice(0, 6).map((c) => {
            const pushesSpam = c.value > 0;
            return (
              <span
                key={c.word}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-xs font-mono font-semibold border ${
                  pushesSpam
                    ? 'bg-[#FCEBF2] border-[#EABBC9] text-[#9F1239]'
                    : 'bg-[#E8F6F0] border-[#BCD2C7] text-[#075447]'
                }`}
              >
                <span>{c.word}</span>
                <span>{pushesSpam ? '↑ Spam' : '↓ Safe'}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Opt-in History Save */}
      <div className="rounded-[14px] bg-white border border-[#DCE4DF] p-3.5 space-y-3">
        <Toggle
          checked={saveRawOptIn}
          onChange={handleToggleOptIn}
          label="Store message preview text in local History"
          description="When unchecked, only the classification score and redacted token count are saved."
        />
        <PrimaryButton size="sm" onClick={handleSaveHistory}>
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Save to History</span>
        </PrimaryButton>
        <ToastBanner message={savedMsg} />
      </div>

      <OutcomeCard
        whatHappened={`Classified as "${isSpam ? 'Likely Spam' : 'Probably Not Spam'}" (${(analysis.score * 100).toFixed(1)}% spam score).`}
        whyItHappened={`Naive Bayes checked ${analysis.recognisedTokens} recognised words against probabilities learned from real SMS examples.`}
        tryNext="Delete or add words like 'free', 'win', or 'meeting' to watch individual word clues move the score."
      />

      <p className="text-xs text-[#52615D] leading-relaxed">
        <strong className="text-[#14213D]">Educational disclaimer:</strong> A low
        spam score cannot guarantee a message is safe. Trained on historical English
        SMS data, this filter can miss modern scams or flag legitimate alerts.
      </p>
    </div>
  );

  const whyContent = (
    <div className="space-y-5">
      <details
        className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 group"
        open
      >
        <summary className="flex items-center justify-between gap-2 cursor-pointer font-bold text-sm text-[#14213D] list-none">
          <span>Why did the model classify this message this way?</span>
          <ChevronDown
            className="w-4 h-4 text-[#52615D] transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="mt-3 text-sm text-[#334155] space-y-2 leading-relaxed">
          <p>
            The classifier strips punctuation, looks up lowercase alphanumeric
            tokens in its {Object.keys(model.vocab).length.toLocaleString('en-US')}
            -word vocabulary, and multiplies each word&rsquo;s TF-IDF weight by
            how strongly that word leaned toward spam or legitimate texts during
            training.
          </p>
          <p>
            Starting from a negative baseline prior (most everyday texts are
            legitimate), positive weights push the probability upward toward
            Spam while negative weights pull it back down toward Legitimate.
          </p>
        </div>
      </details>

      {/* Side-by-Side Comparison */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#14213D] flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Side-by-Side Word Context Comparison</span>
            </h3>
            <p className="text-xs text-[#52615D]">
              Compare how one shared trigger word (&ldquo;Congratulations&rdquo;)
              behaves alongside different surrounding words.
            </p>
          </div>
          <SecondaryButton
            size="sm"
            onClick={() => {
              setCompareA(CONGRATS_PRIZE);
              setCompareB(CONGRATS_ASSIGNMENT);
            }}
          >
            Reset Comparison Pair
          </SecondaryButton>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              title: 'Message A',
              val: compareA,
              setVal: setCompareA,
              res: compResA,
            },
            {
              title: 'Message B',
              val: compareB,
              setVal: setCompareB,
              res: compResB,
            },
          ].map((slot) => (
            <div
              key={slot.title}
              className="rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[#086B57]">
                  {slot.title}
                </span>
                <button
                  type="button"
                  onClick={() => slot.setVal(text)}
                  disabled={!text.trim()}
                  className="text-xs font-semibold text-[#14213D] hover:text-[#086B57] disabled:opacity-45 cursor-pointer"
                >
                  Use Current Input
                </button>
              </div>
              <textarea
                aria-label={`${slot.title} text`}
                value={slot.val}
                onChange={(e) => slot.setVal(e.target.value)}
                rows={2}
                maxLength={300}
                className="w-full rounded-[10px] border border-[#DCE4DF] bg-white p-2.5 text-xs text-[#14213D] focus:outline-none focus:border-[#086B57]"
              />
              <div className="flex items-center justify-between text-xs font-mono">
                <span
                  className={`font-bold ${
                    slot.res.score >= 0.5 ? 'text-[#B91C1C]' : 'text-[#086B57]'
                  }`}
                >
                  {slot.res.score >= 0.5 ? 'Likely Spam' : 'Probably Not Spam'}
                </span>
                <span className="font-bold text-[#14213D] tabular-nums">
                  Spam: {(slot.res.score * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {slot.res.clues.slice(0, 4).map((c) => (
                  <span
                    key={c.word}
                    className={`px-2 py-0.5 rounded-[6px] text-[11px] font-mono ${
                      c.value > 0
                        ? 'bg-[#FCEBF2] text-[#9F1239]'
                        : 'bg-[#E8F6F0] text-[#075447]'
                    }`}
                  >
                    {c.word} ({c.value > 0 ? '+' : ''}
                    {c.value.toFixed(2)})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const advancedContent = (
    <>
      <p>
        Trained on {model.stats.train.toLocaleString('en-US')} deduplicated
        training SMS messages and evaluated on{' '}
        {model.stats.test.toLocaleString('en-US')} held-out test messages from
        the UCI SMS Spam Collection. Features: TF-IDF over{' '}
        {Object.keys(model.vocab).length.toLocaleString('en-US')} tokens;
        Classifier: Multinomial Naive Bayes.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {['Accuracy', 'Precision', 'Recall', 'F1 score'].map((label, i) => (
          <div
            key={label}
            className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3"
          >
            <p className="text-xs text-[#52615D]">{label}</p>
            <p className="text-lg font-extrabold text-[#086B57] font-mono tabular-nums">
              {([model.stats.accuracy, ...model.stats.metrics][i] * 100).toFixed(2)}%
            </p>
          </div>
        ))}
      </div>
    </>
  );

  const panelTone: 'peach' | 'mint' =
    !hasRecognisedWords || isSpam ? 'peach' : 'mint';

  return (
    <ExperimentShell
      walkthroughKey="spam-v1"
      headerBadge="Lab 02 · TF-IDF + Multinomial Naive Bayes"
      title="Can you spot the spam?"
      titleAccent="spam?"
      subtitle="Write or choose an SMS message and watch individual word tokens tip the Naive Bayes classifier."
      resultTone={panelTone}
      flowSteps={[
        'Raw Message',
        'Tokenise Words',
        'TF-IDF Weighting',
        'Naive Bayes Scores',
        'Spam vs Legitimate',
      ]}
      understandText="Spam filters do not understand full sentences. They split text into individual words, weight informative clues using TF-IDF, and combine learned probabilities from thousands of real SMS examples."
      tryItContent={tryItContent}
      observeContent={observeContent}
      whyContent={whyContent}
      experimentAgainPrompt="Try removing 'claim' or 'prize' from the Prize Notification message, or compare two messages with 'Congratulations' side by side."
      experimentAgainActions={
        <SecondaryButton
          size="sm"
          onClick={() => handleSelectSample(SPAM_SAMPLE_MESSAGES[1].text)}
        >
          Load Prize Example
        </SecondaryButton>
      }
      nextLabel="Next · Discover Movies"
      nextTo="/experiments/movie-recommendation"
      advancedTitle="UCI SMS Model Metrics & Limitations"
      advancedContent={advancedContent}
      walkthroughSteps={[
        {
          target: '8 Sample Categories & Word Highlighter',
          instruction:
            'Click any category button or edit the text box to see spam and safe word clues highlight live.',
        },
        {
          target: 'Dual Score Panel',
          instruction:
            'Check both Spam Score and Legitimate Score along with the top influential tokens.',
        },
        {
          target: 'Side-by-Side Comparison',
          instruction:
            'Scroll to Step 04 to compare how changing just one or two words flips a prediction.',
        },
      ]}
    />
  );
}

export function SpamDetectionPage() {
  return <Load<Spam> file="sms">{(model) => <SpamLab model={model} />}</Load>;
}
