// =============================================================================
// drivers.js — 20 Fictional Drivers, 13 Skill Ratings, Canvas Flags & Helmets
// =============================================================================

export const DRIVERS = [
  {
    id: 'val_1', name: 'Alex Mercer', code: 'MER', number: 27, teamId: 'valiant', age: 25, nationality: 'GBR',
    flagSpec: { type: 'cross', bg: '#012169', fg: '#ffffff', accent: '#c8102e' },
    helmetDesign: { base: '#f5c518', primary: '#0d47a1', secondary: '#ff1744', pattern: 'twin_stripe' },
    skills: { pace: 93, qualifyingPace: 91, racecraft: 92, overtaking: 90, defending: 89, startReaction: 91, consistency: 90, tireManagement: 94, fuelSaving: 90, wetWeather: 92, aggression: 80, experience: 84, composure: 91 }
  },
  {
    id: 'val_2', name: 'Lucas Moreau', code: 'MOR', number: 21, teamId: 'valiant', age: 23, nationality: 'FRA',
    flagSpec: { type: 'v_tri', colors: ['#0055a4', '#ffffff', '#ef4135'] },
    helmetDesign: { base: '#e2e8f0', primary: '#0d47a1', secondary: '#38bdf8', pattern: 'chevron' },
    skills: { pace: 89, qualifyingPace: 92, racecraft: 87, overtaking: 86, defending: 85, startReaction: 88, consistency: 84, tireManagement: 85, fuelSaving: 86, wetWeather: 87, aggression: 76, experience: 74, composure: 84 }
  },
  {
    id: 'vel_1', name: 'Matteo Rossi', code: 'ROS', number: 16, teamId: 'veloce', age: 26, nationality: 'ITA',
    flagSpec: { type: 'v_tri', colors: ['#009246', '#ffffff', '#ce2b37'] },
    helmetDesign: { base: '#d50000', primary: '#ffffff', secondary: '#ffd600', pattern: 'checkered' },
    skills: { pace: 95, qualifyingPace: 98, racecraft: 92, overtaking: 93, defending: 90, startReaction: 90, consistency: 87, tireManagement: 86, fuelSaving: 85, wetWeather: 89, aggression: 84, experience: 86, composure: 88 }
  },
  {
    id: 'vel_2', name: 'Carlos Bellini', code: 'BEL', number: 55, teamId: 'veloce', age: 29, nationality: 'ESP',
    flagSpec: { type: 'h_tri', colors: ['#aa151b', '#f1bf00', '#aa151b'] },
    helmetDesign: { base: '#111827', primary: '#ffd600', secondary: '#d50000', pattern: 'flame' },
    skills: { pace: 91, qualifyingPace: 90, racecraft: 93, overtaking: 89, defending: 92, startReaction: 89, consistency: 93, tireManagement: 92, fuelSaving: 91, wetWeather: 90, aggression: 78, experience: 92, composure: 94 }
  },
  {
    id: 'aet_1', name: 'Theo Lindqvist', code: 'LIN', number: 1, teamId: 'aether', age: 27, nationality: 'SWE',
    flagSpec: { type: 'nordic', bg: '#006aa7', fg: '#fecc00' },
    helmetDesign: { base: '#121c3a', primary: '#38bdf8', secondary: '#f5c518', pattern: 'wing' },
    skills: { pace: 98, qualifyingPace: 97, racecraft: 97, overtaking: 96, defending: 95, startReaction: 96, consistency: 96, tireManagement: 94, fuelSaving: 92, wetWeather: 97, aggression: 91, experience: 91, composure: 96 }
  },
  {
    id: 'aet_2', name: 'Daniel Navarro', code: 'NAV', number: 11, teamId: 'aether', age: 33, nationality: 'MEX',
    flagSpec: { type: 'v_tri', colors: ['#006847', '#ffffff', '#ce1126'] },
    helmetDesign: { base: '#f5c518', primary: '#006847', secondary: '#121c3a', pattern: 'rings' },
    skills: { pace: 88, qualifyingPace: 85, racecraft: 91, overtaking: 90, defending: 93, startReaction: 87, consistency: 86, tireManagement: 96, fuelSaving: 93, wetWeather: 86, aggression: 77, experience: 96, composure: 89 }
  },
  {
    id: 'sol_1', name: 'Lando Archer', code: 'ARC', number: 4, teamId: 'solstice', age: 25, nationality: 'GBR',
    flagSpec: { type: 'cross', bg: '#012169', fg: '#ffffff', accent: '#c8102e' },
    helmetDesign: { base: '#a3e635', primary: '#18181b', secondary: '#ff6d00', pattern: 'bolt' },
    skills: { pace: 95, qualifyingPace: 96, racecraft: 93, overtaking: 92, defending: 90, startReaction: 89, consistency: 92, tireManagement: 93, fuelSaving: 90, wetWeather: 93, aggression: 81, experience: 85, composure: 90 }
  },
  {
    id: 'sol_2', name: 'Oscar Vance', code: 'VAN', number: 81, teamId: 'solstice', age: 23, nationality: 'AUS',
    flagSpec: { type: 'stars', bg: '#00008b', fg: '#ffffff', accent: '#ff0000' },
    helmetDesign: { base: '#f8fafc', primary: '#ff6d00', secondary: '#0f172a', pattern: 'twin_stripe' },
    skills: { pace: 92, qualifyingPace: 91, racecraft: 93, overtaking: 91, defending: 91, startReaction: 92, consistency: 94, tireManagement: 91, fuelSaving: 89, wetWeather: 89, aggression: 75, experience: 76, composure: 97 }
  },
  {
    id: 'nor_1', name: 'Henrik Halvorsen', code: 'HAL', number: 63, teamId: 'nordic', age: 26, nationality: 'NOR',
    flagSpec: { type: 'nordic', bg: '#ba0c2f', fg: '#ffffff', inner: '#00205b' },
    helmetDesign: { base: '#00e5ff', primary: '#1b2430', secondary: '#ffffff', pattern: 'chevron' },
    skills: { pace: 93, qualifyingPace: 94, racecraft: 90, overtaking: 89, defending: 89, startReaction: 90, consistency: 90, tireManagement: 89, fuelSaving: 88, wetWeather: 91, aggression: 82, experience: 84, composure: 89 }
  },
  {
    id: 'nor_2', name: 'Mikkel Solberg', code: 'SOL', number: 12, teamId: 'nordic', age: 20, nationality: 'DEN',
    flagSpec: { type: 'nordic', bg: '#c60c30', fg: '#ffffff' },
    helmetDesign: { base: '#1e293b', primary: '#e879f9', secondary: '#00e5ff', pattern: 'bolt' },
    skills: { pace: 89, qualifyingPace: 91, racecraft: 85, overtaking: 88, defending: 82, startReaction: 93, consistency: 80, tireManagement: 82, fuelSaving: 83, wetWeather: 88, aggression: 87, experience: 62, composure: 81 }
  },
  {
    id: 'bor_1', name: 'Fernando Vega', code: 'VEG', number: 14, teamId: 'borealis', age: 41, nationality: 'ESP',
    flagSpec: { type: 'h_tri', colors: ['#aa151b', '#f1bf00', '#aa151b'] },
    helmetDesign: { base: '#005b4f', primary: '#facc15', secondary: '#38bdf8', pattern: 'twin_stripe' },
    skills: { pace: 91, qualifyingPace: 89, racecraft: 98, overtaking: 95, defending: 97, startReaction: 97, consistency: 96, tireManagement: 95, fuelSaving: 94, wetWeather: 94, aggression: 86, experience: 99, composure: 98 }
  },
  {
    id: 'bor_2', name: 'Julian Ferris', code: 'FER', number: 18, teamId: 'borealis', age: 25, nationality: 'CAN',
    flagSpec: { type: 'v_tri', colors: ['#ff0000', '#ffffff', '#ff0000'] },
    helmetDesign: { base: '#ffffff', primary: '#005b4f', secondary: '#c6ff00', pattern: 'rings' },
    skills: { pace: 84, qualifyingPace: 82, racecraft: 85, overtaking: 84, defending: 83, startReaction: 90, consistency: 81, tireManagement: 84, fuelSaving: 85, wetWeather: 88, aggression: 79, experience: 83, composure: 80 }
  },
  {
    id: 'kur_1', name: 'Kenji Takahashi', code: 'TAK', number: 22, teamId: 'kuroshio', age: 24, nationality: 'JPN',
    flagSpec: { type: 'circle', bg: '#ffffff', fg: '#bc002d' },
    helmetDesign: { base: '#ffffff', primary: '#d81b60', secondary: '#111827', pattern: 'flame' },
    skills: { pace: 88, qualifyingPace: 90, racecraft: 87, overtaking: 89, defending: 86, startReaction: 88, consistency: 83, tireManagement: 84, fuelSaving: 85, wetWeather: 87, aggression: 88, experience: 79, composure: 82 }
  },
  {
    id: 'kur_2', name: 'Pierre Laurent', code: 'LAU', number: 10, teamId: 'kuroshio', age: 28, nationality: 'FRA',
    flagSpec: { type: 'v_tri', colors: ['#0055a4', '#ffffff', '#ef4135'] },
    helmetDesign: { base: '#0f172a', primary: '#29b6f6', secondary: '#d81b60', pattern: 'chevron' },
    skills: { pace: 87, qualifyingPace: 88, racecraft: 88, overtaking: 87, defending: 88, startReaction: 86, consistency: 88, tireManagement: 87, fuelSaving: 88, wetWeather: 89, aggression: 79, experience: 86, composure: 87 }
  },
  {
    id: 'tit_1', name: 'Devon Kavel', code: 'KAV', number: 23, teamId: 'titan', age: 27, nationality: 'THA',
    flagSpec: { type: 'h_tri', colors: ['#a51931', '#f4f5f8', '#2d2a4a'] },
    helmetDesign: { base: '#1565c0', primary: '#fbbf24', secondary: '#ffffff', pattern: 'wing' },
    skills: { pace: 87, qualifyingPace: 88, racecraft: 88, overtaking: 88, defending: 89, startReaction: 87, consistency: 87, tireManagement: 89, fuelSaving: 87, wetWeather: 86, aggression: 76, experience: 82, composure: 88 }
  },
  {
    id: 'tit_2', name: 'Wei Zhou', code: 'ZHO', number: 24, teamId: 'titan', age: 25, nationality: 'CHN',
    flagSpec: { type: 'stars', bg: '#de2910', fg: '#ffde00', accent: '#ffde00' },
    helmetDesign: { base: '#7e22ce', primary: '#e0f2fe', secondary: '#f59e0b', pattern: 'blocks' },
    skills: { pace: 84, qualifyingPace: 84, racecraft: 85, overtaking: 83, defending: 85, startReaction: 85, consistency: 89, tireManagement: 88, fuelSaving: 90, wetWeather: 84, aggression: 68, experience: 76, composure: 86 }
  },
  {
    id: 'hel_1', name: 'Liam Darcy', code: 'DAR', number: 30, teamId: 'helios', age: 22, nationality: 'NZL',
    flagSpec: { type: 'stars', bg: '#00247d', fg: '#ffffff', accent: '#cc142b' },
    helmetDesign: { base: '#111827', primary: '#34d399', secondary: '#ff4081', pattern: 'bolt' },
    skills: { pace: 86, qualifyingPace: 87, racecraft: 86, overtaking: 88, defending: 85, startReaction: 89, consistency: 84, tireManagement: 83, fuelSaving: 84, wetWeather: 88, aggression: 85, experience: 68, composure: 85 }
  },
  {
    id: 'hel_2', name: 'Tomas Novak', code: 'NOV', number: 6, teamId: 'helios', age: 24, nationality: 'CZE',
    flagSpec: { type: 'h_tri', colors: ['#ffffff', '#d7141a', '#11457e'] },
    helmetDesign: { base: '#f8fafc', primary: '#283593', secondary: '#f87171', pattern: 'checkered' },
    skills: { pace: 82, qualifyingPace: 83, racecraft: 82, overtaking: 81, defending: 83, startReaction: 84, consistency: 83, tireManagement: 84, fuelSaving: 85, wetWeather: 82, aggression: 74, experience: 70, composure: 82 }
  },
  {
    id: 'apx_1', name: 'Rafael Silva', code: 'SIL', number: 31, teamId: 'apex_eng', age: 27, nationality: 'BRA',
    flagSpec: { type: 'circle', bg: '#009c3b', fg: '#ffdf00' },
    helmetDesign: { base: '#00e676', primary: '#1c1f26', secondary: '#facc15', pattern: 'twin_stripe' },
    skills: { pace: 85, qualifyingPace: 86, racecraft: 87, overtaking: 86, defending: 88, startReaction: 86, consistency: 86, tireManagement: 86, fuelSaving: 85, wetWeather: 89, aggression: 84, experience: 83, composure: 85 }
  },
  {
    id: 'apx_2', name: 'Nico Kramer', code: 'KRO', number: 87, teamId: 'apex_eng', age: 35, nationality: 'GER',
    flagSpec: { type: 'h_tri', colors: ['#000000', '#dd0000', '#ffce00'] },
    helmetDesign: { base: '#fde047', primary: '#1c1f26', secondary: '#00e676', pattern: 'rings' },
    skills: { pace: 86, qualifyingPace: 89, racecraft: 87, overtaking: 85, defending: 87, startReaction: 87, consistency: 91, tireManagement: 89, fuelSaving: 91, wetWeather: 88, aggression: 74, experience: 95, composure: 92 }
  }
];

