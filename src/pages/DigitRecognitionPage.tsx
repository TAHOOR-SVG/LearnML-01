import { useState } from "react";
import { DigitCanvas } from "../components/DigitCanvas";
import { Studio, Load, Output, Tips } from "../components/Studio";
import { infer, type Digits } from "../models/live";
import type { PreprocessedDigitPreview } from "../utilities/canvasPreprocessing";
function Draw({ model }: { model: Digits }) {
  const [p, set] = useState<PreprocessedDigitPreview>();
  const result = p?.hasInk ? infer(p.pixels28x28, model) : [];
  const [all, show] = useState(false);
  return (
    <>
      <div className="bench">
        <DigitCanvas onPreviewChange={set} />
        <Output title="The model’s guess">
          {!result.length ? (
            <div className="emptyGuess">
              <span>0 1 2 3 4 5 6 7 8 9</span>
              <p>
                Once you draw, the model will choose one of these ten digits.
              </p>
            </div>
          ) : (
            <>
              <div className="guess">
                <b key={result[0]?.digit}>{result[0]?.digit ?? "?"}</b>
                <div>
                  <small>{result.length ? "Model score" : "Your turn"}</small>
                  <h2>
                    {result.length
                      ? (100 * result[0].score).toFixed(1) + "%"
                      : "Draw 0–9"}
                  </h2>
                </div>
              </div>
              <div className="bars">
                {result.slice(0, all ? 10 : 3).map(({ digit, score }) => (
                  <div key={digit}>
                    {digit}
                    <i>
                      <em style={{ width: score * 100 + "%" }} />
                    </i>
                    <span>
                      {score < 0.001 ? "<0.1" : (score * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
              {result.length > 0 && (
                <button onClick={() => show(!all)}>
                  {all ? "Show top 3" : "Compare all 10 digits"}
                </button>
              )}
            </>
          )}
        </Output>
      </div>
      <Tips
        id={0}
        stats={model.stats}
        tip="Draw a 1, then add a line across the top. Does the guess change to 7?"
      >
        The first stroke replaces the sample. The small square shows what the
        network sees. We shrink your ink to a 28 × 28 grid. Two hidden layers
        learned from labelled MNIST digits. The ten output scores sum to 100%
        before rounding. Even a scribble gets a guess, so a high score can still
        be wrong. Test accuracy is for MNIST, not your drawing.
      </Tips>
    </>
  );
}
export function DigitRecognitionPage() {
  return (
    <Studio id={0}>
      <Load<Digits> file="digits">{(model) => <Draw model={model} />}</Load>
    </Studio>
  );
}
