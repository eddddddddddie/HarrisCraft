import * as THREE from "three";
import { World } from "./world";
import { Mesher } from "./mesher";
import { Player } from "./player";
import { raycastVoxel } from "./raycast";
import { Inventory } from "./inventory";
import { Hud } from "./ui/hud";
import { askMath } from "./math/modal";
import { Block, SELECTABLE_BLOCKS, BLOCK_COLORS, WORLD } from "./config";
import { ParticleSystem } from "./effects/particles";
import { sfx } from "./effects/sound";
import {
  load as loadSave,
  save as saveNow,
  clearSave,
  makeDebouncedSave,
} from "./persistence";
import { mathState, Mode } from "./math/stats";
import {
  QuestState,
  defaultQuestState,
  questDef,
  checkProgress,
} from "./quests";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 120);

const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 200);

const sun = new THREE.DirectionalLight(0xffffff, 1.0);
sun.position.set(20, 50, 30);
scene.add(sun);
const hemi = new THREE.HemisphereLight(0xb1e1ff, 0x4caf50, 0.7);
scene.add(hemi);

const world = new World();
const mesher = new Mesher(world);
scene.add(mesher.group);

const player = new Player(camera, document.body, world);
scene.add(player.object);

const inventory = new Inventory();
let placed = 0;
const placedSet = new Set<string>();
let questState: QuestState = defaultQuestState();

const snapshot = loadSave();
if (snapshot) {
  const worldOk = world.loadBytes(snapshot.worldBytes);
  if (!worldOk) {
    console.warn(
      "[harriscraft] world dimensions changed; new terrain generated. Inventory and math progress kept; quest reset.",
    );
  }
  mesher.rebuildAll();
  inventory.hydrate(snapshot.inventory, snapshot.selectedIndex);
  placed = snapshot.placed;
  mathState.hydrate(snapshot.math);
  if (worldOk && snapshot.placedPositions) {
    for (const k of snapshot.placedPositions) placedSet.add(k);
  }
  if (worldOk && snapshot.quest) questState = snapshot.quest;
} else {
  // Fresh game: starting kit so the player can immediately try every block.
  for (const b of SELECTABLE_BLOCKS) inventory.add(b, 5);
}
player.spawnAt(Math.floor(WORLD.W / 2), Math.floor(WORLD.D / 2));

const hud = new Hud(inventory);
hud.update(placed);

const scheduleSave = makeDebouncedSave(500);
function persist(): void {
  scheduleSave(world, inventory, placed, {
    placedPositions: placedSet,
    quest: questState,
  });
}
window.addEventListener("pagehide", () =>
  saveNow(world, inventory, placed, {
    placedPositions: placedSet,
    quest: questState,
  }),
);

const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002, 1.002, 1.002)),
  new THREE.LineBasicMaterial({ color: 0x000000 }),
);
highlight.visible = false;
scene.add(highlight);

const particles = new ParticleSystem();
scene.add(particles.mesh);

function onResize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", onResize);
onResize();

const startBtn = document.getElementById("startBtn") as HTMLButtonElement;
const startOverlay = document.getElementById("startOverlay")!;
const mathModal = document.getElementById("mathModal")!;
let mathActive = false;

startBtn.addEventListener("click", () => {
  player.controls.lock();
});

const newGameBtn = document.getElementById("newGameBtn") as HTMLButtonElement;
newGameBtn.addEventListener("click", () => {
  if (!confirm("Start a new game? Your current world will be erased.")) return;
  clearSave();
  location.reload();
});

const statsLine = document.getElementById("statsLine")!;
const modeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".mode-btn"),
);
function refreshStartUi(): void {
  statsLine.textContent = mathState.summaryText();
  for (const btn of modeButtons) {
    btn.classList.toggle("active", btn.dataset.mode === mathState.mode);
  }
}
for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    const m = btn.dataset.mode as Mode | undefined;
    if (!m) return;
    mathState.setMode(m);
    refreshStartUi();
    persist();
  });
}
mathState.onChange(refreshStartUi);
mathState.onChange(persist);
refreshStartUi();
player.controls.addEventListener("unlock", () => {
  if (!mathActive) refreshStartUi();
});

const questTitleEl = document.getElementById("questTitle")!;
const questHintEl = document.getElementById("questHint")!;
const questProgressEl = document.getElementById("questProgress")!;
function renderQuest(progress?: { current: number; target: number; label: string }): void {
  const def = questDef(questState.current);
  questTitleEl.textContent = def.title;
  questHintEl.textContent = def.hint;
  if (progress) {
    questProgressEl.textContent = `${progress.label}: ${progress.current} / ${progress.target}`;
    questProgressEl.classList.remove("hidden");
  } else {
    questProgressEl.classList.add("hidden");
  }
}
renderQuest(checkProgress(questState, placedSet).progress);

