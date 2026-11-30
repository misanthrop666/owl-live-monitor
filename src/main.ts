import * as THREE from 'three';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { createCat } from './scene/cat.js';
import { createDesk } from './scene/desk.js';
import { ParticleSystem } from './scene/particles.js';
import { Animator } from './scene/animator.js';

// ── Event payload types ───────────────────────────────────────────────────────

interface MouseMovePayload {
  x: number;
  y: number;
}

interface ScrollPayload {
  direction: string;
}

// ── Renderer & scene setup ────────────────────────────────────────────────────

const container = document.getElementById('app')!;
const permNotice = document.getElementById('permission-notice')!;

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'low-power',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
camera.position.set(0, 1.7, 6.0);
camera.lookAt(0, 0.6, 0);

// ── Lighting ──────────────────────────────────────────────────────────────────

const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.6);
keyLight.position.set(3, 6, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 20;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xe6f0ff, 0.4);
fillLight.position.set(-3, 3, 1);
scene.add(fillLight);

scene.add(new THREE.AmbientLight(0x9088aa, 0.55));

// ── Scene objects ─────────────────────────────────────────────────────────────

const catRig = createCat();
scene.add(catRig.group);

const deskObjs = createDesk();
scene.add(deskObjs.group);

const particles = new ParticleSystem(scene);
const animator = new Animator(catRig, deskObjs, particles);

// ── Raycaster for petting ─────────────────────────────────────────────────────

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let isPetting = false;

// Collect head mesh objects for intersection test
const headTargets: THREE.Object3D[] = [];
catRig.head.traverse(obj => {
  if (obj instanceof THREE.Mesh) headTargets.push(obj);
});

function updatePointer(clientX: number, clientY: number): void {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
}

renderer.domElement.addEventListener('pointermove', e => {
  updatePointer(e.clientX, e.clientY);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(headTargets, false);
  if (hits.length > 0) {
    if (!isPetting) {
      isPetting = true;
      animator.startPetting();
    }
  } else {
    if (isPetting) {
      isPetting = false;
      animator.stopPetting();
    }
  }
});

// ── Window dragging ───────────────────────────────────────────────────────────

renderer.domElement.addEventListener('pointerdown', async e => {
  updatePointer(e.clientX, e.clientY);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(headTargets, false);

  if (hits.length === 0) {
    try {
      await getCurrentWindow().startDragging();
    } catch {
      // Not in Tauri context (dev browser)
    }
  }
});

// ── Tauri event listeners ─────────────────────────────────────────────────────

async function setupTauriListeners(): Promise<void> {
  try {
    await listen('input:key', () => {
      animator.onKeyPress();
    });

    await listen('input:mouse_click', () => {
      animator.onMouseClick();
    });

    await listen<MouseMovePayload>('input:mouse_move', event => {
      animator.onMouseMove(event.payload.x, event.payload.y);
    });

    await listen<ScrollPayload>('input:scroll', event => {
      animator.onScroll(event.payload.direction);
    });

    await listen<string>('input:permission_error', event => {
      permNotice.textContent = `⚠️ ${event.payload}`;
      permNotice.classList.add('visible');
      setTimeout(() => permNotice.classList.remove('visible'), 6000);
    });
  } catch {
    // Running in browser without Tauri — that's fine for dev
    console.info('[BongoCat3D] Tauri not available, running in browser mode.');
  }
}

setupTauriListeners();

// ── Browser-fallback keyboard / mouse (dev mode) ──────────────────────────────

window.addEventListener('keydown', () => animator.onKeyPress());
window.addEventListener('mousedown', e => {
  if (e.button === 0) animator.onMouseClick();
});
window.addEventListener('mousemove', e => {
  animator.onMouseMove(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
});

// ── Resize handling ───────────────────────────────────────────────────────────

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Render loop ───────────────────────────────────────────────────────────────

const clock = new THREE.Clock();

function tick(): void {
  requestAnimationFrame(tick);
  const delta = Math.min(clock.getDelta(), 0.05);

  animator.update(delta);
  particles.update(delta);

  renderer.render(scene, camera);
}

tick();
