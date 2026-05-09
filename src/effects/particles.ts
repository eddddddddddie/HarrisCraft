import * as THREE from "three";

const MAX_PARTICLES = 256;
const GRAVITY = 9.8;

interface Slot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  scale: number;
  rotSpeed: THREE.Vector3;
  rot: THREE.Vector3;
  gravity: number;
}

export class ParticleSystem {
  mesh: THREE.InstancedMesh;
  private slots: Slot[] = [];
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();

  constructor() {
    const geom = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshLambertMaterial();
    this.mesh = new THREE.InstancedMesh(geom, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const black = new THREE.Color(0x000000);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        life: 0,
        scale: 1,
        rotSpeed: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        gravity: 1,
      });
      this.hideSlot(i);
      this.mesh.setColorAt(i, black);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  private hideSlot(i: number): void {
    this.dummy.position.set(0, -1000, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(i, this.dummy.matrix);
  }

  burst(
    at: THREE.Vector3,
    color: number,
    count: number,
    opts: { speed?: number; life?: number; gravity?: number; spread?: number } = {},
  ): void {
    const speed = opts.speed ?? 3;
    const life = opts.life ?? 0.6;
    const gravity = opts.gravity ?? 1;
    const spread = opts.spread ?? 0.4;
    let added = 0;
    this.color.setHex(color);
    for (let i = 0; i < this.slots.length && added < count; i++) {
      const s = this.slots[i];
      if (s.active) continue;
      s.active = true;
      s.pos.set(
        at.x + (Math.random() - 0.5) * spread,
        at.y + (Math.random() - 0.5) * spread,
        at.z + (Math.random() - 0.5) * spread,
      );
      s.vel.set(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.8 + speed * 0.2,
        (Math.random() - 0.5) * speed,
      );
      s.age = 0;
      s.life = life * (0.7 + Math.random() * 0.6);
      s.scale = 0.5 + Math.random() * 0.7;
      s.rotSpeed.set(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
      );
      s.rot.set(0, 0, 0);
      s.gravity = gravity;
      this.mesh.setColorAt(i, this.color);
      added++;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  confetti(at: THREE.Vector3, count = 60): void {
    const palette = [
      0xff5252, 0xffb142, 0xfff06a, 0x4caf50, 0x40c4ff, 0xb388ff, 0xff80ab,
    ];
    let added = 0;
    for (let i = 0; i < this.slots.length && added < count; i++) {
      const s = this.slots[i];
      if (s.active) continue;
      s.active = true;
      s.pos.set(at.x, at.y, at.z);
      const speed = 4;
      s.vel.set(
        (Math.random() - 0.5) * speed,
        Math.random() * speed + 1,
        (Math.random() - 0.5) * speed,
      );
      s.age = 0;
      s.life = 1.0 + Math.random() * 0.6;
      s.scale = 0.6 + Math.random() * 0.5;
      s.rotSpeed.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
      );
      s.rot.set(0, 0, 0);
      s.gravity = 0.5;
      this.color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      this.mesh.setColorAt(i, this.color);
      added++;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this.hideSlot(i);
        dirty = true;
        continue;
      }
      s.vel.y -= GRAVITY * s.gravity * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.rot.addScaledVector(s.rotSpeed, dt);
      const t = s.age / s.life;
      const sc = s.scale * (1 - t * t);
      this.dummy.position.copy(s.pos);
      this.dummy.rotation.set(s.rot.x, s.rot.y, s.rot.z);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      dirty = true;
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
