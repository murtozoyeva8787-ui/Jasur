import * as THREE from 'three';
import { createF1CarRig, CarMeshRig } from './carModel';
import { SurfaceType, Track } from './track';
import { clamp, ControlInput, DifficultyConfig, lerp, normalizeAngle, TeamDef } from './types';

/* ============================================================================
   3D INSTANCED PARTICLES & SKID MARKS (Zero GC in Loop)
============================================================================ */
interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

export class Effects3D {
  public group = new THREE.Group();

  private readonly maxSkids = 600;
  private skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;

  private readonly maxSmoke = 220;
  private smokeMesh: THREE.InstancedMesh;
  private smokePool: ParticleItem[] = [];
  private smokeCursor = 0;

  private readonly maxSparks = 140;
  private sparkMesh: THREE.InstancedMesh;
  private sparkPool: ParticleItem[] = [];
  private sparkCursor = 0;

  private readonly maxStreaks = 72;
  private streakMesh: THREE.InstancedMesh;
  private streakPool: ParticleItem[] = [];
  private streakCursor = 0;

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  constructor() {
    // Skid marks
    const skidGeo = new THREE.PlaneGeometry(0.36, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0d11,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    this.geos.push(skidGeo);
    this.mats.push(skidMat);

    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;

    // Tire smoke & gravel dust
    const smokeGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.geos.push(smokeGeo);
    this.mats.push(smokeMat);

    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, this.maxSmoke);
    this.smokeMesh.frustumCulled = false;

    // Sparks
    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.45);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.geos.push(sparkGeo);
    this.mats.push(sparkMat);

    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, this.maxSparks);
    this.sparkMesh.frustumCulled = false;

    // High-speed aero wind streaks
    const streakGeo = new THREE.BoxGeometry(0.035, 0.035, 2.8);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    this.geos.push(streakGeo);
    this.mats.push(streakMat);

    this.streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, this.maxStreaks);
    this.streakMesh.frustumCulled = false;

    for (let i = 0; i < this.maxSmoke; i++) {
      this.smokePool.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        size: 0.001, grow: 1, life: 0, maxLife: 1, r: 0.9, g: 0.9, b: 0.9
      });
    }
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkPool.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        size: 0.001, grow: 0, life: 0, maxLife: 1, r: 1, g: 0.85, b: 0.25
      });
    }
    for (let i = 0; i < this.maxStreaks; i++) {
      this.streakPool.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        size: 0.001, grow: 0, life: 0, maxLife: 1, r: 0.9, g: 0.95, b: 1
      });
    }

    this.group.add(this.skidMesh, this.smokeMesh, this.sparkMesh, this.streakMesh);
    this.clear();
  }

  public clear(): void {
    this.dummy.position.set(0, -100, 0);
    this.dummy.scale.setScalar(0.0001);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.maxSkids; i++) this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;

    this.tmpColor.setRGB(0.9, 0.9, 0.9);
    for (let i = 0; i < this.maxSmoke; i++) {
      this.smokePool[i].active = false;
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
      this.smokeMesh.setColorAt(i, this.tmpColor);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;

    this.tmpColor.setRGB(1.0, 0.85, 0.25);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkPool[i].active = false;
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      this.sparkMesh.setColorAt(i, this.tmpColor);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;

    this.tmpColor.setRGB(0.88, 0.94, 1.0);
    for (let i = 0; i < this.maxStreaks; i++) {
      this.streakPool[i].active = false;
      this.streakMesh.setMatrixAt(i, this.dummy.matrix);
      this.streakMesh.setColorAt(i, this.tmpColor);
    }
    this.streakMesh.instanceMatrix.needsUpdate = true;
    if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
  }

  public addSkid(x: number, y: number, z: number, angle: number): void {
    this.dummy.position.set(x, y + 0.045, z);
    this.dummy.rotation.set(0, -angle + Math.PI / 2, 0);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
  }

  public spawnSmoke(x: number, y: number, z: number, vx: number, vz: number, r: number, g: number, b: number): void {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.maxSmoke;
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.4;
    p.y = y + 0.25;
    p.z = z + (Math.random() - 0.5) * 0.4;
    p.vx = vx + (Math.random() - 0.5) * 2.5;
    p.vy = 1.4 + Math.random() * 1.4;
    p.vz = vz + (Math.random() - 0.5) * 2.5;
    p.size = 0.55;
    p.grow = 2.6;
    p.life = 0.45;
    p.maxLife = 0.45;
    p.r = r;
    p.g = g;
    p.b = b;
  }

  public spawnSparks(x: number, y: number, z: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
      const ang = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 16;
      p.active = true;
      p.x = x;
      p.y = y + 0.4;
      p.z = z;
      p.vx = Math.cos(ang) * spd;
      p.vy = 3 + Math.random() * 6;
      p.vz = Math.sin(ang) * spd;
      p.size = 1;
      p.grow = 0;
      p.life = 0.22 + Math.random() * 0.14;
      p.maxLife = 0.36;
      p.r = 1;
      p.g = Math.random() > 0.35 ? 0.88 : 0.48;
      p.b = 0.18;
    }
  }

  public spawnFloorSparks(x: number, y: number, z: number, vx: number, vz: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = y + 0.11;
      p.z = z + (Math.random() - 0.5) * 0.45;
      p.vx = -vx * (0.28 + Math.random() * 0.18) + (Math.random() - 0.5) * 4.5;
      p.vy = 0.7 + Math.random() * 2.4;
      p.vz = -vz * (0.28 + Math.random() * 0.18) + (Math.random() - 0.5) * 4.5;
      p.size = 0.85;
      p.grow = 0;
      p.life = 0.14 + Math.random() * 0.12;
      p.maxLife = 0.26;
      p.r = 1;
      p.g = Math.random() > 0.3 ? 0.84 : 0.45;
      p.b = 0.14;
    }
  }

  public spawnWindStreak(x: number, y: number, z: number, vx: number, vz: number, drs: boolean): void {
    const p = this.streakPool[this.streakCursor];
    this.streakCursor = (this.streakCursor + 1) % this.maxStreaks;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = -vx * 0.22;
    p.vy = 0;
    p.vz = -vz * 0.22;
    p.size = 1;
    p.grow = 0;
    p.life = 0.16;
    p.maxLife = 0.16;
    if (drs) {
      p.r = 0.35;
      p.g = 0.82;
      p.b = 1.0;
    } else {
      p.r = 0.92;
      p.g = 0.96;
      p.b = 1.0;
    }
  }

  public update(dt: number): void {
    let smokeDirty = false;
    for (let i = 0; i < this.maxSmoke; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      smokeDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 0.92;
      p.vz *= 0.92;
      p.size += p.grow * dt;
      const scale = p.size * (p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 2, p.life * 3, 0);
      this.dummy.scale.setScalar(Math.max(0.01, scale));
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.setRGB(p.r, p.g, p.b);
      this.smokeMesh.setColorAt(i, this.tmpColor);
    }
    if (smokeDirty) {
      this.smokeMesh.instanceMatrix.needsUpdate = true;
      if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;
    }

    let sparkDirty = false;
    for (let i = 0; i < this.maxSparks; i++) {
      const p = this.sparkPool[i];
      if (!p.active) continue;
      sparkDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const scale = clamp(p.life / p.maxLife, 0.1, 1);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.setRGB(p.r, p.g, p.b);
      this.sparkMesh.setColorAt(i, this.tmpColor);
    }
    if (sparkDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }

    let streakDirty = false;
    for (let i = 0; i < this.maxStreaks; i++) {
      const p = this.streakPool[i];
      if (!p.active) continue;
      streakDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.streakMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const scale = clamp(p.life / p.maxLife, 0.15, 1);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
      this.dummy.scale.set(1, 1, scale * 1.25);
      this.dummy.updateMatrix();
      this.streakMesh.setMatrixAt(i, this.dummy.matrix);
      this.tmpColor.setRGB(p.r, p.g, p.b);
      this.streakMesh.setColorAt(i, this.tmpColor);
    }
    if (streakDirty) {
      this.streakMesh.instanceMatrix.needsUpdate = true;
      if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}

/* ============================================================================
   3D CAR AGENT (Physics, Surface, Pit Stop, Smooth Interpolation & Rig Sync)
============================================================================ */
export class CarAgent {
  public team: TeamDef;
  public isPlayer: boolean;
  public gridIndex: number;
  public name: string;
  public code: string;

  public x: number;
  public y: number;
  public z: number;
  public angle: number;
  public vx = 0;
  public vz = 0;
  public slope = 0;

  // Previous substep pose for smooth render interpolation
  private prevX: number;
  private prevY: number;
  private prevZ: number;
  private prevAngle: number;
  private prevWheelSpin = 0;

  // Interpolated visual pose (read by mesh + cockpit/chase cameras)
  public visX: number;
  public visY: number;
  public visZ: number;
  public visAngle: number;
  public visHeave = 0;
  private visSlope = 0;
  private visRoll = 0;
  private visPitch = 0;
  private visSteer = 0;
  private visFlapRot = 0.24;
  private visHelmetYaw = 0;
  private visFlame = 0;
  private visRpm = 0.16;

  private smoothedSteerInput = 0;
  private rumblePhase = 0;
  private rumbleAmp = 0;
  private wheelHopPhase = 0;
  private visHopFL = 0;
  private visHopFR = 0;
  private visHopRL = 0;
  private visHopRR = 0;
  private visCamberF = 0.032;
  private visCamberR = 0.022;
  private visWriggleSteer = 0;
  private visWriggleYaw = 0;
  private visWriggleRoll = 0;
  private plankSparkTimer = 0;

  public steerAngle = 0;
  public speed = 0;
  public gear = 'N';
  public rpmRatio = 0.16;
  public wheelSpin = 0;
  public bodyRoll = 0;
  public bodyPitch = 0;

  public s: number;
  public lastS: number;
  public hintIdx = -1;
  public totalProgress: number;
  public lap = 0;
  public lapStartTime = 0;
  public bestLap = Infinity;
  public lastLapTime = 0;
  public finished = false;
  public finishTime = 0;

  public tireHealth = 100;
  public drsCharge = 100;
  public drsActive = false;
  public pitTimer = 0;
  public inPitStop = false;
  public pitCooldown = 0;
  public surface: SurfaceType = 'asphalt';
  public slipAmount = 0;
  public inSlipstream = false;
  public gForceLat = 0;
  public longGForce = 0;
  public brakeTemp = 0;
  public lastBarrierImpact = 0;
  private prevForwardVel = 0;
  private skidEmitTimer = 0;
  private flameTimer = 0;
  private lastBraking = false;

  public rig: CarMeshRig;

  constructor(team: TeamDef, isPlayer: boolean, gridIndex: number, track: Track) {
    this.team = team;
    this.isPlayer = isPlayer;
    this.gridIndex = gridIndex;
    this.name = isPlayer ? 'YOU' : team.driver;
    this.code = isPlayer ? 'YOU' : team.code;

    const slot = track.getGridSlot(gridIndex);
    this.x = slot.x;
    this.y = slot.y;
    this.z = slot.z;
    this.angle = slot.angle;
    this.prevX = slot.x;
    this.prevY = slot.y;
    this.prevZ = slot.z;
    this.prevAngle = slot.angle;
    this.visX = slot.x;
    this.visY = slot.y;
    this.visZ = slot.z;
    this.visAngle = slot.angle;
    this.s = slot.s;
    this.lastS = slot.s;
    this.totalProgress = slot.initialProgress;

    this.rig = createF1CarRig(team, gridIndex);
    this.applyVisualTransform(0.016);
  }

  public capturePrevState(): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevZ = this.z;
    this.prevAngle = this.angle;
    this.prevWheelSpin = this.wheelSpin;
  }

  public updatePhysics(
    dt: number,
    input: ControlInput,
    track: Track,
    fx: Effects3D,
    raceTime: number,
    totalLaps: number,
    aiSpeedMult = 1.0,
    allCars?: CarAgent[]
  ): void {
    this.lastBarrierImpact = 0;
    if (this.inPitStop) {
      const pb = track.pitBox;
      this.pitTimer -= dt;
      this.vx *= Math.exp(-8.5 * dt);
      this.vz *= Math.exp(-8.5 * dt);
      this.x = THREE.MathUtils.damp(this.x, pb.x, 8.5, dt);
      this.y = THREE.MathUtils.damp(this.y, 0, 12, dt);
      this.z = THREE.MathUtils.damp(this.z, pb.z, 8.5, dt);
      const angDiff = normalizeAngle(-this.angle);
      this.angle = normalizeAngle(this.angle + angDiff * (1 - Math.exp(-9 * dt)));
      this.speed = Math.hypot(this.vx, this.vz);
      this.rpmRatio = 0.22 + Math.sin(raceTime * 22) * 0.035;
      this.gForceLat = THREE.MathUtils.damp(this.gForceLat, 0, 10, dt);
      this.longGForce = THREE.MathUtils.damp(this.longGForce, 0, 10, dt);
      this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, 0, 9, dt);
      this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, 0, 9, dt);
      this.lastBraking = true;
      if (this.pitTimer <= 0) {
        this.inPitStop = false;
        this.tireHealth = 100;
        this.drsCharge = 100;
        this.pitCooldown = 14;
        this.angle = 0;
        this.vx = 18;
        this.vz = 0;
      }
      return;
    }

    if (this.pitCooldown > 0) this.pitCooldown -= dt;

    const surfData = track.getSurfaceAt(this.x, this.z, this.hintIdx);
    this.surface = surfData.surface;
    const info = surfData.info;
    this.hintIdx = info.idx;
    this.y = THREE.MathUtils.damp(this.y, info.interpY, 26, dt);
    this.slope = THREE.MathUtils.damp(this.slope, info.interpSlope, 16, dt);

    let ds = info.s - this.lastS;
    if (ds < -track.totalLength * 0.5) ds += track.totalLength;
    if (ds > track.totalLength * 0.5) ds -= track.totalLength;
    this.totalProgress += ds;
    this.lastS = info.s;
    this.s = info.s;

    const computedLap = Math.floor(this.totalProgress / track.totalLength) + 1;
    if (computedLap > this.lap && this.totalProgress >= 0) {
      if (this.lap >= 1) {
        const lapDuration = raceTime - this.lapStartTime;
        if (lapDuration > 5) {
          this.lastLapTime = lapDuration;
          if (lapDuration < this.bestLap) this.bestLap = lapDuration;
        }
      }
      this.lap = computedLap;
      this.lapStartTime = raceTime;
      if (this.lap > totalLaps && !this.finished) {
        this.finished = true;
        this.finishTime = raceTime;
      }
    }

    // Check Pit Box Entry (glides softly into stall instead of snapping)
    if (this.surface === 'pit' && this.pitCooldown <= 0 && this.tireHealth < 94) {
      const pb = track.pitBox;
      if (Math.abs(this.x - pb.x) < pb.halfLen && Math.abs(this.z - pb.z) < pb.halfWidth) {
        this.inPitStop = true;
        this.pitTimer = 3.0;
        this.lastBraking = true;
        return;
      }
    }

    // DRS Boost
    if (input.drs && this.drsCharge > 4 && input.throttle > 0.2 && this.surface !== 'pit') {
      this.drsActive = true;
      this.drsCharge = Math.max(0, this.drsCharge - 32 * dt);
    } else {
      this.drsActive = false;
      this.drsCharge = Math.min(100, this.drsCharge + 14 * dt);
    }

    const tireFactor = 0.56 + 0.44 * Math.pow(this.tireHealth / 100, 0.72);
    let surfGrip = 1.0;
    let surfDrag = 0.0;
    if (this.surface === 'curb') {
      surfGrip = 0.93;
      surfDrag = 0.12;
    } else if (this.surface === 'grass') {
      surfGrip = 0.56;
      surfDrag = 2.6;
    } else if (this.surface === 'gravel') {
      surfGrip = 0.46;
      surfDrag = 3.8;
    }

    // Slipstream / Aerodynamic Tow detection behind rival cars
    let slipstreamFound = false;
    if (allCars && this.speed > 32 && this.surface !== 'pit') {
      const fCos = Math.cos(this.angle);
      const fSin = Math.sin(this.angle);
      for (let i = 0; i < allCars.length; i++) {
        const other = allCars[i];
        if (other === this || other.inPitStop) continue;
        const dx = other.x - this.x;
        const dz = other.z - this.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < 28 * 28 && distSq > 4.5 * 4.5) {
          const fwdDist = dx * fCos + dz * fSin;
          const latDist = Math.abs(-dx * fSin + dz * fCos);
          if (fwdDist > 4.5 && fwdDist < 28 && latDist < 2.3) {
            slipstreamFound = true;
            break;
          }
        }
      }
    }
    this.inSlipstream = slipstreamFound;

    // Real-life V10 F1 Speed-Dependent Ground-Effect & Wing Downforce
    const speedRatioAero = clamp(this.speed / 100, 0, 1.22);
    const drsAeroTrim = this.drsActive ? 0.82 : 1.0;
    const downforceFactor = 1.0 + 1.98 * Math.pow(speedRatioAero, 1.92) * drsAeroTrim;

    // Longitudinal Weight Transfer (trail-braking front bite vs low-gear power exit)
    const brakeBite = input.brake > 0.1 && this.speed > 10 ? 1.18 : 1.0;

    // Crisp, direct F1 steering rack with smooth damping
    const rackRate = this.isPlayer
      ? (Math.abs(input.steer) < 0.05 ? 18.0 : 15.0)
      : 15.5;
    this.smoothedSteerInput = THREE.MathUtils.damp(this.smoothedSteerInput, input.steer, rackRate, dt);
    const steerLockMax = lerp(0.48, 0.34, clamp((this.speed - 25) / 68, 0, 1));
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, this.smoothedSteerInput * steerLockMax, 20, dt);

    // Steering BEFORE momentum projection (generates authentic cornering slip)
    const preSpeed = Math.hypot(this.vx, this.vz);
    const preFwd = this.vx * Math.cos(this.angle) + this.vz * Math.sin(this.angle);
    const lowSpeedFactor = clamp(preSpeed / 11, 0, 1);
    const highSpeedDamp = 1.0 - 0.32 * clamp((preSpeed - 36) / 62, 0, 1);
    const handbrakeTurnBoost = input.handbrake ? 1.28 : 1.0;
    const steerSign = preFwd >= -1 ? 1 : -1;
    const turnRate =
      2.82 *
      lowSpeedFactor *
      highSpeedDamp *
      handbrakeTurnBoost *
      brakeBite *
      (0.76 + 0.24 * tireFactor) *
      clamp(0.88 + 0.14 * downforceFactor, 0.88, 1.28);

    const prevAngle = this.angle;
    this.angle = normalizeAngle(this.angle + this.smoothedSteerInput * turnRate * steerSign * dt);
    const yawRate = normalizeAngle(this.angle - prevAngle) / Math.max(dt, 0.001);

    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const rx = -sin;
    const rz = cos;

    let forwardVel = this.vx * cos + this.vz * sin;
    let lateralVel = this.vx * rx + this.vz * rz;

    const slipBoost = this.inSlipstream ? 1.07 : 1.0;
    const baseMaxSpeed = (this.isPlayer ? 102 : 99 * aiSpeedMult) * slipBoost;
    const maxSpeed =
      (this.drsActive ? baseMaxSpeed * 1.125 : baseMaxSpeed) *
      (this.surface === 'pit' ? 0.36 : 1.0);
    const accelPower =
      (this.isPlayer ? 74 : 69 * aiSpeedMult) *
      (this.drsActive ? 1.24 : 1.0) *
      (this.inSlipstream ? 1.12 : 1.0);

    if (input.throttle > 0) {
      const speedRatio = clamp(forwardVel / maxSpeed, 0, 1.12);
      const torqueCurve = 1.0 - 0.48 * speedRatio * speedRatio;
      const tractionCap = lerp(0.86, 1.0, clamp(forwardVel / 22, 0, 1)) * (0.7 + 0.3 * tireFactor);
      const shiftCut = this.flameTimer > 0.115 ? 0.55 : 1.0;
      forwardVel += input.throttle * accelPower * torqueCurve * tractionCap * shiftCut * dt;
    }

    // F1 Carbon-Ceramic Braking scales strongly with aero downforce load
    if (input.brake > 0) {
      if (forwardVel > 3.5) {
        const brakeDecel = 90 * (0.85 + 0.44 * downforceFactor) * tireFactor;
        forwardVel -= input.brake * brakeDecel * dt;
        this.brakeTemp = clamp(this.brakeTemp + dt * 3.2 * clamp(forwardVel / 65, 0.2, 1.25), 0, 1);
      } else {
        forwardVel -= input.brake * 26 * dt;
      }
    } else {
      this.brakeTemp = clamp(this.brakeTemp - dt * (0.55 + speedRatioAero * 1.6), 0, 1);
    }

    if (input.handbrake && forwardVel > 4) {
      forwardVel -= 32 * dt;
    }

    // Quadratic Aero Drag (reduced by DRS and Slipstream Tow) + Rolling Resistance
    const dragMult = (this.drsActive ? 0.76 : 1.0) * (this.inSlipstream ? 0.75 : 1.0);
    const aeroDrag = 0.0022 * dragMult * forwardVel * Math.abs(forwardVel);
    const rollDrag = (0.038 + surfDrag) * forwardVel;
    forwardVel -= (aeroDrag + rollDrag) * dt;
    forwardVel = clamp(forwardVel, -20, maxSpeed * 1.06);

    // Lateral Tire Grip + low-gear V10 throttle oversteer & countersteer self-alignment
    const powerOversteer =
      input.throttle > 0.75 && this.speed < 48 && Math.abs(this.smoothedSteerInput) > 0.42 ? 0.85 : 1.0;
    const rearInstability = (input.handbrake ? 0.34 : 1.0) * powerOversteer;
    const maxLatAccel = 144 * downforceFactor * surfGrip * tireFactor * rearInstability;
    const maxGripDelta = maxLatAccel * dt;
    const preSlip = Math.abs(lateralVel);
    if (Math.abs(lateralVel) <= maxGripDelta) {
      lateralVel *= Math.exp(-9.4 * surfGrip * dt);
    } else {
      lateralVel -= Math.sign(lateralVel) * maxGripDelta;
      lateralVel *= Math.exp(-2.6 * surfGrip * dt);
    }
    const lateralExcess = Math.max(0, preSlip - maxGripDelta * 1.06);

    if (preSlip > 4 && !input.handbrake && Math.abs(this.smoothedSteerInput) < 0.2 && this.speed > 18) {
      const velAngle = Math.atan2(this.vz, this.vx);
      const slipAng = normalizeAngle(velAngle - this.angle);
      this.angle = normalizeAngle(this.angle + clamp(slipAng, -0.35, 0.35) * dt * 2.2);
    }

    this.vx = forwardVel * cos + lateralVel * rx;
    this.vz = forwardVel * sin + lateralVel * rz;

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Outer Safety Barrier Collision
    const postInfo = track.getClosestInfo(this.x, this.z, this.hintIdx);
    if (postInfo.distXZ > track.barrierRadius - 1.6 && this.surface !== 'pit') {
      const s = postInfo.sample;
      const sign = postInfo.signedOffset >= 0 ? 1 : -1;
      const maxR = track.barrierRadius - 1.6;
      this.x = s.x + s.nx * sign * maxR;
      this.z = s.z + s.nz * sign * maxR;
      const vDotN = this.vx * (s.nx * sign) + this.vz * (s.nz * sign);
      if (vDotN > 0) {
        this.vx -= 1.28 * vDotN * (s.nx * sign);
        this.vz -= 1.28 * vDotN * (s.nz * sign);
        this.vx *= 0.78;
        this.vz *= 0.78;
        if (vDotN > 9) {
          fx.spawnSparks(this.x, this.y, this.z, 12);
          this.lastBarrierImpact = clamp(vDotN / 35, 0.25, 1);
        }
      }
    }

    this.speed = Math.hypot(this.vx, this.vz);
    this.slipAmount = THREE.MathUtils.damp(this.slipAmount, clamp(lateralExcess / 17, 0, 1), 14, dt);
    const rawLatG = clamp((this.speed * yawRate) / 9.81, -5.5, 5.5);
    this.gForceLat = THREE.MathUtils.damp(this.gForceLat, rawLatG, 11, dt);
    const instantLongG = ((forwardVel - this.prevForwardVel) / Math.max(dt, 0.005)) / 9.81;
    this.longGForce = THREE.MathUtils.damp(this.longGForce, clamp(instantLongG, -5.5, 3.2), 10, dt);
    this.prevForwardVel = forwardVel;
    this.wheelSpin += (forwardVel / 0.37) * dt;

    // Suspension Pitch & Roll with smooth weight transfer
    const targetRoll = clamp(this.gForceLat * 0.016, -0.062, 0.062);
    const targetPitch = clamp((-this.longGForce * 0.0085) + (input.brake - input.throttle * 0.6) * 0.012, -0.032, 0.04);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 9.5, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 9.5, dt);

    // Tire wear
    const wearRate = (this.isPlayer ? 0.60 : 0.44) * (1 + this.slipAmount * 2.5 + (this.surface === 'gravel' ? 1.6 : 0));
    if (this.totalProgress > 0 && !this.finished) {
      this.tireHealth = Math.max(8, this.tireHealth - wearRate * dt);
    }

    // 7-Speed Close-Ratio V10 Gearbox & 19,000 RPM Range
    const speedKmh = this.speed * 3.6;
    const prevGear = this.gear;
    if (forwardVel < -1.5) {
      this.gear = 'R';
      this.rpmRatio = clamp(Math.abs(forwardVel) / 20, 0.2, 0.9);
    } else if (this.speed < 1.2 && input.throttle < 0.05) {
      this.gear = 'N';
      this.rpmRatio = 0.18;
    } else {
      const gearThresholds = [0, 78, 134, 188, 238, 286, 334, 435];
      let g = 1;
      for (let i = 1; i <= 7; i++) {
        if (speedKmh >= gearThresholds[i - 1]) g = i;
      }
      this.gear = String(g);
      const lowT = gearThresholds[g - 1] * 0.68;
      const highT = gearThresholds[g];
      this.rpmRatio = clamp((speedKmh - lowT) / (highT - lowT), 0.34, 0.99);
    }

    if (this.gear !== prevGear && Number(this.gear) > 1) {
      this.flameTimer = 0.16;
    } else if (this.flameTimer > 0) {
      this.flameTimer = Math.max(0, this.flameTimer - dt);
    }

    // 3D Skid Marks & Tire Smoke / Gravel Dust
    this.skidEmitTimer -= dt;
    if (this.slipAmount > 0.14 && this.speed > 12 && (this.surface === 'asphalt' || this.surface === 'curb')) {
      if (this.skidEmitTimer <= 0) {
        this.skidEmitTimer = 0.035;
        const rlx = this.x - 1.56 * cos - 1.0 * rx;
        const rlz = this.z - 1.56 * sin - 1.0 * rz;
        const rrx = this.x - 1.56 * cos + 1.0 * rx;
        const rrz = this.z - 1.56 * sin + 1.0 * rz;
        fx.addSkid(rlx, this.y, rlz, this.angle);
        fx.addSkid(rrx, this.y, rrz, this.angle);
        fx.spawnSmoke(rlx, this.y, rlz, -this.vx * 0.1, -this.vz * 0.1, 0.88, 0.9, 0.94);
      }
    } else if ((this.surface === 'gravel' || this.surface === 'grass') && this.speed > 9) {
      if (this.skidEmitTimer <= 0) {
        this.skidEmitTimer = 0.045;
        const rrx = this.x - 1.56 * cos + 1.0 * rx;
        const rrz = this.z - 1.56 * sin + 1.0 * rz;
        if (this.surface === 'gravel') {
          fx.spawnSmoke(rrx, this.y, rrz, -this.vx * 0.15, -this.vz * 0.15, 0.76, 0.68, 0.54);
        } else {
          fx.spawnSmoke(rrx, this.y, rrz, -this.vx * 0.15, -this.vz * 0.15, 0.42, 0.58, 0.32);
        }
      }
    }

    // Titanium Underbody Plank Sparks at high aero compression / kerbs / crests
    this.plankSparkTimer -= dt;
    if (
      this.speed > 76 &&
      (this.surface === 'curb' || Math.abs(this.slope) > 0.032 || this.drsActive) &&
      this.plankSparkTimer <= 0
    ) {
      this.plankSparkTimer = this.surface === 'curb' ? 0.055 : 0.11;
      fx.spawnFloorSparks(this.x - 1.35 * cos, this.y, this.z - 1.35 * sin, this.vx, this.vz, 3);
    }

    this.lastBraking = input.brake > 0.1 || this.surface === 'pit';
  }

  public setFirstPersonCockpit(active: boolean): void {
    this.rig.helmetGroup.visible = !active;
    this.rig.haloGroup.visible = !active;
  }

  public syncCountdownDisplay(dt: number, steerInput: number): void {
    this.smoothedSteerInput = THREE.MathUtils.damp(this.smoothedSteerInput, steerInput, 12, dt);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, this.smoothedSteerInput * 0.44, 16, dt);
    this.lastBraking = true;
    this.interpolateVisual(1, dt);
  }

  public interpolateVisual(alpha: number, renderDt: number): void {
    const a = clamp(alpha, 0, 1);
    this.visX = lerp(this.prevX, this.x, a);
    this.visY = lerp(this.prevY, this.y, a);
    this.visZ = lerp(this.prevZ, this.z, a);
    this.visAngle = normalizeAngle(this.prevAngle + normalizeAngle(this.angle - this.prevAngle) * a);

    const safeDt = Math.max(renderDt, 0.001);
    const spinInterp = lerp(this.prevWheelSpin, this.wheelSpin, a);

    // Phase-continuous road, kerb & high-speed aero vibration + independent wheel/chassis wriggle
    const speedNorm = clamp(this.speed / 100, 0, 1);
    const surfIntensity =
      this.surface === 'curb' && this.speed > 5
        ? 1.0
        : this.surface === 'gravel' && this.speed > 5
        ? 1.38
        : this.surface === 'grass' && this.speed > 5
        ? 1.15
        : 0;
    const targetRumbleAmp =
      surfIntensity > 0
        ? 0.015 * surfIntensity
        : speedNorm > 0.55
        ? 0.0055 * Math.pow((speedNorm - 0.55) / 0.45, 1.4)
        : 0;
    this.rumbleAmp = THREE.MathUtils.damp(this.rumbleAmp, targetRumbleAmp, 15, safeDt);
    this.rumblePhase += safeDt * (24 + this.speed * 0.36);
    this.wheelHopPhase += safeDt * (32 + this.speed * 0.52);

    const rumbleOffset = Math.sin(this.rumblePhase) * this.rumbleAmp;
    const aeroSquat = -0.036 * Math.pow(speedNorm, 2);
    this.visHeave = THREE.MathUtils.damp(this.visHeave, aeroSquat + rumbleOffset, 18, safeDt);
    this.visSlope = THREE.MathUtils.damp(this.visSlope, this.slope, 14, safeDt);
    this.visRoll = THREE.MathUtils.damp(this.visRoll, this.bodyRoll, 14, safeDt);
    this.visPitch = THREE.MathUtils.damp(this.visPitch, this.bodyPitch, 14, safeDt);
    this.visSteer = THREE.MathUtils.damp(this.visSteer, this.steerAngle, 20, safeDt);
    this.visFlapRot = THREE.MathUtils.damp(this.visFlapRot, this.drsActive ? -0.36 : 0.24, 14, safeDt);
    this.visHelmetYaw = THREE.MathUtils.damp(this.visHelmetYaw, -this.visSteer * 0.58, 12, safeDt);
    const targetFlame = this.flameTimer > 0 ? 0.95 : (this.drsActive && this.rpmRatio > 0.8 ? 0.42 : 0);
    this.visFlame = THREE.MathUtils.damp(this.visFlame, targetFlame, 18, safeDt);
    this.visRpm = THREE.MathUtils.damp(this.visRpm, this.rpmRatio, 18, safeDt);

    // 4-wheel suspension hop + cornering load & braking squat + tire/steering wriggle
    const hopBase =
      (0.009 * Math.pow(speedNorm, 1.35) + 0.030 * surfIntensity) *
      (this.inPitStop ? 0 : 1);
    const cornerLoad = clamp(this.gForceLat / 4.5, -1, 1);
    const brakeSquat = this.lastBraking && this.speed > 14 ? clamp(-this.longGForce / 4.0, 0, 1) : 0;

    const targetHopFL =
      Math.sin(this.wheelHopPhase) * hopBase +
      Math.cos(this.wheelHopPhase * 1.73) * hopBase * 0.45 -
      cornerLoad * 0.015 -
      brakeSquat * 0.014;
    const targetHopFR =
      Math.sin(this.wheelHopPhase + 1.65) * hopBase +
      Math.cos(this.wheelHopPhase * 1.73 + 2.1) * hopBase * 0.45 +
      cornerLoad * 0.015 -
      brakeSquat * 0.014;
    const targetHopRL =
      Math.sin(this.wheelHopPhase + 3.05) * hopBase * 0.92 -
      cornerLoad * 0.012 +
      brakeSquat * 0.011;
    const targetHopRR =
      Math.sin(this.wheelHopPhase + 4.7) * hopBase * 0.92 +
      cornerLoad * 0.012 +
      brakeSquat * 0.011;

    this.visHopFL = THREE.MathUtils.damp(this.visHopFL, clamp(targetHopFL, -0.025, 0.042), 24, safeDt);
    this.visHopFR = THREE.MathUtils.damp(this.visHopFR, clamp(targetHopFR, -0.025, 0.042), 24, safeDt);
    this.visHopRL = THREE.MathUtils.damp(this.visHopRL, clamp(targetHopRL, -0.024, 0.038), 24, safeDt);
    this.visHopRR = THREE.MathUtils.damp(this.visHopRR, clamp(targetHopRR, -0.024, 0.038), 24, safeDt);

    this.visCamberF = THREE.MathUtils.damp(this.visCamberF, 0.034 - cornerLoad * 0.022, 16, safeDt);
    this.visCamberR = THREE.MathUtils.damp(this.visCamberR, 0.022 - cornerLoad * 0.015, 16, safeDt);

    // Mechanical tire & steering-rack wriggle on high-speed bumps, kerbs, slip, and braking
    const wriggleEnv =
      (speedNorm * 0.42 +
        surfIntensity * 0.95 +
        this.slipAmount * 1.05 +
        brakeSquat * 0.65) *
      (this.speed > 5 && !this.inPitStop ? 1 : 0);
    const steerOsc =
      Math.sin(this.wheelHopPhase * 0.68) * 0.018 +
      Math.cos(this.wheelHopPhase * 1.24) * 0.010;
    const yawOsc =
      Math.sin(this.wheelHopPhase * 0.44 + 0.8) * 0.011 +
      Math.cos(this.wheelHopPhase * 0.89) * 0.006;
    const rollOsc = Math.sin(this.wheelHopPhase * 0.82) * 0.013;

    this.visWriggleSteer = THREE.MathUtils.damp(this.visWriggleSteer, steerOsc * wriggleEnv, 22, safeDt);
    this.visWriggleYaw = THREE.MathUtils.damp(this.visWriggleYaw, yawOsc * wriggleEnv, 18, safeDt);
    this.visWriggleRoll = THREE.MathUtils.damp(this.visWriggleRoll, rollOsc * wriggleEnv, 20, safeDt);

    this.applyVisualTransform(spinInterp);
  }

  private applyVisualTransform(spinAngle: number): void {
    const g = this.rig.group;
    g.position.set(this.visX, this.visY, this.visZ);
    g.rotation.set(0, -this.visAngle, 0);

    this.rig.bodyGroup.position.y = this.visHeave;
    this.rig.bodyGroup.rotation.z = this.visSlope + this.visPitch;
    this.rig.bodyGroup.rotation.x = this.visRoll + this.visWriggleRoll;
    this.rig.bodyGroup.rotation.y = this.visWriggleYaw;

    // Front wheels, cockpit F1 steering wheel + gloved hands, driver helmet head turn & wheel spin
    const netSteer = this.visSteer + this.visWriggleSteer;
    this.rig.flPivot.rotation.y = -netSteer;
    this.rig.frPivot.rotation.y = -netSteer;
    this.rig.steeringWheel.rotation.x = netSteer * 1.45;
    this.rig.helmetGroup.rotation.y = this.visHelmetYaw;

    const hubs = this.rig.wheelHubs;
    if (hubs.length === 4) {
      hubs[0].position.y = this.visHopFL;
      hubs[0].rotation.x = this.visCamberF;
      hubs[1].position.y = this.visHopFR;
      hubs[1].rotation.x = -this.visCamberF;
      hubs[2].position.y = 0.39 + this.visHopRL;
      hubs[2].rotation.x = this.visCamberR;
      hubs[3].position.y = 0.39 + this.visHopRR;
      hubs[3].rotation.x = -this.visCamberR;
    }

    for (const w of this.rig.wheelMeshes) {
      w.rotation.z = -spinAngle;
    }

    // Articulate DRS rear flap & Rear Wingtip Condensation Ribbons at high speed
    this.rig.drsFlap.rotation.z = this.visFlapRot;

    const speedCondense = clamp((this.speed - 56) / 30, 0, 1);
    const cornerLoadBoost = clamp(Math.abs(this.gForceLat) * 0.14, 0, 0.35);
    const trailOpacity = speedCondense * (0.28 + cornerLoadBoost) * (this.drsActive ? 1.25 : 1.0);
    this.rig.wingtipMat.opacity = clamp(trailOpacity, 0, 0.52);
    for (const trail of this.rig.wingtipTrails) {
      trail.scale.set(0.65 + speedCondense * 0.85, 1, 1);
    }

    // Brake / ERS rear LED glow
    this.rig.rearLightMat.emissiveIntensity = this.lastBraking ? 3.8 : 0.45;

    // Carbon-Ceramic Brake Rotor Orange Glow under heavy braking
    for (const bm of this.rig.brakeDiscMats) {
      bm.emissiveIntensity = this.brakeTemp * 4.2;
    }

    // Progressive Cockpit Steering Wheel 9-LED Shift Strip (Green -> Red -> Cyan)
    const ledCount = this.rig.shiftLedMats.length;
    const activeLeds = Math.round(clamp((this.visRpm - 0.30) / 0.65, 0, 1) * ledCount);
    for (let li = 0; li < ledCount; li++) {
      const m = this.rig.shiftLedMats[li];
      if (li < activeLeds) {
        m.color.setHex(li < 3 ? 0x22c55e : li < 6 ? 0xef4444 : 0x38bdf8);
      } else {
        m.color.setHex(0x1e293b);
      }
    }

    // Live Steering Wheel OLED Telemetry Display (player car only)
    if (this.isPlayer) {
      this.rig.updateWheelTelemetry(
        this.speed * 3.6,
        this.gear,
        this.visRpm,
        this.drsActive,
        this.drsCharge,
        this.tireHealth
      );
    }

    // Dynamic Exhaust Flame on Upshift / DRS High RPM
    this.rig.exhaustFlameMat.opacity = this.visFlame;
    this.rig.exhaustFlameMat.color.setHex(this.flameTimer > 0 ? 0xf97316 : 0x38bdf8);
    this.rig.exhaustFlame.scale.set(0.7 + this.visFlame * 0.8, 1, 1);

    // Tire compound color hint by wear
    const stripeHex = this.tireHealth > 55 ? 0xef4444 : (this.tireHealth > 28 ? 0xfacc15 : 0x94a3b8);
    for (const m of this.rig.tireStripeMats) {
      m.color.setHex(stripeHex);
      m.emissive.setHex(stripeHex);
    }
  }
}

