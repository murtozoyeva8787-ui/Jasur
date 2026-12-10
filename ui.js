// =============================================================================
// ui.js — Menu Tabs, Car Showroom/Setup, Driver Radar, Weather, Modes (Q1-Q3,
//         Time Trial Ghost, Championship), Stewards, 20s Replay & 3D Podium
// =============================================================================

import {
  CONSTANTS, COMPOUNDS, WEATHER_PRESETS, POINTS_SYSTEM, DEFAULT_SETUP,
  QUALITY_PRESETS, DIFFICULTY_PRESETS, clamp, wrapAngle, formatTime, formatSec
} from './config.js';
import { TEAMS, getTeamById } from './teams.js';
import { DRIVERS, getDriverById, getFlagDataUrl, getPlayerSkillModifiers } from './drivers.js';
import { TRACKS, getTrackById, TrackEngine } from './tracks.js';
import { CarModel } from './car-model.js';
import { createPreviewHelmet } from './driver-model.js';
import { AudioSys } from './audio.js';
import { createTireState, createCarState, stepCarPhysics, resolveCarCollisions, recoverCarToTrack } from './physics.js';
import { computeAiControl } from './ai.js';

const THREE = window.THREE;
const CHAMP_STORAGE_KEY = 'apexgp_championship_v1';

// =============================================================================
// 1. EFFECTS (Particles, Sparks, Skids, Wet Spray, Cockpit Visor Rain, Streaks)
// =============================================================================
const Effects = (() => {
  const MAX_PARTICLES = 240;
  const MAX_SKIDS = 240;
  let pInst = null, skidInst = null;
  const particles = [];
  let skidHead = 0;
  const dummy = new THREE.Object3D();
  const fxCan = document.getElementById('fxCanvas');
  const fxCtx = fxCan.getContext('2d');
  const glareEl = document.getElementById('sunGlare');

  const rainDrops = Array.from({ length: 42 }, () => ({
    x: Math.random(), y: Math.random(), r: 1.8 + Math.random() * 2.8, vy: 0.15 + Math.random() * 0.25
  }));

  function init(scene) {
    const pGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    pInst = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particles.push({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1, col: new THREE.Color(1, 1, 1) });
      dummy.position.set(0, -50, 0); dummy.scale.set(0.01, 0.01, 0.01); dummy.updateMatrix();
      pInst.setMatrixAt(i, dummy.matrix);
      pInst.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    pInst.instanceMatrix.needsUpdate = true;
    if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;
    pInst.frustumCulled = false;

    const sGeo = new THREE.PlaneGeometry(0.9, 0.32);
    sGeo.rotateX(-Math.PI * 0.5);
    const sMat = new THREE.MeshBasicMaterial({ color: 0x0b0c10, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    skidInst = new THREE.InstancedMesh(sGeo, sMat, MAX_SKIDS);
    for (let i = 0; i < MAX_SKIDS; i++) {
      dummy.position.set(0, -50, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      skidInst.setMatrixAt(i, dummy.matrix);
    }
    skidInst.instanceMatrix.needsUpdate = true;
    skidInst.frustumCulled = false;
    skidInst.renderOrder = 3;
    scene.add(pInst, skidInst);
  }

  function spawnParticle(x, y, z, vx, vy, vz, life, scale, hexColor) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) {
        p.active = true; p.x = x; p.y = y; p.z = z;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.life = life; p.maxLife = life; p.scale = scale;
        p.col.setHex(hexColor);
        return;
      }
    }
  }

  function spawnSparks(x, y, z, count = 10) {
    for (let i = 0; i < count; i++) {
      spawnParticle(x, y, z, (Math.random() - 0.5) * 14, 2 + Math.random() * 6, (Math.random() - 0.5) * 14, 0.28 + Math.random() * 0.2, 0.45, 0xffaa22);
    }
  }

  function addSkidMark(x, y, z, heading) {
    if (!skidInst) return;
    dummy.position.set(x, y + 0.015, z);
    dummy.rotation.set(0, -heading, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    skidInst.setMatrixAt(skidHead, dummy.matrix);
    skidInst.instanceMatrix.needsUpdate = true;
    skidHead = (skidHead + 1) % MAX_SKIDS;
  }

  function update(player, cars, dt, camMode, wetness) {
    // Player slip/offtrack particles & skids
    if (player.speed > 18 && (Math.abs(player.slipR) > 0.12 || player.surface === 'GRAVEL' || player.surface === 'GRASS')) {
      const elev = TrackEngine.getHeightAt(player.x, player.y, player.projIdx);
      const col = player.surface === 'GRAVEL' ? 0xb5a68c : (player.surface === 'GRASS' ? 0x5c7247 : 0xe2e8f0);
      spawnParticle(player.x, elev + 0.25, player.y, (Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2, 0.48, 1.3, col);
      if (player.surface === 'ASPHALT') addSkidMark(player.x, elev, player.y, player.heading);
    }
    if (player.speed > 76 && player.surface === 'CURB' && Math.random() < 0.35) {
      spawnSparks(player.x, TrackEngine.getHeightAt(player.x, player.y, player.projIdx) + 0.14, player.y, 2);
    }

    // Wet-weather spray behind nearby cars
    if (wetness > 0.22) {
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        if (c.speed < 24 || TrackEngine.isInTunnel(c.frac)) continue;
        const distSq = (c.x - player.x) * (c.x - player.x) + (c.y - player.y) * (c.y - player.y);
        if (distSq > 160 * 160) continue;
        if (Math.random() < wetness * 0.55) {
          const cosH = Math.cos(c.heading), sinH = Math.sin(c.heading);
          const rx = c.x - cosH * 2.8, rz = c.y - sinH * 2.8;
          spawnParticle(
            rx + (Math.random() - 0.5) * 1.1,
            c.zHeight + 0.35,
            rz + (Math.random() - 0.5) * 1.1,
            -cosH * 4 + (Math.random() - 0.5) * 2,
            1.4 + Math.random() * 1.6,
            -sinH * 4 + (Math.random() - 0.5) * 2,
            0.35, 1.4 + wetness * 0.9, 0xdbeafe
          );
        }
      }
    }

    // Engine overheating smoke
    if (player.engineTemp > 118 && Math.random() < 0.35) {
      spawnParticle(player.x, player.zHeight + 0.65, player.y, (Math.random() - 0.5) * 1.5, 2.1, (Math.random() - 0.5) * 1.5, 0.5, 0.9, 0x94a3b8);
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        dummy.position.set(0, -50, 0); dummy.scale.set(0.01, 0.01, 0.01); dummy.updateMatrix();
        pInst.setMatrixAt(i, dummy.matrix);
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const t = p.life / p.maxLife;
        const sc = p.scale * (1.5 - 0.5 * t);
        dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
        pInst.setMatrixAt(i, dummy.matrix);
        pInst.setColorAt(i, p.col);
      }
    }
    pInst.instanceMatrix.needsUpdate = true;
    if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;

    if (fxCan.width !== window.innerWidth || fxCan.height !== window.innerHeight) {
      fxCan.width = window.innerWidth; fxCan.height = window.innerHeight;
    }
    fxCtx.clearRect(0, 0, fxCan.width, fxCan.height);
    const kmh = player.speed * 3.6;

    // Speed lines above 250 km/h
    if (camMode === 0 && kmh > 250) {
      const alpha = Math.min(0.24, ((kmh - 250) / 85) * 0.24);
      const cx = fxCan.width * 0.5, cy = fxCan.height * 0.5;
      fxCtx.strokeStyle = `rgba(220, 238, 255, ${alpha.toFixed(3)})`;
      fxCtx.lineWidth = 1.4;
      const tNow = performance.now() * 0.01;
      fxCtx.beginPath();
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + (tNow % 0.2);
        const rIn = Math.min(cx, cy) * (0.72 + ((i * 7) % 10) * 0.02);
        const rOut = Math.max(fxCan.width, fxCan.height) * 0.72;
        fxCtx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        fxCtx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      }
      fxCtx.stroke();
    }

    // Windscreen-free Cockpit Visor Rain Droplets (suppressed inside tunnels!)
    if (camMode === 0 && wetness > 0.16 && !TrackEngine.isInTunnel(player.frac)) {
      const dropCount = Math.min(rainDrops.length, Math.round(wetness * 42));
      const speedSlide = (kmh / 260) * 0.6;
      fxCtx.fillStyle = 'rgba(210, 236, 255, 0.42)';
      fxCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      fxCtx.lineWidth = 1;
      for (let i = 0; i < dropCount; i++) {
        const d = rainDrops[i];
        d.y += (d.vy + speedSlide) * dt;
        d.x += (d.x - 0.5) * speedSlide * dt * 0.7;
        if (d.y > 1.05 || d.x < -0.05 || d.x > 1.05) {
          d.y = Math.random() * 0.25;
          d.x = 0.08 + Math.random() * 0.84;
        }
        const px = d.x * fxCan.width, py = d.y * fxCan.height;
        fxCtx.beginPath();
        fxCtx.ellipse(px, py, d.r, d.r * (1 + speedSlide * 2.2), 0, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.stroke();
      }
    }

    if (glareEl) {
      const sunPos = TrackEngine.activeTrack.theme.sunPos || [140, 210, 90];
      const sunAng = Math.atan2(sunPos[2], sunPos[0]);
      const diff = wrapAngle(player.heading - sunAng);
      const glareOp = wetness > 0.35 ? 0 : Math.max(0, 1 - Math.abs(diff) / 0.85) * 0.45;
      glareEl.style.opacity = glareOp.toFixed(2);
    }
  }

  return { init, spawnSparks, update };
})();

// =============================================================================
// 2. F3 3D DEBUG VISUALIZER
// =============================================================================
const DebugVis = (() => {
  const group = new THREE.Group();
  group.visible = false;
  let enabled = false;
  const wheelSpheres = [], hfPins = [];
  const obbLineMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
  const wallLineMat = new THREE.LineBasicMaterial({ color: 0x22d3ee });
  const obLineMat = new THREE.LineBasicMaterial({ color: 0xf97316 });
  let carHullLine = null, wallLines = null, obstacleLines = null;
  const SURF_COLORS = { ASPHALT: 0x22c55e, CURB: 0xfacc15, GRAVEL: 0xd97706, GRASS: 0x84cc16, PIT: 0x38bdf8 };

  function init(scene) {
    const sGeo = new THREE.SphereGeometry(0.14, 10, 8);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      group.add(m); wheelSpheres.push(m);
    }
    const pinGeo = new THREE.BoxGeometry(0.08, 0.30, 0.08);
    for (let i = 0; i < 25; i++) {
      const p = new THREE.Mesh(pinGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      group.add(p); hfPins.push(p);
    }
    const hullGeo = new THREE.BufferGeometry();
    hullGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * 3), 3));
    carHullLine = new THREE.Line(hullGeo, obbLineMat);
    group.add(carHullLine);
    scene.add(group);
  }

  function rebuildTrackColliders() {
    if (wallLines) { group.remove(wallLines); wallLines.geometry.dispose(); }
    if (obstacleLines) { group.remove(obstacleLines); obstacleLines.geometry.dispose(); }

    const segs = TrackEngine.wallSegments;
    const wPos = new Float32Array(segs.length * 2 * 3);
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], idx = i * 6;
      wPos[idx] = s.ax; wPos[idx + 1] = s.yMin + 0.95; wPos[idx + 2] = s.az;
      wPos[idx + 3] = s.bx; wPos[idx + 4] = s.yMin + 0.95; wPos[idx + 5] = s.bz;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    wallLines = new THREE.LineSegments(wGeo, wallLineMat);
    group.add(wallLines);

    const boxes = TrackEngine.obstacleBoxes;
    const bPos = new Float32Array(boxes.length * 8 * 3);
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const cs = [[-b.hx, -b.hz], [b.hx, -b.hz], [b.hx, -b.hz], [b.hx, b.hz], [b.hx, b.hz], [-b.hx, b.hz], [-b.hx, b.hz], [-b.hx, -b.hz]];
      for (let k = 0; k < 8; k++) {
        const lx = cs[k][0], lz = cs[k][1];
        const idx = (i * 8 + k) * 3;
        bPos[idx] = b.cx + lx * b.cosA + lz * b.sinA;
        bPos[idx + 1] = b.yMin + 1.2;
        bPos[idx + 2] = b.cz - lx * b.sinA + lz * b.cosA;
      }
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    obstacleLines = new THREE.LineSegments(bGeo, obLineMat);
    group.add(obstacleLines);
  }

  function setEnabled(v) { enabled = v; group.visible = v; }

  function update(car) {
    if (!enabled || !car) return;
    if (car.wheelContacts) {
      for (let i = 0; i < 4; i++) {
        const wc = car.wheelContacts[i];
        wheelSpheres[i].position.set(wc.x, wc.h + 0.06, wc.z);
        wheelSpheres[i].material.color.setHex(SURF_COLORS[wc.surface] || 0x22c55e);
      }
    }
    let pi = 0;
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        const wx = car.x + gx * 1.4, wz = car.y + gz * 1.4;
        hfPins[pi++].position.set(wx, TrackEngine.getHeightAt(wx, wz, car.projIdx) + 0.16, wz);
      }
    }
    const cosH = Math.cos(car.heading), sinH = Math.sin(car.heading);
    const pts = [[2.75, -1.0], [2.75, 1.0], [-2.75, 1.0], [-2.75, -1.0], [2.75, -1.0]];
    const arr = carHullLine.geometry.attributes.position.array;
    const baseY = car.zHeight + car.rideOffset + 0.35;
    for (let i = 0; i < 5; i++) {
      arr[i * 3] = car.x + pts[i][0] * cosH - pts[i][1] * sinH;
      arr[i * 3 + 1] = baseY;
      arr[i * 3 + 2] = car.y + pts[i][0] * sinH + pts[i][1] * cosH;
    }
    carHullLine.geometry.attributes.position.needsUpdate = true;
  }

  return { init, rebuildTrackColliders, setEnabled, update, isEnabled: () => enabled };
})();

