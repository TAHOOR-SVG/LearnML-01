import { useState } from 'react';
import { GitCompare, Save, ThumbsDown, ThumbsUp } from 'lucide-react';
import {
  DigitCanvas,
  type DigitPipelineSnapshots,
} from '../components/DigitCanvas';
import { ExperimentShell } from '../components/ExperimentShell';
import { Load } from '../components/Studio';
import { inferWithDetails, type Digits } from '../models/live';
import { markGuidedStep } from '../services/storage';
import { saveHistoryRecord } from '../services/historyDb';
import {
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  ToastBanner,
} from '../components/ui/DesignSystem';
import { OutcomeCard } from '../components/ui/GuidedWalkthrough';

interface SavedDigitSlot {
  originalDataUrl: string;
  grid28DataUrl: string;
  predictedDigit: number;
  score: number;
  top3: { digit: number; score: number }[];
}

function DigitLab({ model }: { model: Digits }) {
  const [snap, setSnap] = useState<DigitPipelineSnapshots | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [slotA, setSlotA] = useState<SavedDigitSlot | null>(null);
  const [slotB, setSlotB] = useState<SavedDigitSlot | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [savedHistoryMsg, setSavedHistoryMsg] = useState<string | null>(null);

  const hasInk = Boolean(snap?.preview.hasInk);
  const details =
    hasInk && snap ? inferWithDetails(snap.preview.pixels28x28, model) : null;
  const results = details?.predictions ?? [];
  const top = results[0] ?? null;
  const activeH1 = details ? details.hidden1.filter((v) => v > 0).length : 0;
  const activeH2 = details ? details.hidden2.filter((v) => v > 0).length : 0;

  const saveToSlot = (which: 'A' | 'B') => {
    if (!snap || !top) return;
    const entry: SavedDigitSlot = {
      originalDataUrl: snap.originalDataUrl,
      grid28DataUrl: snap.grid28DataUrl,
      predictedDigit: top.digit,
      score: top.score,
      top3: results.slice(0, 3),
    };
    if (which === 'A') setSlotA(entry);
    else setSlotB(entry);
  };

  const recordFeedback = async (feedback: 'correct' | 'incorrect') => {
    if (!snap || !top) return;
    await saveHistoryRecord({
      type: 'digit',
      inputSummary: `Handwritten digit (${snap.preview.activePixels} active pixels)`,
      prediction: `Digit ${top.digit}`,
      score: top.score,
      feedback,
      imageDataUrl: snap.originalDataUrl,
      processedImageDataUrl: snap.grid28DataUrl,
    });
    markGuidedStep('digits');
    setFeedbackNotice(
      `Marked "${feedback === 'correct' ? 'Correct' : 'Incorrect'}" and saved locally. Feedback is stored for your review and does not retrain the shipped MNIST model.`,
    );
  };

  const saveRunToHistory = async () => {
    if (!snap || !top) return;
    await saveHistoryRecord({
      type: 'digit',
      inputSummary: `Handwritten digit (${snap.preview.activePixels}/784 active cells)`,
      prediction: `Digit ${top.digit}`,
      score: top.score,
      imageDataUrl: snap.originalDataUrl,
      processedImageDataUrl: snap.grid28DataUrl,
    });
    markGuidedStep('digits');
    setSavedHistoryMsg('Saved drawing and prediction to Experiment History.');
    window.setTimeout(() => setSavedHistoryMsg(null), 3500);
  };

  const challengeFeedback = (() => {
    if (!top) return null;
    if (top.score < 0.65) {
      return `Low confidence (${(top.score * 100).toFixed(1)}%) — your stroke sits near a boundary between ${top.digit} and ${results[1]?.digit ?? 'another digit'}.`;
    }
    if ([1, 4, 7, 9].includes(top.digit)) {
      return `Predicted ${top.digit} (${(top.score * 100).toFixed(1)}%). Try adding a crossbar on 7, closing the top of 4, or tilting 1 to see the scores shift.`;
    }
    return `Predicted ${top.digit} with a ${(top.score * 100).toFixed(1)}% score. Try drawing an unusual 1, 4, 7, or 9 to test the network's edge cases.`;
  })();

  const tryItContent = (
    <DigitCanvas
      onSnapshotChange={(next) => {
        setSnap(next);
        setFeedbackNotice(null);
      }}
      onUserInteract={() => markGuidedStep('digits')}
    />
  );

  const observeContent = !top ? (
    <div className="min-h-[260px] flex flex-col items-center justify-center text-center gap-3 p-4">
      <p className="text-lg font-mono font-bold tracking-widest text-[#086B57]">
        0 1 2 3 4 5 6 7 8 9
      </p>
      <p className="text-sm text-[#334155] max-w-xs">
        Draw a digit on the pad or click any sample 0–9 to watch live neural
        network scores appear here.
      </p>
    </div>
  ) : (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-[16px] bg-white border border-[#BCD2C7] flex items-center justify-center text-5xl font-extrabold text-[#086B57] tabular-nums">
            {top.digit}
          </div>
          <div className="space-y-1">
            <StatusBadge tone="mint">LIVE PREDICTION</StatusBadge>
            <p className="text-3xl font-extrabold text-[#14213D] tabular-nums font-mono">
              {(top.score * 100).toFixed(1)}%
            </p>
            <p className="text-xs text-[#52615D]">
              Confidence for this drawing
            </p>
          </div>
        </div>
        {snap?.grid28DataUrl ? (
          <div className="text-center bg-white border border-[#BCD2C7] rounded-[12px] p-2">
            <img
              src={snap.grid28DataUrl}
              alt="Processed 28 by 28 pixel preview"
              className="w-16 h-16 rounded"
            />
            <span className="text-[10px] font-mono text-[#52615D]">
              28×28 Input
            </span>
          </div>
        ) : null}
      </div>

      {/* Top 3 guesses */}
      <div className="grid grid-cols-3 gap-2">
        {results.slice(0, 3).map((item, rank) => (
          <div
            key={item.digit}
            className="rounded-[12px] bg-white border border-[#BCD2C7] px-3 py-2 text-center"
          >
            <p className="text-[11px] font-mono text-[#52615D]">
              #{rank + 1} Guess
            </p>
            <p className="text-base font-extrabold text-[#14213D] tabular-nums">
              {item.digit}{' '}
              <span className="text-xs font-mono text-[#086B57]">
                ({(item.score * 100).toFixed(1)}%)
              </span>
            </p>
          </div>
        ))}
      </div>

      {/* Probability bars */}
      <div className="space-y-1.5 bg-white rounded-[14px] border border-[#BCD2C7] p-3.5">
        {(showAll ? results : results.slice(0, 5)).map(({ digit, score }) => (
          <div
            key={digit}
            className="grid grid-cols-[22px_1fr_54px] items-center gap-2 text-xs font-mono font-bold tabular-nums"
          >
            <span className="text-[#14213D]">{digit}</span>
            <div className="h-2.5 rounded-full bg-[#F9FAF7] border border-[#DCE4DF] overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                  digit === top.digit ? 'bg-[#086B57]' : 'bg-[#94C66A]'
                }`}
                style={{ width: `${Math.max(2, score * 100)}%` }}
              />
            </div>
            <span className="text-right text-[#52615D]">
              {score < 0.001 ? '<0.1%' : `${(score * 100).toFixed(1)}%`}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SecondaryButton size="sm" onClick={() => setShowAll((s) => !s)}>
          {showAll ? 'Show Top 5' : 'Show All 10 Digits'}
        </SecondaryButton>
        <PrimaryButton size="sm" onClick={saveRunToHistory}>
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Save to History</span>
        </PrimaryButton>
      </div>

      <ToastBanner message={savedHistoryMsg} />

      {/* Correct / Incorrect Feedback */}
      <div className="pt-3 border-t border-[#BCD2C7] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#14213D]">
            Did the model read your digit correctly?
          </span>
          <div className="flex items-center gap-2">
            <SecondaryButton size="sm" onClick={() => recordFeedback('correct')}>
              <ThumbsUp className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
              <span>Correct</span>
            </SecondaryButton>
            <SecondaryButton size="sm" onClick={() => recordFeedback('incorrect')}>
              <ThumbsDown className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
              <span>Incorrect</span>
            </SecondaryButton>
          </div>
        </div>
        {feedbackNotice ? (
          <p className="text-xs text-[#334155] bg-white rounded-[10px] border border-[#BCD2C7] p-2.5">
            {feedbackNotice}
          </p>
        ) : (
          <p className="text-[11px] text-[#52615D]">
            Feedback is saved locally to Experiment History and does not retrain the shipped weights.
          </p>
        )}
      </div>

      <OutcomeCard
        whatHappened={`The network predicted ${top.digit} with ${(top.score * 100).toFixed(1)}% confidence.`}
        whyItHappened={`It centered your stroke inside a 28×28 grid (${snap?.preview.activePixels ?? 0} active cells) and compared pixel patterns against 60,000 handwritten examples.`}
        tryNext="Try tilting a 1, crossing a 7, or opening the top of a 9 to watch the confidence shift."
      />
    </div>
  );

  const whyContent = (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-extrabold text-[#14213D]">
          Live Image Processing Pipeline
        </h3>
        <p className="text-xs text-[#52615D] mt-0.5">
          Watch how your actual canvas drawing transforms before entering the
          MNIST neural network.
        </p>
      </div>

      {hasInk && snap ? (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-center space-y-2">
            <p className="text-[11px] font-mono font-semibold text-[#086B57]">
              1. Original
            </p>
            <img
              src={snap.originalDataUrl}
              alt="Original drawing"
              className="w-20 h-16 mx-auto object-contain rounded border border-[#DCE4DF] bg-white"
            />
            <p className="text-[11px] text-[#52615D]">360×280 pad</p>
          </div>
          <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-center space-y-2">
            <p className="text-[11px] font-mono font-semibold text-[#086B57]">
              2. Grayscale
            </p>
            <img
              src={snap.grayscaleDataUrl}
              alt="Grayscale conversion"
              className="w-20 h-16 mx-auto object-contain rounded border border-[#DCE4DF] bg-white"
            />
            <p className="text-[11px] text-[#52615D]">Ink luminance</p>
          </div>
          <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-center space-y-2">
            <p className="text-[11px] font-mono font-semibold text-[#086B57]">
              3. Centered
            </p>
            <img
              src={snap.centeredDataUrl}
              alt="Cropped and centered digit"
              className="w-16 h-16 mx-auto object-contain rounded border border-[#DCE4DF] bg-white"
            />
            <p className="text-[11px] text-[#52615D]">20px box</p>
          </div>
          <div className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3 text-center space-y-2">
            <p className="text-[11px] font-mono font-semibold text-[#086B57]">
              4. 28×28 Grid
            </p>
            <img
              src={snap.grid28DataUrl}
              alt="28 by 28 pixel grid"
              className="w-16 h-16 mx-auto object-contain rounded border border-[#DCE4DF] bg-white"
            />
            <p className="text-[11px] text-[#52615D] tabular-nums">
              {snap.preview.activePixels} active px
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0] p-3 text-center flex flex-col justify-center space-y-1.5">
            <p className="text-[11px] font-mono font-semibold text-[#086B57]">
              5. Network
            </p>
            <p className="text-lg font-extrabold text-[#14213D] tabular-nums">
              → {top?.digit}
            </p>
            <p className="text-[11px] font-mono text-[#334155] tabular-nums">
              {activeH1}/96 &amp; {activeH2}/48 active
            </p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#52615D] bg-[#F9FAF7] border border-[#DCE4DF] rounded-[12px] p-4">
          Draw on the pad above to populate the intermediate grayscale, centered
          crop, 28×28 pixel grid, and neural layer activation views.
        </p>
      )}

      {/* Side-by-side comparison */}
      <div className="pt-4 border-t border-[#DCE4DF] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#14213D] flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Compare Two Drawings</span>
            </h3>
            <p className="text-xs text-[#52615D]">
              Save Drawing A, draw a variation or another digit, save Drawing B,
              and compare scores.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SecondaryButton size="sm" disabled={!top} onClick={() => saveToSlot('A')}>
              Save as Drawing A
            </SecondaryButton>
            <SecondaryButton size="sm" disabled={!top} onClick={() => saveToSlot('B')}>
              Save as Drawing B
            </SecondaryButton>
          </div>
        </div>

        {slotA || slotB ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { label: 'Drawing A', slot: slotA },
              { label: 'Drawing B', slot: slotB },
            ].map(({ label, slot }) => (
              <div
                key={label}
                className="rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-3.5"
              >
                <p className="text-xs font-mono font-semibold text-[#086B57] mb-2">
                  {label}
                </p>
                {slot ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={slot.originalDataUrl}
                      alt={`${label} original`}
                      className="w-16 h-14 object-contain rounded border border-[#DCE4DF] bg-white"
                    />
                    <img
                      src={slot.grid28DataUrl}
                      alt={`${label} processed`}
                      className="w-14 h-14 object-contain rounded border border-[#DCE4DF] bg-white"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-[#14213D] text-base tabular-nums">
                        Predicted: {slot.predictedDigit}
                      </p>
                      <p className="font-mono text-[#086B57] tabular-nums">
                        Score: {(slot.score * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#52615D]">
                    Not saved yet. Draw on the pad and click Save.
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : null}

        {slotA && slotB ? (
          <div className="rounded-[12px] border border-[#BCD2C7] bg-[#E8F6F0] p-3 text-xs text-[#14213D]">
            <strong>Comparison:</strong>{' '}
            {slotA.predictedDigit === slotB.predictedDigit
              ? `Both drawings were classified as ${slotA.predictedDigit}, with a score difference of ${Math.abs((slotA.score - slotB.score) * 100).toFixed(1)} percentage points.`
              : `Drawing A was classified as ${slotA.predictedDigit} (${(slotA.score * 100).toFixed(1)}%), whereas Drawing B shifted to ${slotB.predictedDigit} (${(slotB.score * 100).toFixed(1)}%).`}
          </div>
        ) : null}
      </div>
    </div>
  );

  const advancedContent = (
    <>
      <p>
        Trained on {model.stats.train.toLocaleString('en-US')} MNIST training
        images and evaluated on {model.stats.test.toLocaleString('en-US')}{' '}
        separate test images. Architecture: 784 inputs → 96 ReLU → 48 ReLU → 10
        softmax outputs. Even a scribble receives scores summing to 100% because
        the model has no &ldquo;not a digit&rdquo; class.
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
      <details>
        <summary className="cursor-pointer font-semibold text-[#14213D]">
          View 10×10 Test Confusion Matrix
        </summary>
        <div className="overflow-x-auto mt-3">
          <table className="text-xs font-mono tabular-nums border-collapse">
            <thead>
              <tr>
                <th className="p-1.5 text-left text-[#52615D]">Actual \ Pred</th>
                {model.stats.matrix.map((_, i) => (
                  <th key={i} className="p-1.5 text-[#14213D]">
                    {i}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {model.stats.matrix.map((row, i) => (
                <tr key={i} className="border-t border-[#DCE4DF]">
                  <th className="p-1.5 text-left text-[#14213D]">{i}</th>
                  {row.map((v, j) => (
                    <td
                      key={j}
                      className="p-1.5 text-center"
                      style={{
                        backgroundColor: i === j ? '#E8F6F0' : undefined,
                        fontWeight: i === j ? 700 : 400,
                      }}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );

  return (
    <ExperimentShell
      walkthroughKey="digits-v1"
      headerBadge="Lab 01 · Neural Network (MNIST)"
      title="Can AI read your handwriting?"
      titleAccent="handwriting?"
      subtitle="Draw a digit from 0 to 9 and watch the neural network turn raw ink into 784 pixel values and confidence bars."
      resultTone="mint"
      flowSteps={[
        'Original Drawing',
        'Grayscale Conversion',
        'Centering',
        '28×28 Grid',
        'Neural Network',
        'Prediction',
      ]}
      understandText="Computers cannot see shapes the way human eyes do. First we shrink and center your drawing into a 28×28 grid of intensities, then pass those 784 numbers through a neural network trained on 60,000 labelled digits."
      tryItContent={tryItContent}
      observeContent={observeContent}
      whyContent={whyContent}
      experimentAgainPrompt={
        challengeFeedback ??
        'Challenge: Try drawing unusual versions of 1, 4, 7, or 9 and compare two drawings side by side.'
      }
      nextLabel="Next · Detect Spam"
      nextTo="/experiments/spam-detection"
      advancedTitle="MNIST Model Metrics & Confusion Matrix"
      advancedContent={advancedContent}
      walkthroughSteps={[
        {
          target: 'Drawing Pad & 0–9 Samples',
          instruction:
            'Draw with your mouse, finger, or stylus, or tap any 0–9 button to test a clean stroke.',
        },
        {
          target: 'Live Processing Pipeline',
          instruction:
            'Scroll to Step 04 to inspect the real grayscale, centered crop, and 28×28 grid fed into the neural network.',
        },
        {
          target: 'Compare Two Drawings',
          instruction:
            'Save Drawing A and Drawing B to test how subtle stroke changes shift the probabilities.',
        },
      ]}
    />
  );
}

export function DigitRecognitionPage() {
  return (
    <Load<Digits> file="digits">{(model) => <DigitLab model={model} />}</Load>
  );
}
