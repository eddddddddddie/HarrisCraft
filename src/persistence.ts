import { World } from "./world";
import { Inventory } from "./inventory";
import { SELECTABLE_BLOCKS } from "./config";
import { mathState, MathStatePayload } from "./math/stats";
import { QuestState } from "./quests";

const KEY = "harriscraft_save_v1";

interface SaveData {
  version: 1;
  world: string;
  inventory: Record<number, number>;
  selectedIndex: number;
  placed: number;
  math?: MathStatePayload;
  placedPositions?: string[];
  quest?: QuestState;
}

export interface SaveSnapshot {
  worldBytes: Uint8Array;
  inventory: Record<number, number>;
  selectedIndex: number;
  placed: number;
  math?: MathStatePayload;
  placedPositions?: string[];
  quest?: QuestState;
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function load(): SaveSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1) return null;
    return {
      worldBytes: base64ToBytes(data.world),
      inventory: data.inventory ?? {},
      selectedIndex: data.selectedIndex ?? 0,
      placed: data.placed ?? 0,
      math: data.math,
      placedPositions: data.placedPositions,
      quest: data.quest,
    };
  } catch {
    return null;
  }
}

export interface SaveExtras {
  placedPositions?: Iterable<string>;
  quest?: QuestState;
}

export function save(
  world: World,
  inventory: Inventory,
  placed: number,
  extras: SaveExtras = {},
): void {
  const inv: Record<number, number> = {};
  for (const b of SELECTABLE_BLOCKS) inv[b] = inventory.get(b);
  const data: SaveData = {
    version: 1,
    world: bytesToBase64(world.data),
    inventory: inv,
    selectedIndex: inventory.selectedIndex,
    placed,
    math: mathState.serialize(),
    placedPositions: extras.placedPositions
      ? Array.from(extras.placedPositions)
      : undefined,
    quest: extras.quest,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    console.warn("[harriscraft] save failed:", e);
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // localStorage may be disabled; nothing to do
  }
}

export function makeDebouncedSave(
  delayMs = 500,
): (
  world: World,
  inventory: Inventory,
  placed: number,
  extras?: SaveExtras,
) => void {
  let t: number | null = null;
  let pending: {
    world: World;
    inventory: Inventory;
    placed: number;
    extras: SaveExtras;
  } | null = null;
  return (world, inventory, placed, extras = {}) => {
    pending = { world, inventory, placed, extras };
    if (t !== null) return;
    t = window.setTimeout(() => {
      t = null;
      if (pending) {
        save(pending.world, pending.inventory, pending.placed, pending.extras);
      }
      pending = null;
    }, delayMs);
  };
}
