import React, { useState } from 'react';
import type { LessonInteractiveType } from '../types';

export const LessonInteractiveWidget: React.FC<{
  type?: LessonInteractiveType;
}> = ({ type }) => {
  const [toggle, setToggle] = useState(0);
  const [splitPct, setSplitPct] = useState(80);
  const [kVal, setKVal] = useState(3);
  const [imbalanceSpamPct, setImbalanceSpamPct] = useState(2);

  if (!type) return null;

  return (
    <div className="rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0] p-4 space-y-3">
      <p className="text-xs font-mono font-bold text-[#086B57]">
        Try This Mini Concept Check
      </p>

      {type === 'ml-vs-rules' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {['Traditional Rules', 'Machine Learning'].map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setToggle(idx)}
                className={`px-3 py-1.5 rounded-[10px] text-xs font-bold border min-h-[36px] cursor-pointer ${
                  toggle === idx
                    ? 'border-[#086B57] bg-[#086B57] text-white'
                    : 'border-[#DCE4DF] bg-white text-[#14213D]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-3 font-mono">
            {toggle === 0
              ? 'Inputs (Pixels) + Human Rules ("if top loop...") -> Prediction (Breaks easily on messy handwriting)'
              : 'Inputs (60k Digits) + Labels (0-9) -> Learned Neural Weights -> Flexible Prediction'}
          </p>
        </div>
      )}

      {type === 'supervised-unsupervised' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {['Supervised (With Labels)', 'Unsupervised (No Labels)'].map(
              (lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setToggle(idx)}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-bold border min-h-[36px] cursor-pointer ${
                    toggle === idx
                      ? 'border-[#086B57] bg-[#086B57] text-white'
                      : 'border-[#DCE4DF] bg-white text-[#14213D]'
                  }`}
                >
                  {lbl}
                </button>
              ),
            )}
          </div>
          <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-3">
            {toggle === 0
              ? 'Example: 4,103 SMS texts each tagged Spam or Safe. The model compares guesses against known tags.'
              : 'Example: Clustering 1,000 unlabelled customer baskets into natural shopping habits.'}
          </p>
        </div>
      )}

      {type === 'classification-regression' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {['Classification', 'Regression'].map((lbl, idx) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setToggle(idx)}
                className={`px-3 py-1.5 rounded-[10px] text-xs font-bold border min-h-[36px] cursor-pointer ${
                  toggle === idx
                    ? 'border-[#086B57] bg-[#086B57] text-white'
                    : 'border-[#DCE4DF] bg-white text-[#14213D]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-3">
            {toggle === 0
              ? 'Predicts a category: Digit (0–9), Spam vs Legitimate, or Apple vs Orange.'
              : 'Predicts a continuous number: House price ($312,400), Battery hours (7.4h), or Temperature (29.2°C).'}
          </p>
        </div>
      )}

      {type === 'dataset-split' && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#14213D]">
            Training Share: {splitPct}% · Held-out Test Share: {100 - splitPct}%
            <input
              type="range"
              min={60}
              max={90}
              step={5}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="w-full accent-[#086B57] mt-1 cursor-pointer"
            />
          </label>
          <div className="h-5 rounded-full overflow-hidden flex border border-[#DCE4DF]">
            <div
              className="bg-[#086B57] text-[10px] text-white font-mono font-bold flex items-center justify-center"
              style={{ width: `${splitPct}%` }}
            >
              Train {splitPct}%
            </div>
            <div
              className="bg-[#C4EF91] text-[10px] text-[#143A25] font-mono font-bold flex items-center justify-center"
              style={{ width: `${100 - splitPct}%` }}
            >
              Test {100 - splitPct}%
            </div>
          </div>
        </div>
      )}

      {type === 'features-labels' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-3">
            <p className="font-bold text-[#086B57]">Features (Clues X)</p>
            <p className="mt-1 text-[#334155]">
              Weight: 132g · Sweetness: 7.8 · Color pixels
            </p>
          </div>
          <div className="rounded-[10px] border border-[#DCE4DF] bg-white p-3">
            <p className="font-bold text-[#14213D]">Label (Answer y)</p>
            <p className="mt-1 text-[#334155]">Apple</p>
          </div>
        </div>
      )}

      {type === 'training-loop' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { ep: 1, loss: 0.69, acc: 50 },
              { ep: 20, loss: 0.34, acc: 86 },
              { ep: 60, loss: 0.16, acc: 94 },
              { ep: 120, loss: 0.08, acc: 100 },
            ].map((item, idx) => (
              <button
                key={item.ep}
                type="button"
                onClick={() => setToggle(idx)}
                className={`px-3 py-1.5 rounded-[10px] text-xs font-mono font-bold border cursor-pointer ${
                  toggle === idx
                    ? 'border-[#086B57] bg-[#086B57] text-white'
                    : 'border-[#DCE4DF] bg-white text-[#14213D]'
                }`}
              >
                Epoch {item.ep}
              </button>
            ))}
          </div>
          <p className="text-xs font-mono text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-2.5">
            {[
              'Epoch 1: Untrained weights -> Loss 0.69 · Train Accuracy 50%',
              'Epoch 20: Boundary rotating -> Loss 0.34 · Train Accuracy 86%',
              'Epoch 60: Separating clusters -> Loss 0.16 · Train Accuracy 94%',
              'Epoch 120: Converged boundary -> Loss 0.08 · Train Accuracy 100%',
            ][toggle] || ''}
          </p>
        </div>
      )}

      {type === 'model-vs-algo' && (
        <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-3 font-mono">
          Algorithm (Multinomial Naive Bayes) + 4,103 Training SMS -&gt; Saved
          Model (sms.json: 7,722 word weights)
        </p>
      )}

      {type === 'prediction-confidence' && (
        <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-3">
          A 92% digit score describes confidence on <strong>that single image</strong>.
          Overall model accuracy (97.51% on MNIST) is measured across 10,000 test
          digits.
        </p>
      )}

      {type === 'testing-unseen' && (
        <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
          <div className="rounded-[10px] bg-white border border-[#DCE4DF] p-2">
            <p className="text-[#52615D]">Actual \ Pred</p>
            <p className="font-bold text-[#14213D]">4 vs 9</p>
          </div>
          <div className="rounded-[10px] bg-white border border-[#BCD2C7] p-2">
            <p className="text-[#086B57]">Correct 4s</p>
            <p className="font-bold text-[#14213D]">965</p>
          </div>
          <div className="rounded-[10px] bg-[#FCEBF2] border border-[#EABBC9] p-2">
            <p className="text-[#B91C1C]">4 misread as 9</p>
            <p className="font-bold text-[#9F1239]">12</p>
          </div>
        </div>
      )}

      {type === 'accuracy-imbalance' && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#14213D]">
            Rare Spam Share: {imbalanceSpamPct}% (Normal: {100 - imbalanceSpamPct}%)
            <input
              type="range"
              min={1}
              max={20}
              value={imbalanceSpamPct}
              onChange={(e) => setImbalanceSpamPct(Number(e.target.value))}
              className="w-full accent-[#086B57] mt-1 cursor-pointer"
            />
          </label>
          <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-2.5">
            A lazy model that guesses &ldquo;Normal&rdquo; for every message scores{' '}
            <strong className="text-[#086B57]">{100 - imbalanceSpamPct}% accuracy</strong>{' '}
            while catching <strong>0%</strong> of the {imbalanceSpamPct}% spam!
          </p>
        </div>
      )}

      {type === 'overfitting-curve' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {[1, 3, 9].map((kv) => (
              <button
                key={kv}
                type="button"
                onClick={() => setKVal(kv)}
                className={`px-3 py-1.5 rounded-[10px] text-xs font-mono font-bold border cursor-pointer ${
                  kVal === kv
                    ? 'border-[#086B57] bg-[#086B57] text-white'
                    : 'border-[#DCE4DF] bg-white text-[#14213D]'
                }`}
              >
                K = {kv}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-2.5">
            {kVal === 1
              ? 'K = 1: Memorizes every stray outlier (high risk of overfitting noise).'
              : kVal === 3
                ? 'K = 3: Balances nearby points against isolated noise.'
                : 'K = 9: Very smooth boundary, but may overlook small clusters.'}
          </p>
        </div>
      )}

      {type === 'data-quality' && (
        <p className="text-xs text-[#14213D] bg-white rounded-[10px] border border-[#DCE4DF] p-3">
          Try clicking <strong>Simulate Incorrect Labels</strong> inside the
          Train Model lab to watch 4 wrong labels pull the decision boundary out
          of place.
        </p>
      )}
    </div>
  );
};
