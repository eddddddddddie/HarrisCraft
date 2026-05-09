import { Inventory } from "../inventory";
import { SELECTABLE_BLOCKS, BLOCK_NAMES, BLOCK_COLORS } from "../config";

export class Hud {
  private invEl = document.getElementById("inventory")!;
  private slots: HTMLDivElement[] = [];

  constructor(public inventory: Inventory) {
    for (let i = 0; i < SELECTABLE_BLOCKS.length; i++) {
      const b = SELECTABLE_BLOCKS[i];
      const slot = document.createElement("div");
      slot.className = "slot";

      const key = document.createElement("div");
      key.className = "key";
      key.textContent = i === 9 ? "0" : String(i + 1);

      const swatch = document.createElement("div");
      swatch.className = "swatch";
      swatch.style.background =
        "#" + BLOCK_COLORS[b].toString(16).padStart(6, "0");

      const label = document.createElement("div");
      label.className = "label";
      label.textContent = BLOCK_NAMES[b];

      const count = document.createElement("div");
      count.className = "count";
      count.textContent = "0";

      slot.appendChild(key);
      slot.appendChild(swatch);
      slot.appendChild(label);
      slot.appendChild(count);
      this.invEl.appendChild(slot);
      this.slots.push(slot);
    }
    this.update();
  }

  update(_placed: number = 0): void {
    for (let i = 0; i < SELECTABLE_BLOCKS.length; i++) {
      const slot = this.slots[i];
      slot.classList.toggle("selected", i === this.inventory.selectedIndex);
      const countEl = slot.querySelector(".count") as HTMLElement;
      countEl.textContent = "∞";
    }
  }
}
