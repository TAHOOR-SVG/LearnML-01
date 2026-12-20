import type { DataRow } from '../types/studio';
import { toNumberSafe } from './profiler';

/**
 * Safe recursive-descent arithmetic expression parser for Feature Engineering.
 * Supports: +, -, *, /, parentheses, unary minus, numeric literals, and column identifiers.
 * Zero eval() or new Function() execution!
 */

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'id'; name: string }
  | { kind: 'op'; op: '+' | '-' | '*' | '/' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ kind: 'op', op: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let start = i;
      while (i < expr.length && /[0-9.]/.test(expr[i])) i++;
      const num = Number(expr.slice(start, i));
      if (!Number.isFinite(num)) {
        throw new Error(`Invalid number literal: "${expr.slice(start, i)}"`);
      }
      tokens.push({ kind: 'num', value: num });
      continue;
    }
    if (ch === '[') {
      const close = expr.indexOf(']', i + 1);
      if (close === -1) throw new Error('Unclosed "[" in column reference.');
      const colName = expr.slice(i + 1, close).trim();
      if (!colName) throw new Error('Empty column reference "[]".');
      tokens.push({ kind: 'id', name: colName });
      i = close + 1;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < expr.length && /[A-Za-z0-9_.]/.test(expr[i])) i++;
      tokens.push({ kind: 'id', name: expr.slice(start, i) });
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression.`);
  }
  return tokens;
}

export function compileSafeExpression(
  expression: string,
  allowedColumns: string[],
): (row: DataRow) => number | null {
  const allowedSet = new Set(allowedColumns);
  const tokens = tokenize(expression);
  if (tokens.length === 0) throw new Error('Expression cannot be empty.');
  for (const t of tokens) {
    if (t.kind === 'id' && !allowedSet.has(t.name)) {
      throw new Error(`Unknown column "${t.name}". Wrap names with spaces in [brackets].`);
    }
  }

  let pos = 0;

  type Node =
    | { k: 'num'; v: number }
    | { k: 'id'; name: string }
    | { k: 'neg'; arg: Node }
    | { k: 'bin'; op: '+' | '-' | '*' | '/'; left: Node; right: Node };

  function parseExpr(): Node {
    let node = parseTerm();
    while (pos < tokens.length) {
      const t = tokens[pos];
      if (t.kind === 'op' && (t.op === '+' || t.op === '-')) {
        pos++;
        const right = parseTerm();
        node = { k: 'bin', op: t.op, left: node, right };
      } else break;
    }
    return node;
  }

  function parseTerm(): Node {
    let node = parseUnary();
    while (pos < tokens.length) {
      const t = tokens[pos];
      if (t.kind === 'op' && (t.op === '*' || t.op === '/')) {
        pos++;
        const right = parseUnary();
        node = { k: 'bin', op: t.op, left: node, right };
      } else break;
    }
    return node;
  }

  function parseUnary(): Node {
    const t = tokens[pos];
    if (t && t.kind === 'op' && t.op === '-') {
      pos++;
      return { k: 'neg', arg: parseUnary() };
    }
    if (t && t.kind === 'op' && t.op === '+') {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): Node {
    const t = tokens[pos];
    if (!t) throw new Error('Unexpected end of expression.');
    if (t.kind === 'num') {
      pos++;
      return { k: 'num', v: t.value };
    }
    if (t.kind === 'id') {
      pos++;
      return { k: 'id', name: t.name };
    }
    if (t.kind === 'lparen') {
      pos++;
      const inner = parseExpr();
      const next = tokens[pos];
      if (!next || next.kind !== 'rparen') throw new Error('Missing closing ")".');
      pos++;
      return inner;
    }
    throw new Error('Unexpected token in expression.');
  }

  const ast = parseExpr();
  if (pos < tokens.length) throw new Error('Unexpected trailing tokens in expression.');

  function evalNode(node: Node, row: DataRow): number | null {
    if (node.k === 'num') return node.v;
    if (node.k === 'id') return toNumberSafe(row[node.name]);
    if (node.k === 'neg') {
      const v = evalNode(node.arg, row);
      return v === null ? null : -v;
    }
    const a = evalNode(node.left, row);
    const b = evalNode(node.right, row);
    if (a === null || b === null) return null;
    if (node.op === '+') return a + b;
    if (node.op === '-') return a - b;
    if (node.op === '*') return a * b;
    if (Math.abs(b) < 1e-12) return null; // safe division guard
    const res = a / b;
    return Number.isFinite(res) ? res : null;
  }

  return (row: DataRow) => evalNode(ast, row);
}
