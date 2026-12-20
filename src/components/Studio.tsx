import { Next, Step } from "./Journey";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  PencilLine,
  Mail,
  Clapperboard,
  ArrowUpRight,
  ChevronDown,
  Activity,
  LoaderCircle,
  Lightbulb,
} from "lucide-react";
import type { Stats } from "../models/live";
import { usePageTitle } from "../hooks/usePageTitle";
export const labs = [
  [
    "digit-recognition",
    "Digits",
    "Can AI read your handwriting?",
    "Draw a digit from 0 to 9 in the box, or tap “Try a sample”.",
    "Neural network",
  ],
  [
    "spam-detection",
    "Spam",
    "Which message looks like spam?",
    "Tap “Prize” and then “Study group”. Compare the two spam scores.",
    "Naive Bayes",
  ],
  [
    "movie-recommendation",
    "Movies",
    "Pick a film, get a recommendation",
    "Pick a film below. Add a second film to see how the suggestions change.",
    "Cosine similarity",
  ],
];
const icons = [PencilLine, Mail, Clapperboard];
export function Studio({ id, children }: { id: number; children: ReactNode }) {
  const [, , title, desc] = labs[id];
  usePageTitle(title, desc);
  return (
    <div className="studio">
      <Step n={id} />
      <div className="studiohead">
        <div>
          <h1>
            {title}
            <span>{id < 2 ? "" : "."}</span>
          </h1>
          <p>{desc}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
export function Load<T>({
  file,
  children,
}: {
  file: string;
  children: (data: T) => ReactNode;
}) {
  const [value, set] = useState<T>(),
    [fail, error] = useState(false),
    [retry, inc] = useState(0);
  useEffect(() => {
    let active = true;
    (document.getElementById("data-" + file)
      ? Promise.resolve(
          JSON.parse(document.getElementById("data-" + file)!.textContent!),
        )
      : fetch("/models/" + file + ".json").then((r) => r.json())
    )
      .then((x) => {
        if (active) set(x);
      })
      .catch(() => {
        if (active) error(true);
      });
    return () => {
      active = false;
    };
  }, [file, retry]);
  return value ? (
    <>{children(value)}</>
  ) : (
    <div className="paper waiting">
      {fail ? (
        <button
          onClick={() => {
            error(false);
            inc(retry + 1);
          }}
        >
          Could not load data. Retry
        </button>
      ) : (
        <>
          <LoaderCircle className="animate-spin" /> Loading the lab…
        </>
      )}
    </div>
  );
}
export function Output({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="out" aria-live="polite">
      <div className="row">
        <strong>
          <Activity size={18} />
          {title}
        </strong>
        <b className="live">LIVE</b>
      </div>
      {children}
    </section>
  );
}
export function Tips({
  id,
  tip,
  children,
  stats,
}: {
  id: number;
  tip: string;
  children: ReactNode;
  stats?: Stats;
}) {
  return (
    <>
      <Next n={id} />
      <details className="paper why">
        <summary>
          How it works · {labs[id][4]}
          <ChevronDown />
        </summary>
        <p>
          <b>Try this. </b>
          {tip}
        </p>
        <p>{children}</p>
        {stats && (
          <>
            <p>
              Trained on {stats.train.toLocaleString("en-US")} examples. Tested
              on {stats.test.toLocaleString("en-US")} separate examples.{" "}
              {id === 0
                ? "Macro averages across digits."
                : "Precision and recall refer to spam."}
            </p>
            <div className="numbers">
              {["Accuracy", "Precision", "Recall", "F1 score"].map((v, i) => (
                <div key={v}>
                  {v}
                  <b>
                    {([stats.accuracy, ...stats.metrics][i] * 100).toFixed(2)}%
                  </b>
                </div>
              ))}
            </div>
            <details>
              <summary>
                Show test errors
                <ChevronDown />
              </summary>
              <p>Rows are actual labels. Columns are predictions.</p>
              <div style={{ overflow: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      <th>Actual</th>
                      {stats.matrix.map((_, i) => (
                        <th key={i}>{id === 0 ? i : ["Regular", "Spam"][i]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.matrix.map((row, i) => (
                      <tr key={i}>
                        <th>{id === 0 ? i : ["Regular", "Spam"][i]}</th>
                        {row.map((v, j) => (
                          <td
                            key={j}
                            style={{ background: i === j ? "#0ab69930" : "" }}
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
        )}
      </details>
    </>
  );
}
