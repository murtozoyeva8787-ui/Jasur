// =============================================================================
// physics.js — 120Hz Pacejka Bicycle + 4-Wheel Height-Field Suspension +
//              10 Team Stats, 6-Slider Setup, Weather/Aquaplaning, Split Damage
// =============================================================================

import { CONSTANTS, COMPOUNDS, DEFAULT_SETUP, clamp, wrapAngle } from './config.js';
import { getPlayerSkillModifiers } from './drivers.js';
import { TrackEngine } from './tracks.js';
import { AudioSys } from './audio.js';

export function createTireState(compound = 'SOFT') {
  return { compound, wear: 0, temp: 76, ageLaps: 0, punctured: false };
}

export function updateTireState(tire, loadN, slipTotal, speedMs, dt, car, wetness = 0) {
  const spec = COMPOUNDS[tire.compound] || COMPOUNDS.SOFT;
  const pressNorm = ((car.setup ? car.setup.tirePressure : 50) - 50) / 50; // -1..+1
  const heatGen = Math.abs(slipTotal) * speedMs * (loadN / 6000) * (0.42 + pressNorm * 0.08) + speedMs * 0.015;
  const wetCool = wetness * 0.032;
  const cooling = (tire.temp - (28 - wetness * 10)) * (0.014 + wetCool + speedMs * 0.00055);
  tire.temp = clamp(tire.temp + (heatGen - cooling) * dt, 26, 138);

  const isWetTire = tire.compound === 'INTER' || tire.compound === 'WET';
  const dryWetOverheat = (isWetTire && wetness < 0.14) ? 2.1 : 1.0;
  const overheatMult = tire.temp > spec.optTemp + 16 ? 1 + (tire.temp - (spec.optTemp + 16)) * 0.035 : 1.0;
  const slideWear = 1 + Math.min(4.0, Math.abs(slipTotal) * 14);
  const punctureWear = tire.punctured ? 5.5 : 1.0;

  const teamWearStat = car.teamCfg && car.teamCfg.stats ? car.teamCfg.stats.tireWearFactor : 88;
  const teamWearMult = 1.0 - (teamWearStat - 88) * 0.0065;
  const driverMgmt = car.driverCfg && car.driverCfg.skills ? car.driverCfg.skills.tireManagement : 85;
  const driverWearMult = car.isPlayer
    ? (car.skillMods ? car.skillMods.tireWearMult : 1.0)
    : (1.0 - (driverMgmt - 85) * 0.006);

  const wearRate = spec.wearRate * slideWear * overheatMult * dryWetOverheat * punctureWear * teamWearMult * driverWearMult * (1 + pressNorm * 0.06);
  tire.wear = Math.min(0.95, tire.wear + wearRate * (speedMs / 65) * dt);
}

export function getTireGripMultiplier(tire, wetness = 0, car = null) {
  const spec = COMPOUNDS[tire.compound] || COMPOUNDS.SOFT;
  const coldPenalty = tire.temp < (spec.optTemp - 24) ? 0.85 + 0.15 * Math.max(0, (tire.temp - 26) / Math.max(10, spec.optTemp - 50)) : 1.0;
  const hotPenalty = tire.temp > (spec.optTemp + 22) ? Math.max(0.82, 1.0 - (tire.temp - (spec.optTemp + 22)) * 0.008) : 1.0;
  const wearLoss = 1.0 - Math.pow(tire.wear, 1.25) * 0.34;
  const puncLoss = tire.punctured ? 0.58 : 1.0;

  // Wetness vs compound drainage capability
  let wetMult = 1.0;
  if (wetness > 0.04) {
    const deficit = Math.max(0, wetness - spec.wetCap);
    wetMult = Math.max(0.46, 1.0 - wetness * 0.22 - deficit * 0.62);
    if (car && car.skillMods) wetMult += car.skillMods.wetGripBonus;
  }

  const pressBonus = car && car.setup ? (50 - car.setup.tirePressure) * 0.0007 : 0;
  return spec.grip * coldPenalty * hotPenalty * wearLoss * puncLoss * wetMult * (1 + pressBonus);
}

