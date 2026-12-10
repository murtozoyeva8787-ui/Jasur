// =============================================================================
// driver-model.js — Procedural 3D Driver Helmet (Canvas Livery + Head Motion)
//                   and 2-Bone IK Cockpit Arms/Gloves
// =============================================================================

import { drawHelmetCanvas } from './drivers.js';

const THREE = window.THREE;

function makeCylinderLimb(rTop, rBot, len, mat) {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, 10);
  g.translate(0, len * 0.5, 0);
  return new THREE.Mesh(g, mat);
}

const helmetTexCache = new Map();
function getHelmetTexture(driverCfg) {
  const key = driverCfg.id + '_' + driverCfg.number;
  if (helmetTexCache.has(key)) return helmetTexCache.get(key);
  const canvas = drawHelmetCanvas(driverCfg);
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  helmetTexCache.set(key, tex);
  return tex;
}

export function createPreviewHelmet(driverCfg, teamCfg) {
  const group = new THREE.Group();
  const hTex = getHelmetTexture(driverCfg);
  const shellMat = new THREE.MeshPhysicalMaterial({
    map: hTex,
    roughness: 0.16,
    metalness: 0.35,
    clearcoat: 0.96,
    clearcoatRoughness: 0.08
  });

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 22), shellMat);
  shell.scale.set(1.08, 0.98, 0.94);

  const chinMat = new THREE.MeshPhysicalMaterial({
    color: driverCfg.helmetDesign?.base || '#1e293b',
    roughness: 0.20,
    metalness: 0.30,
    clearcoat: 0.92
  });
  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.44), chinMat);
  chin.position.set(0.24, -0.15, 0);
  chin.rotation.z = -0.15;

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.425, 0.425, 0.18, 24, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
    new THREE.MeshPhysicalMaterial({ color: 0x09111f, metalness: 0.92, roughness: 0.05, clearcoat: 1.0 })
  );
  visor.rotation.y = Math.PI * 0.5;
  visor.position.set(0.04, 0.04, 0);

  const aeroSpoiler = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.46),
    new THREE.MeshPhysicalMaterial({ color: driverCfg.helmetDesign?.secondary || teamCfg?.accent || '#ffffff', roughness: 0.25, clearcoat: 0.8 })
  );
  aeroSpoiler.position.set(-0.32, 0.16, 0);
  aeroSpoiler.rotation.z = 0.32;

  const hansCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.07, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 })
  );
  hansCollar.rotation.x = Math.PI * 0.5;
  hansCollar.position.set(-0.04, -0.34, 0);

  group.add(shell, chin, visor, aeroSpoiler, hansCollar);
  return group;
}

