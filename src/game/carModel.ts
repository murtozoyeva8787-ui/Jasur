import * as THREE from 'three';
import { TeamDef } from './types';

export interface CarMeshRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  flPivot: THREE.Group;
  frPivot: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  wheelHubs: THREE.Group[];
  tireStripeMats: THREE.MeshStandardMaterial[];
  brakeDiscMats: THREE.MeshStandardMaterial[];
  drsFlap: THREE.Mesh;
  rearLightMat: THREE.MeshStandardMaterial;
  exhaustFlame: THREE.Mesh;
  exhaustFlameMat: THREE.MeshBasicMaterial;
  steeringWheel: THREE.Object3D;
  helmetGroup: THREE.Object3D;
  haloGroup: THREE.Group;
  shiftLedMats: THREE.MeshBasicMaterial[];
  wingtipTrails: THREE.Mesh[];
  wingtipMat: THREE.MeshBasicMaterial;
  updateWheelTelemetry: (
    speedKmh: number,
    gear: string,
    rpmRatio: number,
    drsActive: boolean,
    drsCharge: number,
    tireHealth: number
  ) => void;
  dispose: () => void;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedCarbonTex: THREE.CanvasTexture | null = null;
let sharedCarbonBump: THREE.CanvasTexture | null = null;
let sharedWheelCoverTex: THREE.CanvasTexture | null = null;
let sharedWheelInnerTex: THREE.CanvasTexture | null = null;
let sharedTreadTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 32, 8, 64, 32, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.86)');
  grad.addColorStop(0.58, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  sharedShadowTex = new THREE.CanvasTexture(canvas);
  sharedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return sharedShadowTex;
}

function getCarbonTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  if (sharedCarbonTex && sharedCarbonBump) {
    return { map: sharedCarbonTex, bump: sharedCarbonBump };
  }
  const cMap = document.createElement('canvas');
  cMap.width = 64;
  cMap.height = 64;
  const ctx = cMap.getContext('2d')!;
  ctx.fillStyle = '#12151c';
  ctx.fillRect(0, 0, 64, 64);

  const cBump = document.createElement('canvas');
  cBump.width = 64;
  cBump.height = 64;
  const bCtx = cBump.getContext('2d')!;
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? '#222833' : '#0f1218';
      ctx.fillRect(x, y, 7, 4);
      ctx.fillStyle = diag ? '#101319' : '#262d3a';
      ctx.fillRect(x, y + 4, 7, 4);

      bCtx.fillStyle = diag ? '#d0d0d0' : '#404040';
      bCtx.fillRect(x, y, 7, 4);
      bCtx.fillStyle = diag ? '#454545' : '#c8c8c8';
      bCtx.fillRect(x, y + 4, 7, 4);
    }
  }

  sharedCarbonTex = new THREE.CanvasTexture(cMap);
  sharedCarbonTex.colorSpace = THREE.SRGBColorSpace;
  sharedCarbonTex.wrapS = THREE.RepeatWrapping;
  sharedCarbonTex.wrapT = THREE.RepeatWrapping;
  sharedCarbonTex.repeat.set(8, 8);

  sharedCarbonBump = new THREE.CanvasTexture(cBump);
  sharedCarbonBump.wrapS = THREE.RepeatWrapping;
  sharedCarbonBump.wrapT = THREE.RepeatWrapping;
  sharedCarbonBump.repeat.set(8, 8);

  return { map: sharedCarbonTex, bump: sharedCarbonBump };
}

function getWheelTextures(): {
  cover: THREE.CanvasTexture;
  inner: THREE.CanvasTexture;
  tread: THREE.CanvasTexture;
} {
  if (sharedWheelCoverTex && sharedWheelInnerTex && sharedTreadTex) {
    return { cover: sharedWheelCoverTex, inner: sharedWheelInnerTex, tread: sharedTreadTex };
  }

  // Outer 18-inch Aerodynamic Wheel Cover (sleek domed carbon/titanium disc with 10 perimeter bolts & fast-spin ticks)
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 256;
  cCanvas.height = 256;
  const ctx = cCanvas.getContext('2d')!;
  const rad = ctx.createRadialGradient(128, 128, 16, 128, 128, 126);
  rad.addColorStop(0, '#334155');
  rad.addColorStop(0.56, '#1e293b');
  rad.addColorStop(0.70, '#0f172a');
  rad.addColorStop(1, '#141821');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  // Aero cover step rings & subtle radial spokes
  ctx.strokeStyle = 'rgba(226,232,240,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.stroke();

  // 10-bolt perimeter ring (matches modern F1 aero covers in reference model)
  for (let b = 0; b < 10; b++) {
    const ang = (b / 10) * Math.PI * 2;
    const bx = 128 + Math.cos(ang) * 70;
    const by = 128 + Math.sin(ang) * 70;
    ctx.fillStyle = b % 5 === 0 ? '#facc15' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sidewall branding + asymmetrical high-contrast spin ticks so rapid wheel velocity reads crisply
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P ZERO', 128, 25);
  ctx.fillText('APEX F1', 128, 241);
  ctx.fillStyle = 'rgba(250,204,21,0.92)';
  ctx.fillRect(16, 124, 16, 7);
  ctx.fillRect(224, 124, 16, 7);

  sharedWheelCoverTex = new THREE.CanvasTexture(cCanvas);
  sharedWheelCoverTex.colorSpace = THREE.SRGBColorSpace;
  sharedWheelCoverTex.anisotropy = 8;

  // Inner open forged 10-spoke side (visible around brake ducts & suspension arms)
  const iCanvas = document.createElement('canvas');
  iCanvas.width = 256;
  iCanvas.height = 256;
  const iCtx = iCanvas.getContext('2d')!;
  iCtx.fillStyle = '#11151d';
  iCtx.fillRect(0, 0, 256, 256);
  iCtx.save();
  iCtx.translate(128, 128);
  for (let s = 0; s < 10; s++) {
    iCtx.rotate((Math.PI * 2) / 10);
    iCtx.fillStyle = s % 2 === 0 ? '#94a3b8' : '#475569';
    iCtx.fillRect(-5, 16, 10, 58);
  }
  iCtx.restore();
  sharedWheelInnerTex = new THREE.CanvasTexture(iCanvas);
  sharedWheelInnerTex.colorSpace = THREE.SRGBColorSpace;
  sharedWheelInnerTex.anisotropy = 8;

  // Tire tread texture (sleek low-profile slick with rubber grain + molding seams so spin is unmistakable)
  const tCanvas = document.createElement('canvas');
  tCanvas.width = 128;
  tCanvas.height = 128;
  const tCtx = tCanvas.getContext('2d')!;
  tCtx.fillStyle = '#181c24';
  tCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    tCtx.fillStyle =
      i % 4 === 0 ? 'rgba(255,255,255,0.085)' : i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.20)';
    tCtx.fillRect(0, i * 2, 128, 1);
  }
  for (let r = 0; r < 128; r += 32) {
    tCtx.fillStyle = 'rgba(255,255,255,0.11)';
    tCtx.fillRect(0, r, 128, 2);
  }
  // Subtle slick centerline mold seam & outer shoulder wear ribs
  for (const gx of [20, 64, 108]) {
    tCtx.fillStyle = '#090c11';
    tCtx.fillRect(gx - 2, 0, 4, 128);
    tCtx.fillStyle = 'rgba(255,255,255,0.07)';
    tCtx.fillRect(gx + 2, 0, 2, 128);
  }
  sharedTreadTex = new THREE.CanvasTexture(tCanvas);
  sharedTreadTex.colorSpace = THREE.SRGBColorSpace;
  sharedTreadTex.wrapS = THREE.RepeatWrapping;
  sharedTreadTex.wrapT = THREE.RepeatWrapping;
  sharedTreadTex.repeat.set(1, 3);
  sharedTreadTex.anisotropy = 8;

  return { cover: sharedWheelCoverTex, inner: sharedWheelInnerTex, tread: sharedTreadTex };
}