export function createCarState(id, teamCfg, driverCfg, isPlayer, gridIndex, setup = DEFAULT_SETUP) {
  const totalLen = TrackEngine.totalLength;
  const startS = (totalLen - 12 - gridIndex * 7.2 + totalLen) % totalLen;
  const sp = TrackEngine.sampleAtS(startS);
  const gridLat = (gridIndex % 2 === 0) ? -3.1 : 3.1;
  const compound = isPlayer ? 'SOFT' : (gridIndex < 7 ? 'SOFT' : (gridIndex < 15 ? 'MEDIUM' : 'HARD'));
  const x0 = sp.x + sp.nx * gridLat;
  const z0 = sp.y + sp.ny * gridLat;
  const h0 = TrackEngine.getHeightAt(x0, z0, sp.idx);

  const tStats = teamCfg.stats || {};
  const dSkills = driverCfg.skills || {};
  const skillMods = isPlayer ? getPlayerSkillModifiers(driverCfg) : null;
  const paceScore = ((tStats.enginePower || 90) * 0.30 + (tStats.aeroDownforce || 90) * 0.35 + (tStats.mechanicalGrip || 90) * 0.20 + (dSkills.pace || 88) * 0.15) / 100;
  const aiReactionDelay = isPlayer ? 0 : Math.max(0.06, 0.44 - ((dSkills.startReaction || 85) - 60) * 0.0085 + (Math.random() * 0.06));

  return {
    id, teamCfg, driverCfg, isPlayer,
    setup: { ...DEFAULT_SETUP, ...(setup || {}) },
    skillMods,
    x: x0, y: z0, zHeight: h0,
    heading: sp.heading,
    vx: 0, vy: 0, yawRate: 0, speed: 0,
    steerAngle: 0, steerInput: 0, throttle: 0, brake: 0,
    gear: 1, rpm: CONSTANTS.RPM_MIN,
    drsAvailable: false, drsActive: false,
    pitLimiter: false, inPitLane: false, pitBoxRequested: false,
    pitStopTimer: 0, pitNextCompound: compound, pitSpeedingPenalty: false,
    // Split Component Damage + Engine Temperature
    dmgFrontWing: 0, dmgFloor: 0, dmgEngine: 0, damage: 0,
    engineTemp: 90,
    fuel: 10.0, tire: createTireState(compound),
    usedCompounds: [compound],
    surface: 'ASPHALT', slipF: 0, slipR: 0, latG: 0, longG: 0,
    pitch: 0, roll: 0, rideOffset: 0, bumpOffset: 0,
    heaveVel: 0, suspTravel: 0, impactShake: 0,
    launchDelayTimer: aiReactionDelay,
    wheelContacts: [
      { x: x0, h: h0, z: z0, surface: 'ASPHALT' },
      { x: x0, h: h0, z: z0, surface: 'ASPHALT' },
      { x: x0, h: h0, z: z0, surface: 'ASPHALT' },
      { x: x0, h: h0, z: z0, surface: 'ASPHALT' }
    ],
    // Race Timing & Checkpoint State
    projIdx: sp.idx || 0, s: startS, frac: sp.frac, lateral: gridLat,
    lap: 1, startedLap: false,
    prevFrac: sp.frac,
    raceDistance: -(totalLen - startS),
    lapStartTime: 0, lastLapTime: null, bestLapTime: null,
    bestLapSamples: null, curLapSamples: new Float32Array(200), lastSampleBucket: -1,
    bestLapGhost: null, curLapGhost: [], lastGhostFrac: -1,
    sectorTimes: [null, null, null], sectorColors: ['', '', ''],
    sectorStartTime: 0, currentSector: 0, sectorsPassed: [false, false, false],
    liveDelta: null, finished: false, finishTime: null,
    pitCount: 0, trackLimitWarnings: 0, offTrackCooldown: 0, penaltySeconds: 0,
    stuckTimer: 0, positionsGained: 0, startGridPos: gridIndex + 1,
    aiLaneOffset: 0, aiTargetOffset: 0, aiMistakeTimer: 0, aiMistakeVal: 0,
    aiPace: clamp(0.92 + (paceScore - 0.85) * 0.55, 0.90, 1.03),
    model: null
  };
}

function pacejka(alpha, mu, fz) {
  const B = CONSTANTS.PACEJKA_B, C = CONSTANTS.PACEJKA_C, E = CONSTANTS.PACEJKA_E;
  const ba = B * alpha;
  return mu * fz * Math.sin(C * Math.atan(ba - E * (ba - Math.atan(ba))));
}

function engineTorqueAtRpm(rpm) {
  const r = clamp(rpm, CONSTANTS.RPM_MIN, CONSTANTS.RPM_MAX);
  const norm = (r - 4000) / 11000;
  let shape = 0.72 + 0.34 * Math.sin(norm * Math.PI * 0.85);
  if (r > 13400) shape *= Math.max(0.32, 1 - (r - 13400) / 2400);
  return CONSTANTS.ENGINE_PEAK_TORQUE * shape;
}

export function recoverCarToTrack(car, applyPenalty = false, onRadio = null) {
  const sp = TrackEngine.sampleAtS(car.s);
  car.x = sp.x;
  car.y = sp.y;
  car.heading = sp.heading;
  car.vx = 0; car.vy = 0; car.yawRate = 0; car.speed = 0;
  car.gear = 1; car.stuckTimer = 0;
  car.zHeight = TrackEngine.getHeightAt(car.x, car.y, sp.idx);
  car.rideOffset = 0.01;
  car.pitch = 0; car.roll = 0;
  if (applyPenalty) car.penaltySeconds += CONSTANTS.RECOVERY_PENALTY_SEC;
  if (car.isPlayer && onRadio) {
    onRadio('RETURNED TO TRACK (+' + CONSTANTS.RECOVERY_PENALTY_SEC + 's PENALTY)', '#38bdf8');
  }
}