export function createDriverModel(driverCfg, teamCfg, suitMat, gloveMat, steerWheelPivot, swTiltGroup, isPlayer) {
  // 1. External Driver Helmet, HANS Collar & Visor (visible in T-Cam / Chase / TV / Wing)
  const externalGroup = new THREE.Group();
  const headPivot = new THREE.Group();
  headPivot.position.set(0.22, 0.79, 0);
  externalGroup.add(headPivot);

  const hTex = getHelmetTexture(driverCfg);
  const helmetMat = new THREE.MeshPhysicalMaterial({
    map: hTex,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 0.94,
    clearcoatRoughness: 0.10
  });

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), helmetMat);
  helmetShell.scale.set(1.06, 0.98, 0.94);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.056, 0.205),
    new THREE.MeshPhysicalMaterial({ color: 0x090d16, metalness: 0.90, roughness: 0.06, clearcoat: 0.95 })
  );
  visor.position.set(0.085, 0.015, 0);

  const helmetSpoiler = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.025, 0.14),
    new THREE.MeshStandardMaterial({ color: driverCfg.helmetDesign?.secondary || teamCfg.accent || '#ffffff', roughness: 0.3 })
  );
  helmetSpoiler.position.set(-0.095, 0.06, 0);
  helmetSpoiler.rotation.z = 0.3;

  const hansNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 0.08, 12),
    suitMat
  );
  hansNeck.position.set(0.22, 0.67, 0);

  headPivot.add(helmetShell, visor, helmetSpoiler);
  externalGroup.add(hansNeck);

  // 2. Cockpit Interior Driver Torso + Analytical 2-Bone IK Arms & Gloved Hands
  let cockpitGroup = null;
  let armSystem = null;

  const _targetW = new THREE.Vector3();
  const _elbow = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);

  function orientLimb(mesh, a, b) {
    mesh.position.copy(a);
    _dir.subVectors(b, a).normalize();
    mesh.quaternion.setFromUnitVectors(_upY, _dir);
  }

  if (isPlayer && steerWheelPivot && swTiltGroup) {
    cockpitGroup = new THREE.Group();
    const accentGloveMat = new THREE.MeshStandardMaterial({
      color: teamCfg.accent || '#e2e8f0',
      roughness: 0.78
    });

    // Fire-suit shoulders at lower peripheral cockpit corners
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), suitMat);
      shoulder.scale.set(1.2, 0.7, 1.1);
      shoulder.position.set(0.25, 0.56, side * 0.19);
      cockpitGroup.add(shoulder);
    }

    const buildArm = (side) => {
      const upperArm = makeCylinderLimb(0.044, 0.038, 0.26, suitMat);
      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 8), suitMat);
      const forearm = makeCylinderLimb(0.036, 0.028, 0.25, suitMat);
      const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.030, 10, 8), accentGloveMat);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.068, 0.036), gloveMat);
      palm.position.set(-0.018, -0.005, side * 0.132);

      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.056, 0.024), accentGloveMat);
      fingers.position.set(0.012, -0.005, side * 0.125);

      steerWheelPivot.add(palm, fingers);
      cockpitGroup.add(upperArm, elbowJoint, forearm, wristJoint);

      return {
        side,
        shoulder: new THREE.Vector3(0.25, 0.56, side * 0.19),
        gripLocal: new THREE.Vector3(-0.022, -0.008, side * 0.132),
        upperArm,
        elbowJoint,
        forearm,
        wristJoint
      };
    };

    armSystem = [buildArm(-1), buildArm(1)];
  }

  function updateExternalHead(car, dt) {
    if (!externalGroup.visible) return;
    // Turn head into corner & lean subtly under G-forces
    const targetYaw = -car.steerInput * 0.26;
    const targetRoll = Math.max(-0.14, Math.min(0.14, -car.latG * 0.032));
    const targetPitch = Math.max(-0.10, Math.min(0.10, -car.longG * 0.024));
    const k = Math.min(1, 10 * Math.max(0.001, dt));
    headPivot.rotation.y += (targetYaw - headPivot.rotation.y) * k;
    headPivot.rotation.x += (targetRoll - headPivot.rotation.x) * k;
    headPivot.rotation.z += (targetPitch - headPivot.rotation.z) * k;
  }

  function updateIK() {
    if (!armSystem || !steerWheelPivot || !swTiltGroup) return;
    steerWheelPivot.updateMatrix();
    swTiltGroup.updateMatrix();
    for (let i = 0; i < armSystem.length; i++) {
      const arm = armSystem[i];
      _targetW.copy(arm.gripLocal).applyMatrix4(steerWheelPivot.matrix).applyMatrix4(swTiltGroup.matrix);
      _elbow.addVectors(arm.shoulder, _targetW).multiplyScalar(0.5);
      _elbow.y -= 0.075;
      _elbow.z += arm.side * 0.045;
      arm.elbowJoint.position.copy(_elbow);
      arm.wristJoint.position.copy(_targetW);
      orientLimb(arm.upperArm, arm.shoulder, _elbow);
      orientLimb(arm.forearm, _elbow, _targetW);
    }
  }

  function setCockpitView(isCockpit) {
    externalGroup.visible = !isCockpit;
    if (cockpitGroup) cockpitGroup.visible = isCockpit;
  }

  return { externalGroup, cockpitGroup, updateExternalHead, updateIK, setCockpitView };
}
