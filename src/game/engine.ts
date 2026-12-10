import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AudioEngine } from './audio';
import { AIController, CarAgent, Effects3D } from './physics';
import { Track } from './track';
import {
  CameraMode,
  clamp,
  ControlInput,
  DIFFICULTIES,
  DifficultyKey,
  formatTime,
  GamePhase,
  HudSnapshot,
  LeaderboardEntry,
  TEAMS,
  TRACK_PRESETS,
  TrackKey,
  TrackPreset
} from './types';

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

const CAMERA_MODES: CameraMode[] = ['cockpit', 'tcam', 'sidepod', 'chase', 'overhead'];
const FIXED_DT = 1 / 120;

const _sdChange = new THREE.Vector3();
const _sdTemp = new THREE.Vector3();
const _sdTarget = new THREE.Vector3();

function smoothDampVec3(
  current: THREE.Vector3,
  target: THREE.Vector3,
  velocity: THREE.Vector3,
  smoothTime: number,
  dt: number
): void {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  _sdChange.copy(current).sub(target);
  _sdTarget.copy(target);
  _sdTemp.copy(velocity).addScaledVector(_sdChange, omega).multiplyScalar(dt);
  velocity.addScaledVector(_sdTemp, -omega).multiplyScalar(exp);
  current.copy(_sdTarget).add(_sdChange.add(_sdTemp).multiplyScalar(exp));
}