function updateWheelGroundAndSuspension(car, fzFront, fzRear, dt) {
  const cosH = Math.cos(car.heading), sinH = Math.sin(car.heading);
  const wheelLocals = [
    [ CONSTANTS.LF, -CONSTANTS.WHEEL_Z_FRONT],
    [ CONSTANTS.LF,  CONSTANTS.WHEEL_Z_FRONT],
    [-CONSTANTS.LR, -CONSTANTS.WHEEL_Z_REAR ],
    [-CONSTANTS.LR,  CONSTANTS.WHEEL_Z_REAR ]
  ];

  let sumH = 0;
  for (let i = 0; i < 4; i++) {
    const lx = wheelLocals[i][0], lz = wheelLocals[i][1];
    const wx = car.x + lx * cosH - lz * sinH;
    const wz = car.y + lx * sinH + lz * cosH;
    const wp = TrackEngine.projectPoint(wx, wz, car.projIdx);
    const ws = TrackEngine.getSurfaceAt(wx, wz, wp);
    car.wheelContacts[i].x = wx;
    car.wheelContacts[i].h = ws.height;
    car.wheelContacts[i].z = wz;
    car.wheelContacts[i].surface = ws.surface;
    sumH += ws.height;
  }

  const hFL = car.wheelContacts[0].h, hFR = car.wheelContacts[1].h;
  const hRL = car.wheelContacts[2].h, hRR = car.wheelContacts[3].h;
  const groundZ = sumH * 0.25;
  const groundPitch = Math.atan2((hFL + hFR) * 0.5 - (hRL + hRR) * 0.5, CONSTANTS.WHEELBASE);
  // Negated to match Three.js Euler X-rotation (-lz * sin(roll) lifts +Z when roll < 0)
  const groundRoll = -Math.atan2((hFR + hRR) * 0.5 - (hFL + hRL) * 0.5, CONSTANTS.TRACK_WIDTH);

  const staticWeight = (CONSTANTS.MASS_EMPTY + car.fuel) * CONSTANTS.GRAVITY;
  const aeroCompress = -clamp((fzFront + fzRear - staticWeight) / CONSTANTS.SUSP_SPRING_K, -0.015, 0.024);
  const springForce = CONSTANTS.SUSP_SPRING_K * (aeroCompress - car.suspTravel) - CONSTANTS.SUSP_DAMPER_C * car.heaveVel;
  car.heaveVel += (springForce / CONSTANTS.MASS_EMPTY) * dt;
  car.suspTravel = clamp(car.suspTravel + car.heaveVel * dt, -CONSTANTS.SUSP_MAX_TRAVEL, CONSTANTS.SUSP_MAX_TRAVEL);

  const suspPitch = clamp(-car.longG * 0.0085, -0.025, 0.025);
  const suspRoll = clamp(-car.latG * 0.011, -0.028, 0.028);

  const targetPitch = groundPitch + suspPitch;
  const targetRoll = groundRoll + suspRoll;
  car.pitch += (targetPitch - car.pitch) * Math.min(1, 22 * dt);
  car.roll += (targetRoll - car.roll) * Math.min(1, 22 * dt);
  car.zHeight = groundZ;

  let neededLift = 0;
  const checkPts = [
    [ 2.30, 0.062, -0.96],
    [ 2.30, 0.062,  0.96],
    [-2.40, 0.062, -0.96],
    [-2.40, 0.062,  0.96],
    [ 2.86, 0.115,  0.00]
  ];
  for (let k = 0; k < checkPts.length; k++) {
    const [lx, localFloorY, lz] = checkPts[k];
    const px = car.x + lx * cosH - lz * sinH;
    const pz = car.y + lx * sinH + lz * cosH;
    const surfH = TrackEngine.getHeightAt(px, pz, car.projIdx);
    const pointY = car.zHeight + car.suspTravel + localFloorY + lx * car.pitch - lz * car.roll;
    const deficit = (surfH + CONSTANTS.MIN_FLOOR_CLEARANCE) - pointY;
    if (deficit > neededLift) neededLift = deficit;
  }

  car.rideOffset = clamp(car.suspTravel + neededLift, -CONSTANTS.SUSP_MAX_TRAVEL, 0.12);
}

function applyDamageFromHit(car, severity, frontFrac, rearFrac) {
  if (frontFrac > 0.35) car.dmgFrontWing = Math.min(0.75, car.dmgFrontWing + severity * 1.45);
  if (rearFrac > 0.35) car.dmgEngine = Math.min(0.55, car.dmgEngine + severity * 0.75);
  car.dmgFloor = Math.min(0.70, car.dmgFloor + severity * 0.65);
  car.damage = Math.min(0.80, Math.max(car.dmgFrontWing, car.dmgFloor, car.dmgEngine));
}

