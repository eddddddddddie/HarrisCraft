import { Block, SELECTABLE_BLOCKS } from "./config";

export class Inventory {
  counts = new Map<Block, number>();
  selectedIndex = 0;

  constructor() {
    for (const b of SELECTABLE_BLOCKS) this.counts.set(b, 0);
  }

  add(b: Block, n = 1): void {
    if (!this.counts.has(b)) return;
    this.counts.set(b, (this.counts.get(b) ?? 0) + n);
  }

  remove(b: Block, n = 1): boolean {
    const cur = this.counts.get(b) ?? 0;
    if (cur < n) return false;
    this.counts.set(b, cur - n);
    return true;
  }

  get(b: Block): number {
    return this.counts.get(b) ?? 0;
  }

  selected(): Block {
    return SELECTABLE_BLOCKS[this.selectedIndex];
  }

  select(idx: number): void {
    if (idx >= 0 && idx < SELECTABLE_BLOCKS.length) this.selectedIndex = idx;
  }

  hydrate(counts: Record<number, number>, selectedIndex: number): void {
    for (const b of SELECTABLE_BLOCKS) {
      const v = counts[b];
      if (typeof v === "number" && v >= 0) this.counts.set(b, v);
    }
    if (
      typeof selectedIndex === "number" &&
      selectedIndex >= 0 &&
      selectedIndex < SELECTABLE_BLOCKS.length
    ) {
      this.selectedIndex = selectedIndex;
    }
  }
}
