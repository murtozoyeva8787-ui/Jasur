// =============================================================================
// ai.js — 13-Skill Data-Driven AI (Pace, Racecraft, Wet Strategy, Mistakes)
// =============================================================================

import { CONSTANTS, clamp } from './config.js';
import { TrackEngine } from './tracks.js';
import { recoverCarToTrack } from './physics.js';

export function computeAiControl(car, allCars, session, dt) {
  if (car.stuckTimer > CONSTANTS.STUCK_RECOVERY_SEC || Math.abs(car.lateral) > CONSTANTS.MAX_OFFTRACK_DIST) {
    recoverCarToTrack(car, true, null);
    return { steer: 0, throttle: 0.4, brake: 0, drs: false };
  }

  const sk = car.driverCfg && car.driverCfg.skills ? car.driverCfg.skills : {};
  const paceSkill = sk.pace || 86;
  const racecraftSkill = sk.racecraft || 86;
  const overtakingSkill = sk.overtaking || 85;
  const defendingSkill = sk.defending || 85;
  const consistencySkill = sk.consistency || 86;
  const composureSkill = sk.composure || 86;
  const wetSkill = sk.wetWeather || 86;
  const aggrNorm = (sk.aggression || 78) / 100;
  const expSkill = sk.experience || 84;

  const wetness = session.wetness || 0;

  // Rain & Mandatory 2-Compound Pit Strategy
  if (session.mode === 'RACING' && car.lap < session.totalLaps) {
    const comp = car.tire.compound;
    if (wetness >= 0.68 && comp !== 'WET') {
      car.pitBoxRequested = true; car.pitNextCompound = 'WET';
    } else if (wetness >= 0.30 && wetness < 0.68 && comp !== 'INTER' && comp !== 'WET') {
      car.pitBoxRequested = true; car.pitNextCompound = 'INTER';
    } else if (wetness < 0.18 && (comp === 'INTER' || comp === 'WET')) {
      car.pitBoxRequested = true; car.pitNextCompound = 'SOFT';
    } else if (!car.pitBoxRequested && wetness < 0.25 && (car.tire.wear > 0.64 || car.tire.punctured || (car.lap >= Math.max(2, session.totalLaps - 1) && car.usedCompounds.length < 2))) {
      car.pitBoxRequested = true;
      car.pitNextCompound = comp === 'SOFT' ? 'MEDIUM' : (comp === 'MEDIUM' ? 'HARD' : 'SOFT');
    }
  }

  const inPitApproach = car.pitBoxRequested && (car.frac > TrackEngine.pitZones.entryStartFrac || car.frac < TrackEngine.pitZones.boxFrac + 0.025);
  if (inPitApproach || car.inPitLane) {
    const boxS = TrackEngine.pitZones.boxFrac * TrackEngine.totalLength + (car.id % 10) * 18;
    const distToBox = boxS - car.s;
    if (car.inPitLane && Math.abs(distToBox) < 2.2 && car.pitBoxRequested) {
      car.pitStopTimer = CONSTANTS.PIT_STOP_DURATION;
      return { steer: 0, throttle: 0, brake: 1, drs: false };
    }
  }

  let targetOffset = 0, throttleCap = 1.0, underPressure = false;
  for (let i = 0; i < allCars.length; i++) {
    const o = allCars[i];
    if (o === car) continue;
    let ds = o.s - car.s;
    if (ds < -TrackEngine.totalLength * 0.5) ds += TrackEngine.totalLength;
    if (ds > TrackEngine.totalLength * 0.5) ds -= TrackEngine.totalLength;

    // Attack car ahead (overtaking + aggression + racecraft)
    if (ds > 2.6 && ds < 28) {
      const dLat = o.lateral - car.lateral;
      if (Math.abs(dLat) < 3.5) {
        const passBias = (overtakingSkill - 70) / 30;
        targetOffset = o.lateral > 0 ? -(3.2 + passBias * 0.5) : (3.2 + passBias * 0.5);
        const safeGap = 8.8 - aggrNorm * 2.2 - (racecraftSkill - 80) * 0.05;
        if (ds < safeGap) throttleCap = Math.min(throttleCap, 0.78 + aggrNorm * 0.14);
      }
    }
    // Defend inside line if faster rival closes in from behind
    if (ds < -1.5 && ds > -14) {
      underPressure = true;
      if (targetOffset === 0 && defendingSkill >= 84 && Math.abs(o.lateral - car.lateral) < 2.6) {
        const nextSample = TrackEngine.sampleAtS(car.s + 38);
        targetOffset = -Math.sign(nextSample.curvature || 1) * 2.1; // Protect apex inside line
      }
    }
  }

  // Consistency & Composure under pressure govern mistakes
  car.aiMistakeTimer -= dt;
  const consistFactor = clamp((104 - consistencySkill) / 28, 0.25, 1.8);
  const pressureFactor = underPressure ? clamp((102 - composureSkill) / 24, 0.5, 1.9) : 1.0;
  const wetMistakeBoost = 1 + wetness * clamp((105 - wetSkill) / 30, 0.2, 1.6);
  if (car.aiMistakeTimer <= 0 && Math.random() < 0.0022 * consistFactor * pressureFactor * wetMistakeBoost * (1 + car.tire.wear * 1.8)) {
    car.aiMistakeTimer = 0.60;
    car.aiMistakeVal = (Math.random() - 0.5) * (0.042 * consistFactor);
  }
  if (car.aiMistakeTimer <= 0) car.aiMistakeVal = 0;

  car.aiTargetOffset += (targetOffset - car.aiTargetOffset) * Math.min(1, 2.7 * dt);

  const lookDist = clamp(10 + car.speed * 0.34, 13, 34);
  const targetSample = TrackEngine.sampleAtS(car.s + lookDist);
  const apexTightness = 165 + (expSkill - 80) * 1.4;
  const apexBias = targetOffset === 0 ? -Math.sign(targetSample.curvature) * Math.min(3.1, Math.abs(targetSample.curvature) * apexTightness) : car.aiTargetOffset;
  const maxLane = Math.max(3.8, TrackEngine.halfWidth - 1.5);
  const laneOff = inPitApproach ? 13.5 : clamp(apexBias, -maxLane, maxLane);

  const tx = targetSample.x + targetSample.nx * laneOff;
  const ty = targetSample.y + targetSample.ny * laneOff;
  const dx = tx - car.x, dy = ty - car.y;
  const cosH = Math.cos(car.heading), sinH = Math.sin(car.heading);
  const localX = dx * cosH + dy * sinH;
  const localY = -dx * sinH + dy * cosH;

  const angleToTarget = Math.atan2(localY, Math.max(2, localX));
  const purePursuitSteer = clamp(angleToTarget * 2.1, -1, 1);

  const vSafe = Math.max(5.0, car.vx);
  const bodySlip = Math.atan2(car.vy, vSafe);
  const estAlphaR = -Math.atan2(car.vy - CONSTANTS.LR * car.yawRate, vSafe);
  const excessRearSlip = Math.sign(estAlphaR) * Math.max(0, Math.abs(estAlphaR) - 0.105);
  const excessYaw = clamp(car.yawRate - targetSample.curvature * car.speed, -0.5, 0.5);

  const steerCmd = clamp(
    purePursuitSteer * 1.15 +
    clamp(bodySlip * 0.25, -0.08, 0.08) -
    excessRearSlip * 1.8 -
    excessYaw * 0.12 +
    car.aiMistakeVal,
    -1, 1
  );

  const spIdx = Math.floor(((car.s + Math.min(26, car.speed * 0.35)) % TrackEngine.totalLength) / TrackEngine.totalLength * TrackEngine.samples.length);
  const diffMult = session.diffAiMult || 1.0;
  const wetPaceFactor = wetness > 0.05 ? (1 - wetness * clamp(0.24 - (wetSkill - 75) * 0.004, 0.08, 0.28)) : 1.0;
  const skillPace = 0.94 + (car.aiPace - 0.975) * 1.8 + (paceSkill - 88) * 0.0022;
  let vTarget = TrackEngine.speedProfile[spIdx] * diffMult * skillPace * wetPaceFactor;

  if (inPitApproach || car.inPitLane) vTarget = Math.min(vTarget, CONSTANTS.PIT_SPEED_LIMIT_MS - 1.0);
  if (session.safetyCarActive) vTarget = Math.min(vTarget, 38.0);
  else if (session.vscActive) vTarget = Math.min(vTarget, 50.0);
  if (Math.abs(estAlphaR) > 0.11) throttleCap = Math.min(throttleCap, 0.52);

  let throttle = 0, brake = 0;
  const vDiff = vTarget - car.speed;
  if (vDiff > 1.2) throttle = Math.min(throttleCap, vDiff * 0.28);
  else if (vDiff < -1.8) brake = Math.min(1.0, (-vDiff) * 0.14);
  else throttle = Math.min(throttleCap, 0.25);

  return { steer: steerCmd, throttle, brake, drs: car.drsAvailable && TrackEngine.isDrsZone(car.frac) && brake < 0.05 };
}
