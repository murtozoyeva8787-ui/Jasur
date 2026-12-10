export interface TeamDef {
  id: string;
  name: string;
  code: string;
  driver: string;
  color: string;
  accent: string;
  helmet: string;
}

export type DifficultyKey = 'easy' | 'medium' | 'hard';
export type GamePhase = 'MENU' | 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'RESULTS';
export type CameraMode = 'cockpit' | 'tcam' | 'sidepod' | 'chase' | 'overhead';
export type TrackKey = 'costa' | 'silverstone' | 'monza' | 'spa';

export interface TrackPreset {
  key: TrackKey;
  name: string;
  country: string;
  subtitle: string;
  lengthLabel: string;
  corners: number;
  accent: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hasSea: boolean;
  grassBase: [number, number, number];
  peakColor: [number, number, number];
  curbPrimary: string;
  curbSecondary: string;
  themeStyle: 'riviera' | 'parkland' | 'monza' | 'alpine';
}

export const TRACK_PRESETS: Record<TrackKey, TrackPreset> = {
  costa: {
    key: 'costa',
    name: 'Costa Azzurra GP',
    country: 'Riviera',
    subtitle: 'Golden-hour coastal circuit, harbor sweepers & elevation',
    lengthLabel: '2.3 KM',
    corners: 13,
    accent: '#f59e0b',
    skyZenith: '#1e3a8a',
    skyMid: '#2563eb',
    skyHorizon: '#fef08a',
    fogColor: 0xc4d8eb,
    fogDensity: 0.00088,
    sunColor: 0xffdfab,
    sunIntensity: 2.95,
    hemiSky: 0x93c5fd,
    hemiGround: 0x6b5b3e,
    hasSea: true,
    grassBase: [0.22, 0.40, 0.16],
    peakColor: [0.56, 0.50, 0.36],
    curbPrimary: '#e11d48',
    curbSecondary: '#f8fafc',
    themeStyle: 'riviera'
  },
  silverstone: {
    key: 'silverstone',
    name: 'Silverstone Apex',
    country: 'United Kingdom',
    subtitle: 'High-speed Copse, Maggotts-Becketts Esses & Hangar blast',
    lengthLabel: '2.6 KM',
    corners: 14,
    accent: '#38bdf8',
    skyZenith: '#334155',
    skyMid: '#64748b',
    skyHorizon: '#cbd5e1',
    fogColor: 0x94a3b8,
    fogDensity: 0.00105,
    sunColor: 0xf8fafc,
    sunIntensity: 2.45,
    hemiSky: 0xbae6fd,
    hemiGround: 0x3f4d36,
    hasSea: false,
    grassBase: [0.16, 0.36, 0.15],
    peakColor: [0.30, 0.42, 0.24],
    curbPrimary: '#dc2626',
    curbSecondary: '#f1f5f9',
    themeStyle: 'parkland'
  },
  monza: {
    key: 'monza',
    name: 'Autodromo Veloci',
    country: 'Italy',
    subtitle: 'Temple of Speed: slipstream straights, chicanes & Parabolica',
    lengthLabel: '2.7 KM',
    corners: 11,
    accent: '#10b981',
    skyZenith: '#1d4ed8',
    skyMid: '#38bdf8',
    skyHorizon: '#fde68a',
    fogColor: 0xbfd9ea,
    fogDensity: 0.00082,
    sunColor: 0xffe4b5,
    sunIntensity: 2.85,
    hemiSky: 0x93c5fd,
    hemiGround: 0x4b5320,
    hasSea: false,
    grassBase: [0.17, 0.34, 0.14],
    peakColor: [0.42, 0.44, 0.28],
    curbPrimary: '#16a34a',
    curbSecondary: '#ef4444',
    themeStyle: 'monza'
  },
  spa: {
    key: 'spa',
    name: 'Ardennes Forest GP',
    country: 'Belgium',
    subtitle: 'Steep Raidillon climb, Pouhon sweepers & forest mist',
    lengthLabel: '2.9 KM',
    corners: 15,
    accent: '#e11d48',
    skyZenith: '#1e293b',
    skyMid: '#475569',
    skyHorizon: '#94a3b8',
    fogColor: 0x8fa3b8,
    fogDensity: 0.00118,
    sunColor: 0xfde68a,
    sunIntensity: 2.55,
    hemiSky: 0x94a3b8,
    hemiGround: 0x2d3b2b,
    hasSea: false,
    grassBase: [0.14, 0.29, 0.14],
    peakColor: [0.36, 0.39, 0.42],
    curbPrimary: '#facc15',
    curbSecondary: '#dc2626',
    themeStyle: 'alpine'
  }
};

