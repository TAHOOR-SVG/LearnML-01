export type Stats = {
  train: number;
  test: number;
  accuracy: number;
  metrics: number[];
  matrix: number[][];
};
export type Digits = { layers: [number[][], number[]][]; stats: Stats };
export type Spam = {
  vocab: Record<string, [number, number]>;
  bias: number;
  stats: Stats;
};
export type Film = [string, string[], number];
export function infer(pixels: number[], model: Digits) {
  let a = pixels;
  model.layers.forEach(([w, b], l) => {
    const z = b.slice();
    a.forEach((v, i) => {
      if (v) for (let j = 0; j < z.length; j++) z[j] += v * w[i][j];
    });
    a = l === model.layers.length - 1 ? z : z.map((v) => Math.max(v, 0));
  });
  const max = Math.max(...a),
    exp = a.map((v) => Math.exp(v - max)),
    sum = exp.reduce((a, b) => a + b);
  return exp
    .map((v, i) => ({ digit: i, score: v / sum }))
    .sort((a, b) => b.score - a.score);
}
export function classify(s: string, m: Spam) {
  const cnt = new Map<string, number>();
  for (const t of s.toLowerCase().match(/[a-z0-9]+/g) || [])
    if (Object.hasOwn(m.vocab, t)) cnt.set(t, (cnt.get(t) || 0) + 1);
  const terms = Array.from(cnt, ([word, n]) => ({
    word,
    x: n * m.vocab[word][0],
    delta: m.vocab[word][1],
  }));
  const norm = Math.sqrt(terms.reduce((a, t) => a + t.x * t.x, 0)) || 1;
  const clues = terms
    .map((t) => ({ word: t.word, value: (t.x * t.delta) / norm }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return {
    clues,
    score: 1 / (1 + Math.exp(-clues.reduce((a, t) => a + t.value, m.bias))),
  };
}
export function recommend(catalog: Film[], picked: Film[], era: number) {
  const weights = new Map<string, number>();
  for (const f of picked)
    for (const g of f[1]) weights.set(g, (weights.get(g) || 0) + 1);
  const norm = Math.hypot(...weights.values());
  if (!norm) return [];
  const year = (f: Film) => Number(f[0].match(/\((\d{4})\)\s*$/)?.[1] || 0);
  return catalog
    .filter((f) => !picked.includes(f) && year(f) >= era)
    .map((f) => {
      const shared = f[1].filter((g) => weights.has(g));
      return {
        f,
        shared,
        score:
          shared.reduce((a, g) => a + weights.get(g)!, 0) /
          (norm * Math.sqrt(f[1].length)),
      };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || b.f[2] - a.f[2])
    .slice(0, 5);
}
export type Dot = { x: number; y: number; label: "red" | "blue" };
export function vote(points: Dot[], x: number, y: number, k: number) {
  const nearest = points
    .map((p) => ({ ...p, d: (p.x - x) ** 2 + (p.y - y) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k);
  const red = nearest.filter((p) => p.label === "red").length;
  return { nearest, red, label: red > k / 2 ? "Red" : "Blue" };
}
