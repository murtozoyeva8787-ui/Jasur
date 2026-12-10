import * as THREE from 'three';
import { clamp, lerp, normalizeAngle, TRACK_PRESETS, TrackKey, TrackPreset } from './types';

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  s: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  slope: number;
  curvature: number;
  absCurv: number;
  gravelLeft: boolean;
  gravelRight: boolean;
}

export interface ClosestTrackInfo {
  idx: number;
  sample: TrackSample;
  distXZ: number;
  signedOffset: number;
  s: number;
  interpY: number;
  interpSlope: number;
}

export type SurfaceType = 'asphalt' | 'curb' | 'gravel' | 'grass' | 'pit';

const CIRCUIT_CONTROL_POINTS: Record<TrackKey, { x: number; z: number }[]> = {
  costa: [
    { x: 562.5, z: 105 },
    { x: 687.5, z: 105 },
    { x: 780,   z: 109 },
    { x: 860,   z: 150 },
    { x: 880,   z: 225 },
    { x: 825,   z: 295 },
    { x: 715,   z: 327.5 },
    { x: 640,   z: 387.5 },
    { x: 735,   z: 460 },
    { x: 820,   z: 530 },
    { x: 785,   z: 607.5 },
    { x: 685,   z: 577.5 },
    { x: 595,   z: 495 },
    { x: 485,   z: 560 },
    { x: 370,   z: 522.5 },
    { x: 240,   z: 570 },
    { x: 125,   z: 500 },
    { x: 105,   z: 380 },
    { x: 120,   z: 255 },
    { x: 172.5, z: 145 },
    { x: 262.5, z: 105 },
    { x: 362.5, z: 105 },
    { x: 462.5, z: 105 }
  ],
  silverstone: [
    { x: 562.5, z: 105 },
    { x: 687.5, z: 105 },
    { x: 810,   z: 114 },
    { x: 892,   z: 180 },
    { x: 868,   z: 258 },
    { x: 758,   z: 296 },
    { x: 848,   z: 376 },
    { x: 752,   z: 446 },
    { x: 848,   z: 530 },
    { x: 780,   z: 625 },
    { x: 600,   z: 650 },
    { x: 400,   z: 650 },
    { x: 225,   z: 622 },
    { x: 145,   z: 536 },
    { x: 228,   z: 452 },
    { x: 118,   z: 356 },
    { x: 96,    z: 218 },
    { x: 168,   z: 124 },
    { x: 262.5, z: 105 },
    { x: 362.5, z: 105 },
    { x: 462.5, z: 105 }
  ],
  monza: [
    { x: 562.5, z: 105 },
    { x: 705,   z: 105 },
    { x: 830,   z: 108 },
    { x: 865,   z: 146 },
    { x: 916,   z: 148 },
    { x: 958,   z: 214 },
    { x: 965,   z: 325 },
    { x: 908,   z: 432 },
    { x: 808,   z: 465 },
    { x: 842,   z: 534 },
    { x: 760,   z: 618 },
    { x: 620,   z: 606 },
    { x: 470,   z: 580 },
    { x: 350,   z: 626 },
    { x: 268,   z: 558 },
    { x: 158,   z: 584 },
    { x: 66,    z: 494 },
    { x: 46,    z: 344 },
    { x: 76,    z: 192 },
    { x: 168,   z: 112 },
    { x: 262.5, z: 105 },
    { x: 362.5, z: 105 },
    { x: 462.5, z: 105 }
  ],
  spa: [
    { x: 562.5, z: 105 },
    { x: 690,   z: 105 },
    { x: 808,   z: 108 },
    { x: 868,   z: 158 },
    { x: 834,   z: 228 },
    { x: 765,   z: 274 },
    { x: 828,   z: 358 },
    { x: 912,   z: 436 },
    { x: 938,   z: 568 },
    { x: 866,   z: 686 },
    { x: 736,   z: 710 },
    { x: 658,   z: 632 },
    { x: 564,   z: 690 },
    { x: 448,   z: 646 },
    { x: 314,   z: 694 },
    { x: 154,   z: 644 },
    { x: 74,    z: 508 },
    { x: 66,    z: 340 },
    { x: 96,    z: 215 },
    { x: 168,   z: 188 },
    { x: 156,   z: 120 },
    { x: 262.5, z: 105 },
    { x: 362.5, z: 105 },
    { x: 462.5, z: 105 }
  ]
};

export class Track {
  public readonly trackKey: TrackKey;
  public readonly preset: TrackPreset;
  public readonly halfWidth = 9.8;
  public readonly curbWidth = 2.3;
  public readonly runoffWidth = 8.5;
  public readonly barrierRadius = 22.0;

  public samples: TrackSample[] = [];
  public totalLength = 0;
  public pitSamples: { x: number; z: number }[] = [];
  public pitBox = { x: 480, z: 149, halfLen: 15, halfWidth: 6.5 };
  public bounds = { minX: 0, maxX: 1000, minZ: 0, maxZ: 700 };
  public center = { x: 480, z: 360 };

  public group = new THREE.Group();
  public gantryLightMats: THREE.MeshStandardMaterial[] = [];
  private seaTex: THREE.CanvasTexture | null = null;
  private cloudsGroup: THREE.Group | null = null;
  private heliGroup: THREE.Group | null = null;
  private heliRotor: THREE.Object3D | null = null;
  private disposableTextures: THREE.Texture[] = [];
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  private readonly controlPoints: { x: number; z: number }[];

  constructor(maxAnisotropy = 8, trackKey: TrackKey = 'costa') {
    this.trackKey = trackKey;
    this.preset = TRACK_PRESETS[trackKey];
    this.controlPoints = CIRCUIT_CONTROL_POINTS[trackKey];
    this.buildSpline();
    this.buildPitLane();
    this.build3DWorld(maxAnisotropy);
  }

