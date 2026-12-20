import { mark, Step, Next } from "../components/Journey";
import { useState, useEffect, useMemo } from "react";
import { PLAYGROUND_PRESETS as presets } from "../data/playgroundPresets";
import { vote, type Dot } from "../models/live";
import { Output } from "../components/Studio";
import { usePageTitle } from "../hooks/usePageTitle";
import { readPlaygroundDraft, writePlaygroundDraft } from "../services/storage";
import { createPlaygroundPoint as make } from "../utilities/knnGeometry";
import type { PlaygroundPoint } from "../types";
const seed = (i: number) =>
  presets[i].points.map((p, j) => make(p.x, p.y, p.label, "seed" + j));
export function PlaygroundPage() {
  usePageTitle("Playground");
  const [pts, set] = useState(() => readPlaygroundDraft()?.points || seed(0)),
    [k, pick] = useState(() => readPlaygroundDraft()?.k || 3);
  const [mode, change] = useState("Test"),
    [q, test] = useState({ x: 40, y: 58 }),
    [past, save] = useState<PlaygroundPoint[][]>([]),
    [snapshot, snap] = useState<{ points: Dot[]; k: number }>();
  useEffect(() => {
    writePlaygroundDraft({ points: pts, k });
  }, [pts, k]);
  function edit(next: PlaygroundPoint[]) {
    save([...past.slice(-24), pts]);
    mark(3);
    set(next);
  }
  function tap(x: number, y: number) {
    if (mode === "Test") {
      mark(3);
      test({ x, y });
    } else if (mode === "Remove") {
      const p = vote(pts, x, y, 1).nearest[0];
      if (p && p.d < 50)
        edit(
          pts.filter(
            (_, i) => i !== pts.findIndex((t) => t.x === p.x && t.y === p.y),
          ),
        );
    } else if (pts.length < 120)
      edit([
        ...pts,
        make(x, y, mode === "Red" ? "red" : "blue", String(Date.now())),
      ]);
  }
  const v = pts.length >= k ? vote(pts, q.x, q.y, k) : null;
  const grid = useMemo(() => {
    if (pts.length < k) return null;
    const c = document.createElement("canvas");
    c.width = 100;
    c.height = 100;
    const ctx = c.getContext("2d")!;
    for (let x = 0; x < 100; x++)
      for (let y = 0; y < 100; y++) {
        ctx.fillStyle =
          vote(pts, x + 0.5, 99.5 - y, k).label === "Red"
            ? "#ffe0d8"
            : "#dce9ff";
        ctx.fillRect(x, y, 1, 1);
      }
    return c.toDataURL();
  }, [pts, k]);
  return (
    <div className="studio">
      <Step n={3} />
      <div className="studiohead">
        <div>
          <h1>
            Change the prediction<span>.</span>
          </h1>
          <p>
            The white ring gets its colour from nearby points. Try the example
            below to see a change.
          </p>
        </div>
      </div>
      <div className="demo">
        <button
          onClick={() => {
            const original = seed(0);
            snap({ points: original, k: 3 });
            pick(3);
            change("Test");
            test({ x: 40, y: 58 });
            edit([
              ...original,
              make(36, 58, "blue", "a"),
              make(42, 54, "blue", "b"),
              make(44, 61, "blue", "c"),
            ]);
          }}
        >
          Show me how it changes →
        </button>
        {snapshot && v ? (
          <strong role="status">
            At the white ring · Saved prediction{" "}
            {vote(snapshot.points, q.x, q.y, snapshot.k).label} → Current
            prediction {v.label}
          </strong>
        ) : (
          <span>
            Try adding three blue points near the ring. Undo restores your
            previous points.
          </span>
        )}
      </div>
      <div className="bench">
        <section className="paper">
          <div className="actions">
            {["Test", "Red", "Blue", "Remove"].map((m) => (
              <button
                key={m === "Red" ? "Add red" : m === "Blue" ? "Add blue" : m}
                aria-pressed={mode === m}
                onClick={() => change(m)}
              >
                {m === "Red" ? "Add red" : m === "Blue" ? "Add blue" : m}
              </button>
            ))}
          </div>
          <small aria-live="polite">
            {pts.length >= 120
              ? "Point limit reached. Remove a point first."
              : mode === "Test"
                ? "Tap a location to see the vote."
                : mode === "Remove"
                  ? "Tap an existing point to delete it."
                  : "Tap to add a " + mode.toLowerCase() + " example."}
          </small>
          <svg
            role="img"
            aria-label="Nearest neighbour map"
            viewBox="0 0 100 100"
            style={{
              cursor: "crosshair",
              maxWidth: 354,
              margin: "12px auto",
              borderRadius: 14,
              background: "#edf1fa",
            }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              tap(
                Math.round((100 * (e.clientX - r.left)) / r.width),
                100 - Math.round((100 * (e.clientY - r.top)) / r.height),
              );
            }}
          >
            {grid && <image href={grid} width="100" height="100" />}
            {v?.nearest.map((p, i) => (
              <line
                key={i}
                x1={q.x}
                y1={100 - q.y}
                x2={p.x}
                y2={100 - p.y}
                stroke="#263c66"
                strokeWidth=".45"
                strokeDasharray="1 1"
              />
            ))}
            {pts.map((p, i) =>
              p.label === "red" ? (
                <circle
                  key={i}
                  cx={p.x}
                  cy={100 - p.y}
                  r="1.9"
                  fill="#df403a"
                />
              ) : (
                <rect
                  key={i}
                  x={p.x - 1.8}
                  y={98.2 - p.y}
                  width="3.6"
                  height="3.6"
                  fill="#1748ec"
                />
              ),
            )}
            <circle
              cx={q.x}
              cy={100 - q.y}
              r="2.2"
              fill="white"
              stroke="#122040"
              strokeWidth="1"
            />
          </svg>
          <div className="actions">
            <button
              disabled={!past.length}
              onClick={() => {
                set(past[past.length - 1]);
                save(past.slice(0, -1));
              }}
            >
              Undo
            </button>
            <button onClick={() => edit([])}>Clear</button>
            <select
              aria-label="Load points"
              value=""
              onChange={(e) => edit(seed(+e.target.value))}
            >
              <option disabled value="">
                Load preset
              </option>
              {presets.map((p, i) => (
                <option value={i} key={i}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </section>
        <Output title="Prediction for the white ring">
          <small>
            {pts.length}/120 points · Test at ({q.x}, {q.y})
          </small>
          <h2>{v ? v.label : "Add points"}</h2>
          <p>
            {v
              ? v.red + " red votes · " + (k - v.red) + " blue votes"
              : "Place at least " + k + " points or reduce K."}
          </p>
          <small>K · How many nearby points vote?</small>
          <div className="actions">
            {[1, 3, 5, 7, 9].map((i) => (
              <button
                key={i}
                aria-pressed={k === i}
                onClick={() => {
                  mark(3);
                  pick(i);
                }}
              >
                {i}
              </button>
            ))}
          </div>
          <button disabled={!v} onClick={() => snap({ points: pts, k })}>
            Save current prediction
          </button>
          {snapshot && (
            <p>
              Saved model · {snapshot.points.length} points · K={snapshot.k}{" "}
              <br />
              At this same spot it predicts{" "}
              <b>{vote(snapshot.points, q.x, q.y, snapshot.k).label}</b>.
            </p>
          )}
        </Output>
      </div>
      <Next n={3} />
      <details className="paper why">
        <summary>Edit training points ({pts.length})</summary>
        {pts.map((p, i) => (
          <div key={i} className="actions">
            {p.label}
            {(["x", "y"] as const).map((a) => (
              <label key={a}>
                {a}{" "}
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={p[a]}
                  onChange={(e) =>
                    edit(
                      pts.map((t) =>
                        t === p
                          ? {
                              ...p,
                              [a]: Math.min(100, Math.max(0, +e.target.value)),
                            }
                          : t,
                      ),
                    )
                  }
                />
              </label>
            ))}
            <button onClick={() => edit(pts.filter((t) => t !== p))}>
              Remove
            </button>
          </div>
        ))}
      </details>
    </div>
  );
}
