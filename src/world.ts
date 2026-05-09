import { WORLD, Block } from "./config";

const TERRAIN_SEED = 0xc0ffee;
const SEA_LEVEL = 4;
const TREE_PROB = 0.008;

function hash01(x: number, z: number, seed: number): number {
  let h = (x * 374761393 + z * 668265263 + seed * 982451653) >>> 0;
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 0x100000000;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const v00 = hash01(xi, zi, seed);
  const v10 = hash01(xi + 1, zi, seed);
  const v01 = hash01(xi, zi + 1, seed);
  const v11 = hash01(xi + 1, zi + 1, seed);
  const u = smoothstep(xf);
  const v = smoothstep(zf);
  const a = v00 + (v10 - v00) * u;
  const b = v01 + (v11 - v01) * u;
  return a + (b - a) * v;
}

export class World {
  data: Uint8Array;

  constructor() {
    this.data = new Uint8Array(WORLD.W * WORLD.H * WORLD.D);
    this.generate();
  }

  idx(x: number, y: number, z: number): number {
    return (y * WORLD.D + z) * WORLD.W + x;
  }

  inBounds(x: number, y: number, z: number): boolean {
    return (
      x >= 0 && x < WORLD.W && y >= 0 && y < WORLD.H && z >= 0 && z < WORLD.D
    );
  }

  get(x: number, y: number, z: number): Block {
    if (!this.inBounds(x, y, z)) return Block.Air;
    return this.data[this.idx(x, y, z)] as Block;
  }

  set(x: number, y: number, z: number, b: Block): void {
    if (!this.inBounds(x, y, z)) return;
    this.data[this.idx(x, y, z)] = b;
  }

  loadBytes(bytes: Uint8Array): boolean {
    if (bytes.length !== this.data.length) return false;
    this.data.set(bytes);
    return true;
  }

  findSpawnY(x: number, z: number): number {
    for (let y = WORLD.H - 1; y >= 0; y--) {
      if (this.get(x, y, z) !== Block.Air) return y + 1;
    }
    return SEA_LEVEL + 1;
  }

  private generate(): void {
    const TOP = SEA_LEVEL + 1;
    const heights = new Int16Array(WORLD.W * WORLD.D);
    heights.fill(TOP);
    for (let x = 0; x < WORLD.W; x++) {
      for (let z = 0; z < WORLD.D; z++) {
        for (let y = 0; y <= TOP; y++) {
          let block: Block;
          if (y === TOP) block = Block.Grass;
          else if (y >= TOP - 2) block = Block.Dirt;
          else block = Block.Stone;
          this.set(x, y, z, block);
        }
      }
    }
    this.scatterTrees(heights);
    this.seedSandBeaches(heights);
    this.seedLavaPools(heights);
    this.seedUndergroundLava();
    this.seedCobblestoneBoulders(heights);
    this.seedSmallRuins(heights);
  }

