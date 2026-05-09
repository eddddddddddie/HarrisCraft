import * as THREE from "three";
import { World } from "./world";
import { WORLD, Block, SELECTABLE_BLOCKS } from "./config";
import { makeBlockTexture } from "./textures";

type FaceKind = "top" | "side" | "bottom";

interface Face {
  n: [number, number, number];
  v: [number, number, number][];
  kind: FaceKind;
}

const FACES: Face[] = [
  { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], kind: "side" },
  { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], kind: "side" },
  { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], kind: "top" },
  { n: [0, -1, 0], v: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], kind: "bottom" },
  { n: [0, 0, 1], v: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], kind: "side" },
  { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], kind: "side" },
];

// Atlas layout (canvas top→bottom): top tile, side tile, bottom tile.
// Three.js UV.v=0 is the bottom of the image, so:
//   bottom tile → v ∈ [0, 1/3]
//   side tile   → v ∈ [1/3, 2/3]
//   top tile    → v ∈ [2/3, 1]
// For each face's 4 vertices the per-vertex UV walks (u,v) = (0,0),(0,1),(1,1),(1,0).
const T = 1 / 3;
const UV_BY_KIND: Record<FaceKind, [number, number][]> = {
  top: [
    [0, 2 * T],
    [0, 1],
    [1, 1],
    [1, 2 * T],
  ],
  side: [
    [0, T],
    [0, 2 * T],
    [1, 2 * T],
    [1, T],
  ],
  bottom: [
    [0, 0],
    [0, T],
    [1, T],
    [1, 0],
  ],
};

export class Mesher {
  meshes = new Map<Block, THREE.Mesh>();
  group = new THREE.Group();

  constructor(public world: World) {
    for (const b of SELECTABLE_BLOCKS) {
      const map = makeBlockTexture(b);
      const mat = new THREE.MeshLambertMaterial({ map });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      this.meshes.set(b, mesh);
      this.group.add(mesh);
    }
    this.rebuildAll();
  }

  rebuildAll(): void {
    for (const b of SELECTABLE_BLOCKS) this.rebuild(b);
  }

  rebuild(blockType: Block): void {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let i = 0;
    const w = this.world;
    for (let y = 0; y < WORLD.H; y++) {
      for (let z = 0; z < WORLD.D; z++) {
        for (let x = 0; x < WORLD.W; x++) {
          if (w.get(x, y, z) !== blockType) continue;
          for (const f of FACES) {
            const [nx, ny, nz] = f.n;
            if (w.get(x + nx, y + ny, z + nz) !== Block.Air) continue;
            for (const [vx, vy, vz] of f.v) {
              positions.push(x + vx, y + vy, z + vz);
              normals.push(nx, ny, nz);
            }
            for (const [u, v] of UV_BY_KIND[f.kind]) uvs.push(u, v);
            indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
            i += 4;
          }
        }
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geom.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    const mesh = this.meshes.get(blockType)!;
    mesh.geometry.dispose();
    mesh.geometry = geom;
  }

  rebuildAround(
    x: number,
    y: number,
    z: number,
    oldType: Block,
    newType: Block,
  ): void {
    const types = new Set<Block>();
    if (oldType !== Block.Air) types.add(oldType);
    if (newType !== Block.Air) types.add(newType);
    const neighbors: [number, number, number][] = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ];
    for (const [dx, dy, dz] of neighbors) {
      const t = this.world.get(x + dx, y + dy, z + dz);
      if (t !== Block.Air) types.add(t);
    }
    for (const t of types) this.rebuild(t);
  }
}