// =============================================================================
// 3. CAMERAS (Cockpit, External Raycast Collision, Replay TV, 3D Podium)
// =============================================================================
const Cameras = (() => {
  let mode = 0;
  const smoothPos = new THREE.Vector3();
  const smoothLook = new THREE.Vector3();
  let initialized = false;
  let headGx = 0, headGz = 0, headYaw = 0, headRoll = 0;
  let mouseHoverTimer = null;
  let mirrorRtL = null, mirrorRtR = null, mirrorCamL = null, mirrorCamR = null, mirrorFrame = 0;
  let tvTowers = [];
  const _anchor = new THREE.Vector3(), _p = new THREE.Vector3(), _t = new THREE.Vector3();

  function rebuildTvTowers() {
    tvTowers = [0.02, 0.14, 0.25, 0.38, 0.52, 0.68, 0.82, 0.93].map(f => {
      const sp = TrackEngine.sampleAtS(f * TrackEngine.totalLength);
      return { x: sp.x - sp.nx * 24, y: sp.elev + 14, z: sp.y - sp.ny * 24, frac: f };
    });
  }

  function refreshCamBarVisibility(menuOpen = false) {
    const bar = document.getElementById('camBtnRow');
    if (!bar) return;
    if (mode !== 0 || menuOpen) bar.classList.remove('auto-hidden');
    else bar.classList.add('auto-hidden');
  }

  window.addEventListener('mousemove', () => {
    if (mode !== 0) return;
    const bar = document.getElementById('camBtnRow');
    if (!bar) return;
    bar.classList.remove('auto-hidden');
    clearTimeout(mouseHoverTimer);
    mouseHoverTimer = setTimeout(() => {
      const modalOpen = document.getElementById('modalBackdrop').style.display !== 'none';
      if (mode === 0 && !modalOpen) bar.classList.add('auto-hidden');
    }, 2500);
  });

  function initMirrors(playerModel) {
    if (!mirrorRtL) {
      mirrorRtL = new THREE.WebGLRenderTarget(256, 128, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      mirrorRtR = new THREE.WebGLRenderTarget(256, 128, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      mirrorRtL.texture.wrapS = THREE.RepeatWrapping; mirrorRtL.texture.repeat.x = -1; mirrorRtL.texture.offset.x = 1;
      mirrorRtR.texture.wrapS = THREE.RepeatWrapping; mirrorRtR.texture.repeat.x = -1; mirrorRtR.texture.offset.x = 1;
      mirrorCamL = new THREE.PerspectiveCamera(56, 256 / 128, 0.3, 500);
      mirrorCamR = new THREE.PerspectiveCamera(56, 256 / 128, 0.3, 500);
    }
    if (playerModel.mirrorMeshL) { playerModel.mirrorMeshL.material.map = mirrorRtL.texture; playerModel.mirrorMeshL.material.needsUpdate = true; }
    if (playerModel.mirrorMeshR) { playerModel.mirrorMeshR.material.map = mirrorRtR.texture; playerModel.mirrorMeshR.material.needsUpdate = true; }
  }

  function setMode(m, playerCar = null) {
    mode = m;
    initialized = false;
    for (let i = 0; i < 5; i++) {
      const btn = document.getElementById('btnCam' + (i + 1));
      if (btn) btn.classList.toggle('active', i === mode);
    }
    document.getElementById('tvTelemetry').style.display = mode === 0 ? 'none' : 'block';
    document.getElementById('cockpitHint').style.display = mode === 0 ? 'block' : 'none';
    const modalOpen = document.getElementById('modalBackdrop').style.display !== 'none';
    refreshCamBarVisibility(modalOpen);
    if (playerCar && playerCar.model) playerCar.model.setCockpitView(mode === 0);
  }

  function localToWorldCar(car, lx, ly, lz, outVec) {
    const baseY = car.zHeight + (car.rideOffset || 0) + (car.bumpOffset || 0);
    const cosH = Math.cos(car.heading), sinH = Math.sin(car.heading);
    const py = ly + lx * car.pitch - lz * car.roll;
    outVec.set(car.x + lx * cosH - lz * sinH, baseY + py, car.y + lx * sinH + lz * cosH);
    return outVec;
  }

  function applyExternalCollision(car, desiredPos, outPos) {
    localToWorldCar(car, 0, 0.72, 0, _anchor);
    const tHit = TrackEngine.raycastWorld(_anchor.x, _anchor.y, _anchor.z, desiredPos.x, desiredPos.y, desiredPos.z);
    if (tHit < 1.0) outPos.lerpVectors(_anchor, desiredPos, tHit);
    else outPos.copy(desiredPos);
    const minGroundY = TrackEngine.getHeightAt(outPos.x, outPos.z, car.projIdx) + 0.35;
    if (outPos.y < minGroundY) outPos.y = minGroundY;
  }

  function update(camera, car, lookKeys, dt, forcedMode = null) {
    const activeMode = forcedMode != null ? forcedMode : mode;
    const kmh = car.speed * 3.6;

    const targetGx = clamp(-car.longG * 0.008, -0.028, 0.028);
    const targetGz = clamp(-car.latG * 0.009, -0.028, 0.028);
    const targetHeadRoll = clamp(-car.latG * 0.007, -0.022, 0.022);
    headGx += (targetGx - headGx) * Math.min(1, 10 * dt);
    headGz += (targetGz - headGz) * Math.min(1, 10 * dt);
    headRoll += (targetHeadRoll - headRoll) * Math.min(1, 10 * dt);

    let userLook = 0;
    if (lookKeys.left) userLook = -1.10;
    else if (lookKeys.right) userLook = 1.10;
    else if (lookKeys.back) userLook = Math.PI;
    const apexLook = (lookKeys.left || lookKeys.right || lookKeys.back) ? 0 : clamp(-car.steerInput * 0.14, -0.14, 0.14);
    headYaw += (userLook + apexLook - headYaw) * Math.min(1, 12 * dt);

    const shakeAmp = (car.impactShake || 0) * 0.035;
    const shakeX = shakeAmp > 0.001 ? (Math.random() - 0.5) * shakeAmp : 0;
    const shakeY = shakeAmp > 0.001 ? (Math.random() - 0.5) * shakeAmp : 0;

    if (activeMode === 0) {
      const speedVib = kmh > 35 ? Math.sin(performance.now() * 0.095) * 0.0020 * Math.min(1, kmh / 300) : 0;
      const curbVib = (car.surface === 'CURB' || car.surface === 'GRAVEL') ? (Math.random() - 0.5) * 0.010 : 0;
      const vib = clamp(speedVib + curbVib + shakeY * 0.35, -0.014, 0.014);
      const eyeX = 0.25 + clamp(headGx + shakeX * 0.2, -0.030, 0.030);
      const eyeY = 0.85 + vib;
      const eyeZ = clamp(headGz, -0.028, 0.028);
      localToWorldCar(car, eyeX, eyeY, eyeZ, _p);
      localToWorldCar(car, eyeX + Math.cos(headYaw) * 20, 0.72 + vib * 0.4, Math.sin(headYaw) * 20, _t);
      camera.position.copy(_p);
      camera.lookAt(_t);
      camera.rotateZ(-car.roll + headRoll);
      const targetFov = 65 + Math.min(15, (kmh / 300) * 15);
      camera.fov += (targetFov - camera.fov) * Math.min(1, 8 * dt);
      camera.updateProjectionMatrix();
    } else if (activeMode === 1) {
      localToWorldCar(car, -0.25, 1.15, 0, _p);
      applyExternalCollision(car, _p, _p);
      localToWorldCar(car, Math.cos(headYaw) * 20, 0.76, Math.sin(headYaw) * 20, _t);
      camera.position.copy(_p);
      camera.lookAt(_t);
      if (Math.abs(camera.fov - 72) > 0.2) { camera.fov = 72; camera.updateProjectionMatrix(); }
    } else if (activeMode === 2) {
      const dist = 6.2 + (kmh / 330) * 1.8;
      localToWorldCar(car, -dist * Math.cos(headYaw), 2.15, -dist * Math.sin(headYaw), _p);
      applyExternalCollision(car, _p, _p);
      localToWorldCar(car, 6.0, 0.65, 0, _t);
      if (!initialized) { smoothPos.copy(_p); smoothLook.copy(_t); initialized = true; }
      smoothPos.lerp(_p, Math.min(1, 9.5 * dt));
      smoothLook.lerp(_t, Math.min(1, 12.0 * dt));
      camera.position.set(smoothPos.x + shakeX, smoothPos.y + shakeY, smoothPos.z);
      camera.lookAt(smoothLook);
      if (Math.abs(camera.fov - 64) > 0.2) { camera.fov = 64; camera.updateProjectionMatrix(); }
    } else if (activeMode === 3) {
      let best = tvTowers[0], bestD = Infinity;
      for (const tw of tvTowers) {
        const d = Math.hypot(tw.x - car.x, tw.z - car.y);
        if (d < bestD) { bestD = d; best = tw; }
      }
      _p.set(best.x, Math.max(best.y, TrackEngine.getHeightAt(best.x, best.z, car.projIdx) + 2.0), best.z);
      camera.position.copy(_p);
      localToWorldCar(car, 0, 0.6, 0, _t);
      camera.lookAt(_t);
      const zoomFov = clamp(58 - bestD * 0.14, 24, 54);
      camera.fov += (zoomFov - camera.fov) * Math.min(1, 6 * dt);
      camera.updateProjectionMatrix();
    } else {
      localToWorldCar(car, 2.45, 0.34, 0.36, _p);
      applyExternalCollision(car, _p, _p);
      localToWorldCar(car, 18.0, 0.42, 0.2, _t);
      camera.position.copy(_p);
      camera.lookAt(_t);
      if (Math.abs(camera.fov - 78) > 0.2) { camera.fov = 78; camera.updateProjectionMatrix(); }
    }
  }

  function renderMirrors(renderer, scene, car, qualityKey) {
    if (mode !== 0 || !mirrorRtL || !mirrorCamL) return;
    const rate = (QUALITY_PRESETS[qualityKey] || QUALITY_PRESETS.MEDIUM).mirrorRate;
    mirrorFrame = (mirrorFrame + 1) % rate;
    if (mirrorFrame !== 0) return;

    localToWorldCar(car, 0.52, 0.74, -0.56, _p);
    localToWorldCar(car, -18.0, 0.64, -2.2, _t);
    mirrorCamL.position.copy(_p); mirrorCamL.lookAt(_t);
    renderer.setRenderTarget(mirrorRtL); renderer.render(scene, mirrorCamL);

    localToWorldCar(car, 0.52, 0.74, 0.56, _p);
    localToWorldCar(car, -18.0, 0.64, 2.2, _t);
    mirrorCamR.position.copy(_p); mirrorCamR.lookAt(_t);
    renderer.setRenderTarget(mirrorRtR); renderer.render(scene, mirrorCamR);

    renderer.setRenderTarget(null);
  }

  return { rebuildTvTowers, initMirrors, setMode, refreshCamBarVisibility, getMode: () => mode, update, renderMirrors };
})();

// =============================================================================
// 4. 20-SECOND REPLAY BUFFER & CHAMPIONSHIP STORAGE
// =============================================================================
const ReplaySys = (() => {
  const MAX_FRAMES = 600; // 20s @ 30Hz
  let frames = [];
  let accum = 0;
  let playing = false;
  let playIdx = 0;
  let playTimer = 0;

  function reset() { frames = []; accum = 0; playing = false; playIdx = 0; }

  function record(cars, simTime, dt) {
    if (playing) return;
    accum += dt;
    if (accum < 1 / 30) return;
    accum -= 1 / 30;
    const snap = {
      simTime,
      cars: cars.map(c => ({
        x: c.x, y: c.y, zHeight: c.zHeight, heading: c.heading,
        steerAngle: c.steerAngle, pitch: c.pitch, roll: c.roll,
        rideOffset: c.rideOffset, drsActive: c.drsActive, speed: c.speed, vx: c.vx
      }))
    };
    frames.push(snap);
    if (frames.length > MAX_FRAMES) frames.shift();
  }

  function toggle(playerCar) {
    if (playing) {
      playing = false;
      document.getElementById('replayBanner').style.display = 'none';
      if (playerCar && playerCar.model) playerCar.model.setCockpitView(Cameras.getMode() === 0);
      return false;
    }
    if (frames.length < 15) return false;
    playing = true;
    playIdx = 0;
    playTimer = 0;
    document.getElementById('replayBanner').style.display = 'block';
    if (playerCar && playerCar.model) playerCar.model.setCockpitView(false);
    return true;
  }

  function stepPlayback(cars, dt) {
    if (!playing || frames.length === 0) return;
    playTimer += dt;
    while (playTimer >= 1 / 30) {
      playTimer -= 1 / 30;
      playIdx = (playIdx + 1) % frames.length;
    }
    const f = frames[playIdx];
    for (let i = 0; i < cars.length && i < f.cars.length; i++) {
      const s = f.cars[i], c = cars[i];
      c.x = s.x; c.y = s.y; c.zHeight = s.zHeight; c.heading = s.heading;
      c.steerAngle = s.steerAngle; c.pitch = s.pitch; c.roll = s.roll;
      c.rideOffset = s.rideOffset; c.drsActive = s.drsActive; c.speed = s.speed; c.vx = s.vx;
      c.model.updateVisuals(c, dt);
    }
  }

  return { reset, record, toggle, stepPlayback, isPlaying: () => playing, hasData: () => frames.length >= 15 };
})();

function loadChampionship() {
  try {
    const raw = localStorage.getItem(CHAMP_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return createNewChampionship();
}

function createNewChampionship() {
  const driverPoints = {}, teamPoints = {};
  for (const d of DRIVERS) driverPoints[d.id] = 0;
  for (const t of TEAMS) teamPoints[t.id] = 0;
  const st = {
    round: 0,
    calendar: TRACKS.map(t => t.id),
    driverPoints,
    teamPoints,
    history: []
  };
  saveChampionship(st);
  return st;
}

function saveChampionship(ch) {
  try { localStorage.setItem(CHAMP_STORAGE_KEY, JSON.stringify(ch)); } catch (e) {}
}

// =============================================================================
// 5. RACE WEEKEND STATE MACHINE (Modes, Q1-Q3, Weather, Rules & Stewards)
// =============================================================================
const Race = (() => {
  const state = {
    mode: 'MENU',
    prevMode: 'MENU',
    gameMode: 'QUICK_RACE', // QUICK_RACE | WEEKEND | TIME_TRIAL | CHAMPIONSHIP
    sessionType: 'RACE',    // RACE | Q1 | Q2 | Q3 | TIME_TRIAL
    menuTab: 'RACE',        // RACE | CIRCUITS | SHOWROOM | DRIVERS | CHAMP
    selectedTrackId: TRACKS[0].id,
    selectedTeamId: TEAMS[0].id,
    selectedDriverId: DRIVERS[0].id,
    totalLaps: TRACKS[0].defaultLaps || 5,
    difficulty: 'MEDIUM',
    quality: 'MEDIUM',
    manualShift: false,
    playerCompound: 'SOFT',
    weatherChoice: 'AUTO',  // AUTO | DRY | LIGHT_RAIN | HEAVY_RAIN
    wetness: 0.0,
    targetWetness: 0.0,
    gridPenaltyPlaces: 0,   // Optional grid penalty (0 or 5)
    setup: { ...DEFAULT_SETUP },
    simTime: 0,
    lightsTimer: 0,
    lightsRedCount: 0,
    goTimer: 0,
    safetyCarActive: false,
    scTimer: 0,
    vscActive: false,
    vscTimer: 0,
    redFlagActive: false,
    redFlagTimer: 0,
    yellowFlagTimer: 0,
    bestSectors: [Infinity, Infinity, Infinity],
    fastestLapOwner: null,
    fastestLapTime: Infinity,
    radioMsg: '', radioColor: '#f5c518', radioTimer: 0,
    stewardMsg: '', stewardColor: '#e2e8f0', stewardTimer: 0,
    engineerCooldown: 0,
    diffAiMult: 1.0,
    qualiResults: {},
    timeTrialBestPath: null,
    championship: loadChampionship()
  };

  function getAids() {
    const d = DIFFICULTY_PRESETS[state.difficulty] || DIFFICULTY_PRESETS.MEDIUM;
    state.diffAiMult = d.aiMultiplier;
    return { tcLevel: d.tcLevel, manualShift: state.manualShift };
  }

  function onRadio(msg, color = '#f5c518') {
    const drv = getDriverById(state.selectedDriverId);
    const first = drv ? drv.name.split(' ')[0].toUpperCase() : 'DRIVER';
    state.radioMsg = 'ENG -> ' + first + ': ' + msg;
    state.radioColor = color;
    state.radioTimer = 3.8;
  }

  function onSteward(msg, color = '#facc15') {
    state.stewardMsg = msg;
    state.stewardColor = color;
    state.stewardTimer = 4.5;
  }
  state.onRadio = onRadio;
  state.onSteward = onSteward;

  function updateWeather(dt, scene) {
    state.wetness += (state.targetWetness - state.wetness) * Math.min(1, 0.035 * dt);
    TrackEngine.setWetnessVisuals(state.wetness);
    if (scene && scene.fog) {
      const th = TrackEngine.activeTrack.theme;
      const baseCol = new THREE.Color(th.fogColor);
      if (state.wetness > 0.1 && !th.isNight) {
        baseCol.lerp(new THREE.Color(0x526375), state.wetness * 0.55);
      }
      scene.fog.color.copy(baseCol);
    }
    if (state.weatherChoice === 'AUTO' && state.sessionType === 'RACE' && state.simTime > 12 && Math.random() < 0.0012 * dt * 60) {
      const rc = (TrackEngine.activeTrack.weatherProfile && TrackEngine.activeTrack.weatherProfile.rainChance) || 0.2;
      if (Math.random() < rc) {
        const nextW = state.targetWetness > 0.3 ? 0.0 : (Math.random() < 0.5 ? 0.48 : 0.90);
        if (Math.abs(nextW - state.targetWetness) > 0.2) {
          state.targetWetness = nextW;
          onRadio(nextW > 0.35 ? 'RAIN APPROACHING ON RADAR — PREPARE INTER/WET!' : 'TRACK DRYING OUT — CROSSOVER APPROACHING', '#38bdf8');
        }
      }
    }
  }

  function updateTiming(cars, dt) {
    state.simTime += dt;
    if (state.radioTimer > 0) state.radioTimer -= dt;
    if (state.stewardTimer > 0) state.stewardTimer -= dt;
    if (state.yellowFlagTimer > 0) state.yellowFlagTimer -= dt;
    if (state.engineerCooldown > 0) state.engineerCooldown -= dt;

    if (state.safetyCarActive) {
      state.scTimer -= dt;
      if (state.scTimer <= 0) {
        state.safetyCarActive = false;
        onRadio('SAFETY CAR IN THIS LAP — GREEN FLAG!', '#00d26a');
        onSteward('Race Control: Safety Car Ending', '#00d26a');
      }
    }
    if (state.vscActive) {
      state.vscTimer -= dt;
      if (state.vscTimer <= 0) {
        state.vscActive = false;
        onRadio('VSC ENDING — GREEN FLAG!', '#00d26a');
        onSteward('Race Control: Virtual Safety Car Ending', '#00d26a');
      }
    }
    if (state.redFlagActive) {
      state.redFlagTimer -= dt;
      if (state.redFlagTimer <= 0) {
        state.redFlagActive = false;
        onSteward('Race Control: Track Cleared — Rolling Green Flag', '#00d26a');
        onRadio('TRACK CLEARED — PUSH NOW!', '#00d26a');
      }
    }

    const totalLen = TrackEngine.totalLength;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (c.finished) continue;

      if (c.prevFrac > 0.85 && c.frac < 0.15 && c.vx > 1.0) {
        if (!c.startedLap) {
          c.startedLap = true;
          c.lap = 1;
          c.lapStartTime = state.simTime;
          c.sectorStartTime = state.simTime;
          c.currentSector = 0;
          c.sectorsPassed = [true, false, false];
          c.lastSampleBucket = -1;
          c.curLapGhost = [];
          c.lastGhostFrac = -1;
        } else if (c.sectorsPassed[0] && c.sectorsPassed[1] && c.sectorsPassed[2] && (state.simTime - c.lapStartTime) > 32) {
          const s3 = state.simTime - c.sectorStartTime;
          c.sectorTimes[2] = s3;
          if (s3 < state.bestSectors[2]) { state.bestSectors[2] = s3; c.sectorColors[2] = 'sec-purple'; }
          else c.sectorColors[2] = 'sec-green';

          const lapDur = (c.sectorTimes[0] || 0) + (c.sectorTimes[1] || 0) + s3;
          c.lastLapTime = lapDur;
          if (c.bestLapTime == null || lapDur < c.bestLapTime) {
            c.bestLapTime = lapDur;
            c.bestLapSamples = new Float32Array(c.curLapSamples);
            if (c.isPlayer && state.sessionType === 'TIME_TRIAL' && c.curLapGhost.length > 20) {
              c.bestLapGhost = c.curLapGhost.slice();
              state.timeTrialBestPath = c.bestLapGhost;
              onRadio('NEW PERSONAL BEST ' + formatTime(lapDur) + ' — GHOST UPDATED!', '#b84cff');
            }
          }
          if (lapDur < state.fastestLapTime) {
            state.fastestLapTime = lapDur;
            state.fastestLapOwner = c.driverCfg.id;
          }

          if (state.sessionType === 'Q1' || state.sessionType === 'Q2' || state.sessionType === 'Q3') {
            c.finished = true;
            c.finishTime = lapDur;
          } else if (state.sessionType === 'TIME_TRIAL') {
            c.lap++;
            c.lapStartTime = state.simTime;
            c.sectorStartTime = state.simTime;
            c.currentSector = 0;
            c.sectorsPassed = [true, false, false];
            c.curLapSamples.fill(0);
            c.lastSampleBucket = -1;
            c.curLapGhost = [];
            c.lastGhostFrac = -1;
          } else if (c.lap >= state.totalLaps) {
            // Mandatory 2-compound rule check on dry races >= 2 laps
            if (state.totalLaps >= 2 && state.wetness < 0.25 && c.usedCompounds.length < 2 && c.isPlayer) {
              c.penaltySeconds += 15;
              onSteward('Stewards: #' + c.driverCfg.number + ' Failed 2-Compound Rule (+15s)', '#ef4444');
            }
            c.finished = true;
            c.finishTime = state.simTime;
            if (c.isPlayer) AudioSys.playBeep(true);
          } else {
            c.lap++;
            c.lapStartTime = state.simTime;
            c.sectorStartTime = state.simTime;
            c.currentSector = 0;
            c.sectorsPassed = [true, false, false];
            c.curLapSamples.fill(0);
            c.lastSampleBucket = -1;
          }
        }
      }

      c.prevFrac = c.frac;
      c.raceDistance = c.startedLap ? ((c.lap - 1) * totalLen + c.s) : -(totalLen - c.s);

      if (c.startedLap) {
        const secNow = TrackEngine.getSector(c.frac);
        if (secNow === 1 && c.currentSector === 0 && c.sectorsPassed[0]) {
          const s1 = state.simTime - c.sectorStartTime;
          c.sectorTimes[0] = s1;
          if (s1 < state.bestSectors[0]) { state.bestSectors[0] = s1; c.sectorColors[0] = 'sec-purple'; }
          else c.sectorColors[0] = 'sec-green';
          c.sectorsPassed[1] = true; c.currentSector = 1; c.sectorStartTime = state.simTime;
        } else if (secNow === 2 && c.currentSector === 1 && c.sectorsPassed[1]) {
          const s2 = state.simTime - c.sectorStartTime;
          c.sectorTimes[1] = s2;
          if (s2 < state.bestSectors[1]) { state.bestSectors[1] = s2; c.sectorColors[1] = 'sec-purple'; }
          else c.sectorColors[1] = 'sec-green';
          c.sectorsPassed[2] = true; c.currentSector = 2; c.sectorStartTime = state.simTime;
        }

        const bucket = Math.min(199, Math.max(0, Math.floor(c.frac * 200)));
        const elapsedOnLap = state.simTime - c.lapStartTime;
        if (bucket >= c.lastSampleBucket) {
          for (let b = Math.max(0, c.lastSampleBucket); b <= bucket; b++) {
            if (c.curLapSamples[b] === 0) c.curLapSamples[b] = elapsedOnLap;
          }
          c.lastSampleBucket = bucket;
        }
        c.liveDelta = (c.bestLapSamples && c.bestLapSamples[bucket] > 0) ? (elapsedOnLap - c.bestLapSamples[bucket]) : null;

        if (c.isPlayer && state.sessionType === 'TIME_TRIAL' && (c.lastGhostFrac < 0 || Math.abs(c.frac - c.lastGhostFrac) > 0.004)) {
          c.lastGhostFrac = c.frac;
          c.curLapGhost.push({ t: elapsedOnLap, x: c.x, y: c.y, zHeight: c.zHeight, heading: c.heading });
        }
      } else {
        c.liveDelta = null;
      }

      // Stewards Track Limits & Incidents
      if (c.offTrackCooldown > 0) c.offTrackCooldown -= dt;
      if (c.isPlayer && (c.surface === 'GRASS' || c.surface === 'GRAVEL') && c.speed > 20 && c.offTrackCooldown <= 0) {
        c.offTrackCooldown = 3.2;
        c.trackLimitWarnings++;
        if (c.trackLimitWarnings >= 3) {
          c.penaltySeconds += 5;
          c.trackLimitWarnings = 0;
          onRadio('TRACK LIMITS — +5s TIME PENALTY', '#ef4444');
          onSteward('Stewards: #' + c.driverCfg.number + ' Track Limits Exceeded (+5s)', '#ef4444');
        } else {
          onRadio('TRACK LIMITS WARNING (' + c.trackLimitWarnings + '/3)', '#f5c518');
        }
      }
      if (!c.isPlayer && c.surface === 'GRAVEL' && c.speed < 8 && !state.safetyCarActive && !state.vscActive && state.simTime > 15 && Math.random() < 0.008) {
        state.yellowFlagTimer = 5.0;
        const roll = Math.random();
        if (roll < 0.16 && state.sessionType === 'RACE') {
          state.safetyCarActive = true; state.scTimer = 14.0;
          onRadio('SAFETY CAR DEPLOYED — SLOW DOWN', '#ff8800');
          onSteward('Race Control: Safety Car Deployed', '#ff8800');
        } else if (roll < 0.34 && state.sessionType === 'RACE') {
          state.vscActive = true; state.vscTimer = 9.0;
          onRadio('VIRTUAL SAFETY CAR — RESPECT SPEED DELTA', '#f5c518');
          onSteward('Race Control: Virtual Safety Car Deployed', '#f5c518');
        } else if (roll < 0.39 && state.sessionType === 'RACE' && c.damage > 0.25) {
          state.redFlagActive = true; state.redFlagTimer = 4.5;
          onRadio('RED FLAG — HEAVY INCIDENT ON TRACK', '#ef4444');
          onSteward('Race Control: RED FLAG — Session Suspended', '#ef4444');
        }
      }
    }

    const sorted = [...cars].sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTime + a.penaltySeconds) - (b.finishTime + b.penaltySeconds);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.raceDistance - a.raceDistance;
    });

    for (let idx = 0; idx < sorted.length; idx++) {
      const c = sorted[idx];
      c.position = idx + 1;
      c.positionsGained = c.startGridPos - c.position;
      if (state.sessionType.startsWith('Q') || state.sessionType === 'TIME_TRIAL') {
        c.drsAvailable = true;
      } else if (idx > 0 && c.lap >= 2 && !state.safetyCarActive && !state.vscActive) {
        const ahead = sorted[idx - 1];
        const gapDist = ahead.raceDistance - c.raceDistance;
        const gapSec = gapDist / Math.max(25, c.speed);
        c.drsAvailable = gapSec > 0 && gapSec <= 1.05;
      } else {
        c.drsAvailable = false;
      }

      // Driver-aware Race Engineer callouts for player
      if (c.isPlayer && state.engineerCooldown <= 0 && state.radioTimer <= 0 && state.sessionType === 'RACE' && c.startedLap) {
        if (c.engineTemp > 119) {
          onRadio('ENGINE TEMPS CRITICAL (' + Math.round(c.engineTemp) + '°C) — LIFT & COAST!', '#ef4444');
          state.engineerCooldown = 14;
        } else if (c.tire.wear > 0.65 && !c.pitBoxRequested) {
          onRadio('TIRES ARE DEGRADING, MANAGE PACE OR BOX (B)!', '#f5c518');
          state.engineerCooldown = 18;
        } else if (idx < sorted.length - 1 && sorted[idx + 1].drsAvailable && (c.raceDistance - sorted[idx + 1].raceDistance) < 35) {
          onRadio('CAR BEHIND HAS DRS — DEFEND INTO TURN 1!', '#38bdf8');
          state.engineerCooldown = 16;
        } else if (state.vscActive && c.speed > 55) {
          onRadio('VSC ACTIVE — SLOW DOWN UNDER 180 KM/H!', '#f5c518');
          state.engineerCooldown = 8;
        }
      }
    }
    return sorted;
  }

  return { state, getAids, onRadio, onSteward, updateWeather, updateTiming };
})();

