export type QuestId = "floor" | "walls" | "roof" | "decorate" | "done";

export interface QuestDef {
  id: QuestId;
  title: string;
  hint: string;
}

export const QUESTS: QuestDef[] = [
  {
    id: "floor",
    title: "Quest 1: Build a floor",
    hint: "Place a 4 × 4 square of blocks on the ground.",
  },
  {
    id: "walls",
    title: "Quest 2: Put up walls",
    hint: "Stack blocks around the edges of your floor (3 blocks tall).",
  },
  {
    id: "roof",
    title: "Quest 3: Add a roof",
    hint: "Place a 4 × 4 square of blocks above the walls.",
  },
  {
    id: "decorate",
    title: "Quest 4: Decorate inside",
    hint: "Place a few blocks inside your house.",
  },
  {
    id: "done",
    title: "House complete!",
    hint: "Keep building anything you like.",
  },
];

export interface Floor {
  x: number;
  y: number;
  z: number;
  size: number;
}

export interface QuestState {
  current: QuestId;
  floor?: Floor;
}

export function defaultQuestState(): QuestState {
  return { current: "floor" };
}

export function questDef(id: QuestId): QuestDef {
  return QUESTS.find((q) => q.id === id) ?? QUESTS[0];
}

export interface QuestProgressResult {
  advancedTo?: QuestId;
  progress?: { current: number; target: number; label: string };
}

const FLOOR_SIZE = 4;
const WALL_TARGET = 12;
const DECOR_TARGET = 3;

function find4x4(byY: Map<number, Set<string>>, minY = -Infinity): Floor | null {
  const ys = Array.from(byY.keys())
    .filter((y) => y >= minY)
    .sort((a, b) => a - b);
  for (const y of ys) {
    const xz = byY.get(y)!;
    if (xz.size < FLOOR_SIZE * FLOOR_SIZE) continue;
    for (const k of xz) {
      const [xs, zs] = k.split(",");
      const x = Number(xs);
      const z = Number(zs);
      let ok = true;
      for (let dx = 0; dx < FLOOR_SIZE && ok; dx++) {
        for (let dz = 0; dz < FLOOR_SIZE && ok; dz++) {
          if (!xz.has(`${x + dx},${z + dz}`)) ok = false;
        }
      }
      if (ok) return { x, y, z, size: FLOOR_SIZE };
    }
  }
  return null;
}

function placedByY(placed: Set<string>): Map<number, Set<string>> {
  const byY = new Map<number, Set<string>>();
  for (const k of placed) {
    const [xs, ys, zs] = k.split(",");
    const y = Number(ys);
    let g = byY.get(y);
    if (!g) {
      g = new Set();
      byY.set(y, g);
    }
    g.add(`${xs},${zs}`);
  }
  return byY;
}

function countWalls(placed: Set<string>, floor: Floor): number {
  let count = 0;
  for (const k of placed) {
    const [xs, ys, zs] = k.split(",");
    const x = Number(xs);
    const y = Number(ys);
    const z = Number(zs);
    if (y <= floor.y || y > floor.y + 3) continue;
    if (x < floor.x || x >= floor.x + floor.size) continue;
    if (z < floor.z || z >= floor.z + floor.size) continue;
    const onPerim =
      x === floor.x ||
      x === floor.x + floor.size - 1 ||
      z === floor.z ||
      z === floor.z + floor.size - 1;
    if (onPerim) count++;
  }
  return count;
}

function countInterior(placed: Set<string>, floor: Floor): number {
  let count = 0;
  for (const k of placed) {
    const [xs, ys, zs] = k.split(",");
    const x = Number(xs);
    const y = Number(ys);
    const z = Number(zs);
    if (y <= floor.y || y > floor.y + 3) continue;
    const innerX = x > floor.x && x < floor.x + floor.size - 1;
    const innerZ = z > floor.z && z < floor.z + floor.size - 1;
    if (innerX && innerZ) count++;
  }
  return count;
}

export function checkProgress(
  state: QuestState,
  placed: Set<string>,
): QuestProgressResult {
  const result: QuestProgressResult = {};
  if (state.current === "floor") {
    const f = find4x4(placedByY(placed));
    if (f) {
      state.floor = f;
      state.current = "walls";
      result.advancedTo = "walls";
    }
  } else if (state.current === "walls" && state.floor) {
    const c = countWalls(placed, state.floor);
    result.progress = {
      current: Math.min(c, WALL_TARGET),
      target: WALL_TARGET,
      label: "Walls",
    };
    if (c >= WALL_TARGET) {
      state.current = "roof";
      result.advancedTo = "roof";
    }
  } else if (state.current === "roof" && state.floor) {
    const f = find4x4(placedByY(placed), state.floor.y + 2);
    if (f) {
      state.current = "decorate";
      result.advancedTo = "decorate";
    }
  } else if (state.current === "decorate" && state.floor) {
    const c = countInterior(placed, state.floor);
    result.progress = {
      current: Math.min(c, DECOR_TARGET),
      target: DECOR_TARGET,
      label: "Inside",
    };
    if (c >= DECOR_TARGET) {
      state.current = "done";
      result.advancedTo = "done";
    }
  }
  return result;
}