function resolveWallAndObstacleCollisions(car, session, onSpark) {
  const cosH = Math.cos(car.heading), sinH = Math.sin(car.heading);
  const hullPts = [
    [ 2.88,  0.00], // Nose
    [ 2.65, -0.98], // FL
    [ 2.65,  0.98], // FR
    [-2.68, -0.98], // RL
    [-2.68,  0.98]  // RR
  ];

  const walls = TrackEngine.getNearbyWalls(car.x, car.y);
  const mass = CONSTANTS.MASS_EMPTY + car.fuel;
  const izz = mass * 1.75;
  let worldVx = car.vx * cosH - car.vy * sinH;
  let worldVz = car.vx * sinH + car.vy * cosH;
  let hitAny = false;
  let maxImpactVn = 0;
  let sparkX = car.x, sparkZ = car.y;
  let hitFront = 0, hitRear = 0;

  // 1. Barrier polyline segments (with vertical elevation check for Figure-Eight crossover!)
  for (let wIdx = 0; wIdx < walls.length; wIdx++) {
    const seg = walls[wIdx];
    if (car.zHeight < seg.yMin - 1.2 || car.zHeight > seg.yMax + 1.0) continue;

    for (let pIdx = 0; pIdx < hullPts.length; pIdx++) {
      const [lx, lz] = hullPts[pIdx];
      const wx = car.x + lx * cosH - lz * sinH;
      const wz = car.y + lx * sinH + lz * cosH;

      const rx = wx - seg.ax, rz = wz - seg.az;
      const along = rx * seg.tx + rz * seg.tz;
      if (along < -0.25 || along > seg.len + 0.25) continue;

      const signedDist = rx * seg.nx + rz * seg.nz;
      if (signedDist < 0.04 && signedDist > -2.4) {
        const push = 0.05 - signedDist;
        car.x += seg.nx * push;
        car.y += seg.nz * push;

        const rwx = wx - car.x, rwz = wz - car.y;
        const vpx = worldVx - car.yawRate * rwz;
        const vpz = worldVz + car.yawRate * rwx;
        const vn = vpx * seg.nx + vpz * seg.nz;

        if (vn < 0) {
          const vt = vpx * seg.tx + vpz * seg.tz;
          const e = 0.22;
          const jn = -(1 + e) * vn;
          const muWall = 0.35;
          const jt = clamp(-vt * 0.45, -muWall * Math.abs(jn), muWall * Math.abs(jn));

          worldVx += seg.nx * jn + seg.tx * jt;
          worldVz += seg.nz * jn + seg.tz * jt;

          const impulseX = (seg.nx * jn + seg.tx * jt) * mass;
          const impulseZ = (seg.nz * jn + seg.tz * jt) * mass;
          car.yawRate = clamp(car.yawRate + ((rwx * impulseZ - rwz * impulseX) / izz) * 0.35, -3.5, 3.5);

          hitAny = true;
          if (lx > 1.0) hitFront = 1;
          else if (lx < -1.0) hitRear = 1;
          if (-vn > maxImpactVn) {
            maxImpactVn = -vn;
            sparkX = wx; sparkZ = wz;
          }
        }
      }
    }
  }

  // 2. Obstacle OBBs
  const boxes = TrackEngine.obstacleBoxes;
  for (let bIdx = 0; bIdx < boxes.length; bIdx++) {
    const box = boxes[bIdx];
    if (car.zHeight + 1.0 < box.yMin || car.zHeight > box.yMax) continue;
    if (Math.hypot(car.x - box.cx, car.y - box.cz) > Math.hypot(box.hx, box.hz) + 3.4) continue;

    for (let pIdx = 0; pIdx < hullPts.length; pIdx++) {
      const [lx, lz] = hullPts[pIdx];
      const wx = car.x + lx * cosH - lz * sinH;
      const wz = car.y + lx * sinH + lz * cosH;

      const dx = wx - box.cx, dz = wz - box.cz;
      const bx = dx * box.cosA - dz * box.sinA;
      const bz = dx * box.sinA + dz * box.cosA;

      if (Math.abs(bx) < box.hx && Math.abs(bz) < box.hz) {
        const penX = box.hx - Math.abs(bx);
        const penZ = box.hz - Math.abs(bz);
        let lnx = 0, lnz = 0, pen = 0;
        if (penX < penZ) { lnx = bx >= 0 ? 1 : -1; pen = penX; }
        else { lnz = bz >= 0 ? 1 : -1; pen = penZ; }

        const nx = lnx * box.cosA + lnz * box.sinA;
        const nz = -lnx * box.sinA + lnz * box.cosA;
        car.x += nx * (pen + 0.04);
        car.y += nz * (pen + 0.04);

        const vn = worldVx * nx + worldVz * nz;
        if (vn < 0) {
          const jn = -1.22 * vn;
          worldVx += nx * jn * 0.85;
          worldVz += nz * jn * 0.85;
          worldVx *= 0.88; worldVz *= 0.88;
          hitAny = true;
          if (lx > 1.0) hitFront = 1;
          if (-vn > maxImpactVn) {
            maxImpactVn = -vn;
            sparkX = wx; sparkZ = wz;
          }
        }
      }
    }
  }

  if (hitAny) {
    car.vx = Math.max(0, worldVx * cosH + worldVz * sinH);
    car.vy = -worldVx * sinH + worldVz * cosH;
    car.speed = Math.hypot(car.vx, car.vy);
    const sev = Math.min(0.22, maxImpactVn * 0.0055);
    applyDamageFromHit(car, sev, hitFront, hitRear);
    if (maxImpactVn > 3.2) {
      car.impactShake = Math.min(1.0, maxImpactVn / 22);
      if (car.isPlayer) AudioSys.playCrash(maxImpactVn / 12);
      if (onSpark) onSpark(sparkX, TrackEngine.getHeightAt(sparkX, sparkZ, car.projIdx) + 0.35, sparkZ, Math.min(20, Math.round(maxImpactVn)));
    }
  }
}