// =============================================================================
// 6. HUD, MINIMAP & F3 TELEMETRY OVERLAY
// =============================================================================
const HUD = (() => {
  const towerRows = document.getElementById('towerRows');
  const minimap = document.getElementById('minimapCanvas');
  const mctx = minimap.getContext('2d');
  const rpmBar = document.getElementById('rpmBar');
  const debugEl = document.getElementById('debugOverlay');
  let fpsAvg = 60;

  const rpmLeds = [];
  for (let i = 0; i < 15; i++) {
    const d = document.createElement('div'); d.className = 'rpm-led';
    rpmBar.appendChild(d); rpmLeds.push(d);
  }

  function toggleDebug() {
    const next = !DebugVis.isEnabled();
    DebugVis.setEnabled(next);
    debugEl.style.display = next ? 'block' : 'none';
  }

  function renderTower(sortedCars, player, session) {
    document.getElementById('towerTitle').textContent = session.sessionType.startsWith('Q') ? ('QUALIFYING ' + session.sessionType) : (session.sessionType === 'TIME_TRIAL' ? 'TIME TRIAL' : TrackEngine.activeTrack.name.toUpperCase());
    document.getElementById('towerLap').textContent = session.sessionType.startsWith('Q') ? 'HOTLAP' : (session.sessionType === 'TIME_TRIAL' ? ('LAP ' + player.lap) : ('LAP ' + player.lap + '/' + session.totalLaps));
    let html = '';
    const leader = sortedCars[0];
    for (let i = 0; i < sortedCars.length; i++) {
      const c = sortedCars[i];
      const comp = COMPOUNDS[c.tire.compound] || COMPOUNDS.SOFT;
      let gapStr = 'LEADER';
      if (i > 0) {
        if (session.sessionType.startsWith('Q')) {
          gapStr = c.bestLapTime ? formatTime(c.bestLapTime) : '--:--.---';
        } else {
          const gapDist = Math.max(0, leader.raceDistance - c.raceDistance);
          if (gapDist >= TrackEngine.totalLength) {
            const lapsDown = Math.floor(gapDist / TrackEngine.totalLength);
            gapStr = '+' + lapsDown + (lapsDown > 1 ? ' LAPS' : ' LAP');
          } else {
            const gapSec = gapDist / Math.max(20, c.speed, leader.speed * 0.6);
            gapStr = '+' + gapSec.toFixed(3);
          }
        }
      }
      html += '<div class="tower-row ' + (c.isPlayer ? 'player' : '') + '">' +
        '<span class="tower-pos">' + (i + 1) + '</span>' +
        '<span class="tower-bar" style="background:' + c.teamCfg.color + ';"></span>' +
        '<span class="tower-code">' + c.driverCfg.code + '</span>' +
        '<span></span>' +
        '<span class="tower-gap">' + gapStr + '</span>' +
        '<span class="tower-tire" style="border-color:' + comp.color + ';color:' + comp.color + ';">' + comp.code + '</span>' +
        '</div>';
    }
    towerRows.innerHTML = html;
  }

  function renderMinimap(cars) {
    const w = minimap.width, h = minimap.height;
    mctx.clearRect(0, 0, w, h);
    const b = TrackEngine.bounds;
    const pad = 12;
    const scale = Math.min((w - pad * 2) / Math.max(1, b.maxX - b.minX), (h - pad * 2) / Math.max(1, b.maxY - b.minY));
    const ox = (w - (b.maxX - b.minX) * scale) * 0.5 - b.minX * scale;
    const oy = (h - (b.maxY - b.minY) * scale) * 0.5 - b.minY * scale;

    mctx.strokeStyle = 'rgba(255,255,255,0.28)';
    mctx.lineWidth = 4;
    mctx.beginPath();
    const sps = TrackEngine.samples;
    for (let i = 0; i < sps.length; i += 4) {
      const px = sps[i].x * scale + ox, py = sps[i].y * scale + oy;
      if (i === 0) mctx.moveTo(px, py); else mctx.lineTo(px, py);
    }
    mctx.closePath();
    mctx.stroke();

    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const cx = c.x * scale + ox, cy = c.y * scale + oy;
      mctx.fillStyle = c.isPlayer ? '#e10600' : c.teamCfg.color;
      mctx.beginPath(); mctx.arc(cx, cy, c.isPlayer ? 4.2 : 2.3, 0, Math.PI * 2); mctx.fill();
      if (c.isPlayer) { mctx.strokeStyle = '#ffffff'; mctx.lineWidth = 1.4; mctx.stroke(); }
    }
  }

  function update(sortedCars, player, session, rawDt) {
    if (rawDt > 0) fpsAvg = fpsAvg * 0.9 + (1 / rawDt) * 0.1;
    renderTower(sortedCars, player, session);
    renderMinimap(sortedCars);

    const badge = document.getElementById('sessionBadge');
    if (session.redFlagActive) { badge.className = 'badge badge-red'; badge.textContent = 'RED FLAG'; }
    else if (session.safetyCarActive) { badge.className = 'badge badge-sc'; badge.textContent = 'SAFETY CAR'; }
    else if (session.vscActive) { badge.className = 'badge badge-yellow'; badge.textContent = 'VSC'; }
    else if (session.yellowFlagTimer > 0) { badge.className = 'badge badge-yellow'; badge.textContent = 'YELLOW FLAG'; }
    else if (player.position > 1 && sortedCars[0].raceDistance - player.raceDistance >= TrackEngine.totalLength * 0.85) { badge.className = 'badge badge-blue'; badge.textContent = 'BLUE FLAG'; }
    else if (session.mode === 'LIGHTS') { badge.className = 'badge badge-red'; badge.textContent = 'GRID'; }
    else { badge.className = 'badge badge-green'; badge.textContent = session.sessionType; }

    const wb = document.getElementById('weatherBadge');
    wb.className = 'badge ' + (session.wetness > 0.55 ? 'badge-wet' : (session.wetness > 0.18 ? 'badge-blue' : 'badge-green'));
    wb.textContent = session.wetness > 0.58 ? 'HEAVY RAIN' : (session.wetness > 0.18 ? 'LIGHT RAIN' : 'DRY');

    document.getElementById('posDisplay').textContent = 'P' + (player.position || 1) + ' / ' + sortedCars.length;
    const curLapT = (session.mode === 'RACING' && player.startedLap) ? (session.simTime - player.lapStartTime) : 0;
    document.getElementById('lapTimeDisplay').textContent = formatTime(Math.max(0, curLapT));
    const dEl = document.getElementById('deltaDisplay');
    if (player.liveDelta == null) { dEl.textContent = 'DELTA --'; dEl.style.color = '#94a3b8'; }
    else {
      dEl.textContent = 'DELTA ' + (player.liveDelta <= 0 ? '' : '+') + player.liveDelta.toFixed(2);
      dEl.style.color = player.liveDelta <= 0 ? '#00d26a' : '#ef4444';
    }
    document.getElementById('limitsDisplay').textContent = 'LIMITS ' + player.trackLimitWarnings + '/3' + (player.penaltySeconds > 0 ? ' (+' + player.penaltySeconds + 's)' : '');

    for (let i = 0; i < 3; i++) {
      const el = document.getElementById('sec' + (i + 1));
      el.className = 'sec-box ' + (player.sectorColors[i] || '');
      el.textContent = 'S' + (i + 1) + ' ' + formatSec(player.sectorTimes[i]);
    }
    document.getElementById('bestLapBox').textContent = 'BEST ' + formatTime(player.bestLapTime);

    const rb = document.getElementById('radioBanner');
    if (session.radioTimer > 0) {
      rb.style.display = 'block'; rb.style.background = 'rgba(10,14,22,0.94)';
      rb.style.border = '1px solid ' + session.radioColor; rb.style.color = session.radioColor;
      rb.textContent = session.radioMsg;
    } else rb.style.display = 'none';

    const spEl = document.getElementById('stewardsPanel');
    if (session.stewardTimer > 0) {
      spEl.style.display = 'block'; spEl.style.borderColor = session.stewardColor; spEl.style.color = session.stewardColor;
      spEl.textContent = session.stewardMsg;
    } else spEl.style.display = 'none';

    const needRecovery = player.stuckTimer > CONSTANTS.STUCK_RECOVERY_SEC || Math.abs(player.lateral) > CONSTANTS.MAX_OFFTRACK_DIST;
    document.getElementById('resetPrompt').style.display = needRecovery ? 'block' : 'none';

    const sl = document.getElementById('startLights');
    sl.style.display = (session.mode === 'LIGHTS' || session.goTimer > 0) ? 'flex' : 'none';
    for (let i = 0; i < 5; i++) document.getElementById('b' + i).classList.toggle('on', i < session.lightsRedCount);

    const pitOv = document.getElementById('pitOverlay');
    if (player.pitStopTimer > 0) {
      pitOv.style.display = 'block';
      const pct = Math.min(100, ((CONSTANTS.PIT_STOP_DURATION - player.pitStopTimer) / CONSTANTS.PIT_STOP_DURATION) * 100);
      document.getElementById('pitBarFill').style.width = pct.toFixed(1) + '%';
    } else pitOv.style.display = 'none';

    document.getElementById('btnPit').classList.toggle('active', player.pitBoxRequested);
    document.getElementById('btnLim').classList.toggle('active', player.pitLimiter);
    document.getElementById('btnReplay').classList.toggle('active', ReplaySys.isPlaying());

    document.querySelectorAll('[data-pitcomp]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pitcomp === player.pitNextCompound);
    });

    if (Cameras.getMode() !== 0) {
      document.getElementById('speedVal').textContent = Math.round(player.speed * 3.6);
      document.getElementById('gearVal').textContent = player.gear === 0 ? 'N' : player.gear;
      document.getElementById('gearMode').textContent = session.manualShift ? 'MAN' : 'AUTO';
      document.getElementById('thrFill').style.width = Math.round(player.throttle * 100) + '%';
      document.getElementById('brkFill').style.width = Math.round(player.brake * 100) + '%';
      document.getElementById('steerVal').textContent = (player.steerAngle * 180 / Math.PI).toFixed(1) + '°';

      const drsEl = document.getElementById('drsTag');
      drsEl.className = player.drsActive ? 'active' : (player.drsAvailable ? 'ready' : '');
      drsEl.textContent = player.drsActive ? 'DRS OPEN' : (player.drsAvailable ? 'DRS READY' : 'DRS OFF');

      const comp = COMPOUNDS[player.tire.compound] || COMPOUNDS.SOFT;
      document.getElementById('tireDot').style.borderColor = comp.color;
      document.getElementById('tireName').textContent = comp.name;
      document.getElementById('tireWearVal').textContent = Math.max(0, Math.round((1 - player.tire.wear) * 100)) + '%';
      document.getElementById('tireTempVal').textContent = Math.round(player.tire.temp) + '°C / ' + Math.round(player.engineTemp) + '°C';
      document.getElementById('fuelVal').textContent = player.fuel.toFixed(1) + ' kg · ' + Math.round(player.damage * 100) + '%';

      const activeLeds = Math.round(clamp((player.rpm - 5500) / 9200, 0, 1) * 15);
      for (let i = 0; i < 15; i++) {
        rpmLeds[i].style.background = i < activeLeds ? (i < 5 ? '#22c55e' : i < 10 ? '#ef4444' : '#38bdf8') : 'rgba(255,255,255,0.08)';
      }
    }

    if (DebugVis.isEnabled()) {
      const wc = player.wheelContacts;
      debugEl.innerHTML =
        '<b>F3 TELEMETRY + COLLISION DEBUG</b><br>' +
        'FPS: ' + Math.round(fpsAvg) + ' | Gear: ' + player.gear + ' @ ' + Math.round(player.rpm) + ' rpm<br>' +
        'Speed: ' + (player.speed * 3.6).toFixed(1) + ' km/h | Wetness: ' + Math.round(session.wetness * 100) + '%<br>' +
        'Surface: <b>' + player.surface + '</b> | Lat: ' + player.lateral.toFixed(2) + ' m<br>' +
        'HeightField Base: ' + player.zHeight.toFixed(3) + ' m | Ride: +' + (player.rideOffset * 100).toFixed(1) + ' cm<br>' +
        'Wheels [FL/FR/RL/RR]: ' + wc.map(w => w.h.toFixed(2) + '(' + w.surface[0] + ')').join(' ') + '<br>' +
        'Dmg FW/FL/ENG: ' + Math.round(player.dmgFrontWing * 100) + '% / ' + Math.round(player.dmgFloor * 100) + '% / ' + Math.round(player.dmgEngine * 100) + '% | EngT: ' + Math.round(player.engineTemp) + '°C<br>' +
        'Tire: ' + player.tire.compound + ' ' + player.tire.temp.toFixed(1) + '°C (' + Math.round((1 - player.tire.wear) * 100) + '%)';
    }
  }

  return { update, toggleDebug };
})();

