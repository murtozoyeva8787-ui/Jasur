// =============================================================================
// config.js — Simulation Constants, Compounds (incl. Inter/Wet), Weather, Points
// =============================================================================

export const CONSTANTS = {
  DT: 1 / 120,                  // Fixed physics timestep (120 Hz)
  GRAVITY: 9.81,                // m/s^2

  // Real-world F1 scale (meters, kg)
  CAR_LENGTH: 5.5,
  CAR_WIDTH: 2.0,
  WHEELBASE: 3.6,
  LF: 1.95,
  LR: 1.65,
  WHEEL_Z_FRONT: 0.85,
  WHEEL_Z_REAR: 0.82,
  TRACK_WIDTH: 1.67,
  CG_HEIGHT: 0.28,
  MASS_EMPTY: 800,
  FUEL_PER_LAP: 1.75,
  WHEEL_RADIUS_F: 0.33,
  WHEEL_RADIUS: 0.36,

  // 4-Corner Spring-Damper Suspension (5 cm travel + floor anti-clip clamp)
  SUSP_REST_TRAVEL: 0.0,
  SUSP_MAX_TRAVEL: 0.025,
  SUSP_SPRING_K: 195000,
  SUSP_DAMPER_C: 14500,
  MIN_FLOOR_CLEARANCE: 0.028,

  // Steering & Progressive Input Ramping
  MAX_STEER_LOW_DEG: 20.0,
  MAX_STEER_HIGH_DEG: 2.6,
  STEER_SPEED_HALF: 30.0,
  STEER_RAMP_RATE: 2.6,
  STEER_RETURN_RATE: 4.1,
  THROTTLE_RAMP_UP: 3.5,
  THROTTLE_RAMP_DN: 6.0,
  BRAKE_RAMP_UP: 3.6,
  BRAKE_RAMP_DN: 6.2,

  // Aerodynamics baseline
  DOWNFORCE_COEFF: 2.75,
  AERO_FRONT_SPLIT: 0.42,
  DRAG_COEFF: 1.04,
  DRS_DRAG_FACTOR: 0.855,

  // Powertrain (8-speed gearbox, 4000-15000 RPM)
  ENGINE_PEAK_TORQUE: 625,
  DRIVETRAIN_EFF: 0.92,
  RPM_MIN: 4000,
  RPM_MAX: 15000,
  RPM_UPSHIFT: 13650,
  RPM_DOWNSHIFT: 8250,
  GEAR_RATIOS: [18.2, 13.1, 10.2, 8.35, 7.15, 6.32, 5.72, 5.22],

  // Brakes
  MAX_BRAKE_FORCE: 23800,
  BRAKE_BIAS_FRONT: 0.615,

  // Pacejka Tire Curve & Surface Grip
  PACEJKA_B: 12.5,
  PACEJKA_C: 1.30,
  PACEJKA_E: 0.08,
  GRIP_GRASS: 0.40,
  GRIP_GRAVEL: 0.32,
  GRIP_CURB: 0.92,

  // Pit Lane & Recovery
  PIT_SPEED_LIMIT_MS: 80 / 3.6,
  PIT_STOP_DURATION: 2.65,
  STUCK_RECOVERY_SEC: 4.0,
  MAX_OFFTRACK_DIST: 80.0,
  RECOVERY_PENALTY_SEC: 2
};

export const COMPOUNDS = {
  SOFT:   { name: 'SOFT',   code: 'S', color: '#e10600', grip: 1.78, wearRate: 0.00024, optTemp: 95,  wetCap: 0.25 },
  MEDIUM: { name: 'MEDIUM', code: 'M', color: '#f5c518', grip: 1.68, wearRate: 0.00014, optTemp: 98,  wetCap: 0.28 },
  HARD:   { name: 'HARD',   code: 'H', color: '#f1f5f9', grip: 1.59, wearRate: 0.000085, optTemp: 102, wetCap: 0.30 },
  INTER:  { name: 'INTER',  code: 'I', color: '#22c55e', grip: 1.48, wearRate: 0.00016, optTemp: 75,  wetCap: 0.72 },
  WET:    { name: 'WET',    code: 'W', color: '#0ea5e9', grip: 1.38, wearRate: 0.00012, optTemp: 65,  wetCap: 1.00 }
};

export const WEATHER_PRESETS = {
  DRY:        { label: 'Dry',        targetWetness: 0.00, rainRate: 0.0,  spray: 0.0, skyDim: 1.00 },
  LIGHT_RAIN: { label: 'Light Rain', targetWetness: 0.48, rainRate: 0.45, spray: 0.55, skyDim: 0.78 },
  HEAVY_RAIN: { label: 'Heavy Rain', targetWetness: 0.95, rainRate: 1.00, spray: 1.00, skyDim: 0.58 }
};

export const POINTS_SYSTEM = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export const DEFAULT_SETUP = {
  frontWing: 50,      // 0..100
  rearWing: 50,       // 0..100
  brakeBalance: 60,   // 52..68 (% front)
  diff: 65,           // 30..100 (%)
  tirePressure: 50,   // 0..100
  gearRatio: 50       // 0..100 (short accel -> tall top speed)
};

export const QUALITY_PRESETS = {
  LOW:    { maxDpr: 1.0, shadows: false, shadowRes: 512,  trees: 110, crowd: 150, mirrorRate: 4, far: 3600 },
  MEDIUM: { maxDpr: 1.5, shadows: true,  shadowRes: 1024, trees: 220, crowd: 320, mirrorRate: 2, far: 4000 },
  HIGH:   { maxDpr: 2.0, shadows: true,  shadowRes: 2048, trees: 360, crowd: 520, mirrorRate: 1, far: 4000 }
};

export const DIFFICULTY_PRESETS = {
  EASY:   { label: 'Easy (High TC)',   tcLevel: 0.90, aiMultiplier: 0.955 },
  MEDIUM: { label: 'Medium (Mid TC)',  tcLevel: 0.55, aiMultiplier: 0.995 },
  HARD:   { label: 'Hard (Pro)',       tcLevel: 0.15, aiMultiplier: 1.028 }
};

export function clamp(val, min, max) {
  return val < min ? min : (val > max ? max : val);
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function formatTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
}

export function formatSec(sec) {
  if (sec == null || !isFinite(sec)) return '--.--';
  return sec.toFixed(2);
}