/* ============================================================================
   AI CONTROLLER (Smooth Spline Tracking, Graceful Overtakes, Proportional Throttle)
============================================================================ */
export class AIController {
  public car: CarAgent;
  private cfg: DifficultyConfig;
  private skill: number;
  public speedMult: number;
  private preferredOffset: number;
  private currentOffset: number;
  private mistakeTimer = 0;
  private mistakeDuration = 0.5;
  private mistakeSteerBias = 0;

  private smoothSteer = 0;
  private smoothThrottle = 0;
  private smoothBrake = 0;
  private smoothTargetSpeed = 88;
  private evadeTimer = 0;
  private evadeSide = 0;
  private tmpTarget = { x: 0, y: 0, z: 0 };

  constructor(car: CarAgent, difficultyCfg: DifficultyConfig, index: number) {
    this.car = car;
    this.cfg = difficultyCfg;
    this.skill = difficultyCfg.aiSkillBase + (index / 7) * difficultyCfg.aiSkillSpread;
    this.speedMult = difficultyCfg.aiSpeedMult * (0.95 + (index % 4) * 0.025);
    this.preferredOffset = ((index % 3) - 1) * 2.4;
    this.currentOffset = this.preferredOffset;
  }

  public computeInput(dt: number, track: Track, allCars: CarAgent[], totalLaps: number): ControlInput {
    const car = this.car;

    if (this.mistakeTimer > 0) {
      this.mistakeTimer = Math.max(0, this.mistakeTimer - dt);
    } else if (Math.random() < this.cfg.mistakeChance * dt * 0.22 && car.speed > 42) {
      this.mistakeDuration = 0.65 + Math.random() * 0.45;
      this.mistakeTimer = this.mistakeDuration;
      this.mistakeSteerBias = (Math.random() - 0.5) * 0.28;
    }

    if (this.evadeTimer > 0) this.evadeTimer = Math.max(0, this.evadeTimer - dt);

    const wantPit = car.tireHealth < 24 && car.lap < totalLaps && car.pitCooldown <= 0;
    const lookDist = clamp(20 + car.speed * 0.48, 20, 58);

    let targetOffset = this.preferredOffset;
    let blockedAhead = false;
    let sideRepel = 0;

    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);

