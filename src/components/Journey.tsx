import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { ArrowRight, ChevronLeft, Check } from "lucide-react";
export const stops = [
  [
    "Handwriting",
    "/experiments/digit-recognition",
    "Draw a number and check the model’s guess.",
    "The model practised on 60,000 labelled digits. Your drawing tests how well it recognises a new one.",
  ],
  [
    "Spam filter",
    "/experiments/spam-detection",
    "Change the words in an SMS.",
    "The filter uses word patterns from past messages. A regular label cannot guarantee a message is safe.",
  ],
  [
    "Film finder",
    "/experiments/movie-recommendation",
    "Choose films and see what gets recommended.",
    "A genre match measures similarity. It cannot tell how much you will enjoy a film.",
  ],
  [
    "Playground",
    "/playground",
    "Add points to change a prediction.",
    "Nearby examples vote. Adding points can flip the answer even when the test location stays the same.",
  ],
  [
    "Final quiz",
    "/quiz",
    "Check your understanding in ten questions.",
    "Review what you tried and revisit any experiment.",
  ],
  ["Recap", "/recap", "See what changed across the labs.", ""],
];
let session: number[] = [];
try {
  const a = JSON.parse(localStorage.getItem("lm.visits.2") || "[]");
  if (Array.isArray(a)) session = [0, 1, 2, 3, 4].filter((i) => a.includes(i));
} catch {}
export function mark(i: number) {
  if (session.includes(i)) return;
  session = [...session, i];
  sync();
}
function sync() {
  try {
    localStorage.setItem("lm.visits.2", JSON.stringify(session));
  } catch {}
  window.dispatchEvent(new Event("lm.visit"));
}
export function clear() {
  session = [];
  sync();
}
export function useJourney() {
  const [list, set] = useState(session);
  useEffect(() => {
    const update = () => set(session);
    window.addEventListener("lm.visit", update);
    return () => window.removeEventListener("lm.visit", update);
  }, []);
  return list;
}
export function Step({ n }: { n: number }) {
  const done = useJourney();
  return (
    <div className="stephead">
      <Link to={n ? stops[n - 1][1] : "/"}>
        <ChevronLeft size={15} />
        {n ? stops[n - 1][0] : "Overview"}
      </Link>
      <span>Activity {n + 1} of 5</span>
      <div className="ticks">
        {stops.slice(0, 5).map(([title, url], i) => (
          <Link
            aria-label={title}
            key={title}
            to={url}
            className={n === i ? "now" : done.includes(i) ? "passed" : ""}
          />
        ))}
      </div>
    </div>
  );
}
export function Next({ n }: { n: number }) {
  const done = useJourney();
  return (
    <div className="forward">
      <div>
        <strong>
          {done.includes(n) ? (
            <>
              <Check size={17} />
              What changed
            </>
          ) : (
            "Key idea"
          )}
        </strong>
        <p>{stops[n][3]}</p>
      </div>
      <Link className="cta" to={stops[n + 1][1]}>
        Next · {stops[n + 1][0]} <ArrowRight size={18} />
      </Link>
    </div>
  );
}
export function Recap() {
  const list = useJourney();
  return (
    <div className="studio">
      <div className="studiohead">
        <div>
          <h1>Your lab recap</h1>
          <p>
            {list.length} of 5 activities tried. Reopen a step to try another
            example.
          </p>
        </div>
      </div>
      {stops.slice(0, 5).map(([name, url, , note], i) => (
        <Link className="recapline" key={name} to={url}>
          <b>
            {list.includes(i) ? "✓" : "0" + (i + 1)} {name}
          </b>
          <span>{note}</span>
          <ArrowRight />
        </Link>
      ))}
      <div className="jump">
        <Link to="/">Back to overview</Link>
        <Link to="/learn">Explore the concepts</Link>
      </div>
    </div>
  );
}
