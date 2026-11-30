import * as THREE from 'three';
import { toonMat } from './cat.js';

// ── Colors ───────────────────────────────────────────────────────────────────

const WOOD_TOP = 0x9b7a3f;
const WOOD_SIDE = 0x7a5c28;
const KB_BODY = 0x1e1e2e;
const KC_BASE = 0x313244;
const KC_TOP = 0x45475a;
const MOUSE_BODY = 0x2a2a3e;
const MOUSE_BTN = 0x313244;
const PAD_COLOR = 0x1a2a1a;
const CUP_COLOR = 0xfafafa;
const COFFEE_COLOR = 0x3d1c02;

// ── Outline helper (re-use from cat) ─────────────────────────────────────────

function outlineChild(mesh: THREE.Mesh, scale = 1.07): void {
  const outline = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({ color: 0x0d0d1a, side: THREE.BackSide }),
  );
  outline.scale.setScalar(scale);
  mesh.add(outline);
}

// ── Desk objects interface ────────────────────────────────────────────────────

export interface DeskObjects {
  group: THREE.Group;
  keycaps: THREE.Mesh[];
  mouseGroup: THREE.Group;
}

// ── Keyboard ─────────────────────────────────────────────────────────────────

function buildKeyboard(parent: THREE.Group): THREE.Mesh[] {
  const kbGroup = new THREE.Group();
  kbGroup.position.set(-0.1, 0.0, 0.42);
  parent.add(kbGroup);

  // Base plate
  const baseGeo = new THREE.BoxGeometry(1.52, 0.09, 0.62);
  const base = new THREE.Mesh(baseGeo, toonMat(KB_BODY));
  outlineChild(base);
  kbGroup.add(base);

  const keycaps: THREE.Mesh[] = [];
  const rows = 5;
  const cols = 14;
  const kw = 0.09;
  const kh = 0.055;
  const kd = 0.09;
  const gap = 0.012;
  const pitch = kw + gap;
  const totalW = cols * pitch;
  const totalD = rows * pitch;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAccent = (r === 0 && (c === 0 || c === 13)) || (r === 4);
      const geo = new THREE.BoxGeometry(kw, kh, kd);
      const color = isAccent ? 0x89b4fa : KC_BASE;
      const topColor = isAccent ? 0xb4d4ff : KC_TOP;
      const mat = toonMat(color);
      const key = new THREE.Mesh(geo, mat);
      key.position.set(
        (c - cols / 2 + 0.5) * pitch,
        0.072,
        (r - rows / 2 + 0.5) * pitch,
      );

      // Top face slightly lighter
      const topGeo = new THREE.BoxGeometry(kw - 0.01, 0.005, kd - 0.01);
      const top = new THREE.Mesh(topGeo, toonMat(topColor));
      top.position.y = kh / 2 + 0.001;
      key.add(top);

      kbGroup.add(key);
      keycaps.push(key);
    }
  }

  // Suppress unused warning
  void totalW;
  void totalD;

  return keycaps;
}

// ── Mouse ─────────────────────────────────────────────────────────────────────

function buildMouse(parent: THREE.Group): THREE.Group {
  const mouseGroup = new THREE.Group();
  mouseGroup.position.set(1.0, 0.0, 0.52);
  parent.add(mouseGroup);

  // Body (approximated rounded box using tapered cylinders stacked)
  const bodyGeo = new THREE.BoxGeometry(0.32, 0.12, 0.52);
  const body = new THREE.Mesh(bodyGeo, toonMat(MOUSE_BODY));
  outlineChild(body);
  mouseGroup.add(body);

  // Top surface dome
  const domeGeo = new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4);
  const dome = new THREE.Mesh(domeGeo, toonMat(MOUSE_BODY));
  dome.scale.set(0.73, 0.5, 1.18);
  dome.position.y = 0.04;
  mouseGroup.add(dome);

  // Left button
  const lbGeo = new THREE.BoxGeometry(0.14, 0.02, 0.24);
  const lb = new THREE.Mesh(lbGeo, toonMat(MOUSE_BTN));
  lb.position.set(-0.075, 0.07, -0.1);
  mouseGroup.add(lb);

  // Right button
  const rbGeo = new THREE.BoxGeometry(0.14, 0.02, 0.24);
  const rb = new THREE.Mesh(rbGeo, toonMat(MOUSE_BTN));
  rb.position.set(0.075, 0.07, -0.1);
  mouseGroup.add(rb);

  // Scroll wheel
  const wheelGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.065, 12);
  const wheel = new THREE.Mesh(wheelGeo, toonMat(0x555577));
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0, 0.082, -0.08);
  mouseGroup.add(wheel);

  // Mousepad
  const padGeo = new THREE.BoxGeometry(0.88, 0.022, 0.65);
  const pad = new THREE.Mesh(padGeo, toonMat(PAD_COLOR));
  pad.position.set(0, -0.07, 0.04);
  outlineChild(pad, 1.03);
  mouseGroup.add(pad);

  return mouseGroup;
}

// ── Coffee cup ────────────────────────────────────────────────────────────────

function buildCoffeeCup(parent: THREE.Group): void {
  const cupGroup = new THREE.Group();
  cupGroup.position.set(-1.6, 0.0, 0.1);
  parent.add(cupGroup);

  // Cup body
  const cupGeo = new THREE.CylinderGeometry(0.1, 0.085, 0.24, 16);
  const cup = new THREE.Mesh(cupGeo, toonMat(CUP_COLOR));
  outlineChild(cup);
  cupGroup.add(cup);

  // Cup rim
  const rimGeo = new THREE.TorusGeometry(0.1, 0.012, 8, 20);
  const rim = new THREE.Mesh(rimGeo, toonMat(CUP_COLOR));
  rim.position.y = 0.12;
  cupGroup.add(rim);

  // Coffee surface
  const liquidGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16);
  const liquid = new THREE.Mesh(liquidGeo, toonMat(COFFEE_COLOR));
  liquid.position.y = 0.1;
  cupGroup.add(liquid);

  // Handle
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 0.06, 0),
    new THREE.Vector3(0.175, 0.06, 0),
    new THREE.Vector3(0.175, -0.04, 0),
    new THREE.Vector3(0.1, -0.06, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(handleCurve, 12, 0.016, 6, false);
  const handle = new THREE.Mesh(handleGeo, toonMat(CUP_COLOR));
  cupGroup.add(handle);
}

// ── Main builder ──────────────────────────────────────────────────────────────

export function createDesk(): DeskObjects {
  const root = new THREE.Group();
  root.position.y = -0.1;

  // ─── Desk surface ────────────────────────────────────────────────────────
  const surfaceGeo = new THREE.BoxGeometry(5.5, 0.28, 2.6);
  const surface = new THREE.Mesh(surfaceGeo, toonMat(WOOD_TOP));
  surface.position.set(0, -0.14, -0.4);
  outlineChild(surface, 1.02);
  root.add(surface);

  // Front edge strip (darker)
  const edgeGeo = new THREE.BoxGeometry(5.5, 0.28, 0.08);
  const edge = new THREE.Mesh(edgeGeo, toonMat(WOOD_SIDE));
  edge.position.set(0, -0.14, 0.86);
  root.add(edge);

  // ─── Keyboard ────────────────────────────────────────────────────────────
  const keycaps = buildKeyboard(root);

  // ─── Mouse ───────────────────────────────────────────────────────────────
  const mouseGroup = buildMouse(root);

  // ─── Coffee cup ──────────────────────────────────────────────────────────
  buildCoffeeCup(root);

  return { group: root, keycaps, mouseGroup };
}
