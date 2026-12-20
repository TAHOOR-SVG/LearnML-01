import { mark, Step, Next } from "../components/Journey";
import { useState } from "react";
import { Studio, Load, Output, Tips } from "../components/Studio";
import { SPAM_SAMPLE_MESSAGES as samples } from "../data/spamSamples";
import { classify, type Spam } from "../models/live";
function Filter({ model }: { model: Spam }) {
  const [text, set] = useState("");
  const [prev, previous] = useState<number>();
  const { score, clues } = classify(text, model);
  return (
    <>
      <div className="bench">
        <section className="paper">
          <div className="row">
            <strong>Message</strong>
            <button
              onClick={() => {
                set("");
                previous(undefined);
              }}
            >
              Clear
            </button>
          </div>
          <div className="actions">
            {samples.map((s, i) => (
              <button
                key={s.id}
                aria-pressed={text === s.text}
                onClick={() => {
                  if (s.text !== text) {
                    if (clues.length) previous(score);
                    mark(1);
                  }
                  set(s.text);
                }}
              >
                {["Prize", "Study group", "Bank alert", "Delivery"][i]}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Message"
            placeholder="Choose a sample above or type your own message here…"
            value={text}
            maxLength={500}
            onChange={(e) => {
              if (classify(e.target.value, model).clues.length) mark(1);
              set(e.target.value);
            }}
          />
          <small>{text.length}/500 · Processed on this device</small>
        </section>
        <Output title="SMS prediction">
          {clues.length ? (
            <>
              <h2>{score >= 0.5 ? "Likely spam" : "Probably not spam"}</h2>
              <p>Spam score · {(score * 100).toFixed(1)}%</p>
              <i className="meter">
                <em style={{ width: score * 100 + "%" }} />
              </i>
              {prev !== undefined && (
                <b>Previous spam score · {(prev * 100).toFixed(1)}%</b>
              )}
              <small>Words that influenced this result</small>
              <div className="actions">
                {clues.slice(0, 4).map((t) => (
                  <span key={t.word}>
                    {t.word} {t.value > 0 ? "↑ spam" : "↓ spam"}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p>
              {text
                ? "No known words. Try an English SMS."
                : "Choose a message first. A higher score means it looks more like spam."}
            </p>
          )}
        </Output>
      </div>
      <Tips
        id={1}
        stats={model.stats}
        tip="Remove ‘claim’ and ‘reward’ from the prize message. How far does the score move?"
      >
        A TF-IDF vector weights words. Multinomial Naive Bayes learned which
        words occur more often in spam. An up arrow means a word pushes the
        score towards spam. A down arrow means the opposite. Unseen words are
        ignored. The model trained on older English SMS messages and can miss
        scams. A low score cannot verify that a link is safe.
      </Tips>
    </>
  );
}
export function SpamDetectionPage() {
  return (
    <Studio id={1}>
      <Load<Spam> file="sms">{(model) => <Filter model={model} />}</Load>
    </Studio>
  );
}
