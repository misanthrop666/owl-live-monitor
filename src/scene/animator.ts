import * as THREE from 'three';
import type { CatRig } from './cat.js';
import type { DeskObjects } from './desk.js';
import type { ParticleSystem } from './particles.js';

// ── State machine ─────────────────────────────────────────────────────────────

type CatState = 'idle' | 'typing' | 'mousing' | 'sleeping' | 'petting';

const SLEEP_AFTER = 25_000; // ms
const ZZZ_INTERVAL = 2.0;    // seconds

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// ── Animator ──────────────────────────────────────────────────────────────────

export class Animator {
  private state: CatState = 'idle';
  private lastInputMs = performance.now();

  // Typing
  private typeSide: 'left' | 'right' = 'left';
  private leftPawTarget = new THREE.Vector3();
  private rightPawTarget = new THREE.Vector3();
  private leftPawBase = new THREE.Vector3();
  private rightPawBase = new THREE.Vector3();
  private leftPawDown = false;
  private rightPawDown = false;

  // Mouse tracking
  private normX = 0.5;
  private normY = 0.5;
  private mouseArmTarget = new THREE.Vector3();

  // Sleep
  private breathPhase = 0;
  private zzzTimer = 0;

  // Petting
  private heartTimer = 0;

  // Idle bobbing
  private idlePhase = 0;

  constructor(
    private rig: CatRig,
    private desk: DeskObjects,
    private particles: ParticleSystem,
  ) {
    this.leftPawBase.copy(rig.leftArm.position);
    this.rightPawBase.copy(rig.rightArm.position);
    this.leftPawTarget.copy(this.leftPawBase);
    this.rightPawTarget.copy(this.rightPawBase);
    this.mouseArmTarget.copy(this.rightPawBase);
  }

  // ── Public events ──────────────────────────────────────────────────────────

  onKeyPress(): void {
    this.wakeIfSleeping();
    if (this.state !== 'petting') this.state = 'typing';
    this.lastInputMs = performance.now();
    this.triggerTypePaw();
  }

  onMouseClick(): void {
    this.wakeIfSleeping();
    if (this.state !== 'petting') this.state = 'mousing';
    this.lastInputMs = performance.now();
    this.triggerMouseClick();
  }

  onMouseMove(x: number, y: number): void {
    this.normX = x;
    this.normY = y;
    this.lastInputMs = performance.now();
    if (this.state === 'sleeping') this.wakeIfSleeping();
  }

  onScroll(_direction: string): void {
    this.wakeIfSleeping();
    this.lastInputMs = performance.now();
  }

  startPetting(): void {
    this.wakeIfSleeping();
    this.state = 'petting';
    this.lastInputMs = performance.now();
    this.showHappyEyes();
  }

  stopPetting(): void {
    if (this.state === 'petting') {
      this.state = 'idle';
      this.showOpenEyes();
    }
  }

  get catState(): CatState {
    return this.state;
  }

  // ── Main update ────────────────────────────────────────────────────────────

  update(delta: number): void {
    const now = performance.now();

    if (this.state !== 'sleeping' && this.state !== 'petting') {
      if (now - this.lastInputMs > SLEEP_AFTER) {
        this.enterSleep();
      }
    }

    this.idlePhase += delta;

    switch (this.state) {
      case 'idle':     this.updateIdle(delta); break;
      case 'typing':   this.updateTyping(delta); break;
      case 'mousing':  this.updateMouseing(delta); break;
      case 'sleeping': this.updateSleep(delta); break;
      case 'petting':  this.updatePetting(delta); break;
    }

    if (this.state !== 'sleeping') {
      this.updatePupils();
      this.updateHeadLook(delta);
    }
  }

  // ── State-specific updates ─────────────────────────────────────────────────

  private updateIdle(delta: number): void {
    this.lerpArmsToBase(delta, 0.08);
    // Subtle idle float
    const bob = Math.sin(this.idlePhase * 0.8) * 0.012;
    this.rig.head.position.y = bob;
  }

  private updateTyping(delta: number): void {
    this.lerpArmsToBase(delta, 0.1);

    // Drift back toward idle after burst
    if (performance.now() - this.lastInputMs > 800) {
      this.state = 'idle';
    }
  }

  private updateMouseing(delta: number): void {
    // Right arm follows mouse position on desk
    const targetX = (this.normX - 0.5) * 1.4 + 0.3;
    const targetZ = 0.5 + (this.normY - 0.5) * 0.2;
    this.mouseArmTarget.set(targetX, this.rightPawBase.y, targetZ);
    this.rig.rightArm.position.lerp(this.mouseArmTarget, delta * 6);

    // Left arm stays home
    this.rig.leftArm.position.lerp(this.leftPawBase, delta * 5);

    if (performance.now() - this.lastInputMs > 1200) {
      this.state = 'idle';
    }
  }