export class RaceEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private fog: THREE.FogExp2;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture | null = null;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private keyLightTarget: THREE.Object3D;

  public track: Track;
  private trackKey: TrackKey = 'costa';
  private fx: Effects3D;
  public audio: AudioEngine;

  private cars: CarAgent[] = [];
  private player: CarAgent | null = null;
  private aiControllers: AIController[] = [];

  private phase: GamePhase = 'MENU';
  private difficulty: DifficultyKey = 'medium';
  private totalLaps = 3;
  private cameraMode: CameraMode = 'cockpit';

  private raceTime = 0;
  private countdownTimer = 0;
  private litLights = 0;
  private lightsGreen = false;
  private greenFlashTimer = 0;
  private prevLap = 1;
  private wasInPit = false;

  private bannerText: string | null = null;
  private bannerTimer = 0;
  private camShake = 0;

  private skillFeed: { id: number; label: string; points: number; timer: number }[] = [];
  private skillNextId = 1;
  private totalScore = 0;
  private driftCool = 0;
  private slipCool = 0;
  private speedCool = 0;
  private nearMissCool = 0;

  private menuOrbitAngle = 0.65;
  private menuCamInit = false;
  private elapsed = 0;
  private windStreakTimer = 0;

  // First-person & side-to-side look-around + rival camera target state
  private watchCar: CarAgent | null = null;
  private sidepodSide = 1;
  private smoothSidepodSide = 1;
  private lookYaw = 0;
  private lookPitch = 0;
  private dragLookYaw = 0;
  private dragLookPitch = 0;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private keys = new Set<string>();
  private touchState = {
    left: false,
    right: false,
    gas: false,
    brake: false,
    drs: false,
    handbrake: false
  };

  private lastTimestamp = 0;
  private physicsAccum = 0;
  private hudEmitAccum = 0;
  private rafId = 0;
  private timerId = 0;
  private contextLost = false;
  private disposed = false;

  // Pre-allocated camera & physics vectors (zero GC in loop)
  private camPos = new THREE.Vector3(530, 12, 118);
  private camLook = new THREE.Vector3(562, 1, 105);
  private camPosVel = new THREE.Vector3();
  private camLookVel = new THREE.Vector3();
  private desiredCamPos = new THREE.Vector3();
  private desiredCamLook = new THREE.Vector3();
  private smoothBankRoll = 0;
  private smoothApexYaw = 0;
  private smoothPitchShift = 0;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initialPreset = TRACK_PRESETS[this.trackKey];
    const skyColor = new THREE.Color(initialPreset.fogColor);
    this.scene.background = skyColor;
    this.fog = new THREE.FogExp2(initialPreset.fogColor, initialPreset.fogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.12, 1950);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Circuit Lighting
    this.hemiLight = new THREE.HemisphereLight(initialPreset.hemiSky, initialPreset.hemiGround, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initialPreset.sunColor, initialPreset.sunIntensity);
    this.keyLight.position.set(590, 120, 210);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 20;
    this.keyLight.shadow.camera.far = 360;
    const shadowRange = 115;
    this.keyLight.shadow.camera.left = -shadowRange;
    this.keyLight.shadow.camera.right = shadowRange;
    this.keyLight.shadow.camera.top = shadowRange;
    this.keyLight.shadow.camera.bottom = -shadowRange;
    this.keyLight.shadow.bias = -0.0005;

    this.keyLightTarget = new THREE.Object3D();
    this.keyLightTarget.position.set(500, 0, 105);
    this.keyLight.target = this.keyLightTarget;
    this.scene.add(this.keyLight, this.keyLightTarget);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
    rimLight.position.set(-180, 90, -240);
    this.scene.add(rimLight);

    this.applyTrackAtmosphere(initialPreset);

    // Track & Effects
    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.track = new Track(maxAniso, this.trackKey);
    this.scene.add(this.track.group);

    this.fx = new Effects3D();
    this.scene.add(this.fx.group);

    this.audio = new AudioEngine();

    // Build initial preview grid on track for the 3D main menu backdrop
    this.setupGrid(0, 'medium', 3);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.30, 0.44, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);

    this.emitHud();
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private applyTrackAtmosphere(preset: TrackPreset): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(60, 24, 16);
    const posAttr = domeGeo.attributes.position;
    const cols = new Float32Array(posAttr.count * 3);
    const zenithCol = new THREE.Color(preset.skyZenith);
    const horizonCol = new THREE.Color(preset.skyHorizon);
    const groundCol = new THREE.Color(preset.hemiGround);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
      const yNorm = posAttr.getY(i) / 60;
      if (yNorm >= 0) {
        tmpCol.copy(horizonCol).lerp(zenithCol, Math.pow(yNorm, 0.65));
      } else {
        tmpCol.copy(horizonCol).lerp(groundCol, Math.min(1, Math.abs(yNorm) * 3.5));
      }
      cols[i * 3] = tmpCol.r;
      cols[i * 3 + 1] = tmpCol.g;
      cols[i * 3 + 2] = tmpCol.b;
    }
    domeGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    const sunOrbGeo = new THREE.SphereGeometry(5.5, 16, 12);
    const sunCol = new THREE.Color(preset.sunColor).multiplyScalar(3.2);
    const sunOrbMat = new THREE.MeshBasicMaterial({ color: sunCol });
    const sunOrb = new THREE.Mesh(sunOrbGeo, sunOrbMat);
    sunOrb.position.set(34, 19, 30);
    envScene.add(domeMesh, sunOrb);

    const newEnv = pmrem.fromScene(envScene, 0.028).texture;
    if (this.envTex) this.envTex.dispose();
    this.envTex = newEnv;
    this.scene.environment = newEnv;
    domeGeo.dispose();
    domeMat.dispose();
    sunOrbGeo.dispose();
    sunOrbMat.dispose();
    pmrem.dispose();

    this.scene.background = new THREE.Color(preset.fogColor);
    this.fog.color.setHex(preset.fogColor);
    this.fog.density = preset.fogDensity;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.keyLight.color.setHex(preset.sunColor);
    this.keyLight.intensity = preset.sunIntensity;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'RACING' && this.phase !== 'COUNTDOWN') return;
    this.isDraggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingLook) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.dragLookYaw = clamp(this.dragLookYaw + dx * 0.0052, -2.15, 2.15);
    this.dragLookPitch = clamp(this.dragLookPitch - dy * 0.0038, -0.45, 0.38);
  };

  private handlePointerUp = (): void => {
    this.isDraggingLook = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.resolution.set(w, h);
  };

  private setupGrid(teamIdx: number, difficulty: DifficultyKey, totalLaps: number): void {
    // Clean up existing cars
    for (const c of this.cars) {
      this.scene.remove(c.rig.group);
      c.rig.dispose();
    }
    this.cars = [];
    this.aiControllers = [];
    this.player = null;
    this.watchCar = null;
    this.fx.clear();

    this.difficulty = difficulty;
    this.totalLaps = totalLaps;
    const diffCfg = DIFFICULTIES[difficulty];

    const playerTeam = TEAMS[teamIdx] ?? TEAMS[0];
    const aiTeams = TEAMS.filter((_, i) => i !== teamIdx);

    // 7 AI cars ahead on grid positions 0..6, player starts P8 (gridIndex 7)
    for (let i = 0; i < 7; i++) {
      const car = new CarAgent(aiTeams[i], false, i, this.track);
      this.cars.push(car);
      this.aiControllers.push(new AIController(car, diffCfg, i));
      this.scene.add(car.rig.group);
    }

    const playerCar = new CarAgent(playerTeam, true, 7, this.track);
    this.cars.push(playerCar);
    this.player = playerCar;
    this.scene.add(playerCar.rig.group);

    this.track.setGantryLights(0, false);
  }

  public setTrack(trackKey: TrackKey, teamIdx = 0): void {
    if (trackKey === this.trackKey) return;
    this.trackKey = trackKey;
    const preset = TRACK_PRESETS[trackKey];
    this.applyTrackAtmosphere(preset);

    this.scene.remove(this.track.group);
    this.track.dispose();
    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.track = new Track(maxAniso, trackKey);
    this.scene.add(this.track.group);

    this.setupGrid(teamIdx, this.difficulty, this.totalLaps);
    this.menuCamInit = false;
    this.emitHud();
  }

  public startRace(teamIdx: number, difficulty: DifficultyKey, totalLaps: number, trackKey?: TrackKey): void {
    this.audio.init();
    if (trackKey && trackKey !== this.trackKey) {
      this.trackKey = trackKey;
      const preset = TRACK_PRESETS[trackKey];
      this.applyTrackAtmosphere(preset);
      this.scene.remove(this.track.group);
      this.track.dispose();
      const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      this.track = new Track(maxAniso, trackKey);
      this.scene.add(this.track.group);
    }
    this.setupGrid(teamIdx, difficulty, totalLaps);

    this.phase = 'COUNTDOWN';
    this.raceTime = 0;
    this.countdownTimer = 0;
    this.litLights = 0;
    this.lightsGreen = false;
    this.greenFlashTimer = 0;
    this.prevLap = 1;
    this.wasInPit = false;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.skillFeed = [];
    this.totalScore = 0;
    this.driftCool = 0;
    this.slipCool = 0;
    this.speedCool = 0;
    this.nearMissCool = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.dragLookYaw = 0;
    this.dragLookPitch = 0;
    this.watchCar = null;
    this.sidepodSide = 1;
    this.smoothSidepodSide = 1;
    this.physicsAccum = 0;
    this.camPosVel.set(0, 0, 0);
    this.camLookVel.set(0, 0, 0);
    this.smoothBankRoll = 0;
    this.smoothApexYaw = 0;
    this.smoothPitchShift = 0;

    if (this.player) {
      this.snapCameraToCar(this.player);
    }
    this.emitHud();
  }

  public pause(): void {
    if (this.phase === 'RACING' || this.phase === 'COUNTDOWN') {
      this.phase = 'PAUSED';
      this.audio.updateTelemetry({
        rpmRatio: 0, throttle: 0, brake: 0, slipAmount: 0,
        speedKmh: 0, gear: 'N', surface: 'asphalt', drsActive: false, active: false
      });
      this.emitHud();
    }
  }

  public resume(): void {
    if (this.phase === 'PAUSED') {
      this.physicsAccum = 0;
      this.lastTimestamp = performance.now();
      this.phase = this.countdownTimer < 4.5 && !this.lightsGreen ? 'COUNTDOWN' : 'RACING';
      this.emitHud();
    }
  }

  public showMenu(): void {
    this.phase = 'MENU';
    this.watchCar = null;
    this.physicsAccum = 0;
    this.audio.updateTelemetry({
      rpmRatio: 0, throttle: 0, brake: 0, slipAmount: 0,
      speedKmh: 0, gear: 'N', surface: 'asphalt', drsActive: false, active: false
    });
    this.bannerText = null;
    this.menuCamInit = false;
    this.camPosVel.set(0, 0, 0);
    this.camLookVel.set(0, 0, 0);
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public cycleCamera(): CameraMode {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.camPosVel.set(0, 0, 0);
    this.camLookVel.set(0, 0, 0);
    const camCar = this.watchCar ?? this.player;
    if (camCar && (this.cameraMode === 'cockpit' || this.cameraMode === 'tcam' || this.cameraMode === 'sidepod') && this.phase !== 'MENU') {
      this.snapCameraToCar(camCar);
    }
    this.emitHud();
    return this.cameraMode;
  }

  public cycleWatchCar(): string | null {
    const rivals = this.cars.filter((c) => !c.isPlayer);
    if (rivals.length === 0) return null;

    if (!this.watchCar) {
      // Pick the closest rival on track first so you immediately see close wheel-to-wheel action
      const p = this.player;
      let best = rivals[0];
      if (p) {
        let bestDist = Infinity;
        for (const r of rivals) {
          const d = Math.hypot(r.x - p.x, r.z - p.z);
          if (d < bestDist) {
            bestDist = d;
            best = r;
          }
        }
      }
      this.watchCar = best;
    } else {
      const idx = rivals.indexOf(this.watchCar);
      if (idx === -1 || idx >= rivals.length - 1) {
        this.watchCar = null;
      } else {
        this.watchCar = rivals[idx + 1];
      }
    }

    const camCar = this.watchCar ?? this.player;
    if (camCar && this.phase !== 'MENU') {
      this.snapCameraToCar(camCar);
    }
    this.emitHud();
    return this.watchCar ? this.watchCar.name : null;
  }

  public setKey(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  public setTouch(key: keyof RaceEngine['touchState'], active: boolean): void {
    this.touchState[key] = active;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private getPlayerInput(): ControlInput {
    const up = this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.touchState.gas;
    const down = this.keys.has('ArrowDown') || this.keys.has('KeyS') || this.touchState.brake;
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchState.left;
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchState.right;
    const handbrake = this.keys.has('Space') || this.touchState.handbrake;
    const drs = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchState.drs;

    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      handbrake,
      drs
    };
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private updateCountdown(dt: number): void {
    this.countdownTimer += dt;
    const newLit = Math.min(5, Math.floor(this.countdownTimer / 0.78) + 1);
    if (newLit !== this.litLights && this.countdownTimer < 4.55) {
      this.litLights = newLit;
      this.track.setGantryLights(this.litLights, false);
      this.audio.playTone(440, 0.14, 'square', 0.18);
    }

    if (this.countdownTimer >= 4.55) {
      this.litLights = 0;
      this.lightsGreen = true;
      this.greenFlashTimer = 1.6;
      this.track.setGantryLights(0, true);
      this.phase = 'RACING';
      this.audio.playTone(880, 0.34, 'sawtooth', 0.24);
      this.showBanner('LIGHTS OUT — GO!', 1.8);
      for (const c of this.cars) {
        c.lap = 1;
        c.lapStartTime = 0;
      }
      this.prevLap = 1;
    }

    const input = this.getPlayerInput();
    if (this.player) {
      const idleRev = 0.22 + input.throttle * 0.68;
      this.player.rpmRatio = idleRev;
      this.player.syncCountdownDisplay(dt, input.steer);
      this.audio.updateTelemetry({
        rpmRatio: idleRev,
        throttle: input.throttle,
        brake: input.brake,
        slipAmount: 0,
        speedKmh: 0,
        gear: 'N',
        surface: 'asphalt',
        drsActive: false,
        active: true
      });
    }
  }

  private resolveCarCollisions(): void {
    const circleRadius = 1.12;
    const offsetDist = 1.35;
    const minDist = circleRadius * 2;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        if (a.inPitStop || b.inPitStop) continue;

        const cdx = b.x - a.x;
        const cdz = b.z - a.z;
        if (cdx * cdx + cdz * cdz > 5.8 * 5.8) continue;

        const ca = Math.cos(a.angle);
        const sa = Math.sin(a.angle);
        const cb = Math.cos(b.angle);
        const sb = Math.sin(b.angle);

        let hit = false;
        let maxImpact = 0;

        for (const saSign of [-1, 1]) {
          const ax = a.x + ca * saSign * offsetDist;
          const az = a.z + sa * saSign * offsetDist;
          for (const sbSign of [-1, 1]) {
            const bx = b.x + cb * sbSign * offsetDist;
            const bz = b.z + sb * sbSign * offsetDist;
            const dx = bx - ax;
            const dz = bz - az;
            const d2 = dx * dx + dz * dz;
            if (d2 > 0.0001 && d2 < minDistSq) {
              const dist = Math.sqrt(d2);
              const nx = dx / dist;
              const nz = dz / dist;
              const overlap = minDist - dist;

              a.x -= nx * overlap * 0.28;
              a.z -= nz * overlap * 0.28;
              b.x += nx * overlap * 0.28;
              b.z += nz * overlap * 0.28;

              const rvx = b.vx - a.vx;
              const rvz = b.vz - a.vz;
              const velAlongNormal = rvx * nx + rvz * nz;

              if (velAlongNormal < 0) {
                const restitution = 0.28;
                const jImpulse = -(1 + restitution) * velAlongNormal * 0.5;
                a.vx -= jImpulse * nx;
                a.vz -= jImpulse * nz;
                b.vx += jImpulse * nx;
                b.vz += jImpulse * nz;
                a.vx *= 0.96;
                a.vz *= 0.96;
                b.vx *= 0.96;
                b.vz *= 0.96;
                hit = true;
                maxImpact = Math.max(maxImpact, -velAlongNormal);
              }
            }
          }
        }

        if (hit && maxImpact > 5.0) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          this.fx.spawnSparks(mx, my, mz, 10);
          if (a.isPlayer || b.isPlayer) {
            const sev = clamp(maxImpact / 30, 0.25, 1);
            this.audio.playCrash(sev);
            this.camShake = Math.max(this.camShake, sev * 0.30);
          }
        }
      }
    }
  }

  private stepRacePhysics(subDt: number): void {
    this.raceTime += subDt;

    const playerInput = this.getPlayerInput();
    for (const ai of this.aiControllers) {
      const inp = ai.computeInput(subDt, this.track, this.cars, this.totalLaps);
      ai.car.updatePhysics(subDt, inp, this.track, this.fx, this.raceTime, this.totalLaps, ai.speedMult, this.cars);
    }

    if (this.player) {
      const activeInput = this.player.finished
        ? { throttle: 0.25, brake: 0, steer: 0, handbrake: false, drs: false }
        : playerInput;

      this.player.updatePhysics(subDt, activeInput, this.track, this.fx, this.raceTime, this.totalLaps, 1.0, this.cars);
      if (this.player.lastBarrierImpact > 0) {
        this.audio.playCrash(this.player.lastBarrierImpact);
        this.camShake = Math.max(this.camShake, this.player.lastBarrierImpact * 0.32);
      }
    }

    this.resolveCarCollisions();
  }

  private updateRace(dt: number): void {
    if (this.greenFlashTimer > 0) {
      this.greenFlashTimer -= dt;
      if (this.greenFlashTimer <= 0) {
        this.lightsGreen = false;
        this.track.setGantryLights(0, false);
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    // Fixed-timestep substeps + smooth render interpolation eliminates frame-rate jitter
    this.physicsAccum = Math.min(this.physicsAccum + dt, 0.05);
    while (this.physicsAccum >= FIXED_DT) {
      for (let i = 0; i < this.cars.length; i++) {
        this.cars[i].capturePrevState();
      }
      this.stepRacePhysics(FIXED_DT);
      this.physicsAccum -= FIXED_DT;
    }

    const alpha = this.physicsAccum / FIXED_DT;
    for (let i = 0; i < this.cars.length; i++) {
      this.cars[i].interpolateVisual(alpha, dt);
    }

    if (this.player) {
      const activeInput = this.player.finished
        ? { throttle: 0.25, brake: 0, steer: 0, handbrake: false, drs: false }
        : this.getPlayerInput();

      if (this.player.inPitStop && !this.wasInPit) {
        this.wasInPit = true;
        this.audio.playPitWrench();
      } else if (!this.player.inPitStop && this.wasInPit) {
        this.wasInPit = false;
        this.audio.playPitWrench();
        this.showBanner('FRESH TIRES FITTED — GO!', 2.2);
      }

      if (this.player.lap > this.prevLap && this.player.lap <= this.totalLaps) {
        this.prevLap = this.player.lap;
        const isBest = Math.abs(this.player.lastLapTime - this.player.bestLap) < 0.01;
        this.audio.playLapChime(isBest);
        if (this.player.lap === this.totalLaps) {
          this.showBanner('FINAL LAP!', 2.2);
        }
      }

      const audioCar = this.watchCar ?? this.player;
      this.audio.updateTelemetry({
        rpmRatio: audioCar.rpmRatio,
        throttle: audioCar.isPlayer ? activeInput.throttle : (audioCar.rpmRatio > 0.35 ? 0.9 : 0.2),
        brake: audioCar.isPlayer ? activeInput.brake : 0,
        slipAmount: audioCar.inPitStop ? 0 : audioCar.slipAmount,
        speedKmh: audioCar.speed * 3.6,
        gear: audioCar.gear,
        surface: audioCar.surface,
        drsActive: audioCar.drsActive,
        active: true
      });

      if (this.player.finished) {
        for (const c of this.cars) {
          if (!c.finished) {
            const remaining = Math.max(20, this.totalLaps * this.track.totalLength - c.totalProgress);
            c.finishTime = this.raceTime + remaining / Math.max(48, c.speed);
            c.finished = true;
          }
        }
        this.phase = 'RESULTS';
        this.audio.updateTelemetry({
          rpmRatio: 0, throttle: 0, brake: 0, slipAmount: 0,
          speedKmh: 0, gear: 'N', surface: 'asphalt', drsActive: false, active: false
        });
        this.emitHud();
      }
    }

    this.updateSkills(dt);

    // Spawn 3D speed aero wind streaks around the viewed car above ~170 km/h
    const streakCar = this.watchCar ?? this.player;
    if (streakCar && streakCar.speed > 47 && !streakCar.inPitStop) {
      this.windStreakTimer -= dt;
      if (this.windStreakTimer <= 0) {
        this.windStreakTimer = streakCar.drsActive ? 0.013 : 0.021;
        const pCos = Math.cos(streakCar.visAngle);
        const pSin = Math.sin(streakCar.visAngle);
        const pRx = -pSin;
        const pRz = pCos;
        const fwdOff = 4 + Math.random() * 6;
        const latOff = (Math.random() - 0.5) * 6.4;
        const hOff = 0.35 + Math.random() * 1.25;
        this.fx.spawnWindStreak(
          streakCar.visX + pCos * fwdOff + pRx * latOff,
          streakCar.visY + hOff,
          streakCar.visZ + pSin * fwdOff + pRz * latOff,
          streakCar.vx,
          streakCar.vz,
          streakCar.drsActive
        );
      }
    }

    this.fx.update(dt);
  }

  private pushSkill(label: string, points: number): void {
    this.totalScore += points;
    this.skillFeed.unshift({ id: this.skillNextId++, label, points, timer: 2.2 });
    if (this.skillFeed.length > 3) this.skillFeed.length = 3;
  }

  private updateSkills(dt: number): void {
    for (let i = this.skillFeed.length - 1; i >= 0; i--) {
      this.skillFeed[i].timer -= dt;
      if (this.skillFeed[i].timer <= 0) {
        this.skillFeed.splice(i, 1);
      }
    }

    const p = this.player;
    if (!p || p.inPitStop || p.finished) return;

    this.driftCool = Math.max(0, this.driftCool - dt);
    this.slipCool = Math.max(0, this.slipCool - dt);
    this.speedCool = Math.max(0, this.speedCool - dt);
    this.nearMissCool = Math.max(0, this.nearMissCool - dt);

    const kmh = p.speed * 3.6;
    if (p.slipAmount > 0.28 && kmh > 85 && (p.surface === 'asphalt' || p.surface === 'curb') && this.driftCool <= 0) {
      this.pushSkill(p.slipAmount > 0.55 ? 'ULTIMATE DRIFT' : 'CLEAN DRIFT', p.slipAmount > 0.55 ? 350 : 200);
      this.driftCool = 2.6;
    }
    if (p.inSlipstream && kmh > 180 && this.slipCool <= 0) {
      this.pushSkill('SLIPSTREAM TOW', 150);
      this.slipCool = 3.2;
    }
    if (kmh >= 290 && this.speedCool <= 0) {
      this.pushSkill('BLISTERING SPEED', 250);
      this.speedCool = 4.5;
    }
    if (kmh > 140 && this.nearMissCool <= 0) {
      for (const other of this.cars) {
        if (other === p || other.inPitStop) continue;
        const d = Math.hypot(other.x - p.x, other.z - p.z);
        if (d > 2.6 && d < 4.8) {
          this.pushSkill('THREAD THE NEEDLE', 250);
          this.nearMissCool = 3.5;
          break;
        }
      }
    }
  }

  private snapCameraToCar(car: CarAgent): void {
    for (const c of this.cars) c.setFirstPersonCockpit(false);
    const cos = Math.cos(car.visAngle);
    const sin = Math.sin(car.visAngle);
    const rx = -sin;
    const rz = cos;
    if (this.cameraMode === 'cockpit') {
      car.setFirstPersonCockpit(true);
      this.camPos.set(car.visX - cos * 0.02, car.visY + 0.815, car.visZ - sin * 0.02);
      this.camLook.set(car.visX + cos * 14, car.visY + 0.62, car.visZ + sin * 14);
    } else if (this.cameraMode === 'tcam') {
      this.camPos.set(car.visX - cos * 0.38, car.visY + 1.24, car.visZ - sin * 0.38);
      this.camLook.set(car.visX + cos * 24, car.visY + 0.80, car.visZ + sin * 24);
    } else if (this.cameraMode === 'sidepod') {
      const s = this.smoothSidepodSide;
      this.camPos.set(
        car.visX - cos * 0.34 + rx * (s * 0.96),
        car.visY + 0.92,
        car.visZ - sin * 0.34 + rz * (s * 0.96)
      );
      this.camLook.set(
        car.visX + cos * 6.5 + rx * (s * 0.42),
        car.visY + 0.42,
        car.visZ + sin * 6.5 + rz * (s * 0.42)
      );
    } else if (this.cameraMode === 'chase') {
      this.camPos.set(car.visX - cos * 8.1, car.visY + 2.95, car.visZ - sin * 8.1);
      this.camLook.set(car.visX + cos * 15, car.visY + 0.92, car.visZ + sin * 15);
    } else {
      this.camPos.set(car.visX - cos * 12, car.visY + 42, car.visZ - sin * 12);
      this.camLook.set(car.visX + cos * 10, car.visY, car.visZ + sin * 10);
    }
    this.camPosVel.set(0, 0, 0);
    this.camLookVel.set(0, 0, 0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'MENU') {
      for (const c of this.cars) c.setFirstPersonCockpit(false);
      // Hero showcase orbit around the 8 detailed F1 cars parked on the starting grid
      this.menuOrbitAngle += dt * 0.22;
      const pivotX = 505;
      const pivotZ = 105;
      const radius = 26 + Math.sin(this.menuOrbitAngle * 0.6) * 5;
      const height = 4.2 + Math.sin(this.menuOrbitAngle * 0.9) * 1.6;
      this.desiredCamPos.set(
        pivotX + Math.cos(this.menuOrbitAngle) * radius,
        height,
        pivotZ + Math.sin(this.menuOrbitAngle) * (radius * 0.72)
      );
      this.desiredCamLook.set(500, 1.0, 105);

      if (!this.menuCamInit) {
        this.camPos.copy(this.desiredCamPos);
        this.camLook.copy(this.desiredCamLook);
        this.menuCamInit = true;
      } else {
        smoothDampVec3(this.camPos, this.desiredCamPos, this.camPosVel, 0.28, dt);
        smoothDampVec3(this.camLook, this.desiredCamLook, this.camLookVel, 0.22, dt);
      }

      this.camera.up.set(0, 1, 0);
      const nextMenuFov = THREE.MathUtils.damp(this.camera.fov, 52, 4.5, dt);
      if (Math.abs(nextMenuFov - this.camera.fov) > 0.005) {
        this.camera.fov = nextMenuFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      this.keyLightTarget.position.set(500, 0, 105);
      this.keyLight.position.set(590, 120, 210);
      return;
    }

    const car = this.watchCar ?? this.player;
    if (!car) return;

    const isCockpit = this.cameraMode === 'cockpit';
    for (const c of this.cars) {
      c.setFirstPersonCockpit(isCockpit && c === car);
    }

    // Smooth look-around damping (Q = look left, E = look right, or mouse-drag across both sides)
    const qDown = this.keys.has('KeyQ');
    const eDown = this.keys.has('KeyE');
    if (qDown && !eDown) this.sidepodSide = -1;
    else if (eDown && !qDown) this.sidepodSide = 1;
    else if (this.isDraggingLook && Math.abs(this.dragLookYaw) > 0.28) {
      this.sidepodSide = this.dragLookYaw < 0 ? -1 : 1;
    }
    this.smoothSidepodSide = THREE.MathUtils.damp(this.smoothSidepodSide, this.sidepodSide, 8.5, dt);

    if (!this.isDraggingLook) {
      this.dragLookYaw = THREE.MathUtils.damp(this.dragLookYaw, 0, 7.5, dt);
      this.dragLookPitch = THREE.MathUtils.damp(this.dragLookPitch, 0, 7.5, dt);
    }
    const keyTargetYaw = (eDown ? 1.48 : 0) - (qDown ? 1.48 : 0);
    const targetYaw = clamp(keyTargetYaw + this.dragLookYaw, -2.15, 2.15);
    this.lookYaw = THREE.MathUtils.damp(this.lookYaw, targetYaw, 10.5, dt);
    this.lookPitch = THREE.MathUtils.damp(this.lookPitch, this.dragLookPitch, 10.5, dt);

    const cos = Math.cos(car.visAngle);
    const sin = Math.sin(car.visAngle);
    const rx = -sin;
    const rz = cos;

    let targetFov = 68;
    let targetBankRoll = 0;
    let lockPosition = false;
    let posSmoothTime = 0.10;
    let lookSmoothTime = 0.055;

    if (this.cameraMode === 'cockpit') {
      lockPosition = true;
      const speedNorm = clamp(car.speed / 102, 0, 1);
      const latSway = clamp(car.gForceLat * 0.015, -0.052, 0.052);
      // G-force head surge & subtle high-speed/kerb helmet visor shake
      const longHeadShift = clamp(-car.longGForce * 0.008, -0.026, 0.036);
      const longHeadDip = clamp(-car.longGForce * 0.0045, -0.014, 0.020);
      const aeroBuffetY = speedNorm > 0.52
        ? Math.sin(this.elapsed * 52) * Math.pow((speedNorm - 0.52) / 0.48, 1.4) * 0.0048
        : 0;
      const aeroBuffetX = speedNorm > 0.58
        ? Math.cos(this.elapsed * 37) * Math.pow((speedNorm - 0.58) / 0.42, 1.4) * 0.0042
        : 0;
      const eyeX = car.visX + cos * (-0.02 + longHeadShift) + rx * (latSway + aeroBuffetX);
      const eyeY = car.visY + 0.815 - longHeadDip + car.visHeave * 0.92 + aeroBuffetY;
      const eyeZ = car.visZ + sin * (-0.02 + longHeadShift) + rz * (latSway + aeroBuffetX);
      this.desiredCamPos.set(eyeX, eyeY, eyeZ);

      // Smoothly damped head look-into-apex & braking/elevation pitch blended with Q/E or drag
      this.smoothApexYaw = THREE.MathUtils.damp(this.smoothApexYaw, car.steerAngle * 0.36, 9.5, dt);
      this.smoothPitchShift = THREE.MathUtils.damp(
        this.smoothPitchShift,
        Math.sin(this.lookPitch) * 9.5 + car.rig.bodyGroup.rotation.z * 7.6 - longHeadDip * 4.5,
        11.0,
        dt
      );
      const headAngle = car.visAngle + this.lookYaw + this.smoothApexYaw;
      this.desiredCamLook.set(
        eyeX + Math.cos(headAngle) * 14,
        eyeY - 0.195 + this.smoothPitchShift,
        eyeZ + Math.sin(headAngle) * 14
      );
      lookSmoothTime = 0.028;
      targetFov = 86 + speedNorm * 13 + (car.drsActive ? 5.0 : 0);
      targetBankRoll = clamp(car.gForceLat * 0.013, -0.052, 0.052);
    } else if (this.cameraMode === 'tcam') {
      lockPosition = true;
      const speedNorm = clamp(car.speed / 102, 0, 1);
      this.desiredCamPos.set(car.visX - cos * 0.38, car.visY + 1.24 + car.visHeave * 0.65, car.visZ - sin * 0.38);
      const headAngle = car.visAngle + this.lookYaw * 0.85;
      this.desiredCamLook.set(
        car.visX + Math.cos(headAngle) * 24,
        car.visY + 0.80 + Math.sin(this.lookPitch) * 10,
        car.visZ + Math.sin(headAngle) * 24
      );
      lookSmoothTime = 0.038;
      targetFov = 70 + speedNorm * 8 + (car.drsActive ? 4.0 : 0);
    } else if (this.cameraMode === 'sidepod') {
      // Shoulder / Sidepod Tire Cam: frames the spinning front tire, wishbones, pushrods & side-by-side rivals
      lockPosition = true;
      const speedNorm = clamp(car.speed / 102, 0, 1);
      const s = this.smoothSidepodSide;
      const mountX = car.visX - cos * 0.34 + rx * (s * 0.98);
      const mountY = car.visY + 0.90 + car.visHeave * 0.72;
      const mountZ = car.visZ - sin * 0.34 + rz * (s * 0.98);
      this.desiredCamPos.set(mountX, mountY, mountZ);

      const panOffset = this.isDraggingLook ? this.dragLookYaw * 0.8 : 0;
      const aimAngle = car.visAngle + panOffset - s * 0.08;
      this.desiredCamLook.set(
        mountX + Math.cos(aimAngle) * 10 - rx * (s * 0.24),
        car.visY + 0.42 + Math.sin(this.lookPitch) * 5.5 + car.rig.bodyGroup.rotation.z * 4.2,
        mountZ + Math.sin(aimAngle) * 10 - rz * (s * 0.24)
      );
      lookSmoothTime = 0.032;
      targetFov = 78 + speedNorm * 11 + (car.drsActive ? 4.5 : 0);
      targetBankRoll = clamp(car.gForceLat * 0.010, -0.038, 0.038);
    } else if (this.cameraMode === 'chase') {
      const speedNorm = clamp(car.speed / 100, 0, 1);
      const hasVel = car.speed > 10;
      const velAngle = hasVel ? Math.atan2(car.vz, car.vx) : car.visAngle;
      let dAng = velAngle - car.visAngle;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const followAngle = car.visAngle + clamp(dAng, -0.45, 0.45) * 0.40 + this.lookYaw * 1.05;
      const fCos = Math.cos(followAngle);
      const fSin = Math.sin(followAngle);

      const accelSurge = clamp(car.longGForce * 0.20, -0.65, 0.58);
      const backDist = 7.9 + speedNorm * 2.1 + accelSurge;
      const upHeight = 2.85 + speedNorm * 0.42;
      this.desiredCamPos.set(car.visX - fCos * backDist, car.visY + upHeight, car.visZ - fSin * backDist);
      this.desiredCamLook.set(car.visX + cos * 15, car.visY + 0.92, car.visZ + sin * 15);
      posSmoothTime = 0.082;
      lookSmoothTime = 0.052;
      targetFov = 62 + speedNorm * 14 + (car.drsActive ? 4.5 : 0);
      targetBankRoll = clamp(car.gForceLat * 0.011, -0.04, 0.04);
    } else {
      // overhead angled chase
      this.desiredCamPos.set(car.visX - cos * 12 + rx * 2, car.visY + 42, car.visZ - sin * 12 + rz * 2);
      this.desiredCamLook.set(car.visX + cos * 10, car.visY, car.visZ + sin * 10);
      targetFov = 54;
      posSmoothTime = 0.14;
      lookSmoothTime = 0.09;
    }

    if (lockPosition) {
      this.camPos.copy(this.desiredCamPos);
      smoothDampVec3(this.camLook, this.desiredCamLook, this.camLookVel, lookSmoothTime, dt);
    } else {
      smoothDampVec3(this.camPos, this.desiredCamPos, this.camPosVel, posSmoothTime, dt);
      smoothDampVec3(this.camLook, this.desiredCamLook, this.camLookVel, lookSmoothTime, dt);
    }

    if (this.camShake > 0.001) {
      this.camShake = Math.max(0, this.camShake - dt * 2.2);
      const sx = Math.sin(this.elapsed * 46) * this.camShake * 0.55;
      const sy = Math.cos(this.elapsed * 58) * this.camShake * 0.45;
      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sx);
    } else {
      this.camera.position.copy(this.camPos);
    }

    this.smoothBankRoll = THREE.MathUtils.damp(this.smoothBankRoll, targetBankRoll, 8.5, dt);
    this.camera.up.set(rx * this.smoothBankRoll, 1, rz * this.smoothBankRoll).normalize();

    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.005) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.camLook);

    // Keep shadow frustum anchored along sun angle around viewed car
    this.keyLightTarget.position.set(car.visX, car.visY, car.visZ);
    this.keyLight.position.set(car.visX + 88, car.visY + 115, car.visZ + 92);
  }

  private getSortedStandings(): CarAgent[] {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  private emitHud(): void {
    const standings = this.getSortedStandings();
    const playerPos = this.player ? standings.indexOf(this.player) + 1 : 8;
    const leaderProgress = standings[0]?.totalProgress ?? 0;

    const leaderboard: LeaderboardEntry[] = standings.map((c, idx) => {
      let gapText = 'LEADER';
      if (this.phase === 'RESULTS') {
        const diff = c.finishTime - standings[0].finishTime;
        gapText = idx === 0 ? formatTime(c.finishTime) : `+${diff.toFixed(2)}s`;
      } else if (idx > 0) {
        const distDiff = Math.max(0, leaderProgress - c.totalProgress);
        gapText = `+${(distDiff / 56).toFixed(1)}s`;
      }
      return {
        code: c.code,
        name: c.name,
        teamName: c.team.name,
        color: c.team.color,
        isPlayer: c.isPlayer,
        gapText,
        bestLap: c.bestLap,
        finishTime: c.finishTime
      };
    });

    const p = this.player;
    const viewCar = this.watchCar ?? p;
    this.onHudUpdate({
      phase: this.phase,
      trackKey: this.trackKey,
      position: playerPos,
      lap: p ? clamp(p.lap, 1, this.totalLaps) : 1,
      totalLaps: this.totalLaps,
      currentLapTime: p && this.phase === 'RACING' ? Math.max(0, this.raceTime - p.lapStartTime) : 0,
      bestLapTime: p ? p.bestLap : Infinity,
      speedKmh: viewCar ? Math.round(viewCar.speed * 3.6) : 0,
      gear: viewCar ? viewCar.gear : 'N',
      rpmRatio: viewCar ? viewCar.rpmRatio : 0.16,
      drsCharge: viewCar ? viewCar.drsCharge : 100,
      drsActive: viewCar ? viewCar.drsActive : false,
      tireHealth: viewCar ? viewCar.tireHealth : 100,
      inPitStop: p ? p.inPitStop : false,
      pitTimer: p ? p.pitTimer : 0,
      litLights: this.litLights,
      lightsGreen: this.lightsGreen,
      showLights: this.phase === 'COUNTDOWN' || this.greenFlashTimer > 0,
      bannerText: this.bannerText,
      cameraMode: this.cameraMode,
      watchTargetName: this.watchCar ? this.watchCar.name : null,
      inSlipstream: viewCar ? viewCar.inSlipstream : false,
      gForceLat: viewCar ? viewCar.gForceLat : 0,
      skillFeed: this.skillFeed.map(({ id, label, points }) => ({ id, label, points })),
      totalScore: this.totalScore,
      leaderboard,
      minimapDots: this.cars.map((c) => ({
        x: c.x,
        z: c.z,
        color: c.team.color,
        isPlayer: c.isPlayer
      }))
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.timerId = window.setTimeout(() => this.tick(performance.now()), 80);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number): void => {
    if (this.disposed) return;

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase !== 'PAUSED') {
      this.elapsed += dt;
      this.track.update(dt, this.elapsed);
    }

    if (this.phase === 'COUNTDOWN') {
      this.updateCountdown(dt);
    } else if (this.phase === 'RACING') {
      this.updateRace(dt);
    }

    this.updateCamera(dt);

    if (!this.contextLost) {
      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.timerId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.track.dispose();
    this.fx.dispose();
    for (const c of this.cars) c.rig.dispose();
    if (this.envTex) this.envTex.dispose();
    if (this.bloomPass) this.bloomPass.dispose();
    if (this.composer) this.composer.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