const streakBanner = document.getElementById("streakBanner")!;
let bannerTimer: number | null = null;
function showBanner(text: string): void {
  streakBanner.textContent = text;
  streakBanner.classList.remove("hidden");
  // Re-trigger the CSS animation by forcing reflow.
  streakBanner.style.animation = "none";
  void streakBanner.offsetWidth;
  streakBanner.style.animation = "";
  if (bannerTimer !== null) clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    streakBanner.classList.add("hidden");
    bannerTimer = null;
  }, 2500);
}
player.controls.addEventListener("lock", () => {
  startOverlay.classList.add("hidden");
  lastMathTime = performance.now();
});
player.controls.addEventListener("unlock", () => {
  if (mathActive) return;
  startOverlay.classList.remove("hidden");
});

document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !e.repeat) {
    e.preventDefault();
    tryPlace();
    return;
  }
  if (e.code.startsWith("Digit")) {
    const digit = parseInt(e.code.slice(5));
    // 1..9 → slots 0..8, 0 → slot 9
    const idx = digit === 0 ? 9 : digit - 1;
    if (idx >= 0 && idx < SELECTABLE_BLOCKS.length) {
      inventory.select(idx);
      hud.update(placed);
      persist();
    }
  }
});

function getTarget() {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  return raycastVoxel(world, origin, dir, 6);
}

function collidesWithPlayer(px: number, py: number, pz: number): boolean {
  const pos = player.object.position;
  const half = 0.31;
  const minX = pos.x - half;
  const maxX = pos.x + half;
  const minY = pos.y - 1.6;
  const maxY = pos.y + 0.21;
  const minZ = pos.z - half;
  const maxZ = pos.z + half;
  return !(
    px + 1 <= minX ||
    px >= maxX ||
    py + 1 <= minY ||
    py >= maxY ||
    pz + 1 <= minZ ||
    pz >= maxZ
  );
}

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

function tryMine(): void {
  if (mathActive) return;
  if (!player.controls.isLocked) return;
  const hit = getTarget();
  if (!hit) return;
  const t = world.get(hit.x, hit.y, hit.z);
  if (t === Block.Air) return;
  world.set(hit.x, hit.y, hit.z, Block.Air);
  mesher.rebuildAround(hit.x, hit.y, hit.z, t, Block.Air);
  inventory.add(t);
  hud.update();
  placedSet.delete(`${hit.x},${hit.y},${hit.z}`);
  const center = new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  particles.burst(center, BLOCK_COLORS[t], 14, { speed: 3, life: 0.55 });
  sfx.mine();
  persist();
}

function tryPlace(): void {
  if (mathActive) return;
  if (!player.controls.isLocked) return;
  const hit = getTarget();
  if (!hit) return;
  const sel = inventory.selected();
  const px = hit.x + hit.nx;
  const py = hit.y + hit.ny;
  const pz = hit.z + hit.nz;
  if (!world.inBounds(px, py, pz)) return;
  if (world.get(px, py, pz) !== Block.Air) return;
  if (collidesWithPlayer(px, py, pz)) return;

  world.set(px, py, pz, sel);
  mesher.rebuildAround(px, py, pz, Block.Air, sel);
  placed++;
  hud.update();
  placedSet.add(`${px},${py},${pz}`);
  const center = new THREE.Vector3(px + 0.5, py + 0.5, pz + 0.5);
  particles.burst(center, BLOCK_COLORS[sel], 10, { speed: 2, life: 0.4 });
  sfx.place();
  const result = checkProgress(questState, placedSet);
  renderQuest(result.progress);
  if (result.advancedTo) {
    const def = questDef(result.advancedTo);
    showBanner(
      result.advancedTo === "done" ? "House complete!" : `${def.title}!`,
    );
    particles.confetti(center, 120);
    sfx.questComplete();
  }
  persist();
}

const MATH_INTERVAL_MS = 30_000;
let lastMathTime = performance.now();

async function triggerMath(): Promise<void> {
  if (mathActive || !player.controls.isLocked) return;
  mathActive = true;
  player.controls.unlock();
  const ok = await askMath();
  mathActive = false;
  if (ok) {
    const streak = mathState.stats.currentStreak;
    if (streak > 0 && streak % 5 === 0) {
      const at = camera.getWorldPosition(new THREE.Vector3());
      showBanner(`Math streak! ${streak} in a row!`);
      particles.confetti(at, 100);
    }
  }
  try {
    player.controls.lock();
  } catch {
    // user can click start to relock
  }
  persist();
}

document.addEventListener("mousedown", (e) => {
  if (e.button === 0) tryMine();
  else if (e.button === 2) tryPlace();
});

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  player.update(dt);
  particles.update(dt);
  if (
    player.controls.isLocked &&
    !mathActive &&
    now - lastMathTime >= MATH_INTERVAL_MS
  ) {
    lastMathTime = now;
    void triggerMath();
  }
  const hit = getTarget();
  if (hit) {
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    highlight.visible = true;
  } else {
    highlight.visible = false;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