  private scatterTrees(heights: Int16Array): void {
    const probSeed = TERRAIN_SEED + 100;
    for (let x = 2; x < WORLD.W - 2; x++) {
      for (let z = 2; z < WORLD.D - 2; z++) {
        const top = heights[x * WORLD.D + z];
        if (top < SEA_LEVEL + 1) continue;
        if (top > WORLD.H - 8) continue;
        if (this.get(x, top, z) !== Block.Grass) continue;
        if (hash01(x, z, probSeed) > TREE_PROB) continue;
        // Avoid clustering: skip if neighbor cells already have trees
        let neighborTree = false;
        for (let dx = -2; dx <= 2 && !neighborTree; dx++) {
          for (let dz = -2; dz <= 2 && !neighborTree; dz++) {
            if (dx === 0 && dz === 0) continue;
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nx >= WORLD.W || nz < 0 || nz >= WORLD.D) continue;
            const ny = heights[nx * WORLD.D + nz] + 1;
            if (this.get(nx, ny, nz) === Block.Wood) neighborTree = true;
          }
        }
        if (neighborTree) continue;
        this.placeTree(x, top + 1, z);
      }
    }
  }

  private placeTree(tx: number, ty: number, tz: number): void {
    if (ty + 5 >= WORLD.H) return;
    for (let dy = 0; dy < 4; dy++) this.set(tx, ty + dy, tz, Block.Wood);
    for (let yo = 2; yo <= 5; yo++) {
      const r = yo <= 3 ? 2 : 1;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && r === 2) continue;
          if (dx === 0 && dz === 0 && yo < 4) continue;
          const y = ty + yo;
          if (!this.inBounds(tx + dx, y, tz + dz)) continue;
          if (this.get(tx + dx, y, tz + dz) !== Block.Air) continue;
          this.set(tx + dx, y, tz + dz, Block.Leaves);
        }
      }
    }
  }

  private seedSandBeaches(heights: Int16Array): void {
    // Patches of sand replace grass at low elevations; use 2D noise so sand forms blobs.
    for (let x = 0; x < WORLD.W; x++) {
      for (let z = 0; z < WORLD.D; z++) {
        const top = heights[x * WORLD.D + z];
        if (top > SEA_LEVEL + 1) continue;
        if (this.get(x, top, z) !== Block.Grass) continue;
        const n = valueNoise(x * 0.18, z * 0.18, TERRAIN_SEED + 200);
        if (n > 0.55) {
          this.set(x, top, z, Block.Sand);
          // sand a layer down too in some patches (keeps "beach" feel)
          if (
            this.get(x, top - 1, z) === Block.Dirt &&
            hash01(x, z, TERRAIN_SEED + 201) < 0.5
          ) {
            this.set(x, top - 1, z, Block.Sand);
          }
        }
      }
    }
  }

  private seedLavaPools(heights: Int16Array): void {
    const seed = TERRAIN_SEED + 400;
    let placed = 0;
    for (let attempt = 0; attempt < 300 && placed < 8; attempt++) {
      const x = Math.floor(hash01(attempt, 0, seed) * (WORLD.W - 6)) + 3;
      const z = Math.floor(hash01(attempt, 1, seed) * (WORLD.D - 6)) + 3;
      const top = heights[x * WORLD.D + z];
      if (top > SEA_LEVEL + 2) continue;
      // 3x3 pool replacing surface
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (!this.inBounds(x + dx, top, z + dz)) continue;
          const cur = this.get(x + dx, top, z + dz);
          if (cur === Block.Grass || cur === Block.Sand) {
            this.set(x + dx, top, z + dz, Block.Lava);
          }
        }
      }
      placed++;
    }
  }

  private seedUndergroundLava(): void {
    const seed = TERRAIN_SEED + 600;
    const TARGET = 18;
    let placed = 0;
    for (let attempt = 0; attempt < 600 && placed < TARGET; attempt++) {
      const x = Math.floor(hash01(attempt, 30, seed) * (WORLD.W - 4)) + 2;
      const z = Math.floor(hash01(attempt, 31, seed) * (WORLD.D - 4)) + 2;
      const y = 1 + Math.floor(hash01(attempt, 32, seed) * 3); // 1..3
      if (this.get(x, y, z) !== Block.Stone) continue;
      this.set(x, y, z, Block.Lava);
      const neighbors: [number, number, number][] = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ];
      for (const [dx, dy, dz] of neighbors) {
        if (hash01(x + dx, z + dz, seed + dy + 700) < 0.55) {
          if (this.get(x + dx, y + dy, z + dz) === Block.Stone) {
            this.set(x + dx, y + dy, z + dz, Block.Lava);
          }
        }
      }
      placed++;
    }
  }

  private seedCobblestoneBoulders(heights: Int16Array): void {
    const seed = TERRAIN_SEED + 300;
    for (let x = 1; x < WORLD.W - 1; x++) {
      for (let z = 1; z < WORLD.D - 1; z++) {
        const top = heights[x * WORLD.D + z];
        if (top + 2 >= WORLD.H) continue;
        if (this.get(x, top, z) !== Block.Grass) continue;
        if (this.get(x, top + 1, z) !== Block.Air) continue;
        const r = hash01(x, z, seed);
        if (r < 0.005) {
          // single boulder
          this.set(x, top + 1, z, Block.Cobblestone);
        } else if (r < 0.008) {
          // small cluster: plus shape on top, one block tall in middle
          this.set(x, top + 1, z, Block.Cobblestone);
          this.set(x, top + 2, z, Block.Cobblestone);
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as [number, number][]) {
            if (!this.inBounds(x + dx, top + 1, z + dz)) continue;
            if (this.get(x + dx, top, z + dz) !== Block.Grass) continue;
            this.set(x + dx, top + 1, z + dz, Block.Cobblestone);
          }
        }
      }
    }
  }

  private seedSmallRuins(heights: Int16Array): void {
    const seed = TERRAIN_SEED + 500;
    // 1 plank platform (3x3 floor)
    for (let attempt = 0; attempt < 80; attempt++) {
      const x = Math.floor(hash01(attempt, 10, seed) * (WORLD.W - 6)) + 3;
      const z = Math.floor(hash01(attempt, 11, seed) * (WORLD.D - 6)) + 3;
      let flat = true;
      const y0 = heights[x * WORLD.D + z];
      for (let dx = 0; dx < 3 && flat; dx++) {
        for (let dz = 0; dz < 3 && flat; dz++) {
          if (heights[(x + dx) * WORLD.D + (z + dz)] !== y0) flat = false;
          if (this.get(x + dx, y0, z + dz) !== Block.Grass) flat = false;
        }
      }
      if (!flat) continue;
      if (y0 + 1 >= WORLD.H) continue;
      for (let dx = 0; dx < 3; dx++) {
        for (let dz = 0; dz < 3; dz++) {
          this.set(x + dx, y0 + 1, z + dz, Block.Plank);
        }
      }
      break;
    }
    // 1 brick wall fragment (2-wide, 3-tall)
    for (let attempt = 0; attempt < 80; attempt++) {
      const x = Math.floor(hash01(attempt, 20, seed) * (WORLD.W - 4)) + 2;
      const z = Math.floor(hash01(attempt, 21, seed) * (WORLD.D - 4)) + 2;
      const top = heights[x * WORLD.D + z];
      if (top + 4 >= WORLD.H) continue;
      if (this.get(x, top, z) !== Block.Grass) continue;
      if (this.get(x + 1, top, z) !== Block.Grass) continue;
      for (let dy = 0; dy < 3; dy++) {
        this.set(x, top + 1 + dy, z, Block.Brick);
        this.set(x + 1, top + 1 + dy, z, Block.Brick);
      }
      break;
    }
  }
}
