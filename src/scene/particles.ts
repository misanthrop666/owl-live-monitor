import * as THREE from 'three';

// ── Heart shape ────────────────────────────────────────────────────────────

function makeHeartShape(): THREE.Shape {
  const s = new THREE.Shape();
  const x = -0.25, y = -0.25;
  s.moveTo(x + 0.25, y + 0.25);
  s.bezierCurveTo(x + 0.25, y + 0.25, x + 0.2, y, x, y);
  s.bezierCurveTo(x - 0.3, y, x - 0.3, y + 0.35, x - 0.3, y + 0.35);
  s.bezierCurveTo(x - 0.3, y + 0.55, x - 0.1, y + 0.77, x + 0.25, y + 0.95);
  s.bezierCurveTo(x + 0.6, y + 0.77, x + 0.8, y + 0.55, x + 0.8, y + 0.35);
  s.bezierCurveTo(x + 0.8, y + 0.35, x + 0.8, y, x + 0.5, y);
  s.bezierCurveTo(x + 0.35, y, x + 0.25, y + 0.25, x + 0.25, y + 0.25);
  return s;
}

// ── Z letter shape ─────────────────────────────────────────────────────────

function makeZShape(): THREE.Shape {
  const s = new THREE.Shape();
  const w = 0.3, h = 0.35, t = 0.07;
  s.moveTo(0, h);
  s.lineTo(w, h);
  s.lineTo(w, h - t);
  s.lineTo(t, t);
  s.lineTo(w, t);
  s.lineTo(w, 0);
  s.lineTo(0, 0);
  s.lineTo(0, t);
  s.lineTo(w - t, h - t);
  s.lineTo(0, h - t);
  s.lineTo(0, h);
  return s;
}

// ── Particle types ─────────────────────────────────────────────────────────

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

// ── ParticleSystem ─────────────────────────────────────────────────────────

export class ParticleSystem {
  private scene: THREE.Scene;
  private hearts: Particle[] = [];
  private zzzs: Particle[] = [];

  private heartGeo: THREE.ShapeGeometry;
  private zGeo: THREE.ShapeGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.heartGeo = new THREE.ShapeGeometry(makeHeartShape());
    this.zGeo = new THREE.ShapeGeometry(makeZShape());
  }

  spawnHeart(origin: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff5577,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(this.heartGeo, mat);
    const scale = 0.08 + Math.random() * 0.06;
    mesh.scale.setScalar(scale);
    mesh.position.copy(origin);
    mesh.position.x += (Math.random() - 0.5) * 0.6;
    mesh.position.y += Math.random() * 0.2;
    mesh.rotation.z = (Math.random() - 0.5) * 0.6;
    this.scene.add(mesh);

    this.hearts.push({
      mesh,
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.6,
        1.0 + Math.random() * 0.5,
        0,
      ),
      life: 0,
      maxLife: 1.4 + Math.random() * 0.4,
    });
  }

  spawnZzz(origin: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xaaddff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(this.zGeo, mat);
    const scale = 0.06 + Math.random() * 0.08;
    mesh.scale.setScalar(scale);
    mesh.position.copy(origin);
    mesh.position.x += (Math.random() - 0.5) * 0.3;
    this.scene.add(mesh);

    this.zzzs.push({
      mesh,
      velocity: new THREE.Vector3(
        0.2 + Math.random() * 0.1,
        0.5 + Math.random() * 0.3,
        0,
      ),
      life: 0,
      maxLife: 1.8 + Math.random() * 0.4,
    });
  }

  private tickParticles(list: Particle[], delta: number): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life += delta;
      const t = p.life / p.maxLife;

      p.mesh.position.addScaledVector(p.velocity, delta);
      p.velocity.y -= delta * 0.3;

      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t * t);
      p.mesh.scale.setScalar(p.mesh.scale.x * (1 + delta * 0.2));

      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.MeshBasicMaterial).dispose();
        list.splice(i, 1);
      }
    }
  }

  update(delta: number): void {
    this.tickParticles(this.hearts, delta);
    this.tickParticles(this.zzzs, delta);
  }

  dispose(): void {
    [...this.hearts, ...this.zzzs].forEach(p => {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.MeshBasicMaterial).dispose();
    });
    this.hearts = [];
    this.zzzs = [];
    this.heartGeo.dispose();
    this.zGeo.dispose();
  }
}