export function getDriverById(id) {
  return DRIVERS.find(d => d.id === id) || DRIVERS[0];
}

// Compute tangible player modifiers from chosen driver's skills (realistic strengths/weaknesses)
export function getPlayerSkillModifiers(driver) {
  const s = driver.skills;
  return {
    tireWearMult: 1.0 - (s.tireManagement - 85) * 0.008,      // 95 -> 8% slower wear; 80 -> 4% faster wear
    fuelBurnMult: 1.0 - (s.fuelSaving - 85) * 0.006,
    qualiGripMult: 1.0 + (s.qualifyingPace - 88) * 0.0022,
    wetGripBonus: (s.wetWeather - 85) * 0.004,
    brakeMod: 1.0 + (s.experience - 85) * 0.0018,
    summaryText: [
      s.tireManagement >= 92 ? '+Tire Preservation' : (s.tireManagement <= 84 ? '-Higher Tire Wear' : null),
      s.qualifyingPace >= 93 ? '+Quali Specialist' : (s.qualifyingPace <= 85 ? '-Quali Deficit' : null),
      s.wetWeather >= 92 ? '+Rain Master' : null,
      s.fuelSaving >= 92 ? '+Fuel Efficiency' : null
    ].filter(Boolean).join(' · ') || 'Balanced All-Rounder'
  };
}

