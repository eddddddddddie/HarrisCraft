import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { World } from "./world";
import { WORLD, Block } from "./config";
import { sfx } from "./effects/sound";

const PLAYER_W = 0.6;
const PLAYER_H = 1.8;
const EYE = 1.6;
const SPEED = 5;
const JUMP_V = 8;
const GRAVITY = 25;
const STEP_INTERVAL = 1.6;
const BOB_AMP = 0.05;
const BOB_FREQ = 9;

export class Player {
  controls: PointerLockControls;
  vel = new THREE.Vector3();
  onGround = false;
  keys = new Set<string>();
  private bobPhase = 0;
  private bobOffset = 0;
  private stepDist = 0;

  constructor(
    camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
    public world: World,
  ) {
    this.controls = new PointerLockControls(camera, dom);
    this.spawnAt(Math.floor(WORLD.W / 2), Math.floor(WORLD.D / 2));
    document.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
      // Space is the "place" trigger; arrows are movement. Stop the page from scrolling.
      if (
        e.code === "Space" ||
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight"
      ) {
        e.preventDefault();
      }
    });
    document.addEventListener("keyup", (e) => this.keys.delete(e.code));
  }

  get object(): THREE.Object3D {
    return this.controls.getObject();
  }

  spawnAt(x: number, z: number): void {
    const y = this.world.findSpawnY(x, z);
    this.object.position.set(x + 0.5, y + EYE, z + 0.5);
    this.vel.set(0, 0, 0);
    this.onGround = false;
  }

  update(dt: number): void {
    const pos = this.object.position;
    pos.y -= this.bobOffset;

    if (!this.controls.isLocked) {
      this.vel.x = 0;
      this.vel.z = 0;
      this.bobOffset = 0;
      return;
    }
    const forward =
      (this.keys.has("ArrowUp") || this.keys.has("KeyW") ? 1 : 0) -
      (this.keys.has("ArrowDown") || this.keys.has("KeyS") ? 1 : 0);
    const right =
      (this.keys.has("ArrowRight") || this.keys.has("KeyD") ? 1 : 0) -
      (this.keys.has("ArrowLeft") || this.keys.has("KeyA") ? 1 : 0);

    const dir = new THREE.Vector3();
    this.object.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    const strafe = new THREE.Vector3()
      .crossVectors(dir, new THREE.Vector3(0, 1, 0))
      .normalize();

    const wish = new THREE.Vector3()
      .addScaledVector(dir, forward)
      .addScaledVector(strafe, -right);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(SPEED);
    this.vel.x = wish.x;
    this.vel.z = wish.z;

    if (
      this.onGround &&
      (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"))
    ) {
      this.vel.y = JUMP_V;
      this.onGround = false;
      sfx.jump();
    }
    this.vel.y -= GRAVITY * dt;

    this.moveAxis(pos, "x", this.vel.x * dt);
    this.moveAxis(pos, "z", this.vel.z * dt);
    this.onGround = false;
    this.moveAxis(pos, "y", this.vel.y * dt);

    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && horizSpeed > 0.5) {
      this.bobPhase += dt * BOB_FREQ;
      this.bobOffset = Math.sin(this.bobPhase) * BOB_AMP;
      this.stepDist += horizSpeed * dt;
      if (this.stepDist >= STEP_INTERVAL) {
        sfx.step();
        this.stepDist = 0;
      }
    } else {
      this.bobOffset *= Math.pow(0.001, dt);
      this.stepDist = Math.max(0, this.stepDist - dt * 2);
    }
    pos.y += this.bobOffset;
  }

  private moveAxis(
    pos: THREE.Vector3,
    axis: "x" | "y" | "z",
    delta: number,
  ): void {
    if (delta === 0) return;
    pos[axis] += delta;
    const half = PLAYER_W / 2;
    const halfBelow = EYE;
    const halfAbove = PLAYER_H - EYE;
    const minX = pos.x - half;
    const maxX = pos.x + half;
    const minY = pos.y - halfBelow;
    const maxY = pos.y + halfAbove;
    const minZ = pos.z - half;
    const maxZ = pos.z + half;
    const ix0 = Math.floor(minX);
    const ix1 = Math.floor(maxX);
    const iy0 = Math.floor(minY);
    const iy1 = Math.floor(maxY);
    const iz0 = Math.floor(minZ);
    const iz1 = Math.floor(maxZ);

    const positive = delta > 0;
    let hit = false;
    let extreme = positive ? Infinity : -Infinity;

    for (let x = ix0; x <= ix1; x++) {
      for (let y = iy0; y <= iy1; y++) {
        for (let z = iz0; z <= iz1; z++) {
          if (this.world.get(x, y, z) === Block.Air) continue;
          const coord = axis === "x" ? x : axis === "y" ? y : z;
          if (positive ? coord < extreme : coord > extreme) {
            extreme = coord;
            hit = true;
          }
        }
      }
    }

    if (!hit) return;

    const eps = 1e-4;
    if (axis === "x") {
      pos.x = positive ? extreme - half - eps : extreme + 1 + half + eps;
      this.vel.x = 0;
    } else if (axis === "z") {
      pos.z = positive ? extreme - half - eps : extreme + 1 + half + eps;
      this.vel.z = 0;
    } else {
      if (positive) {
        pos.y = extreme - halfAbove - eps;
      } else {
        pos.y = extreme + 1 + halfBelow + eps;
        this.onGround = true;
      }
      this.vel.y = 0;
    }
  }
}
