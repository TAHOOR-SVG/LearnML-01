import { mark, Step, Next } from "../components/Journey";
import { useState } from "react";
import { Studio, Load, Output, Tips } from "../components/Studio";
import { recommend, type Film } from "../models/live";
function Cinema({ films }: { films: Film[] }) {
  const [q, find] = useState(""),
    [picked, pick] = useState<Film[]>([]),
    [era, year] = useState(0);
  const featured = [
    "Inception (2010)",
    "Toy Story (1995)",
    "Titanic (1997)",
    "Matrix, The (1999)",
  ];
  const list = (
    q.trim()
      ? films
      : featured.map((t) => films.find((f) => f[0] === t)!).filter(Boolean)
  )
    .filter(
      (f) =>
        !picked.includes(f) &&
        f[0].toLowerCase().includes(q.trim().toLowerCase()),
    )
    .slice(0, q ? 6 : 4);
  const res = recommend(films, picked, era);
  return (
    <>
      <div className="bench">
        <section className="paper">
          <div className="row">
            <strong>Your picks · {picked.length}/5</strong>
            <button
              onClick={() => {
                pick([]);
                find("");
                year(0);
              }}
            >
              Reset
            </button>
          </div>
          {picked.length > 0 && (
            <div className="quickResult" role="status">
              {res.length
                ? "Top match · " + res[0].f[0]
                : "No matches. Try another release year."}
            </div>
          )}
          <div className="actions">
            {picked.map((f) => (
              <button
                aria-pressed="true"
                key={films.indexOf(f)}
                onClick={() => pick(picked.filter((g) => g !== f))}
              >
                {f[0]} ×
              </button>
            ))}
          </div>
          {picked.length < 5 ? (
            <>
              <input
                type="search"
                aria-label="Search movies"
                placeholder={
                  "Search " + films.length.toLocaleString("en-US") + " movies…"
                }
                value={q}
                onChange={(e) => find(e.target.value)}
              />
              {list.map((f) => (
                <button
                  key={films.indexOf(f)}
                  className="film"
                  onClick={() => {
                    mark(2);
                    pick([...picked, f]);
                    find("");
                  }}
                >
                  {f[0]} <b>+</b>
                </button>
              ))}
              {!list.length && <p>No match. Try a shorter title.</p>}
            </>
          ) : (
            <p>Remove a pick to add another.</p>
          )}
        </section>
        <Output title="Recommended films">
          {picked.length > 0 && (
            <>
              <small>
                Match scores compare genres. Filter by release year below.
              </small>
              <div className="actions">
                {[0, 1990, 2000, 2010].map((y) => (
                  <button
                    key={y}
                    aria-pressed={era === y}
                    onClick={() => {
                      mark(2);
                      year(y);
                    }}
                  >
                    {y ? y + "+" : "Any year"}
                  </button>
                ))}
              </div>
            </>
          )}{" "}
          {res.map(({ f, score, shared }) => (
            <div className="match" key={films.indexOf(f)}>
              <div className="row">
                <b>{f[0]}</b>
                <b>{Math.round(score * 100)}%</b>
              </div>
              <small>{shared.join(" · ")}</small>
            </div>
          ))}
          {!res.length && (
            <p>
              {picked.length
                ? "Try an earlier year."
                : "Start with Inception. You’ll see films with similar genres here."}
            </p>
          )}
        </Output>
      </div>
      <Tips
        id={2}
        tip="Add a comedy to a sci-fi selection. Look for new genres in the results."
      >
        Each selection adds its genres to your taste profile. Cosine similarity
        compares that profile with each film’s genre vector. The percentage
        measures overlap in direction, not the chance you’ll enjoy a film. Ties
        favour films with more MovieLens ratings. This content-based
        demonstration builds a profile from your examples without training a
        neural network. The catalogue ends in 2018.
      </Tips>
    </>
  );
}
export function MovieRecommendationPage() {
  return (
    <Studio id={2}>
      <Load<Film[]> file="films">{(films) => <Cinema films={films} />}</Load>
    </Studio>
  );
}