export function stepCarPhysics(car, ctrl, dt, aids, session, onSpark) {
  const mass = CONSTANTS.MASS_EMPTY + car.fuel;
  const proj = TrackEngine.projectPoint(car.x, car.y, car.projIdx);
  car.projIdx = proj.idx; car.s = proj.s; car.frac = proj.frac; car.lateral = proj.lateral;

  const surf = TrackEngine.getSurfaceAt(car.x, car.y, proj);
  car.surface = surf.surface;
  car.inPitLane = surf.surface === 'PIT';
  if (car.inPitLane && car.speed > CONSTANTS.PIT_SPEED_LIMIT_MS + 1.2 && !car.pitSpeedingPenalty && car.isPlayer) {
    car.pitSpeedingPenalty = true;
    car.penaltySeconds += 5;
    if (session && session.onSteward) session.onSteward('Stewards: #' + car.driverCfg.number + ' Pit Lane Speeding (+5s)', '#ef4444');
    if (session && session.onRadio) session.onRadio('PIT LANE SPEEDING — +5s PENALTY', '#ef4444');
  }

  if (car.impactShake > 0) car.impactShake = Math.max(0, car.impactShake - dt * 3.8);

  if (session && session.mode === 'RACING' && !session.redFlagActive && car.pitStopTimer <= 0 &&
      (car.speed < 1.8 || Math.abs(car.lateral) > CONSTANTS.MAX_OFFTRACK_DIST)) {
    car.stuckTimer += dt;
  } else {
    car.stuckTimer = 0;
  }

  if (car.pitStopTimer > 0) {
    car.pitStopTimer -= dt;
    car.vx *= 0.8; car.vy *= 0.8; car.speed = 0; car.yawRate = 0; car.rpm = 5200;
    updateWheelGroundAndSuspension(car, 4000, 4500, dt);
    if (car.pitStopTimer <= 0) {
      car.pitStopTimer = 0;
      const nextComp = car.pitNextCompound || 'MEDIUM';
      car.tire = createTireState(nextComp);
      if (!car.usedCompounds.includes(nextComp)) car.usedCompounds.push(nextComp);
      car.pitCount++; car.pitBoxRequested = false;
      car.dmgFrontWing = 0;
      car.dmgFloor = Math.max(0, car.dmgFloor - 0.35);
      car.damage = Math.max(car.dmgFrontWing, car.dmgFloor, car.dmgEngine);
      car.engineTemp = Math.max(85, car.engineTemp - 18);
    }
    return;
  }

  // Launch reaction gate (for AI after 5 red lights go out)
  let launchHold = false;
  if (car.launchDelayTimer > 0) {
    car.launchDelayTimer -= dt;
    launchHold = true;
  }

  const targetSteer = clamp(ctrl.steer, -1, 1);
  if (Math.abs(targetSteer) > 0.02) {
    const diff = targetSteer - car.steerInput;
    car.steerInput += Math.sign(diff) * Math.min(Math.abs(diff), CONSTANTS.STEER_RAMP_RATE * dt);
  } else {
    const ret = CONSTANTS.STEER_RETURN_RATE * dt;
    if (Math.abs(car.steerInput) <= ret) car.steerInput = 0;
    else car.steerInput -= Math.sign(car.steerInput) * ret;
  }
  const speedFactor = 1 / (1 + Math.pow(car.speed / CONSTANTS.STEER_SPEED_HALF, 1.75));
  const maxAngleRad = (CONSTANTS.MAX_STEER_HIGH_DEG + (CONSTANTS.MAX_STEER_LOW_DEG - CONSTANTS.MAX_STEER_HIGH_DEG) * speedFactor) * Math.PI / 180;
  car.steerAngle = car.steerInput * maxAngleRad;

  const tReq = launchHold ? 0 : clamp(ctrl.throttle, 0, 1);
  const bReq = launchHold ? 1 : clamp(ctrl.brake, 0, 1);
  if (tReq > car.throttle) car.throttle = Math.min(tReq, car.throttle + CONSTANTS.THROTTLE_RAMP_UP * dt);
  else car.throttle = Math.max(tReq, car.throttle - CONSTANTS.THROTTLE_RAMP_DN * dt);
  if (bReq > car.brake) car.brake = Math.min(bReq, car.brake + CONSTANTS.BRAKE_RAMP_UP * dt);
  else car.brake = Math.max(bReq, car.brake - CONSTANTS.BRAKE_RAMP_DN * dt);

  const wetness = session ? (session.wetness || 0) : 0;
  const drsZoneOk = TrackEngine.isDrsZone(car.frac) && car.drsAvailable && !car.inPitLane && car.speed > 38 && wetness < 0.45;
  if (!drsZoneOk || car.brake > 0.08) car.drsActive = false;
  else if (ctrl.drs) car.drsActive = true;

  let effThrottle = car.throttle;
  if (car.pitLimiter && car.vx > CONSTANTS.PIT_SPEED_LIMIT_MS) effThrottle = 0;

  // Team Stats & 6-Slider Setup Multipliers
  const st = car.teamCfg && car.teamCfg.stats ? car.teamCfg.stats : {};
  const su = car.setup || DEFAULT_SETUP;
  const fwWingScale = 0.86 + (su.frontWing / 100) * 0.28;   // 0.86..1.14
  const rwWingScale = 0.86 + (su.rearWing / 100) * 0.28;
  const wingAeroMult = (fwWingScale * 0.44 + rwWingScale * 0.56);
  const wingDragMult = 0.88 + ((su.frontWing * 0.35 + su.rearWing * 0.65) / 100) * 0.26;

  const teamAeroStat = 0.88 + ((st.aeroDownforce || 90) - 80) * 0.006;
  const teamDragEff = 1.0 - ((st.dragEfficiency || 90) - 85) * 0.0055;
  const teamDrsDrag = CONSTANTS.DRS_DRAG_FACTOR - ((st.drsEffectiveness || 90) - 85) * 0.0025;
  const teamPowerMult = 0.92 + ((st.enginePower || 90) - 85) * 0.005 + ((st.topSpeed || 90) - 85) * 0.002;
  const teamMechGrip = 0.93 + ((st.mechanicalGrip || 90) - 85) * 0.0045;
  const teamBrakeMult = 0.92 + ((st.brakePower || 90) - 85) * 0.005;

  // Engine temperature & reliability overheating
  const coolEff = (st.coolingEfficiency || 88) / 100;
  const relEff = (st.reliability || 88) / 100;
  const heatRate = (effThrottle * 2.4 + (car.rpm / 15000) * 1.2) * (1.25 - coolEff * 0.45) * (1.15 - relEff * 0.22);
  const airCool = (0.9 + car.speed * 0.025 + wetness * 0.6) * (0.85 + coolEff * 0.3);
  car.engineTemp = clamp(car.engineTemp + (heatRate - (car.engineTemp - 82) * 0.045 * airCool) * dt, 75, 134);
  const overheatDerate = car.engineTemp > 118 ? Math.max(0.72, 1 - (car.engineTemp - 118) * 0.018) : 1.0;

  const v2 = car.vx * car.vx;
  const dmgAero = 1 - car.dmgFrontWing * 0.26 - car.dmgFloor * 0.30;
  const downforce = CONSTANTS.DOWNFORCE_COEFF * v2 * dmgAero * teamAeroStat * wingAeroMult * (car.drsActive ? 0.90 : 1.0);
  const waterDrag = wetness > 0.45 && (car.tire.compound !== 'WET' && car.tire.compound !== 'INTER') ? (wetness - 0.45) * 0.55 : 0;
  const dragForce = CONSTANTS.DRAG_COEFF * v2 * teamDragEff * wingDragMult * (car.drsActive ? teamDrsDrag : 1.0) * (1 + car.damage * 0.32 + waterDrag);

  const weightN = mass * CONSTANTS.GRAVITY;
  const staticFront = weightN * (CONSTANTS.LR / CONSTANTS.WHEELBASE);
  const staticRear = weightN * (CONSTANTS.LF / CONSTANTS.WHEELBASE);
  const frontSplit = clamp(CONSTANTS.AERO_FRONT_SPLIT + (su.frontWing - su.rearWing) * 0.0012, 0.34, 0.50);
  const aeroFront = downforce * frontSplit * (1 - car.dmgFrontWing * 0.35);
  const aeroRear = downforce * (1 - frontSplit) * (1 - car.dmgFloor * 0.25);
  const transferX = (mass * car.longG * CONSTANTS.GRAVITY * CONSTANTS.CG_HEIGHT) / CONSTANTS.WHEELBASE;

  const fzFront = Math.max(800, staticFront + aeroFront - transferX);
  const fzRear = Math.max(800, staticRear + aeroRear + transferX);

  // Gear ratio setup modifier (0 = short accel +8% ratio, 100 = tall top speed -8% ratio)
  const gearScale = 1.08 - (su.gearRatio / 100) * 0.16;
  const ratio = CONSTANTS.GEAR_RATIOS[car.gear - 1] * gearScale;
  const wheelOmega = Math.max(0, car.vx) / CONSTANTS.WHEEL_RADIUS;
  car.rpm = clamp((wheelOmega * ratio * 60) / (2 * Math.PI), CONSTANTS.RPM_MIN, CONSTANTS.RPM_MAX);

  if (!aids.manualShift) {
    if (car.rpm >= CONSTANTS.RPM_UPSHIFT && car.gear < 8 && effThrottle > 0.2) {
      car.gear++;
      if (car.isPlayer) AudioSys.playShift();
    } else if (car.rpm <= CONSTANTS.RPM_DOWNSHIFT && car.gear > 1) {
      car.gear--;
      if (car.isPlayer) AudioSys.playShift();
    }
  }

  const engineHealth = 1 - car.dmgEngine * 0.45;
  let driveForce = (engineTorqueAtRpm(car.rpm) * ratio * CONSTANTS.DRIVETRAIN_EFF * effThrottle * teamPowerMult * engineHealth * overheatDerate) / CONSTANTS.WHEEL_RADIUS;
  if (!car.isPlayer) driveForce *= car.aiPace;
  if (car.pitLimiter && car.vx > CONSTANTS.PIT_SPEED_LIMIT_MS - 0.6) driveForce = 0;

  const tireGrip = getTireGripMultiplier(car.tire, wetness, car);
  const qualiGrip = (session && session.sessionType && session.sessionType.startsWith('Q') && car.skillMods) ? car.skillMods.qualiGripMult : 1.0;
  const playerBrakeSkill = car.skillMods ? car.skillMods.brakeMod : 1.0;
  const absBrakeMax = (fzFront + fzRear) * tireGrip * surf.grip * 0.96;
  let brakeForce = Math.min(CONSTANTS.MAX_BRAKE_FORCE * teamBrakeMult * playerBrakeSkill * car.brake, absBrakeMax * car.brake);
  if (car.pitLimiter && car.vx > CONSTANTS.PIT_SPEED_LIMIT_MS + 0.5) brakeForce = Math.max(brakeForce, 6500);

  const vSafe = Math.max(4.5, Math.abs(car.vx));
  const alphaF = car.steerAngle - Math.atan2(car.vy + CONSTANTS.LF * car.yawRate, vSafe);
  const alphaR = -Math.atan2(car.vy - CONSTANTS.LR * car.yawRate, vSafe);
  car.slipF = alphaF; car.slipR = alphaR;

  const muBase = tireGrip * qualiGrip * teamMechGrip * surf.grip * (1 - car.damage * 0.12);
  const tcStrength = aids.tcLevel;
  if (tcStrength > 0 && effThrottle > 0.3) {
    const rearLimit = muBase * fzRear * 0.98;
    const rearExcessAlpha = Math.max(0, Math.abs(alphaR) - 0.095);
    const capFactor = Math.max(0.28, 1 - rearExcessAlpha * 5.2 * tcStrength);
    driveForce = Math.min(driveForce, rearLimit * (1.06 - tcStrength * 0.12)) * capFactor;
  }

  // Brake balance & diff tuning influence turn-in and corner-exit bite
  const bbFrontRatio = su.brakeBalance / 100;
  const brakeTurnPenalty = Math.max(0.64, 1 - car.brake * (0.16 + bbFrontRatio * 0.22));
  const diffLock = (su.diff - 65) / 100; // -0.35..+0.35
  const wheelspinFrac = Math.max(0, (driveForce - muBase * fzRear * (0.88 + diffLock * 0.06)) / Math.max(1, muBase * fzRear));
  const rearTractionLoss = Math.max(0.56, 1 - wheelspinFrac * 0.65);

  const fyF = pacejka(alphaF, muBase * brakeTurnPenalty, fzFront);
  const fyR = pacejka(alphaR, muBase * rearTractionLoss * (1 - diffLock * 0.04), fzRear);

  const rollingRes = 180 + surf.drag * (car.speed / 30);
  let fxTotal = driveForce - dragForce - rollingRes - (car.vx >= 0 ? brakeForce : -brakeForce * 0.3);
  if (car.vx < 0.2 && effThrottle < 0.05 && brakeForce > 50) fxTotal = 0;

  const fyTotal = fyF * Math.cos(car.steerAngle) + fyR;
  const mz = CONSTANTS.LF * fyF * Math.cos(car.steerAngle) - CONSTANTS.LR * fyR;

  const ax = fxTotal / mass + car.vy * car.yawRate;
  const ay = fyTotal / mass - car.vx * car.yawRate;
  const izz = mass * 1.75;

  car.vx += ax * dt;
  if (car.vx < 0) car.vx = 0;
  car.vy += ay * dt;
  car.yawRate += (mz / izz) * dt;

  if (car.vx < 2.0) { car.vy *= 0.88; car.yawRate *= 0.88; }

  car.speed = Math.hypot(car.vx, car.vy);
  car.longG = clamp((fxTotal / mass) / CONSTANTS.GRAVITY, -6, 3);
  car.latG = clamp((fyTotal / mass) / CONSTANTS.GRAVITY, -6, 6);

  const cosH = Math.cos(car.heading), sinH = Math.sin(car.heading);
  const worldVx = car.vx * cosH - car.vy * sinH;
  const worldVy = car.vx * sinH + car.vy * cosH;
  car.x += worldVx * dt; car.y += worldVy * dt;
  car.heading = wrapAngle(car.heading + car.yawRate * dt);

  car.bumpOffset += (surf.bump - car.bumpOffset) * Math.min(1, 25 * dt);

  if (session && session.mode === 'RACING') {
    const fuelSkill = car.driverCfg && car.driverCfg.skills ? car.driverCfg.skills.fuelSaving : 85;
    const fuelMult = car.isPlayer ? (car.skillMods ? car.skillMods.fuelBurnMult : 1.0) : (1.0 - (fuelSkill - 85) * 0.005);
    car.fuel = Math.max(0.2, car.fuel - (CONSTANTS.FUEL_PER_LAP / 90) * effThrottle * fuelMult * dt);
    updateTireState(car.tire, (fzFront + fzRear) * 0.5, Math.abs(alphaF) + Math.abs(alphaR), car.speed, dt, car, wetness);
  }

  resolveWallAndObstacleCollisions(car, session, onSpark);
  updateWheelGroundAndSuspension(car, fzFront, fzRear, dt);

  if (Math.abs(car.lateral) > 95) {
    recoverCarToTrack(car, true, session ? session.onRadio : null);
  }
}