function createLiveryTexture(team: TeamDef, carNum: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = team.color;
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal aerodynamic flow stripes
  ctx.fillStyle = team.accent;
  ctx.beginPath();
  ctx.moveTo(0, 92);
  ctx.lineTo(512, 52);
  ctx.lineTo(512, 82);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 212, 512, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 208, 512, 4);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(carNum, 316, 165);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(team.code, 145, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds a smooth parametric lofted 3D surface from ordered cross-section rings.
 * Each section has `points: [x, y, z][]` of equal count.
 * When `reverseWinding` is false, rings run +X -> -X with theta 0..2PI in (y=cos, z=sin).
 * When `reverseWinding` is true, triangles invert (used for +Z spanwise airfoil wings).
 */
function buildLoftGeometry(
  sections: { points: [number, number, number][] }[],
  capEnds = true,
  reverseWinding = false
): THREE.BufferGeometry {
  const nSec = sections.length;
  const nRing = sections[0].points.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < nSec; i++) {
    const u = nSec > 1 ? i / (nSec - 1) : 0;
    const pts = sections[i].points;
    for (let j = 0; j < nRing; j++) {
      const [px, py, pz] = pts[j];
      positions.push(px, py, pz);
      uvs.push(u, j / nRing);
    }
  }

  for (let i = 0; i < nSec - 1; i++) {
    for (let j = 0; j < nRing; j++) {
      const jNext = (j + 1) % nRing;
      const a = i * nRing + j;
      const b = (i + 1) * nRing + j;
      const c = i * nRing + jNext;
      const d = (i + 1) * nRing + jNext;
      if (!reverseWinding) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  if (capEnds && nSec >= 2) {
    // Start cap
    let cx0 = 0, cy0 = 0, cz0 = 0;
    for (const [px, py, pz] of sections[0].points) {
      cx0 += px; cy0 += py; cz0 += pz;
    }
    const startCenterIdx = positions.length / 3;
    positions.push(cx0 / nRing, cy0 / nRing, cz0 / nRing);
    uvs.push(0, 0.5);
    for (let j = 0; j < nRing; j++) {
      const jNext = (j + 1) % nRing;
      if (!reverseWinding) indices.push(startCenterIdx, j, jNext);
      else indices.push(startCenterIdx, jNext, j);
    }

    // End cap
    let cx1 = 0, cy1 = 0, cz1 = 0;
    for (const [px, py, pz] of sections[nSec - 1].points) {
      cx1 += px; cy1 += py; cz1 += pz;
    }
    const endBase = (nSec - 1) * nRing;
    const endCenterIdx = positions.length / 3;
    positions.push(cx1 / nRing, cy1 / nRing, cz1 / nRing);
    uvs.push(1, 0.5);
    for (let j = 0; j < nRing; j++) {
      const jNext = (j + 1) % nRing;
      if (!reverseWinding) indices.push(endCenterIdx, endBase + jNext, endBase + j);
      else indices.push(endCenterIdx, endBase + j, endBase + jNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an oval/elliptical fuselage cross-section ring at `x`,
 * ordered clockwise from top (+Y) toward right (+Z) so outward normals point cleanly out when x decreases.
 */
function makeEllipticalRing(
  x: number,
  cy: number,
  cz: number,
  ryTop: number,
  ryBot: number,
  rz: number,
  nPts = 16,
  squareness = 0.0
): { points: [number, number, number][] } {
  const points: [number, number, number][] = [];
  for (let k = 0; k < nPts; k++) {
    const th = (k / nPts) * Math.PI * 2;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const ry = c >= 0 ? ryTop : ryBot;
    const p = 1 - squareness * 0.42;
    const yOff = Math.sign(c) * Math.pow(Math.abs(c), p) * ry;
    const zOff = Math.sign(s) * Math.pow(Math.abs(s), p) * rz;
    points.push([x, cy + yOff, cz + zOff]);
  }
  return { points };
}

/**
 * Generates a swept, cambered 3D airfoil wing across spanwise stations z = -halfSpan .. +halfSpan.
 */
function buildSweptWingGeometry(
  stations: { z: number; xLead: number; xTrail: number; yLead: number; yTrail: number; camber: number; thick: number }[]
): THREE.BufferGeometry {
  const sections = stations.map((st) => {
    const dx = st.xLead - st.xTrail;
    const dy = st.yLead - st.yTrail;
    // Loop order: trail -> upper surface forward -> lead -> lower surface backward (right-hand outward with reverseWinding=true)
    const pts: [number, number, number][] = [];
    const upperU = [0.0, 0.25, 0.55, 0.85, 1.0];
    for (const u of upperU) {
      const px = st.xTrail + dx * u;
      const arch = Math.sin(u * Math.PI);
      const tHalf = st.thick * (0.18 + 0.82 * Math.sin(Math.pow(u, 0.72) * Math.PI));
      const py = st.yTrail + dy * u + st.camber * arch + tHalf * 0.65;
      pts.push([px, py, st.z]);
    }
    const lowerU = [0.85, 0.55, 0.25];
    for (const u of lowerU) {
      const px = st.xTrail + dx * u;
      const arch = Math.sin(u * Math.PI);
      const tHalf = st.thick * (0.18 + 0.82 * Math.sin(Math.pow(u, 0.72) * Math.PI));
      const py = st.yTrail + dy * u + st.camber * arch - tHalf * 0.35;
      pts.push([px, py, st.z]);
    }
    return { points: pts };
  });
  return buildLoftGeometry(sections, true, true);
}

/**
 * Generates a sculpted 18-inch rounded slick F1 tire shell via LatheGeometry (axis along Z after rotateX(PI/2)).
 */
function buildRoundedTireGeometry(outerR: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const innerR = 0.21;
  const shoulder = 0.048;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw + 0.012),
    new THREE.Vector2(outerR - shoulder, -hw),
    new THREE.Vector2(outerR - 0.012, -hw + shoulder * 0.68),
    new THREE.Vector2(outerR, -hw + shoulder * 1.45),
    new THREE.Vector2(outerR, hw - shoulder * 1.45),
    new THREE.Vector2(outerR - 0.012, hw - shoulder * 0.68),
    new THREE.Vector2(outerR - shoulder, hw),
    new THREE.Vector2(innerR, hw - 0.012)
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createF1CarRig(team: TeamDef, gridRank = 0): CarMeshRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  const { map: carbonTex, bump: carbonBump } = getCarbonTextures();
  const { cover: wheelCoverTex, inner: wheelInnerTex, tread: wheelTreadTex } = getWheelTextures();
  const liveryTex = trackTex(createLiveryTexture(team, String((gridRank + 1) * 7).padStart(2, '0')));

  // PBR Studio Materials
  const paintMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(team.color),
    metalness: 0.45,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.65
  }));

  const liveryMat = trackMat(new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    metalness: 0.40,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.65
  }));

  const accentMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(team.accent),
    metalness: 0.35,
    roughness: 0.20,
    clearcoat: 0.9,
    envMapIntensity: 1.45
  }));

  const carbonMat = trackMat(new THREE.MeshStandardMaterial({
    map: carbonTex,
    bumpMap: carbonBump,
    bumpScale: 0.015,
    roughness: 0.48,
    metalness: 0.32,
    envMapIntensity: 1.2
  }));

  const matteCarbonMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x101319,
    bumpMap: carbonBump,
    bumpScale: 0.01,
    roughness: 0.72,
    metalness: 0.18
  }));

  const titaniumMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb8c4d4,
    roughness: 0.18,
    metalness: 0.92,
    envMapIntensity: 1.5
  }));

  const wheelCoverMat = trackMat(new THREE.MeshStandardMaterial({
    map: wheelCoverTex,
    roughness: 0.36,
    metalness: 0.48,
    envMapIntensity: 1.35
  }));

  const wheelInnerMat = trackMat(new THREE.MeshStandardMaterial({
    map: wheelInnerTex,
    roughness: 0.46,
    metalness: 0.42
  }));

  const tireTreadMat = trackMat(new THREE.MeshStandardMaterial({
    map: wheelTreadTex,
    roughness: 0.84,
    metalness: 0.05
  }));

  const helmetMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(team.helmet),
    roughness: 0.12,
    metalness: 0.35,
    clearcoat: 1.0,
    envMapIntensity: 1.6
  }));

  const visorMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0x0c1a36,
    roughness: 0.04,
    metalness: 0.95,
    clearcoat: 1.0,
    envMapIntensity: 1.8
  }));

  const suitMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(team.color).multiplyScalar(0.75),
    roughness: 0.85,
    metalness: 0.05
  }));

  // 1. Contact Shadow Plane (tight grounded AO beneath floor & tires)
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(6.1, 2.95));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72
  }));
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.set(0.05, 0.03, 0);
  group.add(shadowPlane);

  // 2. Modern Ground-Effect Venturi Floor, Upturned Side Edges, Mid-Floor Notch & Rear Diffuser
  const floorShape = new THREE.Shape();
  floorShape.moveTo(-2.14, -0.78);
  floorShape.lineTo(-1.35, -0.98);
  floorShape.lineTo(-0.48, -1.00);
  floorShape.lineTo(-0.42, -0.92); // signature mid-floor cutout notch from reference
  floorShape.lineTo(-0.34, -1.00);
  floorShape.lineTo(0.84, -0.98);
  floorShape.lineTo(1.14, -0.46);
  floorShape.lineTo(1.14, 0.46);
  floorShape.lineTo(0.84, 0.98);
  floorShape.lineTo(-0.34, 1.00);
  floorShape.lineTo(-0.42, 0.92);
  floorShape.lineTo(-0.48, 1.00);
  floorShape.lineTo(-1.35, 0.98);
  floorShape.lineTo(-2.14, 0.78);
  floorShape.closePath();

  const floorGeo = trackGeo(new THREE.ExtrudeGeometry(floorShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.018,
    bevelSegments: 2
  }));
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, carbonMat);
  floor.position.set(0, 0.11, 0);
  floor.castShadow = true;
  floor.receiveShadow = true;
  bodyGroup.add(floor);

  // Swept Venturi Tunnel Front Scoops & Sculpted Upturned Floor Edge Wings
  for (const side of [-1, 1]) {
    const scoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.10, 0.25, side * 0.42),
      new THREE.Vector3(0.95, 0.30, side * 0.76),
      new THREE.Vector3(0.62, 0.22, side * 0.97),
      new THREE.Vector3(-0.32, 0.15, side * 1.01),
      new THREE.Vector3(-1.32, 0.16, side * 0.97)
    ]);
    const floorWingGeo = trackGeo(new THREE.TubeGeometry(scoopCurve, 24, 0.036, 8, false));
    const floorWing = new THREE.Mesh(floorWingGeo, carbonMat);
    floorWing.castShadow = true;
    bodyGroup.add(floorWing);

    const floorFenceGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.025));
    const fence = new THREE.Mesh(floorFenceGeo, accentMat);
    fence.position.set(0.86, 0.20, side * 0.85);
    fence.rotation.y = side * -0.32;
    fence.rotation.x = side * 0.14;
    bodyGroup.add(fence);
  }

  // 4-Channel Rear Venturi Diffuser Strakes
  const strakeGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.20, 0.03));
  for (const zOff of [-0.46, -0.20, 0.20, 0.46]) {
    const strake = new THREE.Mesh(strakeGeo, matteCarbonMat);
    strake.position.set(-2.12, 0.19, zOff);
    strake.rotation.z = 0.24;
    bodyGroup.add(strake);
  }

  // 3. Sculpted Lofted Needle Nosecone & Tapered Monocoque Tub (leaves cockpit open on top!)
  const noseTubGeo = trackGeo(buildLoftGeometry([
    makeEllipticalRing(2.86, 0.21, 0, 0.042, 0.036, 0.068, 16, 0.15),
    makeEllipticalRing(2.62, 0.24, 0, 0.072, 0.058, 0.112, 16, 0.20),
    makeEllipticalRing(2.15, 0.31, 0, 0.118, 0.088, 0.175, 16, 0.25),
    makeEllipticalRing(1.56, 0.39, 0, 0.155, 0.125, 0.230, 16, 0.32),
    makeEllipticalRing(0.95, 0.45, 0, 0.178, 0.165, 0.275, 16, 0.38),
    makeEllipticalRing(0.44, 0.48, 0, 0.165, 0.210, 0.305, 16, 0.42),
    makeEllipticalRing(0.36, 0.36, 0, 0.135, 0.180, 0.295, 16, 0.42)
  ], true, false));
  const noseTub = new THREE.Mesh(noseTubGeo, liveryMat);
  noseTub.castShadow = true;
  noseTub.receiveShadow = true;
  bodyGroup.add(noseTub);

  // Lower monocoque keel under cockpit (keeps cockpit deeply recessed for Visor POV!)
  const lowerTubGeo = trackGeo(buildLoftGeometry([
    makeEllipticalRing(0.44, 0.30, 0, 0.11, 0.14, 0.29, 14, 0.35),
    makeEllipticalRing(-0.04, 0.28, 0, 0.10, 0.13, 0.30, 14, 0.35),
    makeEllipticalRing(-0.45, 0.31, 0, 0.13, 0.15, 0.28, 14, 0.35)
  ], true, false));
  const lowerTub = new THREE.Mesh(lowerTubGeo, paintMat);
  lowerTub.castShadow = true;
  bodyGroup.add(lowerTub);

  // Twin Front Wing Pylon Nose Mounts
  const nosePylonGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.10, 0.025));
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(nosePylonGeo, matteCarbonMat);
    pylon.position.set(2.54, 0.16, side * 0.085);
    bodyGroup.add(pylon);
  }

  // 4. Sculpted Roll-Hoop Airbox, Engine Cover & Narrow Coke-Bottle Spine (behind driver helmet)
  const engineCoverGeo = trackGeo(buildLoftGeometry([
    makeEllipticalRing(-0.28, 0.72, 0, 0.23, 0.20, 0.19, 16, 0.15),
    makeEllipticalRing(-0.48, 0.71, 0, 0.22, 0.23, 0.21, 16, 0.20),
    makeEllipticalRing(-0.92, 0.62, 0, 0.21, 0.26, 0.20, 16, 0.22),
    makeEllipticalRing(-1.42, 0.50, 0, 0.17, 0.22, 0.15, 16, 0.20),
    makeEllipticalRing(-1.88, 0.39, 0, 0.12, 0.16, 0.095, 16, 0.15),
    makeEllipticalRing(-2.16, 0.35, 0, 0.085, 0.11, 0.072, 16, 0.10)
  ], true, false));
  const engineCover = new THREE.Mesh(engineCoverGeo, liveryMat);
  engineCover.castShadow = true;
  bodyGroup.add(engineCover);

  // Recessed Oval Airbox Intake Hole (behind helmet at x = -0.29)
  const airIntakeHoleGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.08, 14));
  airIntakeHoleGeo.rotateZ(Math.PI / 2);
  const airIntakeHole = new THREE.Mesh(airIntakeHoleGeo, matteCarbonMat);
  airIntakeHole.position.set(-0.28, 0.81, 0);
  airIntakeHole.scale.set(1, 1.15, 1.3);
  bodyGroup.add(airIntakeHole);

  // Dorsal Shark Fin Spine
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.50, 0);
  finShape.lineTo(-1.95, 0);
  finShape.lineTo(-1.95, 0.14);
  finShape.quadraticCurveTo(-1.20, 0.34, -0.50, 0.32);
  finShape.closePath();
  const finGeo = trackGeo(new THREE.ExtrudeGeometry(finShape, { depth: 0.022, bevelEnabled: false }));
  finGeo.translate(0, 0, -0.011);
  const sharkFin = new THREE.Mesh(finGeo, accentMat);
  sharkFin.position.set(0, 0.64, 0);
  sharkFin.castShadow = true;
  bodyGroup.add(sharkFin);

  // Modern Wide T-Cam Broadcast Pod with Twin Horizontal Winglets (matches reference top-center detail)
  const tCamStalkGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.16, 0.045));
  const tCamStalk = new THREE.Mesh(tCamStalkGeo, matteCarbonMat);
  tCamStalk.position.set(-0.38, 0.98, 0);
  const tCamPodGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.052, 0.11));
  const tCamPod = new THREE.Mesh(tCamPodGeo, matteCarbonMat);
  tCamPod.position.set(-0.38, 1.07, 0);
  const tCamBarGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.026, 0.44));
  const tCamBarMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x422006,
    emissiveIntensity: 0.4,
    roughness: 0.25
  }));
  const tCamBar = new THREE.Mesh(tCamBarGeo, tCamBarMat);
  tCamBar.position.set(-0.38, 1.07, 0);
  bodyGroup.add(tCamStalk, tCamPod, tCamBar);

  // 5. High-Waisted Downwash / Waterslide Sculpted Sidepods + Undercut Intakes + Mirrors
  for (const side of [-1, 1]) {
    const podGeo = trackGeo(buildLoftGeometry([
      makeEllipticalRing(0.56, 0.47, side * 0.48, 0.09, 0.11, 0.23, 16, 0.35),
      makeEllipticalRing(0.25, 0.44, side * 0.56, 0.14, 0.19, 0.29, 16, 0.30),
      makeEllipticalRing(-0.22, 0.42, side * 0.54, 0.15, 0.21, 0.28, 16, 0.28),
      makeEllipticalRing(-0.78, 0.38, side * 0.46, 0.13, 0.19, 0.23, 16, 0.25),
      makeEllipticalRing(-1.35, 0.33, side * 0.33, 0.10, 0.15, 0.16, 16, 0.20),
      makeEllipticalRing(-1.86, 0.29, side * 0.17, 0.06, 0.10, 0.09, 16, 0.15)
    ], true, false));
    const pod = new THREE.Mesh(podGeo, paintMat);
    pod.castShadow = true;
    pod.receiveShadow = true;
    bodyGroup.add(pod);

    // Shark-mouth dark radiator inlet cavity under upper overbite
    const intakeGeo = trackGeo(new THREE.BoxGeometry(0.10, 0.13, 0.34));
    const intake = new THREE.Mesh(intakeGeo, matteCarbonMat);
    intake.position.set(0.49, 0.42, side * 0.50);
    intake.rotation.y = side * -0.18;
    bodyGroup.add(intake);

    // Sidepod cooling gill accent stripe
    const gillGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.018, 0.12));
    const gill = new THREE.Mesh(gillGeo, matteCarbonMat);
    gill.position.set(-0.45, 0.555, side * 0.44);
    gill.rotation.z = -0.10;
    gill.rotation.y = side * -0.16;
    bodyGroup.add(gill);

    // Sculpted Sidepod Aero Mirrors
    const stalkGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.024, 0.24));
    const stalk = new THREE.Mesh(stalkGeo, matteCarbonMat);
    stalk.position.set(0.32, 0.65, side * 0.44);
    stalk.rotation.x = side * 0.12;
    const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.062, 0.18));
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(0.34, 0.685, side * 0.56);
    mirror.rotation.y = side * -0.22;
    const mirrorGlassGeo = trackGeo(new THREE.PlaneGeometry(0.15, 0.05));
    mirrorGlassGeo.rotateY(-Math.PI / 2);
    const mirrorGlassMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.98,
      roughness: 0.03,
      envMapIntensity: 2.3
    }));
    const mGlass = new THREE.Mesh(mirrorGlassGeo, mirrorGlassMat);
    mGlass.position.set(0.282, 0.685, side * 0.56);
    mGlass.rotation.y = side * -0.22;
    bodyGroup.add(stalk, mirror, mGlass);
  }

  // 6. Swept Multi-Element Curved Front Wing & Blended Triangular Endplates (2022–2026 spec!)
  const fwMainGeo = trackGeo(buildSweptWingGeometry([
    { z: -1.16, xLead: 2.40, xTrail: 2.02, yLead: 0.12, yTrail: 0.15, camber: 0.025, thick: 0.032 },
    { z: -0.78, xLead: 2.52, xTrail: 2.10, yLead: 0.11, yTrail: 0.14, camber: 0.028, thick: 0.034 },
    { z: 0.00,  xLead: 2.66, xTrail: 2.22, yLead: 0.10, yTrail: 0.13, camber: 0.022, thick: 0.036 },
    { z: 0.78,  xLead: 2.52, xTrail: 2.10, yLead: 0.11, yTrail: 0.14, camber: 0.028, thick: 0.034 },
    { z: 1.16,  xLead: 2.40, xTrail: 2.02, yLead: 0.12, yTrail: 0.15, camber: 0.025, thick: 0.032 }
  ]));
  const fwMain = new THREE.Mesh(fwMainGeo, carbonMat);
  fwMain.castShadow = true;
  bodyGroup.add(fwMain);

  const fwFlap2Geo = trackGeo(buildSweptWingGeometry([
    { z: -1.14, xLead: 2.14, xTrail: 1.90, yLead: 0.16, yTrail: 0.22, camber: 0.020, thick: 0.024 },
    { z: -0.68, xLead: 2.24, xTrail: 1.96, yLead: 0.16, yTrail: 0.23, camber: 0.022, thick: 0.026 },
    { z: 0.00,  xLead: 2.34, xTrail: 2.08, yLead: 0.15, yTrail: 0.20, camber: 0.018, thick: 0.026 },
    { z: 0.68,  xLead: 2.24, xTrail: 1.96, yLead: 0.16, yTrail: 0.23, camber: 0.022, thick: 0.026 },
    { z: 1.14,  xLead: 2.14, xTrail: 1.90, yLead: 0.16, yTrail: 0.22, camber: 0.020, thick: 0.024 }
  ]));
  const fwFlap2 = new THREE.Mesh(fwFlap2Geo, paintMat);
  fwFlap2.castShadow = true;
  bodyGroup.add(fwFlap2);

  const fwFlap3Geo = trackGeo(buildSweptWingGeometry([
    { z: -1.10, xLead: 1.98, xTrail: 1.80, yLead: 0.22, yTrail: 0.29, camber: 0.015, thick: 0.018 },
    { z: -0.60, xLead: 2.05, xTrail: 1.86, yLead: 0.23, yTrail: 0.30, camber: 0.016, thick: 0.020 },
    { z: 0.00,  xLead: 2.15, xTrail: 1.97, yLead: 0.20, yTrail: 0.26, camber: 0.014, thick: 0.020 },
    { z: 0.60,  xLead: 2.05, xTrail: 1.86, yLead: 0.23, yTrail: 0.30, camber: 0.016, thick: 0.020 },
    { z: 1.10,  xLead: 1.98, xTrail: 1.80, yLead: 0.22, yTrail: 0.29, camber: 0.015, thick: 0.018 }
  ]));
  const fwFlap3 = new THREE.Mesh(fwFlap3Geo, accentMat);
  fwFlap3.castShadow = true;
  bodyGroup.add(fwFlap3);

  // Blended Curved Front Wing Endplates + Outer Diveplanes (matches swept upward wingtips in reference)
  const fwEndShape = new THREE.Shape();
  fwEndShape.moveTo(-0.34, 0.0);
  fwEndShape.lineTo(0.26, 0.0);
  fwEndShape.quadraticCurveTo(0.24, 0.14, -0.04, 0.32);
  fwEndShape.quadraticCurveTo(-0.24, 0.42, -0.32, 0.36);
  fwEndShape.closePath();
  const fwEndGeo = trackGeo(new THREE.ExtrudeGeometry(fwEndShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  }));
  fwEndGeo.translate(0, 0, -0.016);
  const divePlaneGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.024, 0.08));
  for (const side of [-1, 1]) {
    const endplate = new THREE.Mesh(fwEndGeo, paintMat);
    endplate.position.set(2.14, 0.11, side * 1.17);
    endplate.rotation.x = side * -0.16; // sweeps gracefully outward at top like modern F1 endplate
    endplate.rotation.y = side * -0.05;
    endplate.castShadow = true;
    bodyGroup.add(endplate);

    const dive = new THREE.Mesh(divePlaneGeo, accentMat);
    dive.position.set(2.04, 0.25, side * 1.21);
    dive.rotation.z = 0.22;
    bodyGroup.add(dive);
  }

  // 7. Curved 2022–2026 Spoon Rear Wing, DRS Upper Flap, Swan-Neck Actuator Pod & Beam Wing
  // Curved lower spoon mainplane curving upward into blended endplate tips
  const rwSpoonGeo = trackGeo(buildSweptWingGeometry([
    { z: -0.68, xLead: -2.06, xTrail: -2.42, yLead: 1.14, yTrail: 1.16, camber: 0.012, thick: 0.028 },
    { z: -0.64, xLead: -2.08, xTrail: -2.44, yLead: 0.88, yTrail: 0.94, camber: 0.022, thick: 0.032 },
    { z: -0.40, xLead: -2.06, xTrail: -2.42, yLead: 0.82, yTrail: 0.89, camber: 0.030, thick: 0.036 },
    { z: 0.00,  xLead: -2.04, xTrail: -2.40, yLead: 0.78, yTrail: 0.86, camber: 0.034, thick: 0.038 },
    { z: 0.40,  xLead: -2.06, xTrail: -2.42, yLead: 0.82, yTrail: 0.89, camber: 0.030, thick: 0.036 },
    { z: 0.64,  xLead: -2.08, xTrail: -2.44, yLead: 0.88, yTrail: 0.94, camber: 0.022, thick: 0.032 },
    { z: 0.68,  xLead: -2.06, xTrail: -2.42, yLead: 1.14, yTrail: 1.16, camber: 0.012, thick: 0.028 }
  ]));
  const rwSpoon = new THREE.Mesh(rwSpoonGeo, carbonMat);
  rwSpoon.castShadow = true;
  bodyGroup.add(rwSpoon);

  // Curved Rear Wing Blended Endplates (painted outer skin curving into beam wing)
  const rwSideShape = new THREE.Shape();
  rwSideShape.moveTo(-0.34, 0);
  rwSideShape.lineTo(0.24, 0);
  rwSideShape.quadraticCurveTo(0.32, 0.34, 0.18, 0.66);
  rwSideShape.lineTo(-0.28, 0.66);
  rwSideShape.quadraticCurveTo(-0.38, 0.34, -0.34, 0);
  rwSideShape.closePath();
  const rwSideGeo = trackGeo(new THREE.ExtrudeGeometry(rwSideShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  }));
  rwSideGeo.translate(0, 0, -0.016);
  for (const side of [-1, 1]) {
    const rwEnd = new THREE.Mesh(rwSideGeo, paintMat);
    rwEnd.position.set(-2.22, 0.50, side * 0.68);
    rwEnd.rotation.x = side * -0.08;
    rwEnd.castShadow = true;
    bodyGroup.add(rwEnd);
  }

  // Curved DRS Upper Flap centered at (0,0,0) in local coords and mounted at (-2.36, 1.07, 0)
  const drsFlapGeo = trackGeo(buildSweptWingGeometry([
    { z: -0.64, xLead: 0.14, xTrail: -0.14, yLead: -0.02, yTrail: 0.02, camber: 0.012, thick: 0.024 },
    { z: -0.32, xLead: 0.14, xTrail: -0.14, yLead: -0.03, yTrail: 0.01, camber: 0.016, thick: 0.026 },
    { z: 0.00,  xLead: 0.15, xTrail: -0.15, yLead: -0.04, yTrail: 0.00, camber: 0.018, thick: 0.028 },
    { z: 0.32,  xLead: 0.14, xTrail: -0.14, yLead: -0.03, yTrail: 0.01, camber: 0.016, thick: 0.026 },
    { z: 0.64,  xLead: 0.14, xTrail: -0.14, yLead: -0.02, yTrail: 0.02, camber: 0.012, thick: 0.024 }
  ]));
  const drsFlap = new THREE.Mesh(drsFlapGeo, accentMat);
  drsFlap.position.set(-2.36, 1.06, 0);
  drsFlap.rotation.z = 0.24;
  drsFlap.castShadow = true;
  bodyGroup.add(drsFlap);

  // Signature Curved Swan-Neck Rear Wing Pylon & DRS Actuator Pod (arching over top just like reference!)
  const swanCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.86, 0.42, 0),
    new THREE.Vector3(-2.06, 0.68, 0),
    new THREE.Vector3(-2.08, 0.94, 0),
    new THREE.Vector3(-2.18, 0.99, 0),
    new THREE.Vector3(-2.28, 0.94, 0)
  ]);
  const swanGeo = trackGeo(new THREE.TubeGeometry(swanCurve, 18, 0.032, 8, false));
  const swanNeck = new THREE.Mesh(swanGeo, carbonMat);
  swanNeck.scale.set(1, 1, 0.55);
  swanNeck.castShadow = true;
  bodyGroup.add(swanNeck);

  // Twin-Element Beam Wing beneath Rear Wing
  const beamWingGeo = trackGeo(buildSweptWingGeometry([
    { z: -0.58, xLead: -2.06, xTrail: -2.32, yLead: 0.44, yTrail: 0.50, camber: 0.015, thick: 0.022 },
    { z: 0.00,  xLead: -2.04, xTrail: -2.30, yLead: 0.41, yTrail: 0.47, camber: 0.018, thick: 0.024 },
    { z: 0.58,  xLead: -2.06, xTrail: -2.32, yLead: 0.44, yTrail: 0.50, camber: 0.015, thick: 0.022 }
  ]));
  const beamWing = new THREE.Mesh(beamWingGeo, carbonMat);
  bodyGroup.add(beamWing);

  // Dynamic Rear Wingtip Condensation Vortex Ribbons
  const trailGeo = trackGeo(new THREE.PlaneGeometry(3.2, 0.055));
  trailGeo.translate(-1.6, 0, 0);
  const wingtipMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  }));
  const wingtipTrails: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const trail = new THREE.Mesh(trailGeo, wingtipMat);
    trail.position.set(-2.52, 1.15, side * 0.68);
    bodyGroup.add(trail);
    wingtipTrails.push(trail);
  }

  // 8. Detailed Cockpit Interior, FIA Headrest, Side Consoles, Driver & Live OLED Yoke
  const cockpitWellGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.14, 0.48));
  const cockpitWell = new THREE.Mesh(cockpitWellGeo, matteCarbonMat);
  cockpitWell.position.set(-0.04, 0.42, 0);
  bodyGroup.add(cockpitWell);

  // Sculpted Curved Cockpit Coaming Rim (left/right sides, open top)
  const coamingRailGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.075, 0.068));
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(coamingRailGeo, paintMat);
    rail.position.set(-0.02, 0.60, side * 0.255);
    rail.rotation.y = side * -0.05;
    bodyGroup.add(rail);
  }

  // FIA Impact Foam Headrest & Lateral Side Cheek Padding
  const fiaFoamMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.90,
    metalness: 0.04
  }));
  const headrestBackGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.18, 0.34));
  const headrestBack = new THREE.Mesh(headrestBackGeo, fiaFoamMat);
  headrestBack.position.set(-0.33, 0.71, 0);
  bodyGroup.add(headrestBack);

  const cheekPadGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.13, 0.052));
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekPadGeo, fiaFoamMat);
    cheek.position.set(-0.18, 0.68, side * 0.195);
    bodyGroup.add(cheek);
  }

  // Left & Right Cockpit Side Switch Consoles
  const consoleBoxGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.06, 0.055));
  const consoleSwitchGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.022, 8));
  const switchColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8];
  const switchMats = switchColors.map((hex) =>
    trackMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.45, roughness: 0.35 }))
  );
  const leverMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.3, metalness: 0.5 }));
  const brakeBiasLeverGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.02, 0.02));
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(consoleBoxGeo, matteCarbonMat);
    pod.position.set(0.04, 0.55, side * 0.215);
    bodyGroup.add(pod);
    for (let si = 0; si < 4; si++) {
      const sw = new THREE.Mesh(consoleSwitchGeo, switchMats[(si + (side > 0 ? 1 : 0)) % switchMats.length]);
      sw.position.set(-0.04 + si * 0.055, 0.585, side * 0.215);
      bodyGroup.add(sw);
    }
  }
  const bbLever = new THREE.Mesh(brakeBiasLeverGeo, leverMat);
  bbLever.position.set(0.09, 0.60, -0.195);
  bbLever.rotation.z = 0.35;
  bodyGroup.add(bbLever);

  // Clear Tinted Polycarbonate Cockpit Aeroscreen Deflector + Nosecone Pitot Sensor
  const aeroscreenMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false
  }));
  const aeroscreenGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 0.082, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84));
  aeroscreenGeo.rotateY(Math.PI / 2);
  const aeroscreen = new THREE.Mesh(aeroscreenGeo, aeroscreenMat);
  aeroscreen.position.set(0.22, 0.64, 0);
  bodyGroup.add(aeroscreen);

  const pitotBaseGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.012, 0.09, 6));
  const pitotTipGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6));
  pitotTipGeo.rotateZ(Math.PI / 2);
  const pitotBase = new THREE.Mesh(pitotBaseGeo, titaniumMat);
  pitotBase.position.set(1.06, 0.56, 0);
  const pitotTip = new THREE.Mesh(pitotTipGeo, titaniumMat);
  pitotTip.position.set(1.11, 0.60, 0);
  bodyGroup.add(pitotBase, pitotTip);

  // Driver Torso, Shoulders, Harness & Forearms
  const shouldersGeo = trackGeo(new THREE.BoxGeometry(0.30, 0.15, 0.38));
  const shoulders = new THREE.Mesh(shouldersGeo, suitMat);
  shoulders.position.set(-0.18, 0.57, 0);
  bodyGroup.add(shoulders);

  const beltMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.8 }));
  const beltGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.025, 0.045));
  for (const side of [-1, 1]) {
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.position.set(-0.10, 0.635, side * 0.085);
    belt.rotation.z = -0.35;
    bodyGroup.add(belt);
  }

  const gloveMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 }));
  const suedeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.96 }));
  const driverArmGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.045, 0.28, 10));
  driverArmGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(driverArmGeo, suitMat);
    upperArm.position.set(0.01, 0.58, side * 0.145);
    upperArm.rotation.y = side * 0.22;
    upperArm.rotation.z = 0.22;
    bodyGroup.add(upperArm);
  }

  // Helmet (hidden automatically for player in Visor POV)
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(-0.14, 0.75, 0);
  const helmetGeo = trackGeo(new THREE.SphereGeometry(0.175, 20, 14));
  const helmet = new THREE.Mesh(helmetGeo, helmetMat);
  const visorGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.072, 0.26));
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0.12, 0.01, 0);
  helmetGroup.add(helmet, visor);
  bodyGroup.add(helmetGroup);

  // Slanted Steering Column + F1 Butterfly Yoke + Live OLED Screen + Gloved Hands
  const steeringMount = new THREE.Group();
  steeringMount.position.set(0.21, 0.645, 0);
  steeringMount.rotation.z = 0.26;
  bodyGroup.add(steeringMount);

  const colShaftGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.18, 10));
  colShaftGeo.rotateZ(Math.PI / 2);
  const colShaft = new THREE.Mesh(colShaftGeo, matteCarbonMat);
  colShaft.position.x = 0.09;
  steeringMount.add(colShaft);

  const steeringWheel = new THREE.Group();
  steeringMount.add(steeringWheel);

  const yokeShape = new THREE.Shape();
  yokeShape.moveTo(-0.135, -0.068);
  yokeShape.quadraticCurveTo(-0.05, -0.055, 0.05, -0.055);
  yokeShape.quadraticCurveTo(0.135, -0.068, 0.142, -0.04);
  yokeShape.lineTo(0.142, 0.048);
  yokeShape.quadraticCurveTo(0.08, 0.072, 0, 0.072);
  yokeShape.quadraticCurveTo(-0.08, 0.072, -0.142, 0.048);
  yokeShape.lineTo(-0.142, -0.04);
  yokeShape.closePath();

  const yokeGeo = trackGeo(new THREE.ExtrudeGeometry(yokeShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2
  }));
  yokeGeo.rotateY(-Math.PI / 2);
  yokeGeo.translate(0.012, 0, 0);
  const yokeBody = new THREE.Mesh(yokeGeo, carbonMat);
  steeringWheel.add(yokeBody);

  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.020, 0.020, 0.115, 10));
  const glovePalmGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.085, 0.054));
  const gloveCuffGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.05, 10));
  gloveCuffGeo.rotateZ(Math.PI / 2);
  const paddleGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.035, 0.058));

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(gripGeo, suedeMat);
    grip.position.set(0, -0.004, side * 0.125);
    steeringWheel.add(grip);

    const palm = new THREE.Mesh(glovePalmGeo, gloveMat);
    palm.position.set(-0.008, -0.004, side * 0.128);
    const cuff = new THREE.Mesh(gloveCuffGeo, accentMat);
    cuff.position.set(-0.042, -0.012, side * 0.132);
    steeringWheel.add(palm, cuff);

    const paddle = new THREE.Mesh(paddleGeo, carbonMat);
    paddle.position.set(0.022, 0.012, side * 0.088);
    steeringWheel.add(paddle);
  }

  const rotaryGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 10));
  rotaryGeo.rotateZ(Math.PI / 2);
  const rotColors = [0xfacc15, 0x38bdf8, 0xef4444];
  rotColors.forEach((hex, idx) => {
    const rMat = trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3, metalness: 0.4 }));
    const rot = new THREE.Mesh(rotaryGeo, rMat);
    rot.position.set(-0.016, -0.038, (idx - 1) * 0.036);
    steeringWheel.add(rot);
  });

  const btnGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8));
  btnGeo.rotateZ(Math.PI / 2);
  const btnSpecs = [
    { y: 0.020, z: -0.075, hex: 0xfacc15 },
    { y: -0.012, z: -0.078, hex: 0x38bdf8 },
    { y: 0.020, z: 0.075, hex: 0x22c55e },
    { y: -0.012, z: 0.078, hex: 0xef4444 }
  ];
  for (const bs of btnSpecs) {
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: bs.hex, emissive: bs.hex, emissiveIntensity: 0.4, roughness: 0.3 }));
    const btn = new THREE.Mesh(btnGeo, bMat);
    btn.position.set(-0.015, bs.y, bs.z);
    steeringWheel.add(btn);
  }

  // Live 256x144 OLED Steering Wheel Telemetry Screen
  const oledCanvas = document.createElement('canvas');
  oledCanvas.width = 256;
  oledCanvas.height = 144;
  const oledCtx = oledCanvas.getContext('2d')!;
  const oledTex = trackTex(new THREE.CanvasTexture(oledCanvas));
  oledTex.colorSpace = THREE.SRGBColorSpace;
  oledTex.minFilter = THREE.LinearFilter;

  const drawOled = (
    speedKmh: number,
    gear: string,
    rpmRatio: number,
    drsActive: boolean,
    drsCharge: number,
    tireHealth: number
  ) => {
    const c = oledCtx;
    c.fillStyle = '#050811';
    c.fillRect(0, 0, 256, 144);

    const bars = 12;
    const lit = Math.round(rpmRatio * bars);
    for (let i = 0; i < bars; i++) {
      c.fillStyle = i < lit ? (i < 5 ? '#22c55e' : i < 9 ? '#ef4444' : '#38bdf8') : '#1e293b';
      c.fillRect(10 + i * 20, 8, 16, 12);
    }

    c.fillStyle = '#facc15';
    c.font = 'bold 58px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(gear, 72, 74);

    c.fillStyle = '#f8fafc';
    c.font = 'bold 40px monospace';
    c.textAlign = 'right';
    c.fillText(String(Math.round(speedKmh)), 242, 66);
    c.fillStyle = '#94a3b8';
    c.font = 'bold 14px sans-serif';
    c.fillText('KM/H', 242, 95);

    c.fillStyle = drsActive ? '#0284c7' : '#0f172a';
    c.fillRect(10, 112, 110, 22);
    c.fillStyle = drsActive ? '#ffffff' : '#38bdf8';
    c.font = 'bold 14px monospace';
    c.textAlign = 'center';
    c.fillText(drsActive ? 'DRS OPEN' : `ERS ${Math.round(drsCharge)}%`, 65, 123);

    const tCol = tireHealth > 55 ? '#22c55e' : tireHealth > 28 ? '#facc15' : '#ef4444';
    c.fillStyle = '#0f172a';
    c.fillRect(132, 112, 114, 22);
    c.fillStyle = tCol;
    c.fillText(`TIRE ${Math.round(tireHealth)}%`, 189, 123);

    oledTex.needsUpdate = true;
  };
  drawOled(0, 'N', 0.16, false, 100, 100);

  let lastOledKey = '';
  const updateWheelTelemetry = (
    speedKmh: number,
    gear: string,
    rpmRatio: number,
    drsActive: boolean,
    drsCharge: number,
    tireHealth: number
  ) => {
    const key = `${Math.round(speedKmh)}|${gear}|${Math.round(rpmRatio * 12)}|${drsActive ? 1 : 0}|${Math.round(drsCharge)}|${Math.round(tireHealth)}`;
    if (key === lastOledKey) return;
    lastOledKey = key;
    drawOled(speedKmh, gear, rpmRatio, drsActive, drsCharge, tireHealth);
  };

  const screenGeo = trackGeo(new THREE.PlaneGeometry(0.115, 0.068));
  screenGeo.rotateY(-Math.PI / 2);
  const wheelScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: oledTex }));
  const wheelScreen = new THREE.Mesh(screenGeo, wheelScreenMat);
  wheelScreen.position.set(-0.013, 0.010, 0);
  steeringWheel.add(wheelScreen);

  const shiftLedMats: THREE.MeshBasicMaterial[] = [];
  const ledGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.008, 0.009));
  for (let li = 0; li < 9; li++) {
    const lMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
    shiftLedMats.push(lMat);
    const led = new THREE.Mesh(ledGeo, lMat);
    led.position.set(-0.013, 0.056, (li - 4) * 0.013);
    steeringWheel.add(led);
  }

  // 9. Sleek Swept Titanium/Carbon Halo Safety Hoop (matches reference sweeping arc; hidden in Visor POV)
  const haloGroup = new THREE.Group();
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.72, -0.25),
    new THREE.Vector3(0.12, 0.89, -0.20),
    new THREE.Vector3(0.46, 0.79, 0),
    new THREE.Vector3(0.12, 0.89, 0.20),
    new THREE.Vector3(-0.34, 0.72, 0.25)
  ]);
  const haloGeo = trackGeo(new THREE.TubeGeometry(haloCurve, 26, 0.036, 10, false));
  const halo = new THREE.Mesh(haloGeo, paintMat);
  halo.castShadow = true;
  haloGroup.add(halo);

  const haloStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.48, 0.62, 0),
    new THREE.Vector3(0.46, 0.79, 0)
  ]);
  const haloStemGeo = trackGeo(new THREE.TubeGeometry(haloStemCurve, 8, 0.032, 8, false));
  const haloStem = new THREE.Mesh(haloStemGeo, matteCarbonMat);
  haloGroup.add(haloStem);
  bodyGroup.add(haloGroup);

  // 10. Central Titanium Exhaust Tailpipe, Shift Flame & HDR Rear Crash-Structure Rain Light
  const exhaustPipeGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.068, 0.36, 12));
  exhaustPipeGeo.rotateZ(Math.PI / 2);
  const exhaustPipe = new THREE.Mesh(exhaustPipeGeo, titaniumMat);
  exhaustPipe.position.set(-2.18, 0.34, 0);
  bodyGroup.add(exhaustPipe);

  const flameGeo = trackGeo(new THREE.ConeGeometry(0.072, 0.62, 10));
  flameGeo.rotateZ(Math.PI / 2);
  const exhaustFlameMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0
  }));
  const exhaustFlame = new THREE.Mesh(flameGeo, exhaustFlameMat);
  exhaustFlame.position.set(-2.54, 0.34, 0);
  bodyGroup.add(exhaustFlame);

  const rearLightGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.15, 0.095));
  const rearLightMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.5,
    roughness: 0.2
  }));
  const rearLight = new THREE.Mesh(rearLightGeo, rearLightMat);
  rearLight.position.set(-2.24, 0.25, 0);
  bodyGroup.add(rearLight);

  // 11. 4 18-Inch Rounded Slick Tires + Domed Aero Wheel Covers + Brake Rotors & Over-Wheel Wake Deflectors
  const flPivot = new THREE.Group();
  flPivot.position.set(1.56, 0.37, -1.00);
  const frPivot = new THREE.Group();
  frPivot.position.set(1.56, 0.37, 1.00);
  group.add(flPivot, frPivot);

  const wheelMeshes: THREE.Object3D[] = [];
  const wheelHubs: THREE.Group[] = [];
  const tireStripeMats: THREE.MeshStandardMaterial[] = [];
  const brakeDiscMats: THREE.MeshStandardMaterial[] = [];

  const frontTireGeo = trackGeo(buildRoundedTireGeometry(0.37, 0.42));
  const rearTireGeo = trackGeo(buildRoundedTireGeometry(0.39, 0.48));
  const coverDiscGeo = trackGeo(new THREE.CylinderGeometry(0.225, 0.205, 0.055, 24));
  coverDiscGeo.rotateX(Math.PI / 2);
  const innerRimGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 20));
  innerRimGeo.rotateX(Math.PI / 2);
  const lockNutGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.075, 10));
  lockNutGeo.rotateX(Math.PI / 2);
  const stripeGeo = trackGeo(new THREE.TorusGeometry(0.255, 0.016, 8, 28));
  const rotorGeo = trackGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.06, 16));
  rotorGeo.rotateX(Math.PI / 2);
  const brakeDuctGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.22, 0.10));

  const buildWheel = (
    parent: THREE.Object3D,
    isLeft: boolean,
    isFront: boolean,
    xPos = 0,
    yPos = 0,
    zPos = 0
  ) => {
    const hubHolder = new THREE.Group();
    hubHolder.position.set(xPos, yPos, zPos);

    const bMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x3f241c,
      emissive: 0xff5a00,
      emissiveIntensity: 0,
      roughness: 0.4,
      metalness: 0.6
    }));
    brakeDiscMats.push(bMat);

    const halfW = isFront ? 0.21 : 0.24;
    const rotor = new THREE.Mesh(rotorGeo, bMat);
    rotor.position.z = isLeft ? 0.14 : -0.14;
    hubHolder.add(rotor);

    const duct = new THREE.Mesh(brakeDuctGeo, matteCarbonMat);
    duct.position.z = isLeft ? halfW + 0.01 : -(halfW + 0.01);
    hubHolder.add(duct);

    const wGroup = new THREE.Group();
    const tire = new THREE.Mesh(isFront ? frontTireGeo : rearTireGeo, tireTreadMat);
    tire.castShadow = true;
    wGroup.add(tire);

    // Inner spokes cylinder
    const innerRim = new THREE.Mesh(innerRimGeo, wheelInnerMat);
    wGroup.add(innerRim);

    // Outer smooth domed aero wheel cover (exact signature feature in reference model)
    const cover = new THREE.Mesh(coverDiscGeo, wheelCoverMat);
    cover.position.z = isLeft ? -(halfW - 0.02) : halfW - 0.02;
    if (!isLeft) cover.rotation.y = Math.PI;
    wGroup.add(cover);

    const nut = new THREE.Mesh(lockNutGeo, titaniumMat);
    nut.position.z = isLeft ? -(halfW - 0.01) : halfW - 0.01;
    wGroup.add(nut);

    const sMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.25,
      roughness: 0.35
    }));
    tireStripeMats.push(sMat);
    const stripe = new THREE.Mesh(stripeGeo, sMat);
    stripe.position.z = isLeft ? -(halfW - 0.008) : halfW - 0.008;
    wGroup.add(stripe);

    hubHolder.add(wGroup);
    parent.add(hubHolder);
    wheelMeshes.push(wGroup);
    wheelHubs.push(hubHolder);
  };

  buildWheel(flPivot, true, true);
  buildWheel(frPivot, false, true);
  buildWheel(group, true, false, -1.56, 0.39, -1.04);
  buildWheel(group, false, false, -1.56, 0.39, 1.04);

  // Curved Over-Wheel Wake Deflectors ("Eyebrows") arching tightly over inner front tire shoulder
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.20, 0),
    new THREE.Vector3(-0.18, 0.42, 0),
    new THREE.Vector3(0.06, 0.44, 0),
    new THREE.Vector3(0.28, 0.28, 0)
  ]);
  const browGeo = trackGeo(new THREE.TubeGeometry(browCurve, 14, 0.024, 6, false));
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(browGeo, matteCarbonMat);
    brow.scale.set(1, 1, 1.6);
    brow.position.set(0, 0, side * -0.25);
    brow.rotation.x = side * 0.14;
    brow.castShadow = true;
    if (side === -1) flPivot.add(brow);
    else frPivot.add(brow);
  }

  // Streamlined Double-Wishbone Suspension A-Arms & Diagonal Pushrods (front & rear)
  const makeLink = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, rad = 0.015) => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2)]);
    const geo = trackGeo(new THREE.TubeGeometry(c, 4, rad, 6, false));
    const mesh = new THREE.Mesh(geo, matteCarbonMat);
    mesh.castShadow = true;
    bodyGroup.add(mesh);
  };

  for (const side of [-1, 1]) {
    const fz = side * 0.80;
    const rz = side * 0.84;
    // Front upper wishbone (2 legs)
    makeLink(1.76, 0.46, side * 0.22, 1.56, 0.45, fz, 0.016);
    makeLink(1.26, 0.44, side * 0.24, 1.56, 0.45, fz, 0.016);
    // Front lower wishbone (2 legs)
    makeLink(1.72, 0.27, side * 0.20, 1.56, 0.26, fz, 0.018);
    makeLink(1.22, 0.28, side * 0.23, 1.56, 0.26, fz, 0.018);
    // Front pushrod strut
    makeLink(1.34, 0.50, side * 0.24, 1.55, 0.27, fz, 0.013);
    // Front steering track rod
    makeLink(1.68, 0.37, side * 0.22, 1.61, 0.37, fz, 0.011);

    // Rear upper wishbone
    makeLink(-1.30, 0.44, side * 0.18, -1.56, 0.46, rz, 0.017);
    makeLink(-1.82, 0.42, side * 0.14, -1.56, 0.46, rz, 0.017);
    // Rear lower wishbone
    makeLink(-1.26, 0.27, side * 0.18, -1.56, 0.28, rz, 0.018);
    makeLink(-1.84, 0.28, side * 0.14, -1.56, 0.28, rz, 0.018);
    // Rear pushrod strut
    makeLink(-1.40, 0.24, side * 0.18, -1.56, 0.48, rz, 0.014);
  }

  return {
    group,
    bodyGroup,
    flPivot,
    frPivot,
    wheelMeshes,
    wheelHubs,
    tireStripeMats,
    brakeDiscMats,
    drsFlap,
    rearLightMat,
    exhaustFlame,
    exhaustFlameMat,
    steeringWheel,
    helmetGroup,
    haloGroup,
    shiftLedMats,
    wingtipTrails,
    wingtipMat,
    updateWheelTelemetry,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    }
  };
}
