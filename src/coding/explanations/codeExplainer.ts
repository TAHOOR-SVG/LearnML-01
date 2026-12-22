import type { CodingExercise, ExplanationResult, LineExplanation } from '../types/coding';

function detectVariables(code: string): string[] {
  const vars = new Set<string>();
  const reserved = new Set(['if', 'for', 'while', 'def', 'class', 'import', 'from', 'return', 'True', 'False', 'None']);
  const lines = code.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.split('#')[0].trim();
    const m = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=(?!=)/);
    if (m && !reserved.has(m[1])) {
      vars.add(m[1]);
    }
  }
  return Array.from(vars).slice(0, 12);
}

function explainLineHeuristic(line: string): { en: string; hinglish: string; concept?: string } {
  const trimmed = line.trim();
  if (!trimmed) {
    return { en: 'Blank line for readability.', hinglish: 'Code ko readable rakhne ke liye khaali line.' };
  }
  if (trimmed.startsWith('#')) {
    return {
      en: 'A comment note for humans — Python ignores this line.',
      hinglish: 'Yeh sirf padhne walon ke liye comment hai — Python isko skip karta hai.',
      concept: 'Comment',
    };
  }
  if (trimmed.startsWith('import ') || trimmed.startsWith('from ')) {
    return {
      en: 'Loads an existing Python library so you can reuse its tools.',
      hinglish: 'Library load karta hai taaki uske ready-made tools use kar sakein.',
      concept: 'Import',
    };
  }
  if (trimmed.startsWith('def ')) {
    return {
      en: 'Defines a reusable function block with inputs and logic.',
      hinglish: 'Ek reusable function banata hai jise baad mein baar-baar call kar sakte hain.',
      concept: 'Function',
    };
  }
  if (trimmed.startsWith('return ')) {
    return {
      en: 'Sends a computed value back from the function.',
      hinglish: 'Function ka result wapas bhejta hai.',
      concept: 'Return',
    };
  }
  if (trimmed.startsWith('for ')) {
    return {
      en: 'Repeats the indented block once for each item in a sequence.',
      hinglish: 'Loop hai — har item ke liye neeche indented code ko repeat karta hai.',
      concept: 'Loop',
    };
  }
  if (trimmed.startsWith('while ')) {
    return {
      en: 'Repeats the indented block as long as the condition stays True.',
      hinglish: 'Jab tak condition True hai, andar wala code repeat karta hai.',
      concept: 'Loop',
    };
  }
  if (trimmed.startsWith('if ') || trimmed.startsWith('elif ')) {
    return {
      en: 'Checks a condition and runs the indented lines only when it is True.',
      hinglish: 'Condition check karta hai — True hone par hi andar ki lines chalti hain.',
      concept: 'Condition',
    };
  }
  if (trimmed.startsWith('else:')) {
    return {
      en: 'Fallback branch that runs when earlier if/elif conditions were False.',
      hinglish: 'Agar upar ki conditions False hon, toh yeh block chalta hai.',
      concept: 'Condition',
    };
  }
  if (trimmed.startsWith('print(')) {
    return {
      en: 'Displays text or values inside the Output panel.',
      hinglish: 'Text ya values ko Output panel mein print karta hai.',
      concept: 'Output',
    };
  }
  if (trimmed.includes('.fit(')) {
    return {
      en: 'Trains the model or transformer on the given data.',
      hinglish: 'Diye gaye data se model ko train (learn) karata hai.',
      concept: 'Training',
    };
  }
  if (trimmed.includes('.predict(')) {
    return {
      en: 'Uses the trained model to make predictions on input features.',
      hinglish: 'Trained model se naye inputs ke predictions nikalta hai.',
      concept: 'Prediction',
    };
  }
  if (trimmed.includes('read_csv(')) {
    return {
      en: 'Loads a CSV spreadsheet into a Pandas DataFrame table.',
      hinglish: 'CSV file ko Pandas DataFrame table mein load karta hai.',
      concept: 'Data Loading',
    };
  }
  if (trimmed.includes('plt.')) {
    return {
      en: 'Draws or labels a Matplotlib chart.',
      hinglish: 'Matplotlib graph banane ya label karne ke kaam aata hai.',
      concept: 'Visualisation',
    };
  }
  if (/^[a-zA-Z_][a-zA-Z0-9_]*\s*=(?!=)/.test(trimmed)) {
    const varName = trimmed.split('=')[0].trim();
    return {
      en: `Stores a value inside the variable "${varName}".`,
      hinglish: `"${varName}" naam ke variable mein value save karta hai.`,
      concept: 'Variable',
    };
  }
  return {
    en: 'Evaluates this Python statement step by step.',
    hinglish: 'Is Python instruction ko step-by-step chalata hai.',
  };
}

export function explainPythonCode(
  code: string,
  exercise?: CodingExercise | null,
): ExplanationResult {
  const rawLines = code.split(/\r?\n/);
  const variables = detectVariables(code);
  const curatedMap = exercise?.curatedExplanations ?? [];
  let curatedHits = 0;

  const lines: LineExplanation[] = [];
  rawLines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    const curated = curatedMap.find((entry) =>
      trimmed.includes(entry.lineContains),
    );
    if (curated) {
      curatedHits += 1;
      lines.push({
        lineNumber: idx + 1,
        code: rawLine,
        en: curated.en,
        hinglish: curated.hinglish,
        concept: curated.concept,
      });
    } else {
      const h = explainLineHeuristic(rawLine);
      lines.push({
        lineNumber: idx + 1,
        code: rawLine,
        en: h.en,
        hinglish: h.hinglish,
        concept: h.concept,
      });
    }
  });

  const isCurated = Boolean(exercise && curatedHits > 0 && code.trim() === exercise.starterCode.trim());
  const defaultMistakes = [
    'Forgetting quotes around text strings (e.g. name = Learnbit instead of "Learnbit").',
    'Misspelling variable names or mixing uppercase and lowercase letters.',
    'Skipping 4-space indentation inside if, for, or def blocks.',
  ];

  return {
    source: isCurated ? 'curated' : 'heuristic',
    summaryEn: isCurated && exercise
      ? exercise.objective
      : 'Line-by-line rule-based walkthrough of your current code. No external AI service is used.',
    summaryHinglish: isCurated && exercise
      ? exercise.hinglishSummary
      : 'Aapke code ka simple line-by-line rule-based explanation. Yeh offline aur deterministic hai.',
    lines: lines.slice(0, 60),
    variables,
    commonMistakes: exercise?.commonMistakes?.length
      ? exercise.commonMistakes
      : defaultMistakes,
  };
}
