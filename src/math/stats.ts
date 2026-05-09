export type Op = "add" | "sub" | "mul";
export type Mode = "mixed" | "plus_minus" | "times_tables";

export const MODE_OPS: Record<Mode, Op[]> = {
  mixed: ["add", "sub", "mul"],
  plus_minus: ["add", "sub"],
  times_tables: ["mul"],
};

export const MODE_LABELS: Record<Mode, string> = {
  mixed: "Mixed",
  plus_minus: "+ and −",
  times_tables: "Times tables",
};

interface PerFact {
  correct: number;
  wrong: number;
}

export interface MathStats {
  totalCorrect: number;
  totalWrong: number;
  currentStreak: number;
  bestStreak: number;
  perOp: Record<Op, PerFact>;
  perFact: Record<string, PerFact>;
}

export interface MathStatePayload {
  stats: MathStats;
  mode: Mode;
}

function emptyStats(): MathStats {
  return {
    totalCorrect: 0,
    totalWrong: 0,
    currentStreak: 0,
    bestStreak: 0,
    perOp: {
      add: { correct: 0, wrong: 0 },
      sub: { correct: 0, wrong: 0 },
      mul: { correct: 0, wrong: 0 },
    },
    perFact: {},
  };
}

export function factKey(op: Op, a: number, b: number): string {
  return `${op}|${a}|${b}`;
}

export function parseFactKey(key: string): { op: Op; a: number; b: number } {
  const [op, aStr, bStr] = key.split("|");
  return { op: op as Op, a: parseInt(aStr, 10), b: parseInt(bStr, 10) };
}

class MathStateImpl {
  stats: MathStats = emptyStats();
  mode: Mode = "mixed";
  private listeners: (() => void)[] = [];

  setMode(mode: Mode): void {
    this.mode = mode;
    this.notify();
  }

  recordCorrect(op: Op, key: string): void {
    this.stats.totalCorrect++;
    this.stats.perOp[op].correct++;
    this.ensure(key).correct++;
    this.stats.currentStreak++;
    if (this.stats.currentStreak > this.stats.bestStreak) {
      this.stats.bestStreak = this.stats.currentStreak;
    }
    this.notify();
  }

  recordWrong(op: Op, key: string): void {
    this.stats.totalWrong++;
    this.stats.perOp[op].wrong++;
    this.ensure(key).wrong++;
    this.stats.currentStreak = 0;
    this.notify();
  }

  weakFactKeys(ops: Op[]): string[] {
    const out: { key: string; score: number }[] = [];
    for (const [key, f] of Object.entries(this.stats.perFact)) {
      const op = key.split("|")[0] as Op;
      if (!ops.includes(op)) continue;
      const total = f.correct + f.wrong;
      if (total < 1) continue;
      const acc = f.correct / total;
      if (acc >= 0.8) continue;
      out.push({ key, score: 1 - acc + Math.min(f.wrong, 5) * 0.05 });
    }
    out.sort((a, b) => b.score - a.score);
    const top = out.slice(0, Math.max(1, Math.ceil(out.length * 0.5)));
    return top.map((c) => c.key);
  }

  summaryText(): string {
    const { totalCorrect, totalWrong, bestStreak } = this.stats;
    if (totalCorrect === 0 && totalWrong === 0) {
      return "No math problems answered yet.";
    }
    return `Solved: ${totalCorrect} ✓ • ${totalWrong} ✗ • Best streak: ${bestStreak}`;
  }

  serialize(): MathStatePayload {
    return { stats: this.stats, mode: this.mode };
  }

  hydrate(payload: MathStatePayload | null | undefined): void {
    if (!payload) return;
    if (payload.stats) {
      const merged = emptyStats();
      Object.assign(merged, payload.stats);
      merged.perOp = { ...emptyStats().perOp, ...(payload.stats.perOp ?? {}) };
      merged.perFact = payload.stats.perFact ?? {};
      this.stats = merged;
    }
    if (payload.mode && payload.mode in MODE_OPS) {
      this.mode = payload.mode;
    }
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private ensure(key: string): PerFact {
    if (!this.stats.perFact[key]) {
      this.stats.perFact[key] = { correct: 0, wrong: 0 };
    }
    return this.stats.perFact[key];
  }
}

export const mathState = new MathStateImpl();
