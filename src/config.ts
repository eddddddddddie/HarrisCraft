export const WORLD = {
  W: 80,
  H: 28,
  D: 80,
};

export enum Block {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Wood = 4,
  Leaves = 5,
  Sand = 6,
  Cobblestone = 7,
  Plank = 8,
  Brick = 9,
  Lava = 10,
}

export const SELECTABLE_BLOCKS: Block[] = [
  Block.Grass,
  Block.Dirt,
  Block.Stone,
  Block.Wood,
  Block.Leaves,
  Block.Sand,
  Block.Cobblestone,
  Block.Plank,
  Block.Brick,
  Block.Lava,
];

export const BLOCK_NAMES: Record<number, string> = {
  [Block.Grass]: "Grass",
  [Block.Dirt]: "Dirt",
  [Block.Stone]: "Stone",
  [Block.Wood]: "Wood",
  [Block.Leaves]: "Leaves",
  [Block.Sand]: "Sand",
  [Block.Cobblestone]: "Cobble",
  [Block.Plank]: "Plank",
  [Block.Brick]: "Brick",
  [Block.Lava]: "Lava",
};

export const BLOCK_COLORS: Record<number, number> = {
  [Block.Grass]: 0x4caf50,
  [Block.Dirt]: 0x8b5a2b,
  [Block.Stone]: 0x9e9e9e,
  [Block.Wood]: 0x6b3f1e,
  [Block.Leaves]: 0x2e7d32,
  [Block.Sand]: 0xe1c882,
  [Block.Cobblestone]: 0x808080,
  [Block.Plank]: 0xb48246,
  [Block.Brick]: 0xaf483c,
  [Block.Lava]: 0xff7818,
};

export const PROBLEM_RANGES = {
  addMax: 20,
  subMax: 20,
  multA: 5,
  multB: 10,
};

export const GOAL_PLACED = 20;
