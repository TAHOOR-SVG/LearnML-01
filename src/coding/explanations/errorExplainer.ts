import type { FriendlyErrorExplanation, PythonErrorInfo } from '../types/coding';

interface ErrorTemplate {
  titleEn: string;
  summaryEn: (msg: string) => string;
  fixEn: (msg: string) => string;
  titleHinglish: string;
  summaryHinglish: (msg: string) => string;
  fixHinglish: (msg: string) => string;
}

const ERROR_TEMPLATES: Record<string, ErrorTemplate> = {
  SyntaxError: {
    titleEn: 'Syntax error — Python could not read this line',
    summaryEn: (msg) =>
      `There is a grammar mistake in your code (${msg}). Common causes are a missing colon (:), unclosed quote, or missing bracket.`,
    fixEn: () =>
      'Check the highlighted line (and the line right above it) for matching quotes, parentheses, and colons after if/for/def.',
    titleHinglish: 'Syntax error — Python is line ko samajh nahi paaya',
    summaryHinglish: (msg) =>
      `Code likhne ke format mein choti galti hai (${msg}). Aksar colon (:), quote (""), ya bracket () chhoot jaata hai.`,
    fixHinglish: () =>
      'Highlighted line aur uske upar wali line mein quotes, brackets aur if/for/def ke baad colon check karein.',
  },
  IndentationError: {
    titleEn: 'Indentation error — spacing at the start of a line',
    summaryEn: (msg) =>
      `Python uses spaces to group code blocks. This line has unexpected or missing indentation (${msg}).`,
    fixEn: () =>
      'Use 4 spaces consistently inside every if, else, for, while, and def block. Avoid mixing tabs and spaces.',
    titleHinglish: 'Indentation error — line ke shuru mein spaces ki galti',
    summaryHinglish: (msg) =>
      `Python code blocks ko spaces se pehchanta hai. Yahan spacing kam, zyada, ya alag hai (${msg}).`,
    fixHinglish: () =>
      'Har if, else, for, while, aur def ke andar lagataar 4 spaces use karein.',
  },
  NameError: {
    titleEn: 'Name not found — variable or function is undefined',
    summaryEn: (msg) => {
      const m = msg.match(/name '([^']+)'/);
      const name = m ? `'${m[1]}'` : 'that name';
      return `Python does not know what ${name} refers to yet. It may be misspelled, defined below this line, or never created.`;
    },
    fixEn: (msg) => {
      const m = msg.match(/name '([^']+)'/);
      return m
        ? `Check spelling and letter casing of '${m[1]}', or assign it before using it.`
        : 'Check spelling, uppercase/lowercase letters, and make sure the variable is defined before you use it.';
    },
    titleHinglish: 'Name error — yeh variable ya function mila nahi',
    summaryHinglish: (msg) => {
      const m = msg.match(/name '([^']+)'/);
      const name = m ? `'${m[1]}'` : 'yeh naam';
      return `Python ko ${name} abhi tak nahi mila. Spelling galti ho sakti hai ya yeh line pehle chal rahi hai.`;
    },
    fixHinglish: () =>
      'Spelling aur capital/small letters check karein, aur variable ko use karne se pehle define karein.',
  },
  TypeError: {
    titleEn: 'Type mismatch — incompatible values combined',
    summaryEn: (msg) =>
      `You tried to perform an operation on values of mismatched types (${msg}), such as adding text directly to a number.`,
    fixEn: () =>
      'Use type(value) to inspect variables. Convert explicitly with int(), float(), or str(), or check function arguments.',
    titleHinglish: 'Type error — alag types ko ek saath use kiya',
    summaryHinglish: (msg) =>
      `Aapne do alag data types par operation kiya hai (${msg}), jaise text aur number ko seedha add karna.`,
    fixHinglish: () =>
      'type() se data type check karein. Zaroorat ho to int(), float(), ya str() se convert karein.',
  },
  ValueError: {
    titleEn: 'Invalid value — right type, unusable value',
    summaryEn: (msg) =>
      `The type is acceptable, but the actual value cannot be used for this operation (${msg}).`,
    fixEn: () =>
      'Verify input strings before converting (e.g. int("12") works, int("abc") fails), and check array/column lengths.',
    titleHinglish: 'Value error — value iskaam ke liye valid nahi hai',
    summaryHinglish: (msg) =>
      `Data type theek hai, lekin andar ki value galat hai (${msg}).`,
    fixHinglish: () =>
      'Conversion se pehle value check karein (jaise int("12") chalta hai, int("abc") nahi), aur lengths match karein.',
  },
  IndexError: {
    titleEn: 'Index out of range — position does not exist',
    summaryEn: (msg) =>
      `You asked for an item position outside the list/sequence bounds (${msg}). Remember Python starts counting at 0.`,
    fixEn: () =>
      'Print len(your_list) to check how many items exist. The last valid index is len(your_list) - 1.',
    titleHinglish: 'Index error — list mein itni position nahi hai',
    summaryHinglish: (msg) =>
      `Aapne list ke size se bahar ki position maangi hai (${msg}). Yaad rakhein Python 0 se counting shuru karta hai.`,
    fixHinglish: () =>
      'len(list_name) print karke size check karein. Aakhri valid index hamesha len - 1 hota hai.',
  },
  KeyError: {
    titleEn: 'Key not found — dictionary or column name missing',
    summaryEn: (msg) =>
      `The key or column ${msg} does not exist in your dictionary or DataFrame.`,
    fixEn: () =>
      'Print dict.keys() or df.columns.tolist() to see exact names (spaces and capitalisation matter).',
    titleHinglish: 'Key error — dictionary key ya column naam nahi mila',
    summaryHinglish: (msg) =>
      `Dictionary ya DataFrame mein ${msg} naam ki key/column nahi hai.`,
    fixHinglish: () =>
      'Exact naam dekhne ke liye dict.keys() ya df.columns.tolist() print karein.',
  },
  ZeroDivisionError: {
    titleEn: 'Cannot divide by zero',
    summaryEn: () =>
      'A calculation tried to divide a number by 0, which is undefined in mathematics.',
    fixEn: () =>
      'Check the denominator with an if condition before dividing (for example: if count != 0: avg = total / count).',
    titleHinglish: 'Zero se divide nahi kar sakte',
    summaryHinglish: () =>
      'Calculation mein kisi number ko 0 se divide karne ki koshish hui hai.',
    fixHinglish: () =>
      'Divide karne se pehle if denominator != 0 check lagayein.',
  },
  AttributeError: {
    titleEn: 'Attribute or method does not exist on this object',
    summaryEn: (msg) =>
      `This object does not support the attribute or method you called (${msg}).`,
    fixEn: () =>
      'Check the spelling of the method name and print type(obj) to confirm you have the right kind of object (e.g. DataFrame vs list).',
    titleHinglish: 'Attribute error — yeh method is object par available nahi hai',
    summaryHinglish: (msg) =>
      `Jis object par aapne method call kiya hai, uske paas yeh feature nahi hai (${msg}).`,
    fixHinglish: () =>
      'Method ki spelling check karein aur type(object) print karke verify karein.',
  },
  ModuleNotFoundError: {
    titleEn: 'Library or module not available in browser runtime',
    summaryEn: (msg) =>
      `Python could not import this module (${msg}). The browser runtime includes the Python standard library plus numpy, pandas, matplotlib, scikit-learn, and scipy.`,
    fixEn: () =>
      'Check spelling (e.g. sklearn instead of scikit-learn). Unsupported native libraries cannot run inside the browser sandbox.',
    titleHinglish: 'Module error — yeh library browser mein nahi mili',
    summaryHinglish: (msg) =>
      `Yeh module import nahi ho paaya (${msg}). Browser mein stdlib ke saath numpy, pandas, matplotlib, scikit-learn, aur scipy supported hain.`,
    fixHinglish: () =>
      'Import spelling check karein (jaise import sklearn). Kuch heavy desktop libraries browser sandbox mein available nahi hoti.',
  },
  FileNotFoundError: {
    titleEn: 'File not found in the sandbox workspace',
    summaryEn: (msg) =>
      `The requested file path does not exist inside the isolated browser filesystem (${msg}).`,
    fixEn: () =>
      'Use Learnbit built-in dataset paths such as /data/iris.csv or /data/student_performance.csv.',
    titleHinglish: 'File nahi mili',
    summaryHinglish: (msg) =>
      `Diya gaya file path browser workspace mein available nahi hai (${msg}).`,
    fixHinglish: () =>
      'Built-in path use karein, jaise /data/iris.csv ya /data/student_performance.csv.',
  },
};