// Draw procedural national flag on a <canvas> (cached as dataURL or direct canvas)
const flagCache = new Map();
export function getFlagDataUrl(driver) {
  if (flagCache.has(driver.id)) return flagCache.get(driver.id);
  const c = document.createElement('canvas');
  c.width = 48; c.height = 32;
  const ctx = c.getContext('2d');
  const f = driver.flagSpec || { type: 'h_tri', colors: ['#334155', '#94a3b8', '#334155'] };

  if (f.type === 'v_tri') {
    for (let i = 0; i < 3; i++) { ctx.fillStyle = f.colors[i]; ctx.fillRect(i * 16, 0, 16, 32); }
  } else if (f.type === 'h_tri') {
    for (let i = 0; i < 3; i++) { ctx.fillStyle = f.colors[i]; ctx.fillRect(0, i * 11, 48, 11); }
  } else if (f.type === 'nordic') {
    ctx.fillStyle = f.bg; ctx.fillRect(0, 0, 48, 32);
    ctx.fillStyle = f.fg; ctx.fillRect(12, 0, 7, 32); ctx.fillRect(0, 12, 48, 8);
    if (f.inner) { ctx.fillStyle = f.inner; ctx.fillRect(14, 0, 3, 32); ctx.fillRect(0, 14, 48, 4); }
  } else if (f.type === 'cross') {
    ctx.fillStyle = f.bg; ctx.fillRect(0, 0, 48, 32);
    ctx.strokeStyle = f.fg; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(48, 32); ctx.moveTo(48, 0); ctx.lineTo(0, 32); ctx.stroke();
    ctx.fillStyle = f.fg; ctx.fillRect(20, 0, 8, 32); ctx.fillRect(0, 12, 48, 8);
    ctx.fillStyle = f.accent; ctx.fillRect(22, 0, 4, 32); ctx.fillRect(0, 14, 48, 4);
  } else if (f.type === 'circle') {
    ctx.fillStyle = f.bg; ctx.fillRect(0, 0, 48, 32);
    ctx.fillStyle = f.fg; ctx.beginPath(); ctx.arc(24, 16, 9, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = f.bg; ctx.fillRect(0, 0, 48, 32);
    ctx.fillStyle = f.fg;
    for (let i = 0; i < 5; i++) ctx.fillRect(8 + i * 8, 6 + (i % 2) * 12, 4, 4);
    ctx.fillStyle = f.accent; ctx.fillRect(6, 6, 6, 6);
  }
  const url = c.toDataURL();
  flagCache.set(driver.id, url);
  return url;
}

// Draw procedural 256x128 Helmet Livery Canvas for 3D helmet sphere mapping
export function drawHelmetCanvas(driver) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const hd = driver.helmetDesign || { base: '#f5c518', primary: '#1e293b', secondary: '#ffffff', pattern: 'twin_stripe' };

  ctx.fillStyle = hd.base;
  ctx.fillRect(0, 0, 256, 128);

  if (hd.pattern === 'twin_stripe') {
    ctx.fillStyle = hd.primary;
    ctx.fillRect(0, 48, 256, 16);
    ctx.fillStyle = hd.secondary;
    ctx.fillRect(0, 36, 256, 8);
    ctx.fillRect(0, 68, 256, 8);
  } else if (hd.pattern === 'chevron') {
    ctx.fillStyle = hd.primary;
    for (let x = 0; x < 256; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x + 24, 64); ctx.lineTo(x, 108); ctx.lineTo(x + 18, 108); ctx.lineTo(x + 42, 64); ctx.lineTo(x + 18, 20); ctx.fill();
    }
    ctx.fillStyle = hd.secondary;
    ctx.fillRect(0, 56, 256, 12);
  } else if (hd.pattern === 'checkered') {
    ctx.fillStyle = hd.primary;
    for (let x = 0; x < 256; x += 16) {
      ctx.fillRect(x, 38, 8, 8);
      ctx.fillRect(x + 8, 46, 8, 8);
    }
    ctx.fillStyle = hd.secondary;
    ctx.fillRect(0, 74, 256, 14);
  } else if (hd.pattern === 'bolt') {
    ctx.fillStyle = hd.primary;
    ctx.fillRect(0, 0, 256, 42);
    ctx.fillStyle = hd.secondary;
    ctx.beginPath(); ctx.moveTo(0, 50); ctx.lineTo(128, 32); ctx.lineTo(256, 62); ctx.lineTo(256, 78); ctx.lineTo(128, 48); ctx.lineTo(0, 66); ctx.fill();
  } else if (hd.pattern === 'flame' || hd.pattern === 'wing') {
    ctx.fillStyle = hd.primary;
    ctx.beginPath(); ctx.moveTo(0, 96); ctx.quadraticCurveTo(64, 30, 128, 86); ctx.quadraticCurveTo(192, 24, 256, 92); ctx.lineTo(256, 128); ctx.lineTo(0, 128); ctx.fill();
    ctx.fillStyle = hd.secondary;
    ctx.fillRect(0, 22, 256, 10);
  } else {
    ctx.fillStyle = hd.primary;
    ctx.fillRect(0, 44, 256, 28);
    ctx.fillStyle = hd.secondary;
    ctx.fillRect(0, 76, 256, 10);
  }

  // Top racing number badge on crown
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(108, 8, 40, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(driver.number), 128, 23);

  return c;
}
