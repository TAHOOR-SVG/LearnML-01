import type { SimulationStep } from '../types/visualiser';

export type MessageClass = 'spam' | 'ham';

export interface CorpusMessage {
  id: string;
  text: string;
  label: MessageClass;
}

export interface NaiveBayesModel {
  alpha: number;
  vocab: string[];
  vocabSize: number;
  docCounts: { spam: number; ham: number };
  tokenTotals: { spam: number; ham: number };
  priors: { spam: number; ham: number };
  wordCounts: Record<string, { spam: number; ham: number }>;
}

export interface TokenEvidence {
  token: string;
  inVocab: boolean;
  spamCount: number;
  hamCount: number;
  pSpam: number;
  pHam: number;
  logOddsSpamMinusHam: number;
}

export interface NaiveBayesPrediction {
  tokens: string[];
  alpha: number;
  logPriorSpam: number;
  logPriorHam: number;
  logScoreSpam: number;
  logScoreHam: number;
  probSpam: number | null;
  probHam: number | null;
  zeroCollapsedSpam: boolean;
  zeroCollapsedHam: boolean;
  predictedClass: MessageClass | 'Undetermined';
  tokenBreakdown: TokenEvidence[];
}

export const DEFAULT_NB_CORPUS: CorpusMessage[] = [
  { id: 'nb1', text: 'Win free cash prize click link now', label: 'spam' },
  { id: 'nb2', text: 'Urgent claim your free lottery offer', label: 'spam' },
  { id: 'nb3', text: 'Exclusive bonus prize waiting claim today', label: 'spam' },
  { id: 'nb4', text: 'Win instant cash voucher click offer', label: 'spam' },
  { id: 'nb5', text: 'Free gift card waiting claim link', label: 'spam' },
  { id: 'nb6', text: 'Study group meeting library tomorrow at five', label: 'ham' },
  { id: 'nb7', text: 'Please share lecture notes before exam tomorrow', label: 'ham' },
  { id: 'nb8', text: 'Lab assignment deadline extended until Friday', label: 'ham' },
  { id: 'nb9', text: 'Can we meet after class for project review', label: 'ham' },
  { id: 'nb10', text: 'Dinner at home tonight bring your notes', label: 'ham' },
];

export const SAMPLE_NB_QUERIES = [
  'Win free study prize now',
  'Study group notes for tomorrow exam',
  'Urgent claim bonus quantum prize',
];

