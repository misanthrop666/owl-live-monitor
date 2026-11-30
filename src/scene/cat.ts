import * as THREE from 'three';

// ── Shared material helpers ──────────────────────────────────────────────────

let _gradientMap: THREE.DataTexture | null = null;

function getGradientMap(): THREE.DataTexture {
  if (_gradientMap) return _gradientMap;
  const data = new Uint8Array([60, 148, 255]);
  _gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  _gradientMap.magFilter = THREE.NearestFilter;
  _gradientMap.needsUpdate = true;
  return _gradientMap;
}

export function toonMat(
  color: number,
  options: Partial<THREE.MeshToonMaterialParameters> = {},
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getGradientMap(),
    ...options,
  });
}

function withOutline(mesh: THREE.Mesh, scale = 1.08): THREE.Mesh {
  const outline = new THREE.Mesh(
    mesh.geometry,
    new THREE.MeshBasicMaterial({ color: 0x1a0a00, side: THREE.BackSide }),
  );
  outline.scale.setScalar(scale);
  mesh.add(outline);
  return mesh;
}

// ── Colors ───────────────────────────────────────────────────────────────────

const FUR = 0xf0dfc8;
const FUR_DARK = 0xd4bfa0;
const PINK = 0xffb3c6;
const EYE_WHITE = 0xffffff;
const EYE_IRIS = 0x44cc88;
const EYE_PUPIL = 0x111111;

// ── Cat rig interface ─────────────────────────────────────────────────────────

export interface CatRig {
  group: THREE.Group;
  head: THREE.Group;
  body: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  leftEyeGroup: THREE.Group;
  rightEyeGroup: THREE.Group;
  leftEyeClosed: THREE.Mesh;
  rightEyeClosed: THREE.Mesh;
  leftEyeHappy: THREE.Mesh;
  rightEyeHappy: THREE.Mesh;
  bodyBaseY: number;
  headBaseRot: THREE.Euler;
}

// ── Eye builder ───────────────────────────────────────────────────────────────

function buildEye(side: 1 | -1): {
  group: THREE.Group;
  pupil: THREE.Mesh;
  openGroup: THREE.Group;
  closedMesh: THREE.Mesh;
  happyMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Sclera
  const scleraGeo = new THREE.SphereGeometry(0.11, 16, 16);
  const sclera = new THREE.Mesh(
    scleraGeo,
    new THREE.MeshToonMaterial({ color: EYE_WHITE, gradientMap: getGradientMap() }),
  );
  sclera.scale.set(1.0, 0.9, 0.65);

  // Iris
  const irisGeo = new THREE.SphereGeometry(0.08, 12, 12);
  const iris = new THREE.Mesh(
    irisGeo,
    new THREE.MeshToonMaterial({ color: EYE_IRIS, gradientMap: getGradientMap() }),
  );
  iris.scale.set(0.7, 0.9, 0.5);
  iris.position.z = 0.04;

  // Pupil (vertical slit)
  const pupilGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const pupil = new THREE.Mesh(
    pupilGeo,
    new THREE.MeshBasicMaterial({ color: EYE_PUPIL }),
  );
  pupil.scale.set(0.45, 1.1, 0.4);
  pupil.position.z = 0.065;

  // Eye shine
  const shineGeo = new THREE.SphereGeometry(0.025, 8, 8);
  const shine = new THREE.Mesh(
    shineGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  shine.position.set(0.02 * side, 0.025, 0.09);

  const openGroup = new THREE.Group();
  openGroup.add(sclera, iris, pupil, shine);
  group.add(openGroup);

  // Closed eye (sleeping arc)
  const closedCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.01, 0),
    new THREE.Vector3(0, -0.07, 0),
    new THREE.Vector3(0.1, 0.01, 0),
  ]);
  const closedTube = new THREE.TubeGeometry(closedCurve, 16, 0.013, 4, false);
  const closedMesh = new THREE.Mesh(
    closedTube,
    new THREE.MeshBasicMaterial({ color: 0x333333 }),
  );
  closedMesh.visible = false;
  group.add(closedMesh);

  // Happy/petting eye (upward arc)
  const happyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, -0.01, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.1, -0.01, 0),
  ]);
  const happyTube = new THREE.TubeGeometry(happyCurve, 16, 0.013, 4, false);
  const happyMesh = new THREE.Mesh(
    happyTube,
    new THREE.MeshBasicMaterial({ color: 0x333333 }),
  );
  happyMesh.visible = false;
  group.add(happyMesh);

  return { group, pupil, openGroup, closedMesh, happyMesh };
}

// ── Whiskers ─────────────────────────────────────────────────────────────────

function addWhiskers(head: THREE.Group): void {
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const angles = [-0.28, 0, 0.28];
  for (const angle of angles) {
    for (const side of [-1, 1] as const) {
      const len = 0.38 + Math.random() * 0.08;
      const geo = new THREE.CylinderGeometry(0.007, 0.004, len, 4);
      const w = new THREE.Mesh(geo, whiskerMat);
      w.rotation.z = (Math.PI / 2) * side + angle * side;
      w.rotation.y = 0.12 * side;
      w.position.set(0.14 * side, -0.07, 0.42);
      head.add(w);
    }
  }
}

// ── Main builder ──────────────────────────────────────────────────────────────

