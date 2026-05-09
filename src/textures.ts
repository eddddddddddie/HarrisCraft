import * as THREE from "three";
import { Block } from "./config";

const TILE = 16;
const ATLAS_W = TILE;
const ATLAS_H = TILE * 3;

let seed = 0;
function setSeed(s: number): void {
  seed = s >>> 0;
}
function rand(): number {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
}

type RGB = [number, number, number];

function clampByte(x: number): number {
  return Math.max(0, Math.min(255, Math.round(x)));
}

function noisy(base: RGB, variance: number): string {
  const v = (rand() - 0.5) * variance;
  return `rgb(${clampByte(base[0] + v)}, ${clampByte(base[1] + v)}, ${clampByte(base[2] + v)})`;
}

function fillRow(
  ctx: CanvasRenderingContext2D,
  yOffset: number,
  fn: (x: number, y: number) => string,
): void {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      ctx.fillStyle = fn(x, y);
      ctx.fillRect(x, yOffset + y, 1, 1);
    }
  }
}

function genGrass(ctx: CanvasRenderingContext2D): void {
  // top: green tufts
  fillRow(ctx, 0, () => noisy([90, 175, 80], 30));
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(rand() * TILE);
    const y = Math.floor(rand() * TILE);
    ctx.fillStyle = `rgb(60, 130, 50)`;
    ctx.fillRect(x, y, 1, 1);
  }
  // side: brown with green strip + jagged edge
  fillRow(ctx, TILE, (_x, y) => {
    if (y < 3) return noisy([90, 175, 80], 25);
    if (y === 3) {
      return rand() < 0.4
        ? noisy([90, 175, 80], 25)
        : noisy([135, 95, 55], 20);
    }
    return noisy([135, 95, 55], 22);
  });
  // bottom: brown
  fillRow(ctx, TILE * 2, () => noisy([135, 95, 55], 22));
}

function genDirt(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, () => noisy([135, 95, 55], 26));
  }
  // pebbles
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rand() * TILE);
      const y = row * TILE + Math.floor(rand() * TILE);
      ctx.fillStyle = `rgb(95, 65, 35)`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function genStone(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, () => noisy([155, 155, 155], 35));
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(rand() * TILE);
      const y = row * TILE + Math.floor(rand() * TILE);
      ctx.fillStyle = `rgb(95, 95, 95)`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawWoodRings(
  ctx: CanvasRenderingContext2D,
  yOffset: number,
): void {
  const c = (TILE - 1) / 2;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const dist = Math.max(Math.abs(x - c), Math.abs(y - c));
      const ring = Math.floor(dist) % 3;
      const base: RGB = ring === 0 ? [120, 75, 35] : [150, 100, 55];
      ctx.fillStyle = noisy(base, 15);
      ctx.fillRect(x, yOffset + y, 1, 1);
    }
  }
}

function genWood(ctx: CanvasRenderingContext2D): void {
  drawWoodRings(ctx, 0);
  fillRow(ctx, TILE, (x) => {
    const stripe = Math.floor(x / 2) % 2;
    return stripe === 0 ? noisy([95, 60, 30], 20) : noisy([130, 85, 45], 20);
  });
  drawWoodRings(ctx, TILE * 2);
}

function genSand(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, () => noisy([225, 200, 130], 22));
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rand() * TILE);
      const y = row * TILE + Math.floor(rand() * TILE);
      ctx.fillStyle = `rgb(195, 165, 100)`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function genCobblestone(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, () => noisy([130, 130, 130], 32));
    // Dark seams - irregular cobble outlines
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(rand() * TILE);
      const y = row * TILE + Math.floor(rand() * TILE);
      ctx.fillStyle = `rgb(80, 80, 80)`;
      ctx.fillRect(x, y, 1, 1);
    }
    // A few brighter highlights
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(rand() * TILE);
      const y = row * TILE + Math.floor(rand() * TILE);
      ctx.fillStyle = `rgb(180, 180, 180)`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function genPlank(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, (_x, y) => {
      if (y % 4 === 0) return `rgb(100, 65, 30)`; // mortar between planks
      const stripe = Math.floor(y / 4) % 2;
      return stripe === 0
        ? noisy([180, 130, 70], 16)
        : noisy([155, 110, 60], 16);
    });
  }
}

function genBrick(ctx: CanvasRenderingContext2D): void {
  // brick = 8w × 4h, offset every other row
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, (x, y) => {
      const brickRow = Math.floor(y / 4);
      const xOffset = brickRow % 2 === 0 ? 0 : 4;
      const xAdj = (x + xOffset) % 8;
      if (y % 4 === 0 || xAdj === 0) return `rgb(75, 60, 50)`; // mortar
      return noisy([175, 75, 60], 18);
    });
  }
}

function genLava(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, () => {
      const v = rand();
      if (v < 0.15) return noisy([255, 200, 70], 20); // hot spot
      if (v < 0.35) return noisy([200, 60, 20], 25); // dark cracks
      return noisy([255, 130, 30], 22); // base orange
    });
  }
}

function genLeaves(ctx: CanvasRenderingContext2D): void {
  for (let row = 0; row < 3; row++) {
    fillRow(ctx, row * TILE, () => {
      const v = rand();
      if (v < 0.3) return `rgb(45, 100, 35)`;
      if (v < 0.7) return `rgb(70, 140, 55)`;
      return `rgb(95, 165, 70)`;
    });
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rand() * TILE);
      const y = row * TILE + Math.floor(rand() * TILE);
      ctx.fillStyle = `rgb(30, 75, 25)`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const GENERATORS: Record<number, (ctx: CanvasRenderingContext2D) => void> = {
  [Block.Grass]: genGrass,
  [Block.Dirt]: genDirt,
  [Block.Stone]: genStone,
  [Block.Wood]: genWood,
  [Block.Leaves]: genLeaves,
  [Block.Sand]: genSand,
  [Block.Cobblestone]: genCobblestone,
  [Block.Plank]: genPlank,
  [Block.Brick]: genBrick,
  [Block.Lava]: genLava,
};

export function makeBlockTexture(block: Block): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext("2d")!;
  setSeed(block * 1337 + 7);
  const gen = GENERATORS[block];
  if (gen) gen(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
