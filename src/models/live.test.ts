import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { infer, classify, vote, recommend } from "./live";
const load = (n: string) =>
  JSON.parse(readFileSync("public/models/" + n + ".json", "utf8"));
test("KNN changes with k", () => {
  const pts = [
    { x: 1, y: 1, label: "red" as const },
    { x: 2, y: 2, label: "blue" as const },
    { x: 3, y: 3, label: "blue" as const },
  ];
  assert.equal(vote(pts, 1, 1, 1).label, "Red");
  assert.equal(vote(pts, 1, 1, 3).label, "Blue");
});
test("cosine excludes input", () => {
  const data = load("films");
  const items = recommend(data, [data[0]], 0);
  assert.equal(items.length, 5);
  assert(items.every((r) => r.f !== data[0] && r.score > 0));
});
test("spam differentiates messages", () => {
  const m = load("sms");
  assert(classify("Free prize! Claim now call urgent winner", m).score > 0.5);
  assert(classify("are you coming home today", m).score < 0.5);
  assert.equal(classify("🧡", m).clues.length, 0);
});
test("digit scores normalised", () => {
  const v = infer(Array(784).fill(0.5), load("digits"));
  assert.equal(v.length, 10);
  assert(Math.abs(v.reduce((a, b) => a + b.score, 0) - 1) < 1e-6);
});
test("changing the examples can flip the vote at a fixed test point", () => {
  const train = [
    { x: 1, y: 1, label: "red" as const },
    { x: 2, y: 2, label: "red" as const },
    { x: 3, y: 3, label: "blue" as const },
  ];
  assert.equal(vote(train, 0, 0, 3).label, "Red");
  const more = [0.1, 0.2, 0.3].map((x) => ({
    x,
    y: 0,
    label: "blue" as const,
  }));
  assert.equal(vote([...train, ...more], 0, 0, 3).label, "Blue");
});