export function createCat(): CatRig {
  const root = new THREE.Group();

  // ─── Body ───────────────────────────────────────────────────────────────
  const bodyGeo = new THREE.CapsuleGeometry(0.38, 0.55, 8, 16);
  const bodyMesh = withOutline(
    new THREE.Mesh(bodyGeo, toonMat(FUR)),
  );
  bodyMesh.scale.set(0.9, 1, 0.78);
  bodyMesh.position.set(0, 0.5, -0.25);
  root.add(bodyMesh);

  // Belly patch
  const bellyGeo = new THREE.SphereGeometry(0.3, 16, 12);
  const belly = new THREE.Mesh(bellyGeo, toonMat(FUR_DARK));
  belly.scale.set(0.9, 0.7, 0.5);
  belly.position.set(0, -0.1, 0.35);
  bodyMesh.add(belly);

  // ─── Head ───────────────────────────────────────────────────────────────
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.3, -0.05);

  const headGeo = new THREE.SphereGeometry(0.5, 24, 24);
  const headMesh = withOutline(new THREE.Mesh(headGeo, toonMat(FUR)));
  headMesh.scale.set(1.05, 0.98, 0.92);
  headGroup.add(headMesh);

  // Cheek puffs
  for (const side of [-1, 1] as const) {
    const cheekGeo = new THREE.SphereGeometry(0.22, 12, 12);
    const cheek = new THREE.Mesh(cheekGeo, toonMat(FUR));
    cheek.scale.set(1, 0.75, 0.6);
    cheek.position.set(0.38 * side, -0.15, 0.3);
    headGroup.add(cheek);
  }

  // ─── Ears ───────────────────────────────────────────────────────────────
  for (const side of [-1, 1] as const) {
    const earGeo = new THREE.ConeGeometry(0.22, 0.42, 4);
    const ear = withOutline(new THREE.Mesh(earGeo, toonMat(FUR)));
    ear.position.set(0.33 * side, 0.46, -0.05);
    ear.rotation.set(0.1, (Math.PI / 4) * side, -0.18 * side);

    const innerGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
    const inner = new THREE.Mesh(innerGeo, toonMat(PINK));
    inner.scale.set(0.9, 0.9, 0.5);
    inner.position.y = 0.04;
    ear.add(inner);

    headMesh.add(ear);
  }

  // ─── Eyes ───────────────────────────────────────────────────────────────
  const leftEyeData = buildEye(-1);
  const rightEyeData = buildEye(1);

  leftEyeData.group.position.set(-0.21, 0.08, 0.44);
  rightEyeData.group.position.set(0.21, 0.08, 0.44);
  headGroup.add(leftEyeData.group, rightEyeData.group);

  // ─── Nose ───────────────────────────────────────────────────────────────
  const noseGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const nose = new THREE.Mesh(noseGeo, toonMat(0xff7799));
  nose.scale.set(1, 0.75, 0.6);
  nose.position.set(0, -0.02, 0.48);
  headGroup.add(nose);

  // ─── Mouth ──────────────────────────────────────────────────────────────
  const mouthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, -0.08, 0.465),
    new THREE.Vector3(-0.04, -0.12, 0.475),
    new THREE.Vector3(0, -0.1, 0.475),
    new THREE.Vector3(0.04, -0.12, 0.475),
    new THREE.Vector3(0.1, -0.08, 0.465),
  ]);
  const mouthGeo = new THREE.TubeGeometry(mouthCurve, 20, 0.009, 4, false);
  const mouth = new THREE.Mesh(mouthGeo, new THREE.MeshBasicMaterial({ color: 0x442233 }));
  headGroup.add(mouth);

  addWhiskers(headGroup);
  root.add(headGroup);

  // ─── Arms ────────────────────────────────────────────────────────────────
  function buildArm(side: 1 | -1): THREE.Group {
    const armGroup = new THREE.Group();

    const forearmGeo = new THREE.CapsuleGeometry(0.12, 0.42, 6, 10);
    const forearm = withOutline(new THREE.Mesh(forearmGeo, toonMat(FUR)));
    forearm.rotation.x = 0.5;
    forearm.position.y = -0.1;
    armGroup.add(forearm);

    const pawGeo = new THREE.SphereGeometry(0.16, 14, 10);
    const paw = withOutline(new THREE.Mesh(pawGeo, toonMat(FUR)));
    paw.scale.set(1.15, 0.52, 1.25);
    paw.position.set(0, -0.33, 0.14);
    armGroup.add(paw);

    // Paw pads (3 small circles)
    const padMat = toonMat(PINK, { transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) {
      const padGeo = new THREE.SphereGeometry(0.04, 8, 6);
      const pad = new THREE.Mesh(padGeo, padMat);
      const angle = ((i - 1) * Math.PI) / 4;
      pad.position.set(
        Math.sin(angle) * 0.08 * side,
        -0.345,
        0.28 + Math.cos(angle) * 0.03,
      );
      pad.scale.set(1, 0.3, 0.9);
      armGroup.add(pad);
    }

    return armGroup;
  }

  const leftArm = buildArm(-1);
  leftArm.position.set(-0.42, 0.15, 0.08);
  root.add(leftArm);

  const rightArm = buildArm(1);
  rightArm.position.set(0.42, 0.15, 0.08);
  root.add(rightArm);

  return {
    group: root,
    head: headGroup,
    body: bodyMesh as THREE.Mesh,
    leftArm,
    rightArm,
    leftPupil: leftEyeData.pupil,
    rightPupil: rightEyeData.pupil,
    leftEyeGroup: leftEyeData.openGroup,
    rightEyeGroup: rightEyeData.openGroup,
    leftEyeClosed: leftEyeData.closedMesh,
    rightEyeClosed: rightEyeData.closedMesh,
    leftEyeHappy: leftEyeData.happyMesh,
    rightEyeHappy: rightEyeData.happyMesh,
    bodyBaseY: bodyMesh.position.y,
    headBaseRot: headGroup.rotation.clone(),
  };
}