// 2D SAT OBB-vs-OBB Car Collisions + Open-Wheel Tire-to-Tire Contact
function getOBBCorners(car, halfLen = 2.72, halfWid = 0.99) {
  const c = Math.cos(car.heading), s = Math.sin(car.heading);
  return [
    { x: car.x + halfLen * c - halfWid * s, y: car.y + halfLen * s + halfWid * c },
    { x: car.x + halfLen * c + halfWid * s, y: car.y + halfLen * s - halfWid * c },
    { x: car.x - halfLen * c + halfWid * s, y: car.y - halfLen * s - halfWid * c },
    { x: car.x - halfLen * c - halfWid * s, y: car.y - halfLen * s + halfWid * c }
  ];
}

function testSAT(cornersA, cornersB, axes) {
  let minOverlap = Infinity;
  let bestAxis = null;
  for (let i = 0; i < axes.length; i++) {
    const ax = axes[i];
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (let k = 0; k < 4; k++) {
      const pA = cornersA[k].x * ax.x + cornersA[k].y * ax.y;
      if (pA < minA) minA = pA;
      if (pA > maxA) maxA = pA;
      const pB = cornersB[k].x * ax.x + cornersB[k].y * ax.y;
      if (pB < minB) minB = pB;
      if (pB > maxB) maxB = pB;
    }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = ax;
    }
  }
  return { overlap: minOverlap, axis: bestAxis };
}