export const TRACK_LIST: TrackPreset[] = [
  TRACK_PRESETS.costa,
  TRACK_PRESETS.silverstone,
  TRACK_PRESETS.monza,
  TRACK_PRESETS.spa
];

export interface DifficultyConfig {
  aiSpeedMult: number;
  aiSkillBase: number;
  aiSkillSpread: number;
  mistakeChance: number;
}

export const TEAMS: TeamDef[] = [
  { id: 'veloce',   name: 'Veloce Corsa',  code: 'ROS', driver: 'M. Rossi',     color: '#e11d48', accent: '#fda4af', helmet: '#ffffff' },
  { id: 'apex',     name: 'Apex Silver',   code: 'VAN', driver: 'L. Vance',     color: '#2563eb', accent: '#93c5fd', helmet: '#facc15' },
  { id: 'stratos',  name: 'Stratos GP',    code: 'SAT', driver: 'K. Sato',      color: '#10b981', accent: '#6ee7b7', helmet: '#f8fafc' },
  { id: 'helios',   name: 'Helios Racing', code: 'LIN', driver: 'T. Lindqvist', color: '#f59e0b', accent: '#fde68a', helmet: '#1e293b' },
  { id: 'cobalt',   name: 'Cobalt Works',  code: 'MOR', driver: 'A. Moreau',    color: '#06b6d4', accent: '#a5f3fc', helmet: '#fb7185' },
  { id: 'obsidian', name: 'Obsidian Aero', code: 'KOV', driver: 'D. Kovacs',    color: '#8b5cf6', accent: '#ddd6fe', helmet: '#38bdf8' },
  { id: 'titan',    name: 'Titan Force',   code: 'ALV', driver: 'R. Alvarez',   color: '#14b8a6', accent: '#99f6e4', helmet: '#fde047' },
  { id: 'zenith',   name: 'Zenith Works',  code: 'MER', driver: 'J. Mercer',    color: '#ec4899', accent: '#fbcfe8', helmet: '#e2e8f0' }
];

export const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  easy:   { aiSpeedMult: 0.85, aiSkillBase: 0.84, aiSkillSpread: 0.08, mistakeChance: 0.24 },
  medium: { aiSpeedMult: 0.94, aiSkillBase: 0.91, aiSkillSpread: 0.08, mistakeChance: 0.14 },
  hard:   { aiSpeedMult: 1.01, aiSkillBase: 0.97, aiSkillSpread: 0.06, mistakeChance: 0.06 }
};

export interface LeaderboardEntry {
  code: string;
  name: string;
  teamName: string;
  color: string;
  isPlayer: boolean;
  gapText: string;
  bestLap: number;
  finishTime: number;
}

export interface MinimapDot {
  x: number;
  z: number;
  color: string;
  isPlayer: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  trackKey: TrackKey;
  position: number;
  lap: number;
  totalLaps: number;
  currentLapTime: number;
  bestLapTime: number;
  speedKmh: number;
  gear: string;
  rpmRatio: number;
  drsCharge: number;
  drsActive: boolean;
  tireHealth: number;
  inPitStop: boolean;
  pitTimer: number;
  litLights: number;
  lightsGreen: boolean;
  showLights: boolean;
  bannerText: string | null;
  cameraMode: CameraMode;
  watchTargetName: string | null;
  inSlipstream: boolean;
  gForceLat: number;
  skillFeed: { id: number; label: string; points: number }[];
  totalScore: number;
  leaderboard: LeaderboardEntry[];
  minimapDots: MinimapDot[];
}

export interface ControlInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  drs: boolean;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