  private updateSleep(delta: number): void {
    this.breathPhase += delta * 1.1;
    const breathAmt = Math.sin(this.breathPhase) * 0.025;
    this.rig.body.position.y = this.rig.bodyBaseY + breathAmt;

    // Head droops
    this.rig.head.rotation.x = lerp(this.rig.head.rotation.x, 0.18, delta * 2.5);
    this.rig.head.rotation.z = lerp(this.rig.head.rotation.z, -0.12, delta * 2.5);
    this.rig.head.position.y = lerp(this.rig.head.position.y, -0.08, delta * 2);

    // Arms rest
    this.lerpArmsToBase(delta, 0.04);

    // ZZZ particles
    this.zzzTimer += delta;
    if (this.zzzTimer >= ZZZ_INTERVAL) {
      this.zzzTimer = 0;
      const wp = new THREE.Vector3();
      this.rig.head.getWorldPosition(wp);
      wp.x += 0.4;
      wp.y += 0.5;
      this.particles.spawnZzz(wp);
    }
  }

  private updatePetting(delta: number): void {
    this.updateIdle(delta);
    this.lerpArmsToBase(delta, 0.06);

    this.heartTimer += delta;
    if (this.heartTimer >= 0.35) {
      this.heartTimer = 0;
      const wp = new THREE.Vector3();
      this.rig.head.getWorldPosition(wp);
      wp.y += 0.6;
      for (let i = 0; i < 2; i++) this.particles.spawnHeart(wp);
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private lerpArmsToBase(delta: number, speed: number): void {
    this.rig.leftArm.position.lerp(this.leftPawBase, delta / speed);
    this.rig.rightArm.position.lerp(this.rightPawBase, delta / speed);
  }

  private triggerTypePaw(): void {
    this.typeSide = this.typeSide === 'left' ? 'right' : 'left';
    const isLeft = this.typeSide === 'left';
    const arm = isLeft ? this.rig.leftArm : this.rig.rightArm;
    const base = isLeft ? this.leftPawBase : this.rightPawBase;
    const flag = isLeft ? 'leftPawDown' : 'rightPawDown';

    if (this[flag]) return;
    this[flag] = true;

    // Snap paw down onto a random keycap
    const keyIdx = Math.floor(Math.random() * this.desk.keycaps.length);
    const key = this.desk.keycaps[keyIdx];
    const keyWorldPos = new THREE.Vector3();
    key.getWorldPosition(keyWorldPos);

    arm.position.set(keyWorldPos.x, base.y - 0.22, keyWorldPos.z + 0.05);

    // Depress the keycap
    const origY = key.position.y;
    key.position.y = origY - 0.032;

    setTimeout(() => {
      key.position.y = origY;
      this[flag] = false;
    }, 110);
  }

  private triggerMouseClick(): void {
    // Briefly push right arm down
    this.rig.rightArm.position.y -= 0.06;
    setTimeout(() => {
      if (this.state === 'mousing') {
        this.rig.rightArm.position.y = this.rightPawBase.y;
      }
    }, 90);
  }

  private updatePupils(): void {
    const dirX = (this.normX - 0.5) * 2;
    const dirY = -(this.normY - 0.5) * 2;
    const maxOff = 0.038;

    this.rig.leftPupil.position.x = lerp(
      this.rig.leftPupil.position.x,
      dirX * maxOff,
      0.08,
    );
    this.rig.leftPupil.position.y = lerp(
      this.rig.leftPupil.position.y,
      dirY * maxOff,
      0.08,
    );
    this.rig.rightPupil.position.x = lerp(
      this.rig.rightPupil.position.x,
      dirX * maxOff,
      0.08,
    );
    this.rig.rightPupil.position.y = lerp(
      this.rig.rightPupil.position.y,
      dirY * maxOff,
      0.08,
    );
  }

  private updateHeadLook(delta: number): void {
    const targetRotY = (this.normX - 0.5) * 0.25;
    const targetRotX = (this.normY - 0.5) * -0.15;
    this.rig.head.rotation.y = lerp(this.rig.head.rotation.y, targetRotY, delta * 3);
    this.rig.head.rotation.x = lerp(this.rig.head.rotation.x, targetRotX, delta * 3);
  }

  private enterSleep(): void {
    this.state = 'sleeping';
    this.breathPhase = 0;
    this.zzzTimer = ZZZ_INTERVAL * 0.5;
    this.showClosedEyes();
  }

  private wakeIfSleeping(): void {
    if (this.state === 'sleeping') {
      this.state = 'idle';
      this.showOpenEyes();
      this.rig.head.position.y = 0;
      this.rig.head.rotation.set(0, this.rig.head.rotation.y, 0);
      this.rig.body.position.y = this.rig.bodyBaseY;
    }
  }

  private showOpenEyes(): void {
    this.rig.leftEyeGroup.visible = true;
    this.rig.rightEyeGroup.visible = true;
    this.rig.leftEyeClosed.visible = false;
    this.rig.rightEyeClosed.visible = false;
    this.rig.leftEyeHappy.visible = false;
    this.rig.rightEyeHappy.visible = false;
  }

  private showClosedEyes(): void {
    this.rig.leftEyeGroup.visible = false;
    this.rig.rightEyeGroup.visible = false;
    this.rig.leftEyeClosed.visible = true;
    this.rig.rightEyeClosed.visible = true;
    this.rig.leftEyeHappy.visible = false;
    this.rig.rightEyeHappy.visible = false;
  }

  private showHappyEyes(): void {
    this.rig.leftEyeGroup.visible = false;
    this.rig.rightEyeGroup.visible = false;
    this.rig.leftEyeClosed.visible = false;
    this.rig.rightEyeClosed.visible = false;
    this.rig.leftEyeHappy.visible = true;
    this.rig.rightEyeHappy.visible = true;
  }
}