  private catmullRom(p0: { x: number; z: number }, p1: { x: number; z: number }, p2: { x: number; z: number }, p3: { x: number; z: number }, t: number) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      z: 0.5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
    };
  }

  private elevationAtS(s: number, total: number): number {
    // Keep main straight, grid, and pit lane completely flat at y = 0
    const flatEnd = 195;
    const flatStart = total - 340;
    if (s <= flatEnd || s >= flatStart) return 0;

    const u = (s - flatEnd) / (flatStart - flatEnd); // 0..1 across undulating sectors
    const envelope = Math.sin(u * Math.PI); // Smooth 0 at both ends

    if (this.trackKey === 'spa') {
      // Dramatic Raidillon climb early + Ardennes crest & descent
      const raidillon = Math.exp(-Math.pow((u - 0.24) / 0.14, 2)) * 13.5;
      const ardennes = Math.sin(u * Math.PI * 2.5) * 4.5 + 3.2;
      return Math.max(0, envelope * (raidillon + ardennes));
    }
    if (this.trackKey === 'silverstone') {
      return Math.max(0, envelope * (1.8 + Math.sin(u * Math.PI * 2.0) * 1.4));
    }
    if (this.trackKey === 'monza') {
      return Math.max(0, envelope * (1.2 + Math.sin(u * Math.PI * 1.5) * 1.1));
    }
    const hills = 3.8 * Math.sin(u * Math.PI * 2.2) + 2.4 * (1 - Math.cos(u * Math.PI * 2));
    return Math.max(0, envelope * (3.2 + hills * 0.55));
  }

  private buildSpline(): void {
    const pts = this.controlPoints;
    const m = pts.length;
    const dense: { x: number; z: number }[] = [];
    const stepsPerSeg = 42;

    for (let i = 0; i < m; i++) {
      const p0 = pts[(i - 1 + m) % m];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % m];
      const p3 = pts[(i + 2) % m];
      for (let j = 0; j < stepsPerSeg; j++) {
        dense.push(this.catmullRom(p0, p1, p2, p3, j / stepsPerSeg));
      }
    }

    const cumLen = [0];
    let total = 0;
    for (let i = 1; i <= dense.length; i++) {
      const prev = dense[i - 1];
      const cur = dense[i % dense.length];
      total += Math.hypot(cur.x - prev.x, cur.z - prev.z);
      cumLen.push(total);
    }
    this.totalLength = total;

    const N = 720;
    const uniform: TrackSample[] = [];
    let denseIdx = 0;
    for (let k = 0; k < N; k++) {
      const targetS = (k / N) * total;
      while (denseIdx < dense.length - 1 && cumLen[denseIdx + 1] < targetS) {
        denseIdx++;
      }
      const s0 = cumLen[denseIdx];
      const s1 = cumLen[denseIdx + 1];
      const alpha = s1 > s0 ? (targetS - s0) / (s1 - s0) : 0;
      const a = dense[denseIdx];
      const b = dense[(denseIdx + 1) % dense.length];
      uniform.push({
        x: lerp(a.x, b.x, alpha),
        y: this.elevationAtS(targetS, total),
        z: lerp(a.z, b.z, alpha),
        s: targetS,
        tx: 1,
        tz: 0,
        nx: 0,
        nz: 1,
        slope: 0,
        curvature: 0,
        absCurv: 0,
        gravelLeft: false,
        gravelRight: false
      });
    }

    const stepLen = total / N;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

    for (let k = 0; k < N; k++) {
      const prev = uniform[(k - 1 + N) % N];
      const cur = uniform[k];
      const next = uniform[(k + 1) % N];

      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      const tx = dx / len;
      const tz = dz / len;
      const nx = -tz;
      const nz = tx;

      const pPrev2 = uniform[(k - 3 + N) % N];
      const pNext2 = uniform[(k + 3) % N];
      const angle1 = Math.atan2(cur.z - pPrev2.z, cur.x - pPrev2.x);
      const angle2 = Math.atan2(pNext2.z - cur.z, pNext2.x - cur.x);
      const dAng = normalizeAngle(angle2 - angle1);
      const curvature = dAng / (6 * stepLen);

      cur.tx = tx;
      cur.tz = tz;
      cur.nx = nx;
      cur.nz = nz;
      cur.slope = (next.y - prev.y) / (2 * stepLen);
      cur.curvature = curvature;
      cur.absCurv = Math.abs(curvature);
      cur.gravelLeft = curvature > 0.0058;
      cur.gravelRight = curvature < -0.0058;

      minX = Math.min(minX, cur.x - 60);
      maxX = Math.max(maxX, cur.x + 60);
      minZ = Math.min(minZ, cur.z - 60);
      maxZ = Math.max(maxZ, cur.z + 60);
    }

    this.samples = uniform;
    this.bounds = { minX, maxX, minZ, maxZ };
    this.center = { x: (minX + maxX) * 0.5, z: (minZ + maxZ) * 0.5 };
  }

  private buildPitLane(): void {
    const pitCtrl = [
      { x: 295, z: 105 },
      { x: 330, z: 137.5 },
      { x: 375, z: 149 },
      { x: 480, z: 149 },
      { x: 595, z: 149 },
      { x: 640, z: 137.5 },
      { x: 680, z: 105 }
    ];
    for (let i = 0; i < pitCtrl.length - 1; i++) {
      const a = pitCtrl[i];
      const b = pitCtrl[i + 1];
      const steps = 16;
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        this.pitSamples.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) });
      }
    }
    this.pitSamples.push(pitCtrl[pitCtrl.length - 1]);
  }

  private createCanvasTexture(
    width: number,
    height: number,
    drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
    maxAniso: number,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAniso;
    this.disposableTextures.push(tex);
    return tex;
  }

  private buildRibbonGeometry(
    innerOffset: (s: TrackSample) => number,
    outerOffset: (s: TrackSample) => number,
    heightOffset: (s: TrackSample, isOuter: boolean) => number,
    uScale: number,
    closed = true,
    filterFn?: (s: TrackSample) => boolean
  ): THREE.BufferGeometry {
    const samples = this.samples;
    const n = samples.length;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    let vCursor = 0;
    for (let i = 0; i < n; i++) {
      const s0 = samples[i];
      const s1 = samples[(i + 1) % n];
      if (!closed && i === n - 1) break;
      if (filterFn && !filterFn(s0)) continue;

      const in0 = innerOffset(s0);
      const out0 = outerOffset(s0);
      const in1 = innerOffset(s1);
      const out1 = outerOffset(s1);
      const segLen = Math.hypot(s1.x - s0.x, s1.z - s0.z);

      const baseIdx = positions.length / 3;
      positions.push(
        s0.x + s0.nx * in0, s0.y + heightOffset(s0, false), s0.z + s0.nz * in0,
        s0.x + s0.nx * out0, s0.y + heightOffset(s0, true), s0.z + s0.nz * out0,
        s1.x + s1.nx * in1, s1.y + heightOffset(s1, false), s1.z + s1.nz * in1,
        s1.x + s1.nx * out1, s1.y + heightOffset(s1, true), s1.z + s1.nz * out1
      );

      const v0 = vCursor;
      const v1 = vCursor + segLen * uScale;
      vCursor = v1;

      uvs.push(0, v0, 1, v0, 0, v1, 1, v1);
      // CCW winding facing +Y upward
      indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx + 1, baseIdx + 3, baseIdx + 2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    this.disposableGeos.push(geo);
    return geo;
  }

  private build3DWorld(maxAniso: number): void {
    const preset = this.preset;
    const centerX = this.center.x;
    const centerZ = this.center.z;

    // 0. Per-Circuit Sky Dome + Glowing Sun Disc
    const skyTex = this.createCanvasTexture(16, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, preset.skyZenith);
      grad.addColorStop(0.30, preset.skyMid);
      grad.addColorStop(0.50, preset.skyHorizon);
      grad.addColorStop(1.0, preset.skyHorizon);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 1);
    skyTex.wrapS = THREE.ClampToEdgeWrapping;
    skyTex.wrapT = THREE.ClampToEdgeWrapping;
    const skyGeo = new THREE.SphereGeometry(1750, 32, 20);
    this.disposableGeos.push(skyGeo);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    });
    this.disposableMats.push(skyMat);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.position.set(centerX, 0, centerZ);
    this.group.add(skyDome);

    // Sun Disc + Atmospheric Corona
    const sunGeo = new THREE.CircleGeometry(66, 24);
    const sunMat = new THREE.MeshBasicMaterial({
      color: preset.sunColor,
      fog: false,
      depthWrite: false
    });
    const coronaGeo = new THREE.CircleGeometry(155, 24);
    const coronaMat = new THREE.MeshBasicMaterial({
      color: preset.sunColor,
      transparent: true,
      opacity: preset.hasSea ? 0.28 : 0.16,
      fog: false,
      depthWrite: false
    });
    this.disposableGeos.push(sunGeo, coronaGeo);
    this.disposableMats.push(sunMat, coronaMat);
    const sunDisc = new THREE.Mesh(sunGeo, sunMat);
    sunDisc.position.set(centerX + 640, preset.hasSea ? 290 : 380, centerZ + 560);
    sunDisc.lookAt(centerX, 0, centerZ);
    const sunCorona = new THREE.Mesh(coronaGeo, coronaMat);
    sunCorona.position.set(centerX + 638, preset.hasSea ? 290 : 380, centerZ + 558);
    sunCorona.lookAt(centerX, 0, centerZ);
    this.group.add(sunCorona, sunDisc);

    // 1. Sculpted 3D Terrain with Circuit-Specific Vertex Colors
    const grassTex = this.createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const lum = i % 3 === 0 ? 228 : i % 2 === 0 ? 246 : 210;
        ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        ctx.fillRect((i * 47) % w, (i * 83) % h, 3, 3);
      }
    }, maxAniso, 90, 90);

    const groundGeo = new THREE.PlaneGeometry(2600, 2600, 112, 112);
    groundGeo.rotateX(-Math.PI / 2);
    const posAttr = groundGeo.attributes.position;
    const vCount = posAttr.count;
    const vColors = new Float32Array(vCount * 3);

    const seaCutoffZ = this.bounds.maxZ + 60;
    const hillAmp = preset.themeStyle === 'alpine' ? 36 : preset.themeStyle === 'riviera' ? 26 : 16;

    for (let i = 0; i < vCount; i++) {
      const wx = posAttr.getX(i) + centerX;
      const wz = posAttr.getZ(i) + centerZ;
      const info = this.getClosestInfo(wx, wz);
      const pitDist = this.getPitDistance(wx, wz);
      const distRoad = Math.min(info.distXZ, pitDist + 14);

      let wy = -0.26;
      const clearDist = this.barrierRadius + 11;
      if (preset.hasSea && wz >= seaCutoffZ) {
        wy = -0.35;
      } else if (distRoad > clearDist) {
        const blend = clamp((distRoad - clearDist) / 58, 0, 1);
        const smooth = blend * blend * (3 - 2 * blend);
        const h1 = Math.sin(wx * 0.0085) * Math.cos(wz * 0.009) * hillAmp;
        const h2 = Math.sin(wx * 0.021 + 1.2) * Math.sin(wz * 0.019) * (hillAmp * 0.38);
        const outerEdge = wz < this.bounds.minZ || wx < this.bounds.minX || wx > this.bounds.maxX || (!preset.hasSea && wz > this.bounds.maxZ);
        const ridgeBoost = outerEdge ? (preset.themeStyle === 'alpine' ? 42 : 22) : 6;
        const rawH = Math.max(0, h1 + h2 + ridgeBoost);
        wy = lerp(-0.26, rawH, smooth);
      } else {
        wy = Math.min(-0.24, info.sample.y - 0.28);
      }
      posAttr.setY(i, wy);

      const heightRatio = clamp(wy / (hillAmp + 16), 0, 1);
      const patch = 0.5 + 0.5 * Math.sin(wx * 0.03 + wz * 0.025);
      vColors[i * 3] = lerp(preset.grassBase[0] + patch * 0.06, preset.peakColor[0], heightRatio);
      vColors[i * 3 + 1] = lerp(preset.grassBase[1] + patch * 0.07, preset.peakColor[1], heightRatio);
      vColors[i * 3 + 2] = lerp(preset.grassBase[2] + patch * 0.03, preset.peakColor[2], heightRatio);
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
    groundGeo.computeVertexNormals();
    this.disposableGeos.push(groundGeo);

    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.0
    });
    this.disposableMats.push(groundMat);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(centerX, 0, centerZ);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Coastal Shimmering Mediterranean Sea (Riviera circuit)
    if (preset.hasSea) {
      this.seaTex = this.createCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#0369a1';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(186,230,253,0.16)' : 'rgba(12,74,110,0.22)';
          const rx = (i * 53) % w;
          const ry = (i * 97) % h;
          ctx.fillRect(rx, ry, 24 + (i % 22), 2);
        }
      }, maxAniso, 16, 8);

      const seaGeo = new THREE.PlaneGeometry(2800, 950);
      seaGeo.rotateX(-Math.PI / 2);
      const seaMat = new THREE.MeshPhysicalMaterial({
        map: this.seaTex,
        color: 0x0ea5e9,
        roughness: 0.12,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.7
      });
      this.disposableGeos.push(seaGeo);
      this.disposableMats.push(seaMat);
      const seaMesh = new THREE.Mesh(seaGeo, seaMat);
      seaMesh.position.set(centerX, -0.16, seaCutoffZ + 475);
      this.group.add(seaMesh);
    }

    // 2. Track Shoulder / Embankment Skirt (supports elevated sections cleanly down to terrain)
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x3b682c,
      roughness: 0.92,
      metalness: 0.0
    });
    this.disposableMats.push(shoulderMat);

    const leftSkirtGeo = this.buildRibbonGeometry(
      () => -this.barrierRadius - 10,
      () => -this.halfWidth,
      (s, isOuter) => (isOuter ? -0.04 : Math.min(-0.04, -s.y - 0.30)),
      0.08
    );
    const rightSkirtGeo = this.buildRibbonGeometry(
      () => this.halfWidth,
      () => this.barrierRadius + 10,
      (s, isOuter) => (isOuter ? Math.min(-0.04, -s.y - 0.30) : -0.04),
      0.08
    );
    const skirtL = new THREE.Mesh(leftSkirtGeo, shoulderMat);
    const skirtR = new THREE.Mesh(rightSkirtGeo, shoulderMat);
    skirtL.receiveShadow = true;
    skirtR.receiveShadow = true;
    this.group.add(skirtL, skirtR);

    // 3. High-Detail PBR Asphalt Circuit Ribbon (Albedo + Micro-Aggregate Bump + Slick Groove Roughness)
    const asphaltTex = this.createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#262b34';
      ctx.fillRect(0, 0, w, h);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(10,12,16,0)');
      grad.addColorStop(0.24, 'rgba(10,12,16,0.24)');
      grad.addColorStop(0.38, 'rgba(10,12,16,0.40)');
      grad.addColorStop(0.50, 'rgba(10,12,16,0.18)');
      grad.addColorStop(0.62, 'rgba(10,12,16,0.40)');
      grad.addColorStop(0.76, 'rgba(10,12,16,0.24)');
      grad.addColorStop(1, 'rgba(10,12,16,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3600; i++) {
        const px = (i * 113) % w;
        const py = (i * 211) % h;
        const edgeMarble = px < w * 0.14 || px > w * 0.86;
        ctx.fillStyle = edgeMarble && i % 4 === 0
          ? 'rgba(8,10,14,0.56)'
          : i % 2 === 0
          ? 'rgba(255,255,255,0.085)'
          : 'rgba(0,0,0,0.10)';
        ctx.fillRect(px, py, 2, 3);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(4, 0, 10, h);
      ctx.fillRect(w - 14, 0, 10, h);
    }, maxAniso);

    const asphaltRoughTex = this.createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#dadada'; // high roughness on shoulders
      ctx.fillRect(0, 0, w, h);
      // Rubbered racing groove reflects golden sunlight slickly
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.18, 'rgba(90,90,90,0)');
      grad.addColorStop(0.38, 'rgba(95,95,95,0.65)');
      grad.addColorStop(0.62, 'rgba(95,95,95,0.65)');
      grad.addColorStop(0.82, 'rgba(90,90,90,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, maxAniso);

    const asphaltGeo = this.buildRibbonGeometry(
      () => -this.halfWidth,
      () => this.halfWidth,
      () => 0.03,
      0.18
    );
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      bumpMap: asphaltTex,
      bumpScale: 0.055,
      roughnessMap: asphaltRoughTex,
      roughness: 0.82,
      metalness: 0.10,
      envMapIntensity: 1.35
    });
    this.disposableMats.push(asphaltMat);
    const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
    asphaltMesh.receiveShadow = true;
    this.group.add(asphaltMesh);

    // 4. Circuit-Themed 3D Raised Curbs on Corners
    const curbTex = this.createCanvasTexture(64, 128, (ctx, w, h) => {
      ctx.fillStyle = preset.curbPrimary;
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = preset.curbSecondary;
      ctx.fillRect(0, h / 2, w, h / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 0, 5, h);
    }, maxAniso);

    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.disposableMats.push(curbMat);

    const leftCurbGeo = this.buildRibbonGeometry(
      () => -(this.halfWidth + this.curbWidth),
      () => -this.halfWidth + 0.15,
      (_, isOuter) => (isOuter ? 0.045 : 0.14),
      0.34,
      true,
      (s) => s.absCurv > 0.0017 || s.s > this.totalLength - 45 || s.s < 55
    );
    const rightCurbGeo = this.buildRibbonGeometry(
      () => this.halfWidth - 0.15,
      () => this.halfWidth + this.curbWidth,
      (_, isOuter) => (isOuter ? 0.14 : 0.045),
      0.34,
      true,
      (s) => s.absCurv > 0.0017 || s.s > this.totalLength - 45 || s.s < 55
    );
    const curbL = new THREE.Mesh(leftCurbGeo, curbMat);
    const curbR = new THREE.Mesh(rightCurbGeo, curbMat);
    curbL.receiveShadow = true;
    curbR.receiveShadow = true;
    this.group.add(curbL, curbR);

    // 5. Gravel Runoff Traps on Outside of Sharp Corners
    const gravelTex = this.createCanvasTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#c2b393';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 480; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#a19173' : (i % 3 === 1 ? '#d8cab0' : '#85775e');
        ctx.fillRect((i * 31) % w, (i * 59) % h, 2, 2);
      }
    }, maxAniso);
    const gravelMat = new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.96,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.disposableMats.push(gravelMat);

    const gravelLGeo = this.buildRibbonGeometry(
      () => -(this.halfWidth + this.curbWidth + this.runoffWidth),
      () => -(this.halfWidth + this.curbWidth - 0.25),
      () => 0.01,
      0.12,
      true,
      (s) => s.gravelLeft
    );
    const gravelRGeo = this.buildRibbonGeometry(
      () => this.halfWidth + this.curbWidth - 0.25,
      () => this.halfWidth + this.curbWidth + this.runoffWidth,
      () => 0.01,
      0.12,
      true,
      (s) => s.gravelRight
    );
    const gravelL = new THREE.Mesh(gravelLGeo, gravelMat);
    const gravelR = new THREE.Mesh(gravelRGeo, gravelMat);
    gravelL.receiveShadow = true;
    gravelR.receiveShadow = true;
    this.group.add(gravelL, gravelR);

    // 6. 3D Safety Barriers around Track Perimeter
    const barrierTex = this.createCanvasTexture(64, 64, (ctx, w, h) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, w, h * 0.32);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    }, maxAniso);

    const barrierMat = new THREE.MeshStandardMaterial({
      map: barrierTex,
      roughness: 0.5,
      metalness: 0.45,
      side: THREE.DoubleSide
    });
    this.disposableMats.push(barrierMat);

    const buildBarrierWall = (side: number) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const samples = this.samples;
      const n = samples.length;
      let vCursor = 0;

      for (let i = 0; i < n; i++) {
        const s0 = samples[i];
        const s1 = samples[(i + 1) % n];
        // Leave clean gap on +Z side along pit entry, pit box & pit exit
        if (side === 1 && (s0.s < 120 || s0.s > this.totalLength - 275)) {
          continue;
        }
        const segLen = Math.hypot(s1.x - s0.x, s1.z - s0.z);
        const x0 = s0.x + s0.nx * side * this.barrierRadius;
        const z0 = s0.z + s0.nz * side * this.barrierRadius;
        const x1 = s1.x + s1.nx * side * this.barrierRadius;
        const z1 = s1.z + s1.nz * side * this.barrierRadius;
        const y0 = s0.y - 0.1;
        const y1 = s1.y - 0.1;
        const h = 1.15;

        const base = positions.length / 3;
        positions.push(
          x0, y0, z0,
          x0, y0 + h, z0,
          x1, y1, z1,
          x1, y1 + h, z1
        );
        const u0 = vCursor;
        const u1 = vCursor + segLen * 0.18;
        vCursor = u1;
        uvs.push(u0, 0, u0, 1, u1, 0, u1, 1);
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      this.disposableGeos.push(geo);
      const mesh = new THREE.Mesh(geo, barrierMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };
    buildBarrierWall(1);
    buildBarrierWall(-1);

    // 7. Pit Lane, Pit Box, Pit Wall & Pit Garages
    this.buildPitComplex3D(maxAniso);

    // 8. Checkered Start/Finish Line, Grid Boxes & Overhead Start Gantry
    this.buildStartFinish3D(maxAniso);

    // 9. Grandstands & Instanced Pine/Parkland Trees
    this.buildScenery3D();
  }

  private buildPitComplex3D(maxAniso: number): void {
    const pitTex = this.createCanvasTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#292e38';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.7)';
      ctx.fillRect(w / 2 - 2, 16, 4, h - 40);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 4, h);
      ctx.fillRect(w - 4, 0, 4, h);
    }, maxAniso);

    const pitPositions: number[] = [];
    const pitUvs: number[] = [];
    const pitIndices: number[] = [];
    const halfPitW = 7.0;
    let vCur = 0;

    for (let i = 0; i < this.pitSamples.length - 1; i++) {
      const a = this.pitSamples[i];
      const b = this.pitSamples[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const base = pitPositions.length / 3;
      pitPositions.push(
        a.x - nx * halfPitW, 0.03, a.z - nz * halfPitW,
        a.x + nx * halfPitW, 0.03, a.z + nz * halfPitW,
        b.x - nx * halfPitW, 0.03, b.z - nz * halfPitW,
        b.x + nx * halfPitW, 0.03, b.z + nz * halfPitW
      );
      const v1 = vCur + len * 0.07;
      pitUvs.push(0, vCur, 1, vCur, 0, v1, 1, v1);
      vCur = v1;
      // CCW winding facing +Y upward
      pitIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }

    const pitGeo = new THREE.BufferGeometry();
    pitGeo.setAttribute('position', new THREE.Float32BufferAttribute(pitPositions, 3));
    pitGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pitUvs, 2));
    pitGeo.setIndex(pitIndices);
    pitGeo.computeVertexNormals();
    this.disposableGeos.push(pitGeo);

    const pitMat = new THREE.MeshStandardMaterial({
      map: pitTex,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.disposableMats.push(pitMat);
    const pitMesh = new THREE.Mesh(pitGeo, pitMat);
    pitMesh.receiveShadow = true;
    this.group.add(pitMesh);

    // Pit Box Pad
    const pitBoxTex = this.createCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#332e1a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PIT BOX', w / 2, h / 2);
    }, maxAniso);

    const boxGeo = new THREE.PlaneGeometry(this.pitBox.halfLen * 2, 11);
    boxGeo.rotateX(-Math.PI / 2);
    this.disposableGeos.push(boxGeo);
    const boxMat = new THREE.MeshStandardMaterial({
      map: pitBoxTex,
      emissive: 0x3b2f06,
      emissiveIntensity: 0.6,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    this.disposableMats.push(boxMat);
    const boxMesh = new THREE.Mesh(boxGeo, boxMat);
    boxMesh.position.set(this.pitBox.x, 0.05, this.pitBox.z);
    this.group.add(boxMesh);

    // Pit Wall Separator
    const wallGeo = new THREE.BoxGeometry(225, 1.15, 1.8);
    this.disposableGeos.push(wallGeo);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.25 });
    this.disposableMats.push(wallMat);
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(487, 0.55, 127.5);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.group.add(wall);

    // Detailed 8-Bay Paddock & Pit Garage Complex with Overhead Booms & Bay Lights
    const garageGroup = new THREE.Group();
    const bayMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 });
    const bayBackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const bayGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const bayRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 });
    this.disposableMats.push(bayMat, bayBackMat, bayGlowMat, bayRoofMat);

    const colGeo = new THREE.BoxGeometry(2.2, 6.2, 14);
    const backWallGeo = new THREE.BoxGeometry(196, 6.2, 2);
    const roofDeckGeo = new THREE.BoxGeometry(200, 1.4, 16);
    const boomGeo = new THREE.BoxGeometry(0.45, 0.35, 8.2);
    const lightBarGeo = new THREE.BoxGeometry(16, 0.3, 1.4);
    this.disposableGeos.push(colGeo, backWallGeo, roofDeckGeo, boomGeo, lightBarGeo);

    const backWall = new THREE.Mesh(backWallGeo, bayBackMat);
    backWall.position.set(487, 3.1, 175.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    const roofDeck = new THREE.Mesh(roofDeckGeo, bayRoofMat);
    roofDeck.position.set(487, 6.8, 169);
    roofDeck.castShadow = true;
    garageGroup.add(backWall, roofDeck);

    const teamColors = [0xe11d48, 0x2563eb, 0x10b981, 0xf59e0b, 0x06b6d4, 0x8b5cf6, 0x14b8a6, 0xec4899];
    const headerGeo = new THREE.BoxGeometry(20, 0.7, 0.4);
    this.disposableGeos.push(headerGeo);

    for (let b = 0; b <= 8; b++) {
      const bx = 389 + b * 24.5;
      const col = new THREE.Mesh(colGeo, bayMat);
      col.position.set(bx, 3.1, 169);
      col.castShadow = true;
      garageGroup.add(col);

      if (b < 8) {
        const cx = bx + 12.25;
        const glow = new THREE.Mesh(lightBarGeo, bayGlowMat);
        glow.position.set(cx, 5.9, 166);
        const hMat = new THREE.MeshStandardMaterial({ color: teamColors[b], roughness: 0.35 });
        this.disposableMats.push(hMat);
        const hdr = new THREE.Mesh(headerGeo, hMat);
        hdr.position.set(cx, 5.4, 161.2);
        const boom = new THREE.Mesh(boomGeo, bayMat);
        boom.position.set(cx, 4.4, 157);
        garageGroup.add(glow, hdr, boom);
      }
    }

    const fasciaTex = this.createCanvasTexture(512, 64, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = this.preset.accent;
      ctx.fillRect(0, h - 8, w, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${this.preset.name.toUpperCase()} · PADDOCK`, w / 2, h / 2 - 2);
    }, maxAniso);

    const signGeo = new THREE.PlaneGeometry(186, 2.5);
    this.disposableGeos.push(signGeo);
    const signMat = new THREE.MeshStandardMaterial({ map: fasciaTex, roughness: 0.35, metalness: 0.25 });
    this.disposableMats.push(signMat);
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(487, 6.9, 160.8);
    sign.rotation.y = Math.PI;
    garageGroup.add(sign);

    this.group.add(garageGroup);
  }

  private buildStartFinish3D(maxAniso: number): void {
    const sf = this.samples[0];
    const sfAngle = Math.atan2(sf.tz, sf.tx);

    // Checkered Strip
    const checkTex = this.createCanvasTexture(64, 256, (ctx, w, h) => {
      const cols = 2, rows = 16;
      const cw = w / cols, ch = h / rows;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#111827';
          ctx.fillRect(c * cw, r * ch, cw, ch + 0.5);
        }
      }
    }, maxAniso);

    const stripGeo = new THREE.PlaneGeometry(4.4, this.halfWidth * 2);
    stripGeo.rotateX(-Math.PI / 2);
    this.disposableGeos.push(stripGeo);
    const stripMat = new THREE.MeshStandardMaterial({
      map: checkTex,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    this.disposableMats.push(stripMat);
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(sf.x, sf.y + 0.04, sf.z);
    strip.rotation.y = -sfAngle;
    this.group.add(strip);

    // Painted Starting Grid Slots
    const gridTex = this.createCanvasTexture(128, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(10, 8); ctx.lineTo(w - 6, 8); ctx.lineTo(w - 6, h - 8); ctx.lineTo(10, h - 8);
      ctx.stroke();
    }, maxAniso);
    const gridGeo = new THREE.PlaneGeometry(6.8, 3.8);
    gridGeo.rotateX(-Math.PI / 2);
    this.disposableGeos.push(gridGeo);
    const gridMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      transparent: true,
      roughness: 0.8,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    this.disposableMats.push(gridMat);

    for (let r = 0; r < 8; r++) {
      const slot = this.getGridSlot(r);
      const box = new THREE.Mesh(gridGeo, gridMat);
      box.position.set(slot.x, slot.y + 0.04, slot.z);
      box.rotation.y = -slot.angle;
      this.group.add(box);
    }

    // 3D Overhead Start Gantry + 5 Glowing Light Pods
    const gantry = new THREE.Group();
    gantry.position.set(sf.x, sf.y, sf.z);
    gantry.rotation.y = -sfAngle;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });
    this.disposableMats.push(steelMat);

    const pillarGeo = new THREE.BoxGeometry(1.4, 8.2, 1.4);
    this.disposableGeos.push(pillarGeo);
    const pLeft = new THREE.Mesh(pillarGeo, steelMat);
    pLeft.position.set(0, 4.1, -(this.halfWidth + 1.5));
    pLeft.castShadow = true;
    const pRight = new THREE.Mesh(pillarGeo, steelMat);
    pRight.position.set(0, 4.1, this.halfWidth + 1.5);
    pRight.castShadow = true;

    const beamGeo = new THREE.BoxGeometry(2.0, 1.4, this.halfWidth * 2 + 4.4);
    this.disposableGeos.push(beamGeo);
    const beam = new THREE.Mesh(beamGeo, steelMat);
    beam.position.set(0, 7.8, 0);
    beam.castShadow = true;

    const housingGeo = new THREE.BoxGeometry(1.2, 1.6, 10.5);
    this.disposableGeos.push(housingGeo);
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.4, metalness: 0.3 });
    this.disposableMats.push(housingMat);
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.set(-0.7, 7.6, 0);

    const podGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 16);
    podGeo.rotateZ(Math.PI / 2);
    this.disposableGeos.push(podGeo);

    for (let i = 0; i < 5; i++) {
      const podMat = new THREE.MeshStandardMaterial({
        color: 0x1f2430,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.25
      });
      this.disposableMats.push(podMat);
      this.gantryLightMats.push(podMat);
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(-1.3, 7.6, (i - 2) * 2.0);
      gantry.add(pod);
    }

    gantry.add(pLeft, pRight, beam, housing);
    this.group.add(gantry);
  }

  private buildScenery3D(): void {
    // 1. Composite 3D Grandstands (Main Straight + Safe Trackside Apex Stands)
    const standConfigs: { x: number; y: number; z: number; len: number; angle: number }[] = [
      { x: 487.5, y: 0, z: 58, len: 170, angle: 0 }
    ];
    for (const sFrac of [0.36, 0.72]) {
      const sample = this.getSampleAtS(this.totalLength * sFrac);
      const outSign = sample.curvature >= 0 ? -1 : 1;
      const candX = sample.x + sample.nx * outSign * (this.barrierRadius + 16);
      const candZ = sample.z + sample.nz * outSign * (this.barrierRadius + 16);
      const closest = this.getClosestInfo(candX, candZ);
      if (closest.distXZ > this.barrierRadius + 11) {
        standConfigs.push({
          x: candX,
          y: sample.y,
          z: candZ,
          len: 76,
          angle: -Math.atan2(sample.tz, sample.tx) + (outSign < 0 ? Math.PI : 0)
        });
      }
    }

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.05 });
    const seatColorHex = this.preset.themeStyle === 'monza' ? 0x16a34a : this.preset.themeStyle === 'parkland' ? 0x0284c7 : 0xe11d48;
    const seatMat = new THREE.MeshStandardMaterial({ color: seatColorHex, roughness: 0.55, metalness: 0.1 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.35 });
    this.disposableMats.push(concreteMat, seatMat, roofMat);

    for (const cfg of standConfigs) {
      const g = new THREE.Group();
      g.position.set(cfg.x, cfg.y, cfg.z);
      g.rotation.y = cfg.angle;

      const baseGeo = new THREE.BoxGeometry(cfg.len, 2.2, 16);
      this.disposableGeos.push(baseGeo);
      const base = new THREE.Mesh(baseGeo, concreteMat);
      base.position.set(0, 1.1, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      for (let t = 0; t < 4; t++) {
        const tierGeo = new THREE.BoxGeometry(cfg.len - 2, 1.4, 3.4);
        this.disposableGeos.push(tierGeo);
        const tier = new THREE.Mesh(tierGeo, t % 2 === 0 ? seatMat : concreteMat);
        tier.position.set(0, 2.4 + t * 1.4, -5.2 + t * 3.4);
        tier.castShadow = true;
        g.add(tier);
      }

      const roofGeo = new THREE.BoxGeometry(cfg.len + 2, 0.5, 17);
      this.disposableGeos.push(roofGeo);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(0, 10.6, 0);
      roof.rotation.x = 0.12;
      roof.castShadow = true;
      g.add(roof);

      this.group.add(g);
    }

    // 1b. Auto-Detected Braking Distance Marker Boards (150m / 100m / 50m) before sharp braking corners
    const postGeo = new THREE.BoxGeometry(0.25, 2.2, 0.25);
    const boardGeo = new THREE.BoxGeometry(0.15, 1.35, 2.2);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.5 });
    this.disposableGeos.push(postGeo, boardGeo);
    this.disposableMats.push(postMat);

    const boardLabels = ['150', '100', '50'];
    const boardMats = boardLabels.map((txt) => {
      const tex = this.createCanvasTexture(128, 80, (ctx, w, h) => {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 44px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, w / 2, h / 2 + 2);
      }, 4);
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
      this.disposableMats.push(m);
      return m;
    });

    const brakeZonesS: number[] = [];
    let lastZoneS = -300;
    for (let i = 15; i < this.samples.length - 40; i++) {
      const prevS = this.samples[(i - 20 + this.samples.length) % this.samples.length];
      const curS = this.samples[i];
      if (prevS.absCurv < 0.0024 && curS.absCurv > 0.0054 && curS.s - lastZoneS > 380) {
        brakeZonesS.push(Math.max(120, curS.s - 105));
        lastZoneS = curS.s;
        if (brakeZonesS.length >= 4) break;
      }
    }
    for (const baseS of brakeZonesS) {
      for (let bIdx = 0; bIdx < 3; bIdx++) {
        const sSample = this.getSampleAtS(baseS + bIdx * 28);
        const side = -1;
        const dist = this.halfWidth + this.curbWidth + 2.6;
        const bx = sSample.x + sSample.nx * side * dist;
        const bz = sSample.z + sSample.nz * side * dist;

        const grp = new THREE.Group();
        grp.position.set(bx, sSample.y, bz);
        grp.rotation.y = -Math.atan2(sSample.tz, sSample.tx);

        const post = new THREE.Mesh(postGeo, postMat);
        post.position.y = 1.1;
        const board = new THREE.Mesh(boardGeo, boardMats[bIdx]);
        board.position.y = 2.1;
        board.castShadow = true;
        grp.add(post, board);
        this.group.add(grp);
      }
    }

    // 1c. Trackside Sponsor Hoardings & Stadium Floodlight Towers
    const sponsorNames = [
      { text: 'APEX GP', bg: '#0f172a', accent: '#e11d48' },
      { text: 'VELOCE AERO', bg: '#1e1b4b', accent: '#38bdf8' },
      { text: 'CHRONO TIME', bg: '#064e3b', accent: '#10b981' },
      { text: 'TITAN FUEL', bg: '#18181b', accent: '#f59e0b' }
    ];
    const sponsorMats = sponsorNames.map((sp) => {
      const tex = this.createCanvasTexture(256, 64, (ctx, w, h) => {
        ctx.fillStyle = sp.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = sp.accent;
        ctx.fillRect(0, 0, w, 9);
        ctx.fillRect(0, h - 9, w, 9);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sp.text, w / 2, h / 2 + 1);
      }, 4);
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.15 });
      this.disposableMats.push(m);
      return m;
    });

    const sponsorGeo = new THREE.BoxGeometry(11.5, 2.2, 0.35);
    this.disposableGeos.push(sponsorGeo);
    for (let k = 0; k < 14; k++) {
      const sPos = (k / 14) * this.totalLength + 40;
      const sample = this.getSampleAtS(sPos);
      const side = k % 2 === 0 ? -1 : 1;
      const dist = this.barrierRadius + 1.2;
      const board = new THREE.Mesh(sponsorGeo, sponsorMats[k % sponsorMats.length]);
      board.position.set(sample.x + sample.nx * side * dist, sample.y + 1.5, sample.z + sample.nz * side * dist);
      board.rotation.y = -Math.atan2(sample.tz, sample.tx);
      board.castShadow = true;
      this.group.add(board);
    }

    // Stadium Floodlight Towers
    const towerPoleGeo = new THREE.CylinderGeometry(0.35, 0.55, 22, 8);
    const towerHeadGeo = new THREE.BoxGeometry(1.2, 2.2, 5.2);
    const towerLampGeo = new THREE.BoxGeometry(0.25, 1.6, 4.6);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef9c3,
      emissiveIntensity: 1.5,
      roughness: 0.2
    });
    this.disposableGeos.push(towerPoleGeo, towerHeadGeo, towerLampGeo);
    this.disposableMats.push(lampMat);

    for (let ti = 0; ti < 6; ti++) {
      const sample = this.getSampleAtS((ti / 6) * this.totalLength + 12);
      const side = ti % 2 === 0 ? -1 : 1;
      const dist = this.barrierRadius + 8.5;
      const tower = new THREE.Group();
      tower.position.set(sample.x + sample.nx * side * dist, sample.y - 0.2, sample.z + sample.nz * side * dist);
      tower.rotation.y = -Math.atan2(sample.tz, sample.tx);

      const pole = new THREE.Mesh(towerPoleGeo, postMat);
      pole.position.y = 11;
      pole.castShadow = true;
      const head = new THREE.Mesh(towerHeadGeo, postMat);
      head.position.set(0, 22, 0);
      head.rotation.z = side * 0.28;
      const lamps = new THREE.Mesh(towerLampGeo, lampMat);
      lamps.position.set(0, 22, -side * 0.55);
      lamps.rotation.z = side * 0.28;
      tower.add(pole, head, lamps);
      this.group.add(tower);
    }

    // 1d. Trackside Villas / Alpine Chalets & Festival Neon Archways
    const stuccoMat = new THREE.MeshStandardMaterial({
      color: this.preset.themeStyle === 'alpine' ? 0xd6d3d1 : 0xf5ebd6,
      roughness: 0.85
    });
    const terraMat = new THREE.MeshStandardMaterial({
      color: this.preset.themeStyle === 'alpine' || this.preset.themeStyle === 'parkland' ? 0x334155 : 0xc25432,
      roughness: 0.72
    });
    const windowMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.6 });
    this.disposableMats.push(stuccoMat, terraMat, windowMat);

    const villaBaseGeo = new THREE.BoxGeometry(16, 8.5, 11);
    const villaRoofGeo = new THREE.ConeGeometry(10.8, 4.2, 4);
    villaRoofGeo.rotateY(Math.PI / 4);
    const villaWinGeo = new THREE.BoxGeometry(2.2, 2.4, 0.3);
    this.disposableGeos.push(villaBaseGeo, villaRoofGeo, villaWinGeo);

    const villaSpots = [
      { x: 310, z: 260, rot: 0.4, scale: 1.0 },
      { x: 470, z: 340, rot: -0.6, scale: 1.25 },
      { x: 375, z: 445, rot: 1.1, scale: 0.95 },
      { x: this.bounds.maxX - 30, z: 320, rot: -0.3, scale: 1.15 },
      { x: this.bounds.minX + 10, z: 220, rot: 0.9, scale: 1.05 }
    ];
    for (const v of villaSpots) {
      const closest = this.getClosestInfo(v.x, v.z);
      if (closest.distXZ < this.barrierRadius + 18) continue;
      const vg = new THREE.Group();
      vg.position.set(v.x, -0.2, v.z);
      vg.rotation.y = v.rot;
      vg.scale.setScalar(v.scale);

      const wallMesh = new THREE.Mesh(villaBaseGeo, stuccoMat);
      wallMesh.position.y = 4.25;
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      const roofMesh = new THREE.Mesh(villaRoofGeo, terraMat);
      roofMesh.position.y = 10.6;
      roofMesh.scale.set(1.15, 1, 0.85);
      roofMesh.castShadow = true;
      vg.add(wallMesh, roofMesh);

      for (const wx of [-4.2, 0, 4.2]) {
        const win = new THREE.Mesh(villaWinGeo, windowMat);
        win.position.set(wx, 5.2, 5.55);
        vg.add(win);
      }
      this.group.add(vg);
    }

    // Horizon-Style Glowing Festival Archways on fast straight/sweeper sectors
    const archMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
    const neonPrimaryHex = new THREE.Color(this.preset.accent).getHex();
    const neonPinkMat = new THREE.MeshStandardMaterial({
      color: neonPrimaryHex,
      emissive: neonPrimaryHex,
      emissiveIntensity: 2.2,
      roughness: 0.2
    });
    const neonGoldMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.7,
      roughness: 0.2
    });
    this.disposableMats.push(archMat, neonPinkMat, neonGoldMat);

    const archPillarGeo = new THREE.BoxGeometry(1.5, 9.2, 1.5);
    const archSpanGeo = new THREE.BoxGeometry(1.8, 1.5, this.halfWidth * 2 + 7);
    const neonStripGeo = new THREE.BoxGeometry(1.9, 0.28, this.halfWidth * 2 + 6.5);
    this.disposableGeos.push(archPillarGeo, archSpanGeo, neonStripGeo);

    for (const archFrac of [0.27, 0.56, 0.79]) {
      const sample = this.getSampleAtS(this.totalLength * archFrac);
      const arch = new THREE.Group();
      arch.position.set(sample.x, sample.y, sample.z);
      arch.rotation.y = -Math.atan2(sample.tz, sample.tx);

      const pL = new THREE.Mesh(archPillarGeo, archMat);
      pL.position.set(0, 4.6, -(this.halfWidth + 2.8));
      pL.castShadow = true;
      const pR = new THREE.Mesh(archPillarGeo, archMat);
      pR.position.set(0, 4.6, this.halfWidth + 2.8);
      pR.castShadow = true;
      const span = new THREE.Mesh(archSpanGeo, archMat);
      span.position.set(0, 8.9, 0);
      span.castShadow = true;
      const stripTop = new THREE.Mesh(neonStripGeo, neonPinkMat);
      stripTop.position.set(0, 9.75, 0);
      const stripBot = new THREE.Mesh(neonStripGeo, neonGoldMat);
      stripBot.position.set(0, 8.05, 0);
      arch.add(pL, pR, span, stripTop, stripBot);
      this.group.add(arch);
    }

    // 2. Instanced Dual-Species Trees adapted to Circuit Biome
    let seed = 4219 + this.trackKey.charCodeAt(0) * 97;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const cypressPos: { x: number; z: number; scale: number; rot: number; tint: number }[] = [];
    const pinePos: { x: number; z: number; scale: number; rot: number; tint: number }[] = [];
    const treeCount = this.preset.themeStyle === 'alpine' || this.preset.themeStyle === 'monza' ? 420 : 320;
    const seaMaxZ = this.preset.hasSea ? this.bounds.maxZ + 30 : this.bounds.maxZ + 140;
    for (let i = 0; i < treeCount; i++) {
      const x = this.bounds.minX - 110 + rand() * (this.bounds.maxX - this.bounds.minX + 220);
      const z = this.bounds.minZ - 110 + rand() * (this.bounds.maxZ - this.bounds.minZ + 220);
      if (z > seaMaxZ) continue;
      const closest = this.getClosestInfo(x, z);
      const pitDist = this.getPitDistance(x, z);
      if (closest.distXZ > this.barrierRadius + 16 && pitDist > 26) {
        if (x > 370 && x < 605 && z > 35 && z < 82) continue;
        if (x > 370 && x < 605 && z > 152 && z < 190) continue;
        const item = { x, z, scale: 0.85 + rand() * 0.45, rot: rand() * Math.PI * 2, tint: rand() };
        if (i % 2 === 0) cypressPos.push(item);
        else pinePos.push(item);
      }
    }

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
    this.disposableMats.push(trunkMat, foliageMat);

    const buildInstancedSpecies = (
      list: typeof cypressPos,
      trunkGeo: THREE.BufferGeometry,
      canopyGeo: THREE.BufferGeometry,
      rBase: number,
      gBase: number,
      bBase: number
    ) => {
      if (list.length === 0) return;
      this.disposableGeos.push(trunkGeo, canopyGeo);
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, list.length);
      const canopies = new THREE.InstancedMesh(canopyGeo, foliageMat, list.length);
      trunks.castShadow = true;
      canopies.castShadow = true;
      canopies.receiveShadow = true;

      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      for (let i = 0; i < list.length; i++) {
        const tp = list[i];
        dummy.position.set(tp.x, -0.2, tp.z);
        dummy.rotation.set(0, tp.rot, 0);
        dummy.scale.set(tp.scale, tp.scale, tp.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        canopies.setMatrixAt(i, dummy.matrix);
        color.setRGB(rBase + tp.tint * 0.06, gBase + tp.tint * 0.14, bBase + tp.tint * 0.05);
        canopies.setColorAt(i, color);
      }
      trunks.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      canopies.computeBoundingSphere();
      this.group.add(trunks, canopies);
    };

    // Tall Mediterranean Cypress
    const cyTrunk = new THREE.CylinderGeometry(0.32, 0.5, 3.2, 6);
    cyTrunk.translate(0, 1.6, 0);
    const cyCanopy = new THREE.ConeGeometry(1.75, 11.5, 8);
    cyCanopy.translate(0, 7.2, 0);
    buildInstancedSpecies(cypressPos, cyTrunk, cyCanopy, 0.09, 0.25, 0.11);

    // Broad Mediterranean Umbrella Pine
    const piTrunk = new THREE.CylinderGeometry(0.45, 0.65, 5.2, 7);
    piTrunk.translate(0, 2.6, 0);
    const piCanopy = new THREE.DodecahedronGeometry(3.6, 1);
    piCanopy.scale(1.25, 0.62, 1.25);
    piCanopy.translate(0, 6.4, 0);
    buildInstancedSpecies(pinePos, piTrunk, piCanopy, 0.14, 0.34, 0.12);

    // 3. Red & White Tire Barrier Bundles at Heavy Braking Corners + Chain Catch-Fences
    const tireWallGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.35, 12);
    const tireRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
    const tireWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
    this.disposableGeos.push(tireWallGeo);
    this.disposableMats.push(tireRedMat, tireWhiteMat);

    const cornerIndices: number[] = [];
    for (let i = 0; i < this.samples.length; i += 2) {
      if (this.samples[i].absCurv > 0.0052) cornerIndices.push(i);
    }
    if (cornerIndices.length > 0) {
      const dummyT = new THREE.Object3D();
      const redCount = Math.ceil(cornerIndices.length / 2);
      const whiteCount = cornerIndices.length - redCount;
      const redStacks = new THREE.InstancedMesh(tireWallGeo, tireRedMat, redCount);
      const whiteStacks = new THREE.InstancedMesh(tireWallGeo, tireWhiteMat, whiteCount);
      redStacks.castShadow = true;
      whiteStacks.castShadow = true;
      let rI = 0, wI = 0;
      for (let k = 0; k < cornerIndices.length; k++) {
        const s = this.samples[cornerIndices[k]];
        const outSign = s.curvature > 0 ? -1 : 1;
        const dist = this.barrierRadius - 1.1;
        dummyT.position.set(s.x + s.nx * outSign * dist, s.y + 0.65, s.z + s.nz * outSign * dist);
        dummyT.updateMatrix();
        if (k % 2 === 0 && rI < redCount) redStacks.setMatrixAt(rI++, dummyT.matrix);
        else if (wI < whiteCount) whiteStacks.setMatrixAt(wI++, dummyT.matrix);
      }
      redStacks.instanceMatrix.needsUpdate = true;
      whiteStacks.instanceMatrix.needsUpdate = true;
      this.group.add(redStacks, whiteStacks);
    }

    // 4. Drifting Golden-Hour Clouds & Orbiting Broadcast TV Helicopter
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfff7ed,
      roughness: 0.95,
      emissive: 0x451a03,
      emissiveIntensity: 0.12
    });
    const puffGeo = new THREE.DodecahedronGeometry(26, 1);
    this.disposableGeos.push(puffGeo);
    this.disposableMats.push(cloudMat);
    for (let c = 0; c < 18; c++) {
      const cg = new THREE.Group();
      const cx = -300 + rand() * 1600;
      const cz = -200 + rand() * 1400;
      const cy = 195 + rand() * 75;
      cg.position.set(cx, cy, cz);
      const puffs = 3 + (c % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set((p - 1) * 28, (p % 2) * 8, (rand() - 0.5) * 16);
        m.scale.set(1.3 + rand() * 0.6, 0.52 + rand() * 0.2, 0.95 + rand() * 0.4);
        cg.add(m);
      }
      this.cloudsGroup.add(cg);
    }
    this.group.add(this.cloudsGroup);

    // Orbiting Broadcast Camera Helicopter
    this.heliGroup = new THREE.Group();
    const heliBodyGeo = new THREE.BoxGeometry(2.6, 1.8, 5.2);
    const heliTailGeo = new THREE.BoxGeometry(0.45, 0.55, 5.0);
    const heliRotorGeo = new THREE.BoxGeometry(11.5, 0.10, 0.45);
    const heliMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3, metalness: 0.5 });
    const heliBladeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    this.disposableGeos.push(heliBodyGeo, heliTailGeo, heliRotorGeo);
    this.disposableMats.push(heliMat, heliBladeMat);

    const hBody = new THREE.Mesh(heliBodyGeo, heliMat);
    const hTail = new THREE.Mesh(heliTailGeo, heliMat);
    hTail.position.set(0, 0.3, -4.6);
    const rotorHub = new THREE.Group();
    rotorHub.position.set(0, 1.15, 0);
    const blade1 = new THREE.Mesh(heliRotorGeo, heliBladeMat);
    const blade2 = new THREE.Mesh(heliRotorGeo, heliBladeMat);
    blade2.rotation.y = Math.PI / 2;
    rotorHub.add(blade1, blade2);
    this.heliRotor = rotorHub;
    this.heliGroup.add(hBody, hTail, rotorHub);
    this.heliGroup.position.set(480, 92, 360);
    this.group.add(this.heliGroup);
  }

  public update(dt: number, elapsed: number): void {
    if (this.seaTex) {
      this.seaTex.offset.x = (elapsed * 0.012) % 1;
      this.seaTex.offset.y = (elapsed * 0.006) % 1;
    }
    if (this.cloudsGroup) {
      for (const ch of this.cloudsGroup.children) {
        ch.position.x += dt * 4.5;
        if (ch.position.x > 1450) ch.position.x = -380;
      }
    }
    if (this.heliGroup && this.heliRotor) {
      this.heliRotor.rotation.y += dt * 26;
      const orbAng = elapsed * 0.14;
      const nx = this.center.x + Math.cos(orbAng) * 340;
      const nz = this.center.z + Math.sin(orbAng) * 230;
      this.heliGroup.position.set(nx, 88 + Math.sin(elapsed * 0.7) * 6, nz);
      this.heliGroup.rotation.y = -orbAng;
    }
  }

  public setGantryLights(litCount: number, isGreen: boolean): void {
    for (let i = 0; i < this.gantryLightMats.length; i++) {
      const mat = this.gantryLightMats[i];
      if (isGreen) {
        mat.color.setHex(0x22c55e);
        mat.emissive.setHex(0x22c55e);
        mat.emissiveIntensity = 3.2;
      } else if (i < litCount) {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xef4444);
        mat.emissiveIntensity = 3.2;
      } else {
        mat.color.setHex(0x1f2430);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  }

  public getSampleAtS(s: number): TrackSample {
    const n = this.samples.length;
    const normS = ((s % this.totalLength) + this.totalLength) % this.totalLength;
    const idx = Math.floor((normS / this.totalLength) * n) % n;
    return this.samples[idx];
  }

  public getPositionAtS(s: number, lateralOffset: number, out: { x: number; y: number; z: number }): void {
    const samples = this.samples;
    const n = samples.length;
    const normS = ((s % this.totalLength) + this.totalLength) % this.totalLength;
    const exactIdx = (normS / this.totalLength) * n;
    const i0 = Math.floor(exactIdx) % n;
    const i1 = (i0 + 1) % n;
    const t = exactIdx - Math.floor(exactIdx);
    const a = samples[i0];
    const b = samples[i1];
    const cx = lerp(a.x, b.x, t);
    const cy = lerp(a.y, b.y, t);
    const cz = lerp(a.z, b.z, t);
    const nx = lerp(a.nx, b.nx, t);
    const nz = lerp(a.nz, b.nz, t);
    out.x = cx + nx * lateralOffset;
    out.y = cy;
    out.z = cz + nz * lateralOffset;
  }

  public getClosestInfo(x: number, z: number, hintIdx = -1): ClosestTrackInfo {
    const samples = this.samples;
    const n = samples.length;
    let bestIdx = 0;
    let bestD2 = Infinity;

    if (hintIdx >= 0 && hintIdx < n) {
      for (let off = -36; off <= 36; off++) {
        const idx = (hintIdx + off + n) % n;
        const s = samples[idx];
        const dx = x - s.x;
        const dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      if (bestD2 > 45 * 45) hintIdx = -1;
    }

    if (hintIdx < 0) {
      for (let i = 0; i < n; i += 8) {
        const s = samples[i];
        const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = i;
        }
      }
      const center = bestIdx;
      for (let off = -10; off <= 10; off++) {
        const idx = (center + off + n) % n;
        const s = samples[idx];
        const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }

    const sample = samples[bestIdx];
    const dx = x - sample.x;
    const dz = z - sample.z;
    const signedOffset = dx * sample.nx + dz * sample.nz;
    const along = dx * sample.tx + dz * sample.tz;
    const sPos = ((sample.s + along) % this.totalLength + this.totalLength) % this.totalLength;
    const stepLen = this.totalLength / n;
    const adjIdx = along >= 0 ? (bestIdx + 1) % n : (bestIdx - 1 + n) % n;
    const adjSample = samples[adjIdx];
    const frac = clamp(Math.abs(along) / stepLen, 0, 1);
    const interpY = lerp(sample.y, adjSample.y, frac);
    const interpSlope = lerp(sample.slope, adjSample.slope, frac);

    return {
      idx: bestIdx,
      sample,
      distXZ: Math.sqrt(bestD2),
      signedOffset,
      s: sPos,
      interpY,
      interpSlope
    };
  }

  public getPitDistance(x: number, z: number): number {
    let minD2 = Infinity;
    for (let i = 0; i < this.pitSamples.length; i++) {
      const p = this.pitSamples[i];
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < minD2) minD2 = d2;
    }
    return Math.sqrt(minD2);
  }

  public getSurfaceAt(x: number, z: number, hintIdx = -1): { surface: SurfaceType; info: ClosestTrackInfo } {
    const info = this.getClosestInfo(x, z, hintIdx);
    const pitDist = this.getPitDistance(x, z);
    if (pitDist <= 7.4) {
      return { surface: 'pit', info };
    }

    const d = info.distXZ;
    if (d <= this.halfWidth) return { surface: 'asphalt', info };
    if (d <= this.halfWidth + this.curbWidth) return { surface: 'curb', info };

    const isGravel = (info.signedOffset < 0 && info.sample.gravelLeft) ||
                     (info.signedOffset > 0 && info.sample.gravelRight);
    if (isGravel && d <= this.halfWidth + this.curbWidth + this.runoffWidth) {
      return { surface: 'gravel', info };
    }
    return { surface: 'grass', info };
  }

  public getGridSlot(rankIndex: number) {
    const sBack = this.totalLength - 24 - rankIndex * 15.5;
    const sample = this.getSampleAtS(sBack);
    const lateral = (rankIndex % 2 === 0 ? -1 : 1) * 4.2;
    return {
      x: sample.x + sample.nx * lateral,
      y: sample.y,
      z: sample.z + sample.nz * lateral,
      angle: Math.atan2(sample.tz, sample.tx),
      s: sBack,
      initialProgress: sBack - this.totalLength
    };
  }

  public dispose(): void {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTextures.forEach((t) => t.dispose());
  }
}