// =============================================================================
// 7. INPUT CONTROLLER
// =============================================================================
const Input = (() => {
  const keys = {};
  const touchState = { left: false, right: false, gas: false, brake: false };
  let drsLatched = false;
  let appApi = null;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'F3') { e.preventDefault(); HUD.toggleDebug(); return; }
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys[k] = true;
    if (e.repeat || !appApi) return;

    if (k === '1') appApi.selectCamera(0);
    else if (k === '2') appApi.selectCamera(1);
    else if (k === '3') appApi.selectCamera(2);
    else if (k === '4') appApi.selectCamera(3);
    else if (k === '5') appApi.selectCamera(4);
    else if (k === 'shift') drsLatched = !drsLatched;
    else if (k === 'e') appApi.shiftGear(1);
    else if (k === 'q') appApi.shiftGear(-1);
    else if (k === ' ') appApi.togglePitLimiter();
    else if (k === 'b') appApi.togglePitBox();
    else if (k === 'y') appApi.toggleReplay();
    else if (k === 'p') appApi.togglePause();
    else if (k === 'r') appApi.handleRKey(e.shiftKey);
  });

  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  function bindTouch(id, prop) {
    const el = document.getElementById(id);
    if (!el) return;
    const setOn = (v) => (ev) => { ev.preventDefault(); touchState[prop] = v; el.classList.toggle('pressed', v); };
    el.addEventListener('pointerdown', setOn(true));
    el.addEventListener('pointerup', setOn(false));
    el.addEventListener('pointercancel', setOn(false));
    el.addEventListener('pointerleave', setOn(false));
  }
  bindTouch('tLeft', 'left'); bindTouch('tRight', 'right');
  bindTouch('tGas', 'gas'); bindTouch('tBrake', 'brake');
  const tDrs = document.getElementById('tDrs');
  if (tDrs) tDrs.addEventListener('pointerdown', (e) => { e.preventDefault(); drsLatched = !drsLatched; });

  function setApp(api) { appApi = api; }

  function poll() {
    let steer = 0, throttle = 0, brake = 0, drs = drsLatched;
    if (keys['a'] || keys['arrowleft'] || touchState.left) steer -= 1;
    if (keys['d'] || keys['arrowright'] || touchState.right) steer += 1;
    if (keys['w'] || keys['arrowup'] || touchState.gas) throttle = 1;
    if (keys['s'] || keys['arrowdown'] || touchState.brake) brake = 1;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (pads && pads[0]) {
      const gp = pads[0];
      if (Math.abs(gp.axes[0]) > 0.08) steer = clamp(gp.axes[0], -1, 1);
      if (gp.buttons[7] && gp.buttons[7].value > 0.05) throttle = Math.max(throttle, gp.buttons[7].value);
      if (gp.buttons[6] && gp.buttons[6].value > 0.05) brake = Math.max(brake, gp.buttons[6].value);
      if (gp.buttons[0] && gp.buttons[0].pressed) drs = true;
    }

    if (brake > 0.1) drsLatched = false;
    return { steer, throttle, brake, drs, look: { left: !!keys['z'], right: !!keys['x'], back: !!keys['v'] } };
  }

  return { setApp, poll };
})();