export function explainPythonError(error: PythonErrorInfo): FriendlyErrorExplanation {
  if (error.type === 'TimeoutError') {
    return {
      errorType: 'TimeoutError',
      line: null,
      titleEn: 'Execution timed out',
      summaryEn:
        'Your program kept running past the safety time limit (often caused by an infinite loop like while True without a break).',
      fixEn: 'Check your loop conditions and make sure variables update toward stopping, then click Run Code again.',
      titleHinglish: 'Code zyada der tak chal raha tha — safety ke liye roka gaya',
      summaryHinglish:
        'Program time limit se zyada chala (aksar while loop mein stop condition missing hoti hai).',
      fixHinglish: 'Loop ki condition check karein taaki woh sahi waqt par ruk sake.',
      rawMessage: error.message,
      traceback: error.traceback,
    };
  }

  if (error.type === 'Interrupted') {
    return {
      errorType: 'Interrupted',
      line: null,
      titleEn: 'Execution stopped',
      summaryEn: 'You stopped this run before it finished.',
      fixEn: 'Click Run Code whenever you are ready to run again.',
      titleHinglish: 'Execution beech mein roka gaya',
      summaryHinglish: 'Aapne run poora hone se pehle stop button dabaya.',
      fixHinglish: 'Dubara chalane ke liye Run Code dabayein.',
      rawMessage: error.message,
      traceback: error.traceback,
    };
  }

  const tpl = ERROR_TEMPLATES[error.type];
  if (tpl) {
    return {
      errorType: error.type,
      line: error.line,
      titleEn: tpl.titleEn,
      summaryEn: tpl.summaryEn(error.message),
      fixEn: tpl.fixEn(error.message),
      titleHinglish: tpl.titleHinglish,
      summaryHinglish: tpl.summaryHinglish(error.message),
      fixHinglish: tpl.fixHinglish(error.message),
      rawMessage: error.message,
      traceback: error.traceback,
    };
  }

  return {
    errorType: error.type,
    line: error.line,
    titleEn: `${error.type} occurred`,
    summaryEn: error.message || 'Python reported an error while running your code.',
    fixEn: 'Inspect the line number and expand the raw traceback below to trace the exact step that failed.',
    titleHinglish: `${error.type} aaya`,
    summaryHinglish: error.message || 'Code chalte waqt ek error aaya.',
    fixHinglish: 'Line number dekhein aur neeche raw traceback open karke exact problem check karein.',
    rawMessage: error.message,
    traceback: error.traceback,
  };
}
