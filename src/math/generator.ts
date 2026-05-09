import { PROBLEM_RANGES } from "../config";
import {
  Op,
  factKey,
  parseFactKey,
  mathState,
  MODE_OPS,
} from "./stats";

const DRILL_PROBABILITY = 0.4;

export interface Problem {
  op: Op;
  a: number;
  b: number;
  prompt: string;
  answer: number;
  factKey: string;
  choices: number[];
}

function rand(n: number): number {
  return Math.floor(Math.random() * n);
}

function makeProblem(op: Op, a: number, b: number): Problem {
  let prompt: string;
  let answer: number;
  if (op === "add") {
    prompt = `${a} + ${b}`;
    answer = a + b;
  } else if (op === "sub") {
    prompt = `${a} − ${b}`;
    answer = a - b;
  } else {
    prompt = `${a} × ${b}`;
    answer = a * b;
  }
  return {
    op,
    a,
    b,
    prompt,
    answer,
    factKey: factKey(op, a, b),
    choices: makeChoices(answer),
  };
}

function makeChoices(answer: number): number[] {
  const choices = new Set<number>([answer]);
  const offsets = [-2, -1, 1, 2, -3, 3, 4, -4, 5, -5];
  for (const d of offsets) {
    if (choices.size >= 4) break;
    const c = answer + d;
    if (c >= 0) choices.add(c);
  }
  let pad = 1;
  while (choices.size < 4) {
    choices.add(answer + 10 + pad);
    pad++;
  }
  const arr = Array.from(choices);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateForOp(op: Op): Problem {
  if (op === "add") {
    const sum = rand(PROBLEM_RANGES.addMax + 1);
    const a = rand(sum + 1);
    return makeProblem("add", a, sum - a);
  }
  if (op === "sub") {
    const a = rand(PROBLEM_RANGES.subMax + 1);
    const b = rand(a + 1);
    return makeProblem("sub", a, b);
  }
  return makeProblem(
    "mul",
    rand(PROBLEM_RANGES.multA + 1),
    rand(PROBLEM_RANGES.multB + 1),
  );
}

export function generate(): Problem {
  const ops = MODE_OPS[mathState.mode];
  if (Math.random() < DRILL_PROBABILITY) {
    const weak = mathState.weakFactKeys(ops);
    if (weak.length > 0) {
      const key = weak[rand(weak.length)];
      const { op, a, b } = parseFactKey(key);
      return makeProblem(op, a, b);
    }
  }
  const op = ops[rand(ops.length)];
  return generateForOp(op);
}