export function tokeniseMessage(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function trainMultinomialNaiveBayes(
  corpus: CorpusMessage[],
  alpha = 1.0,
): NaiveBayesModel {
  const safeAlpha = Math.max(0, alpha);
  const wordCounts: Record<string, { spam: number; ham: number }> = {};
  const docCounts = { spam: 0, ham: 0 };
  const tokenTotals = { spam: 0, ham: 0 };

  for (const msg of corpus) {
    docCounts[msg.label] += 1;
    const tokens = tokeniseMessage(msg.text);
    for (const tok of tokens) {
      if (!wordCounts[tok]) wordCounts[tok] = { spam: 0, ham: 0 };
      wordCounts[tok][msg.label] += 1;
      tokenTotals[msg.label] += 1;
    }
  }

  const vocab = Object.keys(wordCounts).sort();
  const totalDocs = docCounts.spam + docCounts.ham;

  return {
    alpha: safeAlpha,
    vocab,
    vocabSize: vocab.length,
    docCounts,
    tokenTotals,
    priors: {
      spam: totalDocs > 0 ? docCounts.spam / totalDocs : 0.5,
      ham: totalDocs > 0 ? docCounts.ham / totalDocs : 0.5,
    },
    wordCounts,
  };
}

export function classifyWithNaiveBayes(
  model: NaiveBayesModel,
  text: string,
  tokenLimit?: number,
): NaiveBayesPrediction {
  const allTokens = tokeniseMessage(text);
  const tokens = typeof tokenLimit === 'number' ? allTokens.slice(0, tokenLimit) : allTokens;

  const logPriorSpam = model.priors.spam > 0 ? Math.log(model.priors.spam) : -Infinity;
  const logPriorHam = model.priors.ham > 0 ? Math.log(model.priors.ham) : -Infinity;

  let logScoreSpam = logPriorSpam;
  let logScoreHam = logPriorHam;
  let zeroCollapsedSpam = !Number.isFinite(logPriorSpam);
  let zeroCollapsedHam = !Number.isFinite(logPriorHam);

  const denomSpam = model.tokenTotals.spam + model.alpha * Math.max(1, model.vocabSize);
  const denomHam = model.tokenTotals.ham + model.alpha * Math.max(1, model.vocabSize);

  const tokenBreakdown: TokenEvidence[] = [];

  for (const tok of tokens) {
    const counts = model.wordCounts[tok] ?? { spam: 0, ham: 0 };
    const numSpam = counts.spam + model.alpha;
    const numHam = counts.ham + model.alpha;

    const pSpam = denomSpam > 0 ? numSpam / denomSpam : 0;
    const pHam = denomHam > 0 ? numHam / denomHam : 0;

    if (pSpam <= 0) {
      zeroCollapsedSpam = true;
      logScoreSpam = -Infinity;
    } else if (Number.isFinite(logScoreSpam)) {
      logScoreSpam += Math.log(pSpam);
    }

    if (pHam <= 0) {
      zeroCollapsedHam = true;
      logScoreHam = -Infinity;
    } else if (Number.isFinite(logScoreHam)) {
      logScoreHam += Math.log(pHam);
    }

    const eps = 1e-12;
    const logOddsSpamMinusHam = Math.log((pSpam + eps) / (pHam + eps));

    tokenBreakdown.push({
      token: tok,
      inVocab: Boolean(model.wordCounts[tok]),
      spamCount: counts.spam,
      hamCount: counts.ham,
      pSpam,
      pHam,
      logOddsSpamMinusHam,
    });
  }

  let probSpam: number | null = null;
  let probHam: number | null = null;
  let predictedClass: MessageClass | 'Undetermined' = 'Undetermined';

  if (zeroCollapsedSpam && zeroCollapsedHam) {
    probSpam = null;
    probHam = null;
    predictedClass = 'Undetermined';
  } else if (zeroCollapsedSpam) {
    probSpam = 0;
    probHam = 1;
    predictedClass = 'ham';
  } else if (zeroCollapsedHam) {
    probSpam = 1;
    probHam = 0;
    predictedClass = 'spam';
  } else {
    const maxLog = Math.max(logScoreSpam, logScoreHam);
    const eSpam = Math.exp(logScoreSpam - maxLog);
    const eHam = Math.exp(logScoreHam - maxLog);
    const sum = eSpam + eHam;
    probSpam = eSpam / sum;
    probHam = eHam / sum;
    predictedClass = probSpam >= probHam ? 'spam' : 'ham';
  }

  return {
    tokens,
    alpha: model.alpha,
    logPriorSpam,
    logPriorHam,
    logScoreSpam,
    logScoreHam,
    probSpam,
    probHam,
    zeroCollapsedSpam,
    zeroCollapsedHam,
    predictedClass,
    tokenBreakdown,
  };
}

export function buildNaiveBayesSteps(
  model: NaiveBayesModel,
  text: string,
): SimulationStep<NaiveBayesPrediction>[] {
  const allTokens = tokeniseMessage(text);
  const steps: SimulationStep<NaiveBayesPrediction>[] = [];

  // Step 0: Class Priors only
  const priorOnly = classifyWithNaiveBayes(model, text, 0);
  steps.push({
    stepIndex: 0,
    iteration: 0,
    title: 'Class Priors P(Spam) & P(Ham)',
    explanation: `Before reading any word: Spam prior = ${(model.priors.spam * 100).toFixed(
      0,
    )}%, Ham prior = ${(model.priors.ham * 100).toFixed(0)}% (α = ${model.alpha.toFixed(1)}).`,
    hinglishExplanation: `Kisi bhi word se pehle baseline prior: Spam ${(
      model.priors.spam * 100
    ).toFixed(0)}% aur Ham ${(model.priors.ham * 100).toFixed(0)}%.`,
    parameters: { alpha: model.alpha },
    calculatedValues: {
      priorSpamPct: Math.round(model.priors.spam * 100),
      priorHamPct: Math.round(model.priors.ham * 100),
    },
    state: priorOnly,
    terminated: allTokens.length === 0,
    terminationReason: allTokens.length === 0 ? 'completed' : undefined,
  });

  for (let i = 1; i <= allTokens.length; i++) {
    const pred = classifyWithNaiveBayes(model, text, i);
    const latest = pred.tokenBreakdown[i - 1];
    const isLast = i === allTokens.length;
    steps.push({
      stepIndex: i,
      iteration: i,
      title: `Token #${i}: "${latest.token}"`,
      explanation: `Counts: Spam=${latest.spamCount}, Ham=${latest.hamCount}. P(w|Spam)=${latest.pSpam.toFixed(
        4,
      )}, P(w|Ham)=${latest.pHam.toFixed(4)} -> Running prediction: ${pred.predictedClass.toUpperCase()}.`,
      hinglishExplanation: `Word "${latest.token}" (Spam=${latest.spamCount}, Ham=${latest.hamCount}) add karne par running prediction ${pred.predictedClass.toUpperCase()} hai.`,
      parameters: { alpha: model.alpha, token: latest.token },
      calculatedValues: {
        spamProbPct: pred.probSpam !== null ? Math.round(pred.probSpam * 100) : 0,
        hamProbPct: pred.probHam !== null ? Math.round(pred.probHam * 100) : 0,
      },
      state: pred,
      terminated: isLast,
      terminationReason: isLast ? 'completed' : undefined,
    });
  }

  return steps;
}