// =============================================================================
// 8. MENU PREVIEW RENDERERS (3D Car Showroom, 3D Helmet, Circuit Map, Radar)
// =============================================================================
const MenuPreview = (() => {
  let pvCanvas = null;
  let pvRenderer = null;
  let pvScene = null;
  let pvCam = null;
  let pvMesh = null;
  let activeCanvas = null;
  let activeCtx = null;

  function ensureRenderer(canvasEl, fov = 38) {
    if (!canvasEl) return false;
    activeCanvas = canvasEl;
    activeCtx = canvasEl.getContext('2d');
    if (!pvRenderer) {
      pvCanvas = document.createElement('canvas');
      pvCanvas.width = 400;
      pvCanvas.height = 200;
      pvRenderer = new THREE.WebGLRenderer({ canvas: pvCanvas, antialias: true, alpha: true });
      pvRenderer.outputEncoding = THREE.sRGBEncoding;
      pvScene = new THREE.Scene();
      pvScene.add(new THREE.AmbientLight(0xffffff, 0.85));
      const dl = new THREE.DirectionalLight(0xfff7ed, 1.3);
      dl.position.set(5, 8, 6);
      pvScene.add(dl);
      pvCam = new THREE.PerspectiveCamera(fov, canvasEl.width / canvasEl.height, 0.1, 100);
    }
    if (pvCanvas.width !== canvasEl.width || pvCanvas.height !== canvasEl.height) {
      pvCanvas.width = canvasEl.width;
      pvCanvas.height = canvasEl.height;
      pvRenderer.setSize(canvasEl.width, canvasEl.height, false);
    }
    pvCam.aspect = canvasEl.width / canvasEl.height;
    pvCam.fov = fov;
    pvCam.updateProjectionMatrix();
    return true;
  }

  function blitFrame() {
    if (!pvRenderer || !pvMesh || !activeCanvas || !activeCtx || !document.body.contains(activeCanvas)) return;
    pvRenderer.render(pvScene, pvCam);
    activeCtx.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
    activeCtx.drawImage(pvCanvas, 0, 0, activeCanvas.width, activeCanvas.height);
  }

  function showCar(canvasEl, teamCfg, driverCfg) {
    if (!ensureRenderer(canvasEl, 36)) return;
    if (pvMesh) pvScene.remove(pvMesh);
    pvMesh = CarModel.createShowroomCar(teamCfg, driverCfg);
    pvScene.add(pvMesh);
    pvCam.position.set(5.4, 2.0, 5.2);
    pvCam.lookAt(0, 0.45, 0);
    blitFrame();
  }

  function showHelmet(canvasEl, driverCfg, teamCfg) {
    if (!ensureRenderer(canvasEl, 34)) return;
    if (pvMesh) pvScene.remove(pvMesh);
    pvMesh = createPreviewHelmet(driverCfg, teamCfg);
    pvScene.add(pvMesh);
    pvCam.position.set(1.45, 0.35, 1.45);
    pvCam.lookAt(0, 0, 0);
    blitFrame();
  }

  function tick(dt) {
    if (!pvRenderer || !pvMesh || !activeCanvas || !document.body.contains(activeCanvas)) return;
    pvMesh.rotation.y += dt * 0.65;
    blitFrame();
  }

  function drawCircuitPreview(canvasEl, trackCfg) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    const w = canvasEl.width, h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, w, h);

    TrackEngine.loadTrack(trackCfg);
    const b = TrackEngine.bounds;
    const pad = 28;
    const scale = Math.min((w - pad * 2) / Math.max(1, b.maxX - b.minX), (h - pad * 2) / Math.max(1, b.maxY - b.minY));
    const ox = (w - (b.maxX - b.minX) * scale) * 0.5 - b.minX * scale;
    const oy = (h - (b.maxY - b.minY) * scale) * 0.5 - b.minY * scale;

    const sps = TrackEngine.samples;
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < sps.length; i += 2) {
      const px = sps[i].x * scale + ox, py = sps[i].y * scale + oy;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();

    // Highlight DRS zones in green
    ctx.strokeStyle = '#00d26a'; ctx.lineWidth = 4;
    for (const dz of trackCfg.drsZones) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < sps.length; i += 2) {
        if (sps[i].frac >= dz.startFrac && sps[i].frac <= dz.endFrac) {
          const px = sps[i].x * scale + ox, py = sps[i].y * scale + oy;
          if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    }

    // Start/Finish marker
    const s0 = sps[0];
    ctx.fillStyle = '#e10600';
    ctx.beginPath(); ctx.arc(s0.x * scale + ox, s0.y * scale + oy, 5.5, 0, Math.PI * 2); ctx.fill();

    // Numbered Corners
    if (trackCfg.corners) {
      for (const c of trackCfg.corners) {
        const sp = TrackEngine.sampleAtS(c.frac * TrackEngine.totalLength);
        const cx = sp.x * scale + ox, cy = sp.y * scale + oy;
        ctx.fillStyle = '#f5c518';
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(c.num), cx, cy + 0.5);
      }
    }
  }

  function drawSkillRadar(canvasEl, skills) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    const w = canvasEl.width, h = canvasEl.height;
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.36;
    const keys = [
      ['Pace', skills.pace], ['Quali', skills.qualifyingPace], ['Racecraft', skills.racecraft],
      ['Overtake', skills.overtaking], ['Defend', skills.defending], ['Start', skills.startReaction],
      ['Consist', skills.consistency], ['Tires', skills.tireManagement], ['Fuel', skills.fuelSaving],
      ['Wet', skills.wetWeather], ['Aggr', skills.aggression], ['Exp', skills.experience], ['Comp', skills.composure]
    ];
    const N = keys.length;

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (const ring of [0.33, 0.66, 1.0]) {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 - Math.PI * 0.5;
        const x = cx + Math.cos(a) * R * ring, y = cy + Math.sin(a) * R * ring;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
    }

    ctx.fillStyle = 'rgba(225, 6, 0, 0.34)';
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI * 0.5;
      const r = (clamp(keys[i][1], 40, 100) / 100) * R;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI * 0.5;
      const lx = cx + Math.cos(a) * (R + 18), ly = cy + Math.sin(a) * (R + 14);
      ctx.fillText(keys[i][0], lx, ly);
    }
  }

  return { showCar, showHelmet, tick, drawCircuitPreview, drawSkillRadar };
})();