export function resolveCarCollisions(cars, session, onSpark) {
  const wheelLocals = [
    [ CONSTANTS.LF, -CONSTANTS.WHEEL_Z_FRONT],
    [ CONSTANTS.LF,  CONSTANTS.WHEEL_Z_FRONT],
    [-CONSTANTS.LR, -CONSTANTS.WHEEL_Z_REAR ],
    [-CONSTANTS.LR,  CONSTANTS.WHEEL_Z_REAR ]
  ];

  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    if (a.pitStopTimer > 0) continue;
    const ca = Math.cos(a.heading), sa = Math.sin(a.heading);

    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      if (b.pitStopTimer > 0) continue;
      if (Math.abs(a.zHeight - b.zHeight) > 2.2) continue; // Separate bridge overpass vs underpass!
      const dx = b.x - a.x, dy = b.y - a.y;
      if (dx * dx + dy * dy > 42.0) continue;

      const cb = Math.cos(b.heading), sb = Math.sin(b.heading);

      let wheelBounce = false;
      for (let wa = 0; wa < 4; wa++) {
        const wAx = a.x + wheelLocals[wa][0] * ca - wheelLocals[wa][1] * sa;
        const wAz = a.y + wheelLocals[wa][0] * sa + wheelLocals[wa][1] * ca;
        for (let wb = 0; wb < 4; wb++) {
          const wBx = b.x + wheelLocals[wb][0] * cb - wheelLocals[wb][1] * sb;
          const wBz = b.y + wheelLocals[wb][0] * sb + wheelLocals[wb][1] * cb;
          const wdx = wBx - wAx, wdz = wBz - wAz;
          const wd2 = wdx * wdx + wdz * wdz;
          if (wd2 > 1e-5 && wd2 < 0.72 * 0.72) {
            const wd = Math.sqrt(wd2);
            const nx = wdx / wd, nz = wdz / wd;
            const sep = (0.72 - wd) * 0.55;
            a.x -= nx * sep; a.y -= nz * sep;
            b.x += nx * sep; b.y += nz * sep;
            wheelBounce = true;

            const vAx = a.vx * ca - a.vy * sa, vAz = a.vx * sa + a.vy * ca;
            const vBx = b.vx * cb - b.vy * sb, vBz = b.vx * sb + b.vy * cb;
            const relVn = (vBx - vAx) * nx + (vBz - vAz) * nz;
            if (relVn < 0) {
              const jImp = -(1 + 0.55) * relVn * 0.5;
              const nVAx = vAx - nx * jImp, nVAz = vAz - nz * jImp;
              const nVBx = vBx + nx * jImp, nVBz = vBz + nz * jImp;
              a.vx = Math.max(0, nVAx * ca + nVAz * sa); a.vy = -nVAx * sa + nVAz * ca;
              b.vx = Math.max(0, nVBx * cb + nVBz * sb); b.vy = -nVBx * sb + nVBz * cb;

              if (-relVn > 7.5 && Math.random() < 0.08) {
                const victim = Math.random() < 0.5 ? a : b;
                if (!victim.tire.punctured) {
                  victim.tire.punctured = true;
                  if (victim.isPlayer && session && session.onRadio) {
                    session.onRadio('PUNCTURE FROM WHEEL CONTACT — BOX THIS LAP!', '#ef4444');
                  }
                }
              }
            }
          }
        }
      }

      const cornersA = getOBBCorners(a);
      const cornersB = getOBBCorners(b);
      const axes = [
        { x: ca, y: sa }, { x: -sa, y: ca },
        { x: cb, y: sb }, { x: -sb, y: cb }
      ];
      const sat = testSAT(cornersA, cornersB, axes);
      if (sat) {
        let nx = sat.axis.x, nz = sat.axis.y;
        if (dx * nx + dy * nz < 0) { nx = -nx; nz = -nz; }
        const mA = CONSTANTS.MASS_EMPTY + a.fuel;
        const mB = CONSTANTS.MASS_EMPTY + b.fuel;
        const invA = 1 / mA, invB = 1 / mB;
        const totalInv = invA + invB;

        const sep = sat.overlap + 0.02;
        a.x -= nx * sep * (invA / totalInv);
        a.y -= nz * sep * (invA / totalInv);
        b.x += nx * sep * (invB / totalInv);
        b.y += nz * sep * (invB / totalInv);

        const vAx = a.vx * ca - a.vy * sa, vAz = a.vx * sa + a.vy * ca;
        const vBx = b.vx * cb - b.vy * sb, vBz = b.vx * sb + b.vy * cb;
        const relVn = (vBx - vAx) * nx + (vBz - vAz) * nz;
        if (relVn < 0) {
          const e = 0.28;
          const jImp = -(1 + e) * relVn / totalInv;
          const nVAx = vAx - nx * jImp * invA, nVAz = vAz - nz * jImp * invA;
          const nVBx = vBx + nx * jImp * invB, nVBz = vBz + nz * jImp * invB;
          a.vx = Math.max(0, nVAx * ca + nVAz * sa); a.vy = -nVAx * sa + nVAz * ca;
          b.vx = Math.max(0, nVBx * cb + nVBz * sb); b.vy = -nVBx * sb + nVBz * cb;

          const severity = clamp(-relVn * 0.006, 0.008, 0.14);
          applyDamageFromHit(a, severity, 0.5, 0.4);
          applyDamageFromHit(b, severity, 0.5, 0.4);

          if ((a.isPlayer || b.isPlayer) && (-relVn > 2.2 || wheelBounce)) {
            const pCar = a.isPlayer ? a : b;
            pCar.impactShake = Math.min(1.0, Math.max(pCar.impactShake, -relVn / 16));
            AudioSys.playCrash(Math.max(0.5, -relVn / 10));
            if (onSpark) {
              const mx = (a.x + b.x) * 0.5, mz = (a.y + b.y) * 0.5;
              onSpark(mx, TrackEngine.getHeightAt(mx, mz, a.projIdx) + 0.4, mz, 10);
            }
          }
        }
      }
    }
  }
}