    for (const other of allCars) {
      if (other === car || other.inPitStop) continue;
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 24) {
        const fwd = dx * cos + dz * sin;
        const lat = -dx * sin + dz * cos;
        if (fwd > 2.5 && fwd < 22 && Math.abs(lat) < 4.4) {
          blockedAhead = true;
          if (this.evadeTimer <= 0) {
            this.evadeSide = lat > 0 ? -1 : 1;
            this.evadeTimer = 1.1; // Lock chosen overtake side smoothly to prevent oscillation
          }
          targetOffset = this.evadeSide * 5.6;
        } else if (Math.abs(fwd) <= 5.0 && Math.abs(lat) < 4.2) {
          const push = (1 - Math.abs(lat) / 4.2) * 3.8;
          sideRepel += (lat >= 0 ? -push : push);
        }
      }
    }

    if (!blockedAhead && this.evadeTimer > 0 && Math.abs(this.evadeSide) > 0) {
      targetOffset = lerp(this.preferredOffset, this.evadeSide * 4.4, clamp(this.evadeTimer, 0, 1));
    }
    targetOffset = clamp(targetOffset + sideRepel, -6.4, 6.4);
    this.currentOffset = THREE.MathUtils.damp(this.currentOffset, targetOffset, 3.8, dt);

    let targetX = 0;
    let targetZ = 0;
    if (wantPit && car.s > track.totalLength - 340 && car.s < track.totalLength - 55) {
      if (car.x < 470) {
        targetX = track.pitBox.x;
        targetZ = track.pitBox.z;
      } else {
        targetX = 670;
        targetZ = 110;
      }
    } else {
      track.getPositionAtS(car.s + lookDist, this.currentOffset, this.tmpTarget);
      targetX = this.tmpTarget.x;
      targetZ = this.tmpTarget.z;
    }

    const desiredAngle = Math.atan2(targetZ - car.z, targetX - car.x);
    const angleErr = normalizeAngle(desiredAngle - car.angle);
    let rawSteer = clamp(angleErr * 2.15, -1, 1);
    if (this.mistakeTimer > 0) {
      // Smooth bell-curve envelope so slight driver corrections never twitch sharply
      const bell = Math.sin((this.mistakeTimer / this.mistakeDuration) * Math.PI);
      rawSteer = clamp(rawSteer + this.mistakeSteerBias * bell, -1, 1);
    }
    this.smoothSteer = THREE.MathUtils.damp(this.smoothSteer, rawSteer, 11, dt);

    let maxCurv = 0;
    for (let d = 10; d <= 96; d += 8) {
      const sAhead = track.getSampleAtS(car.s + d);
      if (sAhead.absCurv > maxCurv) maxCurv = sAhead.absCurv;
    }

    const gripScale = 0.65 + 0.35 * (car.tireHealth / 100);
    const cornerSpeedLimit = maxCurv > 0.0018
      ? clamp((0.68 / Math.sqrt(maxCurv)) * this.skill * gripScale * 4.05, 31, 98)
      : 101;

    let rawTargetSpeed = cornerSpeedLimit;
    if (blockedAhead) rawTargetSpeed = Math.min(rawTargetSpeed, 76);
    if (wantPit && car.surface === 'pit') rawTargetSpeed = 22;
    this.smoothTargetSpeed = THREE.MathUtils.damp(this.smoothTargetSpeed, rawTargetSpeed, 6.8, dt);

    const speedDiff = this.smoothTargetSpeed - car.speed;
    let rawThrottle = 0;
    let rawBrake = 0;
    if (speedDiff >= -1.2) {
      rawThrottle = clamp((speedDiff + 2.5) / 6.0, 0.2, 1);
    } else {
      rawBrake = clamp((-speedDiff - 1.2) / 14.0, 0, 1);
    }

    this.smoothThrottle = THREE.MathUtils.damp(this.smoothThrottle, rawThrottle, 9.5, dt);
    this.smoothBrake = THREE.MathUtils.damp(this.smoothBrake, rawBrake, 10.5, dt);

    const drs = maxCurv < 0.002 && car.speed > 65 && car.drsCharge > 40;
    return {
      throttle: this.smoothThrottle,
      brake: this.smoothBrake,
      steer: this.smoothSteer,
      handbrake: false,
      drs
    };
  }
}