// =============================================================================
// 9. MAIN APPLICATION CONTROLLER, GHOST CAR, PODIUM & RENDER LOOP
// =============================================================================
const App = (() => {
  const errorBanner = document.getElementById('errorBanner');
  function reportError(err) {
    console.error(err);
    if (errorBanner) { errorBanner.style.display = 'block'; errorBanner.textContent = 'Runtime error: ' + (err && err.message ? err.message : String(err)); }
  }

  const glCanvas = document.getElementById('glCanvas');
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  let isSoftwareGL = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg && /SwiftShader|llvmpipe|Software/i.test(String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || ''))) isSoftwareGL = true;
  } catch (e) {}

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8bb8dc);
  scene.fog = new THREE.FogExp2(0x9bc4e2, 0.00068);
  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 4000);

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.72);
  const sun = new THREE.DirectionalLight(0xfff7ed, 1.38);
  sun.position.set(140, 210, 90);
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 520;
  const d = 110;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d; sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  scene.add(hemi, sun, sun.target);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envSc = new THREE.Scene(); envSc.background = new THREE.Color(0x7aaee0);
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); sunBall.position.set(8, 12, 6);
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x223022 })); gnd.rotation.x = -Math.PI * 0.5; gnd.position.y = -4;
    envSc.add(sunBall, gnd);
    scene.environment = pmrem.fromScene(envSc, 0.04).texture;
    pmrem.dispose();
  } catch (e) {}

  glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });

  let cars = [], playerCar = null, sortedCars = [], ghostMesh = null;
  const carGroup = new THREE.Group();
  scene.add(carGroup);
  Effects.init(scene);
  DebugVis.init(scene);

  function validateSceneIntegrity() {
    scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.attributes.position) {
        const arr = obj.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i++) {
          if (!isFinite(arr[i])) { obj.visible = false; break; }
        }
      }
    });
  }

  function applyQuality() {
    const q = QUALITY_PRESETS[Race.state.quality] || QUALITY_PRESETS.MEDIUM;
    const dpr = isSoftwareGL ? 1 : Math.min(q.maxDpr, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = !isSoftwareGL && q.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = renderer.shadowMap.enabled;
    sun.shadow.mapSize.set(q.shadowRes, q.shadowRes);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    camera.far = q.far;
    camera.updateProjectionMatrix();
  }

  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; applyQuality(); });

  function spawnCars(gridDriverIds = null) {
    while (carGroup.children.length > 0) carGroup.remove(carGroup.children[0]);
    cars = []; playerCar = null; ghostMesh = null;
    const q = QUALITY_PRESETS[Race.state.quality] || QUALITY_PRESETS.MEDIUM;
    const selectedDriver = getDriverById(Race.state.selectedDriverId);
    const selectedTeam = getTeamById(Race.state.selectedTeamId);

    const driverOrder = gridDriverIds ? gridDriverIds.map(id => getDriverById(id)) : DRIVERS.slice();
    for (let g = 0; g < driverOrder.length; g++) {
      const drv = { ...driverOrder[g] };
      const isPlayer = drv.id === selectedDriver.id;
      const baseTeam = { ...getTeamById(isPlayer ? selectedTeam.id : drv.teamId) };

      const c = createCarState(g, baseTeam, drv, isPlayer, g, isPlayer ? Race.state.setup : DEFAULT_SETUP);
      if (isPlayer) {
        c.tire = createTireState(Race.state.playerCompound);
        c.usedCompounds = [Race.state.playerCompound];
        c.pitNextCompound = Race.state.playerCompound;
        if (Race.state.timeTrialBestPath) c.bestLapGhost = Race.state.timeTrialBestPath;
        playerCar = c;
      }
      c.fuel = Race.state.totalLaps * CONSTANTS.FUEL_PER_LAP + 1.2;
      c.model = CarModel.createCar(baseTeam, drv, isPlayer, !isSoftwareGL && q.shadows);
      carGroup.add(c.model.root);
      c.model.updateVisuals(c, 0);
      cars.push(c);
    }

    if (Race.state.sessionType === 'TIME_TRIAL') {
      ghostMesh = CarModel.createGhostCar();
      carGroup.add(ghostMesh);
    }
    if (playerCar && playerCar.model) Cameras.initMirrors(playerCar.model);
    sortedCars = [...cars];
  }

  function updateGhostCar() {
    if (!ghostMesh || !playerCar || !playerCar.bestLapGhost || playerCar.bestLapGhost.length < 2 || !playerCar.startedLap) {
      if (ghostMesh) ghostMesh.visible = false;
      return;
    }
    const elapsed = Race.state.simTime - playerCar.lapStartTime;
    const path = playerCar.bestLapGhost;
    let idx = 0;
    while (idx < path.length - 2 && path[idx + 1].t < elapsed) idx++;
    const a = path[idx], b = path[Math.min(path.length - 1, idx + 1)];
    const f = b.t > a.t ? clamp((elapsed - a.t) / (b.t - a.t), 0, 1) : 0;
    ghostMesh.visible = true;
    ghostMesh.position.set(a.x + (b.x - a.x) * f, a.zHeight + (b.zHeight - a.zHeight) * f, a.y + (b.y - a.y) * f);
    ghostMesh.rotation.y = -(a.heading + wrapAngle(b.heading - a.heading) * f);
  }

  function selectCamera(m) { Cameras.setMode(m, playerCar); }
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

  function resolveInitialWeather(trackCfg) {
    const wc = Race.state.weatherChoice;
    const key = wc === 'AUTO' ? (trackCfg.weatherProfile?.defaultWeather || 'DRY') : wc;
    const preset = WEATHER_PRESETS[key] || WEATHER_PRESETS.DRY;
    Race.state.wetness = preset.targetWetness;
    Race.state.targetWetness = preset.targetWetness;
    if (Race.state.wetness > 0.55 && (Race.state.playerCompound !== 'WET' && Race.state.playerCompound !== 'INTER')) {
      Race.state.playerCompound = 'WET';
    } else if (Race.state.wetness > 0.25 && (Race.state.playerCompound !== 'INTER' && Race.state.playerCompound !== 'WET')) {
      Race.state.playerCompound = 'INTER';
    }
  }

  async function startSession(sessionType, gridDriverIds = null) {
    const loadEl = document.getElementById('loadingOverlay');
    const loadStage = document.getElementById('loadingStage');
    const loadBar = document.getElementById('loadingBarFill');
    const loadSub = document.getElementById('loadingSub');

    const trackCfg = getTrackById(Race.state.selectedTrackId);
    const teamCfg = getTeamById(Race.state.selectedTeamId);
    const drvCfg = getDriverById(Race.state.selectedDriverId);

    ReplaySys.reset();
    document.getElementById('replayBanner').style.display = 'none';
    const podBtn = document.getElementById('podiumReturnBtn');
    if (podBtn) podBtn.style.display = 'none';
    document.getElementById('modalBackdrop').style.display = 'none';
    loadEl.style.display = 'flex';
    loadSub.textContent = `${trackCfg.name} (${trackCfg.country}) · ${teamCfg.name} · #${drvCfg.number} ${drvCfg.name}`;

    loadStage.textContent = 'Building circuit spline, elevation & banking...';
    loadBar.style.width = '25%';
    await nextFrame();

    AudioSys.init();
    applyQuality();
    TrackEngine.loadTrack(trackCfg);
    Cameras.rebuildTvTowers();
    resolveInitialWeather(trackCfg);

    loadStage.textContent = 'Generating height-field, barriers & weather textures...';
    loadBar.style.width = '58%';
    await nextFrame();

    sun.color.setHex(trackCfg.theme.sunColor || 0xfff7ed);
    sun.intensity = trackCfg.theme.isNight ? 0.55 : 1.38;
    TrackEngine.build3DWorld(scene, Race.state.quality);
    TrackEngine.setWetnessVisuals(Race.state.wetness);
    DebugVis.rebuildTrackColliders();

    loadStage.textContent = 'Assembling cars, setup physics & side mirrors...';
    loadBar.style.width = '86%';
    await nextFrame();

    Race.state.sessionType = sessionType;
    Race.state.simTime = 0;
    Race.state.safetyCarActive = false; Race.state.vscActive = false; Race.state.redFlagActive = false;
    Race.state.yellowFlagTimer = 0;
    Race.state.bestSectors = [Infinity, Infinity, Infinity];
    Race.state.fastestLapOwner = null; Race.state.fastestLapTime = Infinity;

    if (sessionType.startsWith('Q') || sessionType === 'TIME_TRIAL') {
      spawnCars([drvCfg.id]);
      const qStart = TrackEngine.sampleAtS(TrackEngine.totalLength - 85);
      playerCar.x = qStart.x; playerCar.y = qStart.y; playerCar.heading = qStart.heading;
      playerCar.zHeight = TrackEngine.getHeightAt(playerCar.x, playerCar.y, qStart.idx);
      playerCar.vx = 68; playerCar.speed = 68; playerCar.gear = 6; playerCar.rpm = 11500;
      playerCar.prevFrac = qStart.frac; playerCar.startedLap = false;
      playerCar.raceDistance = -(TrackEngine.totalLength - qStart.s);
      stepCarPhysics(playerCar, { steer: 0, throttle: 0.7, brake: 0, drs: false }, CONSTANTS.DT, Race.getAids(), Race.state, null);
      playerCar.model.updateVisuals(playerCar, 0);
      Race.state.mode = 'RACING';
      Race.onRadio(sessionType === 'TIME_TRIAL' ? 'TIME TRIAL — BEAT YOUR GHOST!' : (sessionType + ' HOTLAP — PUSH NOW!'), '#38bdf8');
    } else {
      spawnCars(gridDriverIds || DRIVERS.map(d => d.id));
      Race.state.mode = 'LIGHTS';
      Race.state.lightsTimer = 0; Race.state.lightsRedCount = 0; Race.state.goTimer = 0;
      TrackEngine.setStartLights(0);
      Race.onRadio('GRID SET — HOLD BRAKE FOR 5 RED LIGHTS', '#f5c518');
    }

    selectCamera(Cameras.getMode());
    if (playerCar && playerCar.model) playerCar.model.updateWheelLCD(playerCar, Race.state, true);
    validateSceneIntegrity();

    loadBar.style.width = '100%';
    await nextFrame();
    loadEl.style.display = 'none';
  }

  function showMenu() {
    const podBtn = document.getElementById('podiumReturnBtn');
    if (podBtn) podBtn.style.display = 'none';
    const card = document.getElementById('modalCard');
    const st = Race.state;
    const selTrack = getTrackById(st.selectedTrackId);
    const selTeam = getTeamById(st.selectedTeamId);
    const selDriver = getDriverById(st.selectedDriverId);
    const skillMods = getPlayerSkillModifiers(selDriver);

    const tabsHtml = '<div class="menu-tabs">' +
      [['RACE', 'Race Setup'], ['CIRCUITS', 'Circuits (10)'], ['SHOWROOM', 'Teams & Showroom'], ['DRIVERS', 'Drivers (20)'], ['CHAMP', 'Championship']].map(
        ([k, lbl]) => '<button class="tab-btn ' + (st.menuTab === k ? 'active' : '') + '" data-tab="' + k + '">' + lbl + '</button>'
      ).join('') + '</div>';

    let bodyHtml = '';
    if (st.menuTab === 'RACE') {
      bodyHtml =
        '<div class="setup-grid">' +
          '<div class="setup-group"><div class="setup-label">Game Mode</div><div class="btn-row">' +
            [['QUICK_RACE', 'Quick Race'], ['WEEKEND', 'Weekend (Q1-Q3)'], ['TIME_TRIAL', 'Time Trial'], ['CHAMPIONSHIP', 'Championship']].map(
              ([gm, l]) => '<button class="opt-btn ' + (st.gameMode === gm ? 'selected' : '') + '" data-gmode="' + gm + '">' + l + '</button>'
            ).join('') +
          '</div><div style="margin-top:6px;font-size:11px;color:#94a3b8;">Selected: <b style="color:#fff;">' + selTrack.name + '</b> · <b style="color:#facc15;">#' + selDriver.number + ' ' + selDriver.name + '</b> (' + selTeam.name + ')</div></div>' +

          '<div class="setup-group"><div class="setup-label">Weather & Grid Penalty</div><div class="btn-row">' +
            [['AUTO', 'Auto'], ['DRY', 'Dry'], ['LIGHT_RAIN', 'Light Rain'], ['HEAVY_RAIN', 'Heavy Rain']].map(
              ([w, l]) => '<button class="opt-btn ' + (st.weatherChoice === w ? 'selected' : '') + '" data-weather="' + w + '">' + l + '</button>'
            ).join('') +
          '</div><div class="btn-row" style="margin-top:6px;">' +
            [0, 5, 10].map(gp => '<button class="opt-btn ' + (st.gridPenaltyPlaces === gp ? 'selected' : '') + '" data-gpen="' + gp + '">' + (gp === 0 ? 'No Grid Pen' : '+' + gp + ' Grid Pen') + '</button>').join('') +
          '</div></div>' +

          '<div class="setup-group"><div class="setup-label">Starting Tire Compound</div><div class="btn-row">' +
            ['SOFT', 'MEDIUM', 'HARD', 'INTER', 'WET'].map(c => '<button class="opt-btn ' + (st.playerCompound === c ? 'selected' : '') + '" data-comp="' + c + '">' + c + '</button>').join('') +
          '</div></div>' +

          '<div class="setup-group"><div class="setup-label">Race Distance & Difficulty</div><div class="btn-row">' +
            [3, 5, 10].map(l => '<button class="opt-btn ' + (st.totalLaps === l ? 'selected' : '') + '" data-laps="' + l + '">' + l + ' LAPS</button>').join('') +
          '</div><div class="btn-row" style="margin-top:6px;">' +
            Object.keys(DIFFICULTY_PRESETS).map(d => '<button class="opt-btn ' + (st.difficulty === d ? 'selected' : '') + '" data-diff="' + d + '">' + d + '</button>').join('') +
          '</div></div>' +

          '<div class="setup-group" style="grid-column:1/-1;"><div class="setup-label">Gearbox & Graphics Quality</div><div class="btn-row">' +
            '<button class="opt-btn ' + (!st.manualShift ? 'selected' : '') + '" data-gear="auto">AUTO SHIFT</button>' +
            '<button class="opt-btn ' + (st.manualShift ? 'selected' : '') + '" data-gear="manual">MANUAL (Q/E)</button>' +
            ['LOW', 'MEDIUM', 'HIGH'].map(q => '<button class="opt-btn ' + (st.quality === q ? 'selected' : '') + '" data-qual="' + q + '">' + q + '</button>').join('') +
          '</div></div>' +
        '</div>';
    } else if (st.menuTab === 'CIRCUITS') {
      bodyHtml =
        '<div class="setup-grid">' +
          '<div class="setup-group"><div class="setup-label">Select Circuit (10 Circuits)</div><div class="btn-row" style="max-height:240px;overflow-y:auto;">' +
            TRACKS.map(t => '<button class="opt-btn ' + (st.selectedTrackId === t.id ? 'selected' : '') + '" data-track="' + t.id + '" style="flex:1 1 46%;text-align:left;">' +
              '<div>' + t.name + '</div><div style="font-size:10px;opacity:0.8;">' + t.country + ' · ' + (t.lengthMeters / 1000).toFixed(2) + ' km · ' + t.mood.toUpperCase() + '</div></button>').join('') +
          '</div></div>' +
          '<div class="setup-group"><div class="setup-label">2D Track Map & Lap Record</div>' +
            '<div class="preview-canvas-wrap"><canvas id="circuitPreviewCanvas" width="380" height="205"></canvas></div>' +
            '<div style="margin-top:6px;font-size:11px;color:#cbd5e1;">' + selTrack.description + '</div>' +
            '<div style="margin-top:4px;font-size:11px;color:#f5c518;">Lap Record: <b>' + selTrack.lapRecord.time + '</b> (' + selTrack.lapRecord.driver + ') · Width: ' + (selTrack.roadHalfWidth * 2).toFixed(1) + ' m</div>' +
          '</div>' +
        '</div>';
    } else if (st.menuTab === 'SHOWROOM') {
      const s = selTeam.stats;
      const statEntries = [
        ['Engine Power', s.enginePower], ['Top Speed', s.topSpeed], ['Aero Downforce', s.aeroDownforce],
        ['Drag Efficiency', s.dragEfficiency], ['Mech Grip', s.mechanicalGrip], ['Brake Power', s.brakePower],
        ['Tire Wear', s.tireWearFactor], ['Reliability', s.reliability], ['Cooling Eff', s.coolingEfficiency], ['DRS Effect', s.drsEffectiveness]
      ];
      const sliders = [
        ['frontWing', 'Front Wing', 0, 100, ''], ['rearWing', 'Rear Wing', 0, 100, ''],
        ['brakeBalance', 'Brake Bias %', 52, 68, '%'], ['diff', 'Differential %', 30, 100, '%'],
        ['tirePressure', 'Tire Pressure', 0, 100, ''], ['gearRatio', 'Gear Ratio', 0, 100, '']
      ];
      bodyHtml =
        '<div class="setup-grid">' +
          '<div class="setup-group"><div class="setup-label">10 Constructors</div><div class="btn-row" style="max-height:110px;overflow-y:auto;">' +
            TEAMS.map(tm => '<button class="opt-btn ' + (st.selectedTeamId === tm.id ? 'selected' : '') + '" data-team="' + tm.id + '" style="flex:1 1 46%;text-align:left;display:flex;align-items:center;gap:6px;">' +
              '<span style="width:10px;height:14px;border-radius:2px;background:' + tm.color + ';border:1px solid ' + tm.accent + ';"></span>' + tm.name + '</button>').join('') +
          '</div><div class="preview-canvas-wrap" style="margin-top:8px;"><canvas id="showroomCanvas" width="400" height="190"></canvas></div></div>' +
          '<div class="setup-group"><div class="setup-label">' + selTeam.name + ' Specs (' + selTeam.powerUnit + ')</div>' +
            statEntries.map(([lbl, v]) => '<div class="stat-row"><span>' + lbl + '</span><div class="stat-track"><div class="stat-fill" style="width:' + v + '%;"></div></div><b>' + v + '</b></div>').join('') +
          '</div>' +
          '<div class="setup-group" style="grid-column:1/-1;"><div class="setup-label">Car Setup (Affects Real Aero, Drag, Brakes & Gear Speed)</div><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">' +
            sliders.map(([key, lbl, min, max, suf]) =>
              '<div class="slider-row"><span>' + lbl + '</span><input type="range" min="' + min + '" max="' + max + '" value="' + st.setup[key] + '" data-setup="' + key + '" /><b id="sv_' + key + '">' + st.setup[key] + suf + '</b></div>'
            ).join('') +
          '</div></div>' +
        '</div>';
    } else if (st.menuTab === 'DRIVERS') {
      bodyHtml =
        '<div class="setup-grid">' +
          '<div class="setup-group"><div class="setup-label">20 Drivers Roster</div><div class="btn-row" style="max-height:230px;overflow-y:auto;">' +
            DRIVERS.map(dv => {
              const dt = getTeamById(dv.teamId);
              return '<button class="opt-btn ' + (st.selectedDriverId === dv.id ? 'selected' : '') + '" data-driver="' + dv.id + '" style="flex:1 1 46%;text-align:left;display:flex;align-items:center;gap:6px;">' +
                '<img src="' + getFlagDataUrl(dv) + '" width="20" height="13" style="border-radius:2px;" />' +
                '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">#' + dv.number + ' ' + dv.name + '</span>' +
                '<span style="margin-left:auto;width:8px;height:8px;border-radius:50%;background:' + dt.color + ';"></span></button>';
            }).join('') +
          '</div><div style="margin-top:8px;font-size:11.5px;color:#e2e8f0;"><img src="' + getFlagDataUrl(selDriver) + '" width="22" height="14" style="vertical-align:middle;margin-right:6px;"/><b>#' + selDriver.number + ' ' + selDriver.name + '</b> (' + selDriver.nationality + ', Age ' + selDriver.age + ')<br><span style="color:#38bdf8;">Driver Modifiers: ' + skillMods.summaryText + '</span></div></div>' +
          '<div class="setup-group"><div class="setup-label">3D Helmet & 13-Skill Radar</div>' +
            '<div style="display:grid;grid-template-columns:160px 1fr;gap:8px;">' +
              '<div class="preview-canvas-wrap"><canvas id="helmetPreviewCanvas" width="160" height="195"></canvas></div>' +
              '<div class="preview-canvas-wrap"><canvas id="radarCanvas" width="230" height="195"></canvas></div>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else {
      const ch = st.championship;
      const nextTrack = getTrackById(ch.calendar[Math.min(ch.calendar.length - 1, ch.round)]);
      const dStand = DRIVERS.slice().sort((a, b) => (ch.driverPoints[b.id] || 0) - (ch.driverPoints[a.id] || 0)).slice(0, 10);
      const tStand = TEAMS.slice().sort((a, b) => (ch.teamPoints[b.id] || 0) - (ch.teamPoints[a.id] || 0));
      bodyHtml =
        '<div class="setup-grid">' +
          '<div class="setup-group"><div class="setup-label">Championship Round ' + (ch.round + 1) + ' / ' + ch.calendar.length + ' (' + nextTrack.name + ')</div>' +
            '<table class="results-tbl"><tr><th>POS</th><th>DRIVER</th><th>TEAM</th><th>PTS</th></tr>' +
            dStand.map((d, i) => '<tr><td>' + (i + 1) + '</td><td>#' + d.number + ' ' + d.name + '</td><td>' + getTeamById(d.teamId).shortName + '</td><td><b>' + (ch.driverPoints[d.id] || 0) + '</b></td></tr>').join('') +
            '</table><div class="action-row"><button class="secondary-btn" id="btnResetChamp">Reset Season</button></div></div>' +
          '<div class="setup-group"><div class="setup-label">Constructors Standings</div>' +
            '<table class="results-tbl"><tr><th>POS</th><th>TEAM</th><th>PTS</th></tr>' +
            tStand.map((t, i) => '<tr><td>' + (i + 1) + '</td><td><span style="display:inline-block;width:9px;height:9px;background:' + t.color + ';margin-right:5px;"></span>' + t.name + '</td><td><b>' + (ch.teamPoints[t.id] || 0) + '</b></td></tr>').join('') +
            '</table></div>' +
        '</div>';
    }

    const startLabel = st.gameMode === 'WEEKEND' ? 'Start Qualifying Q1' : (st.gameMode === 'TIME_TRIAL' ? 'Start Time Trial (Ghost)' : (st.gameMode === 'CHAMPIONSHIP' ? ('Start Round ' + (st.championship.round + 1) + ' GP') : 'Start Grand Prix (20 Cars)'));

    card.innerHTML =
      '<h1>APEX GP 3D — FORMULA 1 CHAMPIONSHIP</h1>' +
      '<div class="subtitle">10 Constructors · 20 Drivers · 10 Circuits · Dynamic Weather · Q1–Q3 Qualifying · Time Trial Ghost · 20s Replay</div>' +
      tabsHtml + bodyHtml +
      '<div class="action-row"><button class="primary-btn" id="btnStartMain">' + startLabel + '</button></div>' +
      '<div class="controls-note"><b>Controls:</b> W/S or ↑/↓ Throttle/Brake · A/D or ←/→ Steer · Shift DRS · 1–5 Cams (1=Cockpit) · Z/X/V Look · B Box · Y 20s Replay · Space Pit Limiter · R Recover · F3 Debug · P Menu.</div>';

    card.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { st.menuTab = b.dataset.tab; showMenu(); });
    card.querySelectorAll('[data-gmode]').forEach(b => b.onclick = () => { st.gameMode = b.dataset.gmode; showMenu(); });
    card.querySelectorAll('[data-weather]').forEach(b => b.onclick = () => { st.weatherChoice = b.dataset.weather; showMenu(); });
    card.querySelectorAll('[data-gpen]').forEach(b => b.onclick = () => { st.gridPenaltyPlaces = Number(b.dataset.gpen); showMenu(); });
    card.querySelectorAll('[data-comp]').forEach(b => b.onclick = () => { st.playerCompound = b.dataset.comp; showMenu(); });
    card.querySelectorAll('[data-laps]').forEach(b => b.onclick = () => { st.totalLaps = Number(b.dataset.laps); showMenu(); });
    card.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { st.difficulty = b.dataset.diff; showMenu(); });
    card.querySelectorAll('[data-gear]').forEach(b => b.onclick = () => { st.manualShift = b.dataset.gear === 'manual'; showMenu(); });
    card.querySelectorAll('[data-qual]').forEach(b => b.onclick = () => { st.quality = b.dataset.qual; showMenu(); });

    card.querySelectorAll('[data-track]').forEach(b => b.onclick = () => {
      st.selectedTrackId = b.dataset.track;
      TrackEngine.loadTrack(getTrackById(st.selectedTrackId));
      TrackEngine.build3DWorld(scene, st.quality);
      Cameras.rebuildTvTowers(); DebugVis.rebuildTrackColliders(); spawnCars();
      showMenu();
    });
    card.querySelectorAll('[data-team]').forEach(b => b.onclick = () => {
      st.selectedTeamId = b.dataset.team;
      const td = DRIVERS.find(d => d.teamId === st.selectedTeamId);
      if (td) st.selectedDriverId = td.id;
      showMenu();
    });
    card.querySelectorAll('[data-driver]').forEach(b => b.onclick = () => {
      st.selectedDriverId = b.dataset.driver;
      st.selectedTeamId = getDriverById(st.selectedDriverId).teamId;
      showMenu();
    });
    card.querySelectorAll('[data-setup]').forEach(inp => inp.oninput = () => {
      const k = inp.dataset.setup;
      st.setup[k] = Number(inp.value);
      const lbl = document.getElementById('sv_' + k);
      if (lbl) lbl.textContent = inp.value + (k === 'brakeBalance' || k === 'diff' ? '%' : '');
    });

    const resetBtn = document.getElementById('btnResetChamp');
    if (resetBtn) resetBtn.onclick = () => { st.championship = createNewChampionship(); showMenu(); };

    if (st.menuTab === 'CIRCUITS') MenuPreview.drawCircuitPreview(document.getElementById('circuitPreviewCanvas'), selTrack);
    if (st.menuTab === 'SHOWROOM') MenuPreview.showCar(document.getElementById('showroomCanvas'), selTeam, selDriver);
    if (st.menuTab === 'DRIVERS') {
      MenuPreview.showHelmet(document.getElementById('helmetPreviewCanvas'), selDriver, selTeam);
      MenuPreview.drawSkillRadar(document.getElementById('radarCanvas'), selDriver.skills);
    }

    document.getElementById('btnStartMain').onclick = () => {
      if (st.gameMode === 'WEEKEND') { st.qualiResults = {}; startSession('Q1'); }
      else if (st.gameMode === 'TIME_TRIAL') startSession('TIME_TRIAL');
      else if (st.gameMode === 'CHAMPIONSHIP') {
        const ch = st.championship;
        st.selectedTrackId = ch.calendar[Math.min(ch.calendar.length - 1, ch.round)];
        startSession('RACE');
      } else startSession('RACE');
    };

    document.getElementById('modalBackdrop').style.display = 'flex';
    Cameras.refreshCamBarVisibility(true);
  }

  function showQualiStageResult(stage) {
    Race.state.mode = 'PAUSED';
    const playerTime = playerCar.bestLapTime || 88.5;
    const pool = stage === 'Q1' ? DRIVERS.map(d => d.id) : (stage === 'Q2' ? Race.state.qualiPool.slice(0, 15) : Race.state.qualiPool.slice(0, 10));

    let baseQualiSec = 84.0;
    const lrStr = TrackEngine.activeTrack.lapRecord && TrackEngine.activeTrack.lapRecord.time;
    if (lrStr && lrStr.includes(':')) {
      const [mm, ss] = lrStr.split(':');
      const parsed = Number(mm) * 60 + Number(ss);
      if (isFinite(parsed) && parsed > 40) baseQualiSec = parsed + 0.4;
    }
    const entries = pool.map(id => {
      const drv = getDriverById(id), tm = getTeamById(drv.teamId);
      const qScore = (tm.stats.enginePower * 0.35 + tm.stats.aeroDownforce * 0.35 + drv.skills.qualifyingPace * 0.30) / 100;
      const t = id === playerCar.driverCfg.id ? playerTime : (baseQualiSec + (1.0 - qScore) * 28 + (Math.random() - 0.5) * 0.65);
      return { id, time: t };
    }).sort((a, b) => a.time - b.time);

    const newPool = stage === 'Q1'
      ? entries.map(e => e.id)
      : entries.map(e => e.id).concat(Race.state.qualiPool.slice(pool.length));
    Race.state.qualiPool = newPool;

    const cut = stage === 'Q1' ? 15 : (stage === 'Q2' ? 10 : 10);
    const pRank = entries.findIndex(e => e.id === playerCar.driverCfg.id) + 1;
    const eliminated = stage !== 'Q3' && pRank > cut;

    // Apply grid penalty to final grid when heading to Race
    const buildFinalGrid = () => {
      const grid = Race.state.qualiPool.slice();
      if (Race.state.gridPenaltyPlaces > 0) {
        const idx = grid.indexOf(playerCar.driverCfg.id);
        if (idx >= 0) {
          grid.splice(idx, 1);
          grid.splice(Math.min(grid.length, idx + Race.state.gridPenaltyPlaces), 0, playerCar.driverCfg.id);
        }
      }
      return grid;
    };

    const card = document.getElementById('modalCard');
    card.innerHTML =
      '<h1>' + stage + ' COMPLETE — P' + pRank + (eliminated ? ' (ELIMINATED)' : '') + '</h1>' +
      '<div class="subtitle">Lap Time: <b>' + formatTime(playerTime) + '</b>' + (Race.state.gridPenaltyPlaces > 0 ? ' · Pending +' + Race.state.gridPenaltyPlaces + ' Grid Penalty' : '') + '</div>' +
      '<table class="results-tbl"><tr><th>POS</th><th>DRIVER</th><th>TIME</th><th>STATUS</th></tr>' +
      entries.slice(0, 12).map((e, i) => {
        const d = getDriverById(e.id);
        return '<tr style="' + (e.id === playerCar.driverCfg.id ? 'background:rgba(225,6,0,0.28);font-weight:700;' : '') + '"><td>' + (i + 1) + '</td><td>' + d.name + '</td><td>' + formatTime(e.time) + '</td><td>' + (stage !== 'Q3' && i >= cut ? 'OUT' : 'ADV') + '</td></tr>';
      }).join('') +
      '</table><div class="action-row">' +
      (stage === 'Q1' && !eliminated ? '<button class="primary-btn" id="btnNextQ">Proceed to Q2 (Top 15)</button>' :
       stage === 'Q2' && !eliminated ? '<button class="primary-btn" id="btnNextQ">Proceed to Q3 (Top 10 Shootout)</button>' :
       '<button class="primary-btn" id="btnGridRace">Start Race from Grid</button>') +
      '<button class="secondary-btn" id="btnBackMenu">Main Menu</button></div>';

    const nq = document.getElementById('btnNextQ');
    if (nq) nq.onclick = () => startSession(stage === 'Q1' ? 'Q2' : 'Q3');
    const gr = document.getElementById('btnGridRace');
    if (gr) gr.onclick = () => startSession('RACE', buildFinalGrid());
    document.getElementById('btnBackMenu').onclick = () => { Race.state.mode = 'MENU'; showMenu(); };
    document.getElementById('modalBackdrop').style.display = 'flex';
    Cameras.refreshCamBarVisibility(true);
  }

  function showRaceResults() {
    Race.state.mode = 'PODIUM'; // Switch scene camera to 3D Podium Ceremony!
    const top3 = sortedCars.slice(0, 3);
    // Position Top 3 cars cleanly on start-finish podium formation
    const s0 = TrackEngine.sampleAtS(12);
    for (let i = 0; i < top3.length; i++) {
      const c = top3[i], lat = i === 0 ? 0 : (i === 1 ? -3.0 : 3.0), fwd = i === 0 ? 5 : 0;
      c.x = s0.x + s0.tx * fwd + s0.nx * lat;
      c.y = s0.y + s0.ty * fwd + s0.ny * lat;
      c.heading = s0.heading;
      c.zHeight = TrackEngine.getHeightAt(c.x, c.y, s0.idx);
      c.model.setCockpitView(false);
      c.model.updateVisuals(c, 0);
    }

    // Fastest Lap & Driver of the Day
    let flCar = sortedCars[0], dotdCar = sortedCars[0], bestDotd = -999;
    for (const c of sortedCars) {
      if (c.bestLapTime && (!flCar.bestLapTime || c.bestLapTime < flCar.bestLapTime)) flCar = c;
      const dotdScore = c.positionsGained * 2 + (21 - c.position) * 0.5;
      if (dotdScore > bestDotd) { bestDotd = dotdScore; dotdCar = c; }
    }

    // Award Championship points if in CHAMPIONSHIP mode
    let champNote = '';
    if (Race.state.gameMode === 'CHAMPIONSHIP') {
      const ch = Race.state.championship;
      for (let i = 0; i < Math.min(10, sortedCars.length); i++) {
        const c = sortedCars[i];
        const pts = POINTS_SYSTEM[i] + (c === flCar ? 1 : 0);
        ch.driverPoints[c.driverCfg.id] = (ch.driverPoints[c.driverCfg.id] || 0) + pts;
        ch.teamPoints[c.teamCfg.id] = (ch.teamPoints[c.teamCfg.id] || 0) + pts;
      }
      ch.round = (ch.round + 1) % ch.calendar.length;
      saveChampionship(ch);
      champNote = ' · Championship Standings Saved (Round ' + ch.round + '/10)';
    }

    const card = document.getElementById('modalCard');
    card.innerHTML =
      '<h1>CHECKERED FLAG — ' + TrackEngine.activeTrack.name.toUpperCase() + '</h1>' +
      '<div class="subtitle">You finished <b>P' + playerCar.position + '</b> · Best Lap: ' + formatTime(playerCar.bestLapTime) + champNote + '</div>' +
      '<div class="podium-row">' +
        top3.map((c, i) => '<div class="podium-card" style="border-top:3px solid ' + c.teamCfg.color + ';">' +
          '<div style="font-size:18px;font-weight:900;color:#f5c518;">P' + (i + 1) + '</div>' +
          '<div style="font-weight:800;">' + c.driverCfg.name + '</div>' +
          '<div style="font-size:11px;color:#94a3b8;">' + c.teamCfg.name + '</div></div>').join('') +
      '</div>' +
      '<div style="display:flex;gap:12px;margin:6px 0;font-size:11.5px;justify-content:center;">' +
        '<span style="color:#b84cff;"><b>FASTEST LAP:</b> ' + flCar.driverCfg.name + ' (' + formatTime(flCar.bestLapTime) + ')</span>' +
        '<span style="color:#38bdf8;"><b>DRIVER OF THE DAY:</b> ' + dotdCar.driverCfg.name + ' (+' + Math.max(0, dotdCar.positionsGained) + ' pos)</span>' +
      '</div>' +
      '<table class="results-tbl"><tr><th>POS</th><th>DRIVER</th><th>TEAM</th><th>BEST LAP</th><th>PIT</th><th>PEN</th></tr>' +
        sortedCars.map((c, i) => '<tr style="' + (c.isPlayer ? 'background:rgba(225,6,0,0.28);font-weight:700;' : '') + '">' +
          '<td>' + (i + 1) + '</td><td>' + c.driverCfg.code + ' · ' + c.driverCfg.name + '</td><td>' + c.teamCfg.name + '</td>' +
          '<td>' + formatTime(c.bestLapTime) + '</td><td>' + c.pitCount + '</td><td>' + (c.penaltySeconds ? '+' + c.penaltySeconds + 's' : '-') + '</td></tr>').join('') +
      '</table>' +
      '<div class="action-row"><button class="primary-btn" id="btnRaceAgain">' + (Race.state.gameMode === 'CHAMPIONSHIP' ? 'Next Championship Round' : 'Race Again') + '</button><button class="secondary-btn" id="btnViewPodium">View 3D Podium</button><button class="secondary-btn" id="btnMainM">Main Menu</button></div>';

    document.getElementById('btnRaceAgain').onclick = () => {
      if (Race.state.gameMode === 'CHAMPIONSHIP') {
        const ch = Race.state.championship;
        Race.state.selectedTrackId = ch.calendar[ch.round];
      }
      startSession('RACE');
    };
    const podBtn = document.getElementById('podiumReturnBtn');
    document.getElementById('btnViewPodium').onclick = () => {
      document.getElementById('modalBackdrop').style.display = 'none';
      if (podBtn) podBtn.style.display = 'block';
    };
    if (podBtn) {
      podBtn.style.display = 'none';
      podBtn.onclick = () => {
        podBtn.style.display = 'none';
        document.getElementById('modalBackdrop').style.display = 'flex';
      };
    }
    document.getElementById('btnMainM').onclick = () => { Race.state.mode = 'MENU'; showMenu(); };
    document.getElementById('modalBackdrop').style.display = 'flex';
    Cameras.refreshCamBarVisibility(true);
  }

  function togglePause() {
    const st = Race.state;
    if (st.mode === 'RACING' || st.mode === 'LIGHTS') {
      st.prevMode = st.mode; st.mode = 'PAUSED';
      const card = document.getElementById('modalCard');
      card.innerHTML = '<h1>RACE PAUSED</h1><div class="action-row">' +
        '<button class="primary-btn" id="btnRes">Resume Race</button>' +
        '<button class="secondary-btn" id="btnRest">Restart Session</button>' +
        '<button class="secondary-btn" id="btnExit">Main Menu</button></div>';
      document.getElementById('btnRes').onclick = () => { st.mode = st.prevMode; document.getElementById('modalBackdrop').style.display = 'none'; Cameras.refreshCamBarVisibility(false); };
      document.getElementById('btnRest').onclick = () => restartSession();
      document.getElementById('btnExit').onclick = () => { st.mode = 'MENU'; showMenu(); };
      document.getElementById('modalBackdrop').style.display = 'flex';
      Cameras.refreshCamBarVisibility(true);
    } else if (st.mode === 'PAUSED') {
      st.mode = st.prevMode;
      document.getElementById('modalBackdrop').style.display = 'none';
      Cameras.refreshCamBarVisibility(false);
    }
  }

  function restartSession() { if (Race.state.mode !== 'MENU') startSession(Race.state.sessionType); }

  function handleRKey(forceRestart) {
    if (forceRestart || !playerCar || Race.state.mode !== 'RACING') { restartSession(); return; }
    const isStuckOrOff = playerCar.stuckTimer > CONSTANTS.STUCK_RECOVERY_SEC ||
      Math.abs(playerCar.lateral) > CONSTANTS.MAX_OFFTRACK_DIST ||
      playerCar.surface === 'GRASS' || playerCar.surface === 'GRAVEL' || playerCar.speed < 3.0;
    if (isStuckOrOff) recoverCarToTrack(playerCar, true, Race.onRadio);
    else restartSession();
  }

  function shiftGear(dir) {
    if (!playerCar || !Race.state.manualShift) return;
    const next = clamp(playerCar.gear + dir, 1, 8);
    if (next !== playerCar.gear) { playerCar.gear = next; AudioSys.playShift(); }
  }

  function togglePitLimiter() {
    if (!playerCar) return;
    playerCar.pitLimiter = !playerCar.pitLimiter;
    Race.onRadio(playerCar.pitLimiter ? 'PIT SPEED LIMITER ON (80 KM/H)' : 'PIT LIMITER OFF', '#38bdf8');
  }

  function togglePitBox() {
    if (!playerCar) return;
    playerCar.pitBoxRequested = !playerCar.pitBoxRequested;
    if (playerCar.pitBoxRequested) {
      if (!playerCar.pitNextCompound || playerCar.pitNextCompound === playerCar.tire.compound) {
        const w = Race.state.wetness;
        playerCar.pitNextCompound = w > 0.65 ? 'WET' : (w > 0.28 ? 'INTER' : (playerCar.tire.compound === 'SOFT' ? 'MEDIUM' : 'HARD'));
      }
      Race.onRadio('BOX THIS LAP FOR ' + playerCar.pitNextCompound + ' TIRES', '#f5c518');
    } else Race.onRadio('STAY OUT — PIT CANCELLED', '#94a3b8');
  }

  function toggleReplay() {
    if (!playerCar || Race.state.mode !== 'RACING') return;
    ReplaySys.toggle(playerCar);
  }

  for (let i = 0; i < 5; i++) document.getElementById('btnCam' + (i + 1)).onclick = () => selectCamera(i);
  document.getElementById('btnPit').onclick = togglePitBox;
  document.getElementById('btnLim').onclick = togglePitLimiter;
  document.getElementById('btnReplay').onclick = toggleReplay;
  document.getElementById('btnPause').onclick = togglePause;
  document.getElementById('btnMute').onclick = () => {
    const m = AudioSys.toggleMute();
    document.getElementById('btnMute').textContent = m ? 'Sound: OFF' : 'Sound: ON';
  };
  document.getElementById('btnTouch').onclick = () => {
    const tc = document.getElementById('touchControls');
    const vis = tc.style.display === 'block';
    tc.style.display = vis ? 'none' : 'block';
    document.getElementById('btnTouch').classList.toggle('active', !vis);
  };
  document.querySelectorAll('[data-pitcomp]').forEach(btn => btn.onclick = () => {
    if (!playerCar) return;
    playerCar.pitNextCompound = btn.dataset.pitcomp;
    Race.onRadio(
      playerCar.pitBoxRequested
        ? ('BOX THIS LAP FOR ' + playerCar.pitNextCompound + ' TIRES')
        : ('NEXT TIRE: ' + playerCar.pitNextCompound + ' · PRESS B TO BOX'),
      '#f5c518'
    );
  });

  const api = { selectCamera, shiftGear, togglePitLimiter, togglePitBox, toggleReplay, togglePause, restartSession, handleRKey };
  Input.setApp(api);

  try {
    applyQuality();
    TrackEngine.loadTrack(getTrackById(Race.state.selectedTrackId));
    TrackEngine.build3DWorld(scene, Race.state.quality);
    Cameras.rebuildTvTowers();
    DebugVis.rebuildTrackColliders();
    spawnCars();
    selectCamera(0);
    showMenu();
    validateSceneIntegrity();
  } catch (e) { reportError(e); }

  let lastT = performance.now(), acc = 0, frameIdx = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    try {
      const rawDt = clamp((now - lastT) / 1000, 0.001, 0.05);
      lastT = now;
      const st = Race.state;
      const inp = Input.poll();

      if (st.mode === 'LIGHTS') {
        st.lightsTimer += rawDt;
        const step = Math.floor(st.lightsTimer / 0.85);
        if (step > st.lightsRedCount && st.lightsRedCount < 5) {
          st.lightsRedCount = Math.min(5, step);
          TrackEngine.setStartLights(st.lightsRedCount);
          AudioSys.playBeep(false);
        }
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i];
          c.vx = 0; c.vy = 0; c.yawRate = 0; c.speed = 0; c.brake = 1;
          if (c.isPlayer) { c.rpm = 4200 + inp.throttle * 7600; c.throttle = inp.throttle; }
        }
        if (st.lightsTimer > 5.05 + (playerCar ? (playerCar.id % 3) * 0.15 : 0)) {
          st.lightsRedCount = 0; TrackEngine.setStartLights(0);
          for (const c of cars) c.brake = 0;
          st.mode = 'RACING'; st.goTimer = 1.1; AudioSys.playBeep(true);
          Race.onRadio('LIGHTS OUT AND AWAY WE GO!', '#00d26a');
        }
      } else if (st.mode === 'RACING') {
        if (ReplaySys.isPlaying()) {
          ReplaySys.stepPlayback(cars, rawDt);
        } else {
          if (st.goTimer > 0) st.goTimer -= rawDt;
          Race.updateWeather(rawDt, scene);
          acc += rawDt;
          const aids = Race.getAids();
          let sub = 0;
          while (acc >= CONSTANTS.DT && sub < 6) {
            if (!st.redFlagActive) {
              for (let i = 0; i < cars.length; i++) {
                const c = cars[i];
                if (c.isPlayer) {
                  if (c.inPitLane && c.pitBoxRequested && c.pitStopTimer === 0 && c.speed < 12 && (c.frac < 0.04 || c.frac > 0.96)) {
                    c.pitStopTimer = CONSTANTS.PIT_STOP_DURATION;
                    Race.onRadio('STOPPED IN BOX — FITTING ' + c.pitNextCompound + ' TIRES', '#f5c518');
                  }
                  stepCarPhysics(c, inp, CONSTANTS.DT, aids, st, Effects.spawnSparks);
                } else {
                  const aiCtrl = computeAiControl(c, cars, st, CONSTANTS.DT);
                  stepCarPhysics(c, aiCtrl, CONSTANTS.DT, { tcLevel: 0.7, manualShift: false }, st, Effects.spawnSparks);
                }
              }
              resolveCarCollisions(cars, st, Effects.spawnSparks);
            }
            sortedCars = Race.updateTiming(cars, CONSTANTS.DT);
            acc -= CONSTANTS.DT;
            sub++;
          }
          ReplaySys.record(cars, st.simTime, rawDt);
          updateGhostCar();

          if (st.sessionType.startsWith('Q') && playerCar.finished) showQualiStageResult(st.sessionType);
          else if (st.sessionType === 'RACE' && playerCar.finished) showRaceResults();
        }
      } else if (st.mode === 'MENU') {
        AudioSys.update(playerCar, Cameras.getMode(), true);
        MenuPreview.tick(rawDt);
        const sp = TrackEngine.sampleAtS(TrackEngine.totalLength - 18);
        const ang = now * 0.00018;
        const camX = sp.x + Math.cos(ang) * 24, camZ = sp.y + Math.sin(ang) * 24;
        const camY = Math.max(sp.elev + 7.5, TrackEngine.getHeightAt(camX, camZ, sp.idx) + 2.5);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(sp.x, sp.elev + 0.8, sp.y);
        renderer.render(scene, camera);
        return;
      } else if (st.mode === 'PODIUM') {
        AudioSys.update(playerCar, Cameras.getMode(), true);
        const s0 = TrackEngine.sampleAtS(14);
        const ang = now * 0.00035;
        camera.position.set(s0.x + Math.cos(ang) * 12, s0.elev + 3.2, s0.y + Math.sin(ang) * 12);
        camera.lookAt(s0.x, s0.elev + 0.6, s0.y);
        renderer.render(scene, camera);
        return;
      }

      if (playerCar) {
        if (!ReplaySys.isPlaying()) {
          for (let i = 0; i < cars.length; i++) {
            cars[i].model.updateVisuals(cars[i], rawDt, camera.position);
          }
        }
        const pElev = playerCar.zHeight;
        sun.position.set(playerCar.x + 120, pElev + 190, playerCar.y + 80);
        sun.target.position.set(playerCar.x, pElev, playerCar.y);
        sun.target.updateMatrixWorld();

        // Subtle ambient dim inside tunnels
        const inTun = TrackEngine.isInTunnel(playerCar.frac);
        hemi.intensity = inTun ? 0.28 : (TrackEngine.activeTrack.theme.isNight ? 0.35 : 0.72);

        Effects.update(playerCar, cars, rawDt, ReplaySys.isPlaying() ? 3 : Cameras.getMode(), st.wetness);
        DebugVis.update(playerCar);
        AudioSys.update(playerCar, Cameras.getMode(), st.mode !== 'RACING' && st.mode !== 'LIGHTS');

        frameIdx++;
        if (Cameras.getMode() === 0 && !ReplaySys.isPlaying()) playerCar.model.updateWheelLCD(playerCar, st);
        if (frameIdx % 3 === 0) HUD.update(sortedCars, playerCar, st, rawDt);

        Cameras.update(camera, playerCar, inp.look, rawDt, ReplaySys.isPlaying() ? 3 : null);
        if (!ReplaySys.isPlaying()) Cameras.renderMirrors(renderer, scene, playerCar, st.quality);
      }

      renderer.render(scene, camera);
    } catch (err) {
      reportError(err);
    }
  }

  requestAnimationFrame(animate);
  return api;
})();
