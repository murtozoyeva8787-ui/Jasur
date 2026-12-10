// =============================================================================
// tracks.js — 10 Distinct Circuits in TRACKS[], Splines, Height-Field, Colliders & Scenery
// =============================================================================

const THREE = window.THREE;

export const TRACKS = [
  // 1. Temple of Speed (Italy-inspired: ultra-long straights, chicanes, banked curve)
  {
    id: 'temple_speed',
    name: 'Autodromo della Velocità',
    country: 'Italy',
    description: 'The Temple of Speed: flat-out straights over 330 km/h, heavy Rettifilo braking chicanes, and a banked sweeping curve.',
    lengthMeters: 5790,
    roadHalfWidth: 7.0,
    defaultLaps: 5,
    lapRecord: { time: '1:21.046', driver: 'Matteo Rossi' },
    scenery: 'park',
    mood: 'sun',
    weatherProfile: { rainChance: 0.15, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#16356b', skyMid: '#4f8fcb', skyBot: '#d9eaf4', fogColor: 0x99c3e2,
      grassBase: '#244b24', grassLight: '#31622c', grassDark: '#193719',
      asphalt: '#22262e', curbA: '#009246', curbB: '#f8fafc', sunColor: 0xfff7ed, sunPos: [150, 210, 95], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.165 }, { startFrac: 0.560, endFrac: 0.710 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.18, 0.74, 0.95],
    bridgeFracs: [0.12, 0.64],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'Prima Chicane', frac: 0.19, apexKmh: 76 },
      { num: 2, name: 'Curva Sopraelevata', frac: 0.30, apexKmh: 215 },
      { num: 3, name: 'Variante Roggia', frac: 0.42, apexKmh: 92 },
      { num: 4, name: 'Lesmo Uno', frac: 0.50, apexKmh: 168 },
      { num: 5, name: 'Ascari Esses', frac: 0.75, apexKmh: 185 },
      { num: 6, name: 'Parabolica', frac: 0.88, apexKmh: 205 }
    ],
    waypoints: [
      [  40,   0, 0, 0.00], [ 240,   0, 0, 0.00], [ 460,   0, 0, 0.00], [ 620,   0, 0, 0.00],
      [ 660,  35, 0, 0.00], [ 625,  60, 0, 0.00], [ 665,  95, 1, 0.05], // Prima Chicane
      [ 740, 195, 2, 0.12], [ 690, 310, 2, 0.14], [ 550, 345, 2, 0.06], // Banked Sopraelevata
      [ 400, 310, 3, 0.00], [ 330, 355, 3, 0.03], [ 270, 315, 3, 0.00], // Variante Roggia
      [ 190, 235, 4, 0.04], [ 110, 275, 4, 0.04],
      [ -40, 340, 2, 0.00], [-240, 390, 1, 0.00], [-420, 415, 0, 0.00], // Back DRS Straight
      [-510, 365, 0, 0.02], [-470, 290, 0, -0.02], [-530, 215, 0, 0.03], // Ascari
      [-515,  95, 0, 0.07], [-430,  15, 0, 0.06],                        // Parabolica
      [-280,   0, 0, 0.00], [-120,   0, 0, 0.00]
    ]
  },

  // 2. Narrow Harbor Street Circuit with Tunnel (Monaco-inspired)
  {
    id: 'harbor_tunnel',
    name: 'Principauté Marina',
    country: 'Monaco',
    description: 'Razor-thin harbor barriers, slow Grand Hotel hairpin, casino sweep, and a fast lit underwater tunnel.',
    lengthMeters: 3340,
    roadHalfWidth: 5.5,
    defaultLaps: 6,
    lapRecord: { time: '1:12.909', driver: 'Matteo Rossi' },
    scenery: 'harbor',
    mood: 'sun',
    weatherProfile: { rainChance: 0.18, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#15437c', skyMid: '#589cd6', skyBot: '#d6ebf7', fogColor: 0x9ac6e4,
      grassBase: '#334155', grassLight: '#475569', grassDark: '#1e293b',
      asphalt: '#282c36', curbA: '#e10600', curbB: '#f8fafc', sunColor: 0xfff5e4, sunPos: [140, 195, -80], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.120 }],
    pitZones: { entryStartFrac: 0.895, entryEndFrac: 0.940, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.35, 0.72, 0.95],
    bridgeFracs: [0.09],
    tunnelRange: { startFrac: 0.45, endFrac: 0.59 },
    isFigure8: false,
    corners: [
      { num: 1, name: 'Sainte Marina', frac: 0.14, apexKmh: 98 },
      { num: 2, name: 'Casino Square', frac: 0.25, apexKmh: 130 },
      { num: 3, name: 'Grand Hotel Hairpin', frac: 0.36, apexKmh: 52 },
      { num: 4, name: 'Harbor Tunnel', frac: 0.52, apexKmh: 265 },
      { num: 5, name: 'Quai Chicane', frac: 0.66, apexKmh: 82 },
      { num: 6, name: 'Rascasse', frac: 0.86, apexKmh: 68 }
    ],
    waypoints: [
      [  25,   0,  0, 0.00], [ 145,   0,  0, 0.00], [ 240,   0,  0, 0.00],
      [ 275,  38,  4, 0.02], [ 245, 115, 11, 0.02], [ 165, 145, 14, 0.03], // Uphill Casino
      [  85, 130, 12, 0.02], [  40, 185,  8, 0.03], [ 105, 225,  5, 0.02], // Hairpin
      [ 205, 250,  2, 0.02], [ 195, 330,  0, 0.01], [  75, 345,  0, 0.00], // Tunnel fast curve
      [ -75, 340,  0, 0.00], [-145, 305,  0, 0.02], [-185, 335,  0, 0.02], // Quai Chicane
      [-265, 305,  0, 0.02], [-275, 215,  0, 0.02], [-210, 165,  0, 0.02],
      [-265, 100,  0, 0.02], [-290,  25,  0, 0.02], [-215,   0,  0, 0.00], // Rascasse
      [-100,   0,  0, 0.00]
    ]
  },

  // 3. Long Forest Elevation Circuit with Rain Chance (Spa-inspired)
  {
    id: 'ardennes_forest',
    name: 'Circuit des Ardennes',
    country: 'Belgium',
    description: '7.0 km forest epic with massive elevation changes, steep uphill compression, ultra-fast sector 2, and frequent rain.',
    lengthMeters: 7000,
    roadHalfWidth: 6.75,
    defaultLaps: 4,
    lapRecord: { time: '1:44.701', driver: 'Theo Lindqvist' },
    scenery: 'forest',
    mood: 'overcast',
    weatherProfile: { rainChance: 0.65, defaultWeather: 'LIGHT_RAIN' },
    theme: {
      skyTop: '#243548', skyMid: '#5f7791', skyBot: '#b6c7d6', fogColor: 0x8ea3b8,
      grassBase: '#1e4222', grassLight: '#28562b', grassDark: '#153118',
      asphalt: '#22262c', curbA: '#facc15', curbB: '#dc2626', sunColor: 0xe2e8f0, sunPos: [100, 175, 120], isNight: false
    },
    drsZones: [{ startFrac: 0.165, endFrac: 0.285 }, { startFrac: 0.012, endFrac: 0.085 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.14, 0.55, 0.95],
    bridgeFracs: [0.11, 0.66],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'La Source Hairpin', frac: 0.09, apexKmh: 72 },
      { num: 2, name: 'Raidillon Compression', frac: 0.15, apexKmh: 278 },
      { num: 3, name: 'Les Combes', frac: 0.30, apexKmh: 124 },
      { num: 4, name: 'Pouhon Double Left', frac: 0.52, apexKmh: 232 },
      { num: 5, name: 'Blanchimont', frac: 0.78, apexKmh: 286 },
      { num: 6, name: 'Bus Stop Chicane', frac: 0.91, apexKmh: 80 }
    ],
    waypoints: [
      [  40,   0,  0, 0.00], [ 220,   0,  0, 0.00], [ 340,   0,  0, 0.00],
      [ 395,  45,  0, 0.02], [ 345,  95,  0, 0.02], // La Source
      [ 250, 150, 14, 0.05], [ 290, 250, 26, 0.06], [ 430, 340, 28, 0.00], // Raidillon -> Kemmel straight
      [ 595, 425, 29, 0.00], [ 670, 500, 26, 0.03], [ 595, 575, 22, 0.04], // Les Combes
      [ 445, 555, 18, 0.03], [ 320, 625, 14, 0.05], [ 175, 655, 10, 0.06], // Pouhon
      [  15, 610,  7, 0.04], [-145, 565,  5, 0.02], [-305, 520,  3, 0.03], // Stavelot
      [-455, 435,  2, 0.05], [-525, 315,  1, 0.04], [-490, 185,  0, 0.02], // Blanchimont
      [-395,  95,  0, 0.02], [-375,  30,  0, 0.00], [-305,   0,  0, 0.00], // Bus Stop
      [-140,   0,  0, 0.00]
    ]
  },

  // 4. Figure-Eight Crossover Bridge Circuit (Suzuka-inspired)
  {
    id: 'sakura_fig8',
    name: 'Sakura Figure-Eight',
    country: 'Japan',
    description: 'Iconic figure-eight layout featuring a genuine elevated bridge crossover, rapid S-curves, and sweeping spoon turn.',
    lengthMeters: 5800,
    roadHalfWidth: 6.5,
    defaultLaps: 5,
    lapRecord: { time: '1:30.983', driver: 'Kenji Takahashi' },
    scenery: 'figure8',
    mood: 'sun',
    weatherProfile: { rainChance: 0.32, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#1b3b6f', skyMid: '#639cd9', skyBot: '#ddecf5', fogColor: 0xa2c5e0,
      grassBase: '#274f28', grassLight: '#366832', grassDark: '#1b3a1d',
      asphalt: '#242832', curbA: '#dc2626', curbB: '#ffffff', sunColor: 0xfff8eb, sunPos: [130, 200, 105], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.115 }, { startFrac: 0.675, endFrac: 0.785 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.21, 0.82, 0.95],
    bridgeFracs: [0.10],
    tunnelRange: null,
    isFigure8: true,
    corners: [
      { num: 1, name: 'First Sweep', frac: 0.13, apexKmh: 205 },
      { num: 2, name: 'Sakura Esses', frac: 0.25, apexKmh: 175 },
      { num: 3, name: 'Degner Bridge', frac: 0.38, apexKmh: 162 },
      { num: 4, name: 'Hairpin', frac: 0.49, apexKmh: 68 },
      { num: 5, name: 'Spoon Curve', frac: 0.62, apexKmh: 155 },
      { num: 6, name: '130R Blast', frac: 0.80, apexKmh: 285 }
    ],
    // Clean single-crossing figure-eight: Overpass (y=12.5m) at (0, 180) over Underpass (y=0m) at (0, 180)
    waypoints: [
      [  40,   0,  0.0, 0.00], [ 210,   0,  0.0, 0.00], [ 370,   0,  0.0, 0.00],
      [ 475,  55,  1.5, 0.04], [ 480, 175,  3.5, 0.04], [ 395, 275,  5.5, 0.03], // First sweep & Esses
      [ 295, 245,  7.5, -0.02], [ 205, 275,  9.5, 0.02], [ 110, 230, 11.5, 0.00],
      [   0, 180, 12.5, 0.00], [-115, 130, 10.5, 0.00],                          // OVERPASS BRIDGE
      [-235,  75,  5.5, 0.03], [-385,  55,  1.5, 0.04], [-485, 145,  0.0, 0.05], // Hairpin -> Spoon
      [-455, 275,  0.0, 0.05], [-315, 325,  0.0, 0.03], [-165, 275,  0.0, 0.00],
      [ -80, 225,  0.0, 0.00], [   0, 180,  0.0, 0.00], [  85, 125,  0.0, 0.00], // UNDERPASS
      [  65,  55,  0.0, 0.02], [-15,  12,  0.0, 0.02]                             // 130R -> Chicane -> Start Straight
    ]
  },

  // 5. Classic British Sweeping Circuit (Silverstone-inspired)
  {
    id: 'albion_classic',
    name: 'Albion Heritage Circuit',
    country: 'Great Britain',
    description: 'High-speed classic British airfield circuit with flowing Abbey sweep, Maggotts-Becketts complex, and long Hangar straight.',
    lengthMeters: 5890,
    roadHalfWidth: 7.0,
    defaultLaps: 5,
    lapRecord: { time: '1:27.097', driver: 'Alex Mercer' },
    scenery: 'classic',
    mood: 'overcast',
    weatherProfile: { rainChance: 0.45, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#2a4160', skyMid: '#6d8ca8', skyBot: '#cbd9e4', fogColor: 0x9ab0c4,
      grassBase: '#275229', grassLight: '#336834', grassDark: '#1c3e1e',
      asphalt: '#24272f', curbA: '#dc2626', curbB: '#f1f5f9', sunColor: 0xf1f5f9, sunPos: [120, 185, 90], isNight: false
    },
    drsZones: [{ startFrac: 0.175, endFrac: 0.285 }, { startFrac: 0.575, endFrac: 0.720 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.34, 0.88, 0.96],
    bridgeFracs: [0.10, 0.65],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'Abbey Fast Right', frac: 0.11, apexKmh: 258 },
      { num: 2, name: 'Village Loop', frac: 0.16, apexKmh: 96 },
      { num: 3, name: 'Copse Flat Right', frac: 0.38, apexKmh: 274 },
      { num: 4, name: 'Maggotts-Becketts', frac: 0.49, apexKmh: 215 },
      { num: 5, name: 'Stowe Corner', frac: 0.75, apexKmh: 174 },
      { num: 6, name: 'Club Chicane', frac: 0.91, apexKmh: 112 }
    ],
    waypoints: [
      [  40,   0, 0, 0.00], [ 240,   0, 0, 0.00], [ 420,   0, 0, 0.00],
      [ 515,  55, 0, 0.03], [ 470, 140, 0, 0.03], [ 380, 125, 0, -0.02], // Village Loop
      [ 430, 240, 1, 0.00], [ 520, 375, 2, 0.00], [ 455, 495, 2, 0.04], // Copse
      [ 300, 480, 3, -0.03], [ 210, 540, 4, 0.03], [ 110, 470, 4, -0.03], [ 25, 530, 3, 0.03], // Maggotts-Becketts
      [-150, 515, 2, 0.00], [-360, 485, 1, 0.00],                        // Hangar Straight
      [-480, 415, 0, 0.04], [-450, 295, 0, 0.03], [-320, 245, 0, -0.02], // Stowe -> Vale
      [-420, 145, 0, 0.03], [-415,  40, 0, 0.02],                        // Club
      [-260,   0, 0, 0.00], [-115,   0, 0, 0.00]
    ]
  },

  // 6. South-American Anticlockwise Circuit (Interlagos-inspired)
  {
    id: 'paulista_anti',
    name: 'Autódromo Paulista',
    country: 'Brazil',
    description: 'Energetic anticlockwise circuit dropping down through a steep Senna-style S-bend and climbing a long flat-out final straight.',
    lengthMeters: 4310,
    roadHalfWidth: 6.5,
    defaultLaps: 5,
    lapRecord: { time: '1:10.540', driver: 'Rafael Silva' },
    scenery: 'hills',
    mood: 'sun',
    weatherProfile: { rainChance: 0.42, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#164078', skyMid: '#569ae0', skyBot: '#dbeff9', fogColor: 0xa2cce8,
      grassBase: '#285224', grassLight: '#36682f', grassDark: '#1c3c19',
      asphalt: '#242933', curbA: '#009c3b', curbB: '#ffdf00', sunColor: 0xfff6e0, sunPos: [145, 215, -75], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.130 }, { startFrac: 0.240, endFrac: 0.365 }],
    pitZones: { entryStartFrac: 0.900, entryEndFrac: 0.942, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.18, 0.72, 0.95],
    bridgeFracs: [0.11, 0.85],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'Senna Esses Drop', frac: 0.14, apexKmh: 112 },
      { num: 2, name: 'Curva do Sol', frac: 0.22, apexKmh: 210 },
      { num: 3, name: 'Descida do Lago', frac: 0.40, apexKmh: 155 },
      { num: 4, name: 'Ferradura', frac: 0.56, apexKmh: 115 },
      { num: 5, name: 'Mergulho', frac: 0.74, apexKmh: 185 },
      { num: 6, name: 'Junção Climb', frac: 0.86, apexKmh: 108 }
    ],
    // Note: anticlockwise loop going right -> up-negative-Z -> left -> down
    waypoints: [
      [  35,    0,  0, 0.00], [ 210,    0,  0, 0.00], [ 340,    0,  0, 0.00],
      [ 405,  -45, -4, -0.03], [ 345, -105, -8, 0.03], [ 420, -175, -10, -0.04], // Downhill Senna S
      [ 450, -295, -9, -0.03], [ 330, -375, -7, -0.02], [ 145, -395, -6, 0.00],  // Reta Oposta
      [ -15, -365, -7, -0.03], [-105, -285, -8, -0.04], [-210, -325, -7, 0.03],  // Ferradura
      [-325, -285, -5, -0.03], [-280, -185, -3, 0.02], [-395, -110, -2, -0.04],  // Mergulho
      [-365,  -20, -1, -0.03], [-240,    0,  0, 0.00], [-105,    0,  0, 0.00]   // Steep uphill climb -> Straight
    ]
  },

  // 7. Street Castle Circuit with Massive Straight (Baku-inspired)
  {
    id: 'fortress_street',
    name: 'Fortress City Circuit',
    country: 'Azerbaijan',
    description: 'High-stakes urban street circuit combining 90-degree city corners, a ultra-narrow medieval castle climb, and a 2.1 km harbor sprint.',
    lengthMeters: 6000,
    roadHalfWidth: 5.8,
    defaultLaps: 5,
    lapRecord: { time: '1:41.588', driver: 'Lando Archer' },
    scenery: 'castle',
    mood: 'sunset',
    weatherProfile: { rainChance: 0.12, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#24254a', skyMid: '#8a5d75', skyBot: '#f0b688', fogColor: 0xc99c85,
      grassBase: '#3f3b36', grassLight: '#524c45', grassDark: '#2e2b27',
      asphalt: '#272b33', curbA: '#0ea5e9', curbB: '#f8fafc', sunColor: 0xffd09b, sunPos: [175, 110, -90], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.155 }, { startFrac: 0.785, endFrac: 0.945 }],
    pitZones: { entryStartFrac: 0.910, entryEndFrac: 0.950, boxFrac: 0.985, exitFrac: 0.070 },
    standSpots: [0.02, 0.25, 0.85, 0.96],
    bridgeFracs: [0.10, 0.86],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'Boulevard 90', frac: 0.17, apexKmh: 84 },
      { num: 2, name: 'Civic Square', frac: 0.30, apexKmh: 82 },
      { num: 3, name: 'Old Town Hairpin', frac: 0.45, apexKmh: 74 },
      { num: 4, name: 'Castle Chicane', frac: 0.56, apexKmh: 68 },
      { num: 5, name: 'Governor Turn', frac: 0.72, apexKmh: 165 },
      { num: 6, name: 'Harbor Flatout', frac: 0.85, apexKmh: 332 }
    ],
    waypoints: [
      [  45,   0,  0, 0.00], [ 310,   0,  0, 0.00], [ 580,   0,  0, 0.00],
      [ 635,  55,  0, 0.02], [ 610, 195,  0, 0.00], [ 555, 250,  1, 0.02], // 90 deg blocks
      [ 350, 260,  2, 0.00], [ 275, 330,  4, 0.02], [ 175, 340,  7, 0.03], // Old town
      [  55, 385, 11, 0.02], [ -45, 335, 12, 0.03], [-155, 395, 10, 0.02], // Castle tight chicane
      [-285, 355,  7, 0.03], [-395, 275,  3, 0.03], [-485, 185,  1, 0.02],
      [-555,  85,  0, 0.02], [-515,  10,  0, 0.00],                        // Harbor corner onto 2.1km blast
      [-340,   0,  0, 0.00], [-145,   0,  0, 0.00]
    ]
  },

  // 8. Night Desert Floodlit Circuit (Yas/Bahrain-inspired)
  {
    id: 'mirage_night',
    name: 'Yas Mirage Night Circuit',
    country: 'UAE',
    description: 'Floodlit twilight-to-night desert Grand Prix with dazzling light towers, heavy braking hairpins, and stadium hotel complex.',
    lengthMeters: 5280,
    roadHalfWidth: 7.0,
    defaultLaps: 5,
    lapRecord: { time: '1:25.637', driver: 'Theo Lindqvist' },
    scenery: 'desert_night',
    mood: 'night',
    weatherProfile: { rainChance: 0.02, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#040712', skyMid: '#0c1733', skyBot: '#1e2c4a', fogColor: 0x0b1326,
      grassBase: '#8f7653', grassLight: '#a68b65', grassDark: '#735d3f',
      asphalt: '#1e222a', curbA: '#06b6d4', curbB: '#f8fafc', sunColor: 0x93c5fd, sunPos: [90, 220, 80], isNight: true
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.115 }, { startFrac: 0.350, endFrac: 0.495 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.45, 0.80, 0.95],
    bridgeFracs: [0.10, 0.46],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'Oasis Sweeper', frac: 0.14, apexKmh: 162 },
      { num: 2, name: 'North Hairpin', frac: 0.28, apexKmh: 66 },
      { num: 3, name: 'Back Straight Chicane', frac: 0.52, apexKmh: 88 },
      { num: 4, name: 'Marina Hotel', frac: 0.72, apexKmh: 138 },
      { num: 5, name: 'Final Stadium', frac: 0.88, apexKmh: 122 }
    ],
    waypoints: [
      [  40,   0, 0, 0.00], [ 230,   0, 0, 0.00], [ 410,   0, 0, 0.00],
      [ 510,  45, 0, 0.03], [ 520, 135, 1, 0.04], [ 425, 185, 2, 0.03], // Oasis
      [ 350, 265, 2, 0.04], [ 435, 345, 1, 0.04], [ 340, 420, 0, 0.03], // North hairpin
      [ 140, 435, 0, 0.00], [ -90, 445, 0, 0.00], [-300, 450, 0, 0.00], // Back DRS Straight
      [-395, 415, 0, 0.03], [-365, 330, 0, -0.02], [-440, 255, 0, 0.03],
      [-355, 175, 0, 0.02], [-255, 210, 0, -0.02], [-210, 125, 0, 0.03], // Marina Hotel stadium
      [-345,  85, 0, 0.03], [-375,  20, 0, 0.02], [-245,   0, 0, 0.00],
      [-115,   0, 0, 0.00]
    ]
  },

  // 9. US Steep Uphill Turn 1 & Esses (COTA-inspired)
  {
    id: 'ridge_usa',
    name: 'Americas Ridge Circuit',
    country: 'USA',
    description: 'Steep +24 m climb up to a blind Turn 1 hairpin, flowing rapid downhill esses, long back straight, and technical stadium.',
    lengthMeters: 5510,
    roadHalfWidth: 6.75,
    defaultLaps: 5,
    lapRecord: { time: '1:36.169', driver: 'Devon Kavel' },
    scenery: 'canyon',
    mood: 'sun',
    weatherProfile: { rainChance: 0.16, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#193b75', skyMid: '#5a9be0', skyBot: '#e3eff8', fogColor: 0xa4c8e5,
      grassBase: '#4c572b', grassLight: '#606d35', grassDark: '#39421f',
      asphalt: '#252932', curbA: '#2563eb', curbB: '#e10600', sunColor: 0xfff5dc, sunPos: [155, 225, 75], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.105 }, { startFrac: 0.500, endFrac: 0.640 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.14, 0.72, 0.95],
    bridgeFracs: [0.10, 0.58],
    tunnelRange: null,
    isFigure8: false,
    corners: [
      { num: 1, name: 'Big Red Climb Hairpin', frac: 0.13, apexKmh: 65 },
      { num: 2, name: 'Rattlesnake Esses', frac: 0.25, apexKmh: 195 },
      { num: 3, name: 'Canyon Turn 11', frac: 0.44, apexKmh: 76 },
      { num: 4, name: 'Back Straight Hairpin', frac: 0.67, apexKmh: 70 },
      { num: 5, name: 'Long Carousel', frac: 0.80, apexKmh: 158 }
    ],
    waypoints: [
      [  40,   0,  0, 0.00], [ 210,   0,  0, 0.00], [ 365,   0,  4, 0.00],
      [ 475,   0, 24, 0.03], [ 435,  65, 22, 0.03], // Steep Turn 1 Hairpin!
      [ 330,  95, 16, -0.02], [ 360, 185, 12, 0.03], [ 250, 245, 8, -0.03], // Esses
      [ 280, 340,  5, 0.03], [ 175, 405,  3, 0.04], [ 225, 475, 2, 0.03], // T11
      [  55, 485,  1, 0.00], [-165, 480,  0, 0.00], [-365, 470, 0, 0.00], // Back Straight
      [-455, 425,  1, 0.03], [-395, 335,  2, 0.03], [-255, 325, 2, -0.02], // Stadium
      [-230, 215,  1, 0.04], [-355, 165,  1, 0.04], [-405,  65, 0, 0.03], // Carousel
      [-260,   0,  0, 0.00], [-115,   0,  0, 0.00]
    ]
  },

  // 10. Alpine Mountain Tunnel Circuit (Austria/Interlaken-inspired)
  {
    id: 'alpine_tunnel',
    name: 'Alpine Valley Ring',
    country: 'Austria',
    description: 'High-altitude alpine amphitheater with three heavy-braking power zones, a mountain rock tunnel, and rapid double-apex final corners.',
    lengthMeters: 4320,
    roadHalfWidth: 6.75,
    defaultLaps: 5,
    lapRecord: { time: '1:05.619', driver: 'Carlos Bellini' },
    scenery: 'alpine',
    mood: 'sun',
    weatherProfile: { rainChance: 0.35, defaultWeather: 'DRY' },
    theme: {
      skyTop: '#143162', skyMid: '#4c86c5', skyBot: '#d3e5f3', fogColor: 0x92bddf,
      grassBase: '#1e4626', grassLight: '#2b5e33', grassDark: '#15341c',
      asphalt: '#22262e', curbA: '#ef4444', curbB: '#f8fafc', sunColor: 0xfef9e7, sunPos: [-130, 210, 95], isNight: false
    },
    drsZones: [{ startFrac: 0.015, endFrac: 0.135 }, { startFrac: 0.245, endFrac: 0.385 }],
    pitZones: { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 },
    standSpots: [0.02, 0.22, 0.78, 0.95],
    bridgeFracs: [0.11],
    tunnelRange: { startFrac: 0.56, endFrac: 0.67 },
    isFigure8: false,
    corners: [
      { num: 1, name: 'Summit Turn 1', frac: 0.16, apexKmh: 92 },
      { num: 2, name: 'Glacier Hairpin', frac: 0.41, apexKmh: 68 },
      { num: 3, name: 'Rock Tunnel', frac: 0.61, apexKmh: 215 },
      { num: 4, name: 'Pine Sweeper', frac: 0.75, apexKmh: 196 },
      { num: 5, name: 'Valley Final', frac: 0.89, apexKmh: 144 }
    ],
    waypoints: [
      [  35,   0,  0, 0.00], [ 210,   0,  2, 0.00], [ 365,   0,  6, 0.00],
      [ 435,  45, 11, 0.03], [ 375, 130, 15, 0.01], [ 395, 265, 18, 0.00], // Climb to T2
      [ 435, 365, 19, 0.03], [ 335, 420, 16, 0.04], [ 175, 375, 12, 0.02], // Hairpin -> Descent
      [  45, 395,  9, 0.03], [-125, 370,  7, 0.02], [-275, 315,  5, 0.04], // Tunnel stretch
      [-375, 225,  3, 0.04], [-345, 115,  2, 0.03], [-375,  35,  0, 0.03], // Double-apex final
      [-240,   0,  0, 0.00], [-105,   0,  0, 0.00]
    ]
  }
];

export function getTrackById(id) {
  return TRACKS.find(t => t.id === id) || TRACKS[0];
}

// =============================================================================
// TrackEngine — Spline, Height-Field, Colliders, Raycaster, Scenery & Weather
// =============================================================================
export const TrackEngine = (() => {
  let activeTrack = TRACKS[0];
  let TRACK_HALF_W = 6.75;
  const samples = [];
  let totalLength = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let drsZones = [];
  let pitZones = { entryStartFrac: 0.905, entryEndFrac: 0.945, boxFrac: 0.985, exitFrac: 0.075 };
  const pitWallPts = [];
  let curbRanges = [];
  let speedProfile = null;
  let threeGroup = null;
  const startBulbs = [];
  let rubberMarbles = null;
  let puddleMesh = null;
  let grassTex = null, asphaltTex = null, curbTex = null, gravelTex = null, barrierTex = null;

  const HF_CELL = 3.5;
  let hfMinX = 0, hfMinZ = 0, hfCols = 0, hfRows = 0;
  let hfData = null;

  const wallSegments = [];
  const obstacleBoxes = [];
  const WALL_GRID_CELL = 14;
  let wallGrid = new Map();

  function catmullRom4(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    const out = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const v0 = p0[k] || 0, v1 = p1[k] || 0, v2 = p2[k] || 0, v3 = p3[k] || 0;
      out[k] = 0.5 * ((2 * v1) + (-v0 + v2) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 + (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
    }
    return out;
  }

  function addWallSegment(ax, az, bx, bz, nx, nz, yMin, yMax, kind) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const seg = {
      ax, az, bx, bz, nx, nz, len,
      tx: dx / len, tz: dz / len,
      minX: Math.min(ax, bx), maxX: Math.max(ax, bx),
      minZ: Math.min(az, bz), maxZ: Math.max(az, bz),
      yMin, yMax, kind
    };
    wallSegments.push(seg);
    const gx0 = Math.floor((seg.minX - 4) / WALL_GRID_CELL);
    const gx1 = Math.floor((seg.maxX + 4) / WALL_GRID_CELL);
    const gz0 = Math.floor((seg.minZ - 4) / WALL_GRID_CELL);
    const gz1 = Math.floor((seg.maxZ + 4) / WALL_GRID_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = gx + ',' + gz;
        let arr = wallGrid.get(key);
        if (!arr) { arr = []; wallGrid.set(key, arr); }
        arr.push(seg);
      }
    }
  }

  function addObstacleBox(cx, cz, hx, hz, rotY, yMin, yMax, kind) {
    const cosA = Math.cos(rotY), sinA = Math.sin(rotY);
    obstacleBoxes.push({ cx, cz, hx, hz, cosA, sinA, yMin, yMax, kind });
  }

  function getNearbyWalls(px, pz) {
    const gx = Math.floor(px / WALL_GRID_CELL);
    const gz = Math.floor(pz / WALL_GRID_CELL);
    const seen = new Set();
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const arr = wallGrid.get((gx + dx) + ',' + (gz + dz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          if (!seen.has(arr[i])) { seen.add(arr[i]); out.push(arr[i]); }
        }
      }
    }
    return out;
  }

  function buildHeightField() {
    const pad = 280;
    hfMinX = Math.floor(minX - pad);
    hfMinZ = Math.floor(minY - pad);
    const spanX = Math.ceil(maxX + pad - hfMinX);
    const spanZ = Math.ceil(maxY + pad - hfMinZ);
    hfCols = Math.ceil(spanX / HF_CELL) + 1;
    hfRows = Math.ceil(spanZ / HF_CELL) + 1;
    hfData = new Float32Array(hfCols * hfRows);

    const cx = (minX + maxX) * 0.5, cz = (minY + maxY) * 0.5;
    const isHarbor = activeTrack.scenery === 'harbor';
    for (let r = 0; r < hfRows; r++) {
      const wz = hfMinZ + r * HF_CELL;
      for (let c = 0; c < hfCols; c++) {
        const wx = hfMinX + c * HF_CELL;
        // For figure-eight, ground follows lower track branch
        const proj = projectPoint(wx, wz, -1, true);
        const absLat = Math.abs(proj.lateral);
        const edgeBankY = proj.elev + Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, proj.lateral)) * Math.sin(proj.bank);

        const distCenter = Math.hypot((wx - cx) * 0.82, wz - cz);
        let bgHill = isHarbor ? -2.4 : -0.25;
        if (distCenter > 560) {
          bgHill += Math.sin(wx * 0.005) * Math.cos(wz * 0.006) * (activeTrack.scenery === 'alpine' ? 38 : 24) + Math.max(0, (distCenter - 560) * 0.065);
        } else if (!isHarbor) {
          bgHill += Math.sin(wx * 0.008) * Math.cos(wz * 0.008) * 1.4;
        }

        let h;
        if (absLat <= TRACK_HALF_W + 3.2) {
          h = edgeBankY - 0.14;
        } else if (absLat < TRACK_HALF_W + 32.0) {
          const t = (absLat - (TRACK_HALF_W + 3.2)) / 28.8;
          const smooth = t * t * (3 - 2 * t);
          h = (edgeBankY - 0.14) * (1 - smooth) + bgHill * smooth;
        } else {
          h = bgHill;
        }
        hfData[r * hfCols + c] = h;
      }
    }
  }

  function sampleHeightField(wx, wz) {
    if (!hfData) return -0.14;
    const fx = (wx - hfMinX) / HF_CELL;
    const fz = (wz - hfMinZ) / HF_CELL;
    const c0 = Math.max(0, Math.min(hfCols - 2, Math.floor(fx)));
    const r0 = Math.max(0, Math.min(hfRows - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - c0));
    const tz = Math.max(0, Math.min(1, fz - r0));
    const h00 = hfData[r0 * hfCols + c0];
    const h10 = hfData[r0 * hfCols + c0 + 1];
    const h01 = hfData[(r0 + 1) * hfCols + c0];
    const h11 = hfData[(r0 + 1) * hfCols + c0 + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  }

  function buildCollisions() {
    wallSegments.length = 0;
    obstacleBoxes.length = 0;
    wallGrid = new Map();

    const step = 2;
    const indices = [];
    for (let i = 0; i < samples.length; i += step) indices.push(i);

    const wallOffBase = activeTrack.scenery === 'harbor' || activeTrack.scenery === 'castle' ? 2.8 : 5.2;

    for (const side of [-1, 1]) {
      const pts = [];
      for (let k = 0; k < indices.length; k++) {
        const sp = samples[indices[k]];
        const inPit = sp.frac > pitZones.entryStartFrac || sp.frac < pitZones.exitFrac;
        let off;
        if (side === 1 && inPit) {
          off = 18.6;
        } else {
          const isGravelOut = Math.abs(sp.curvature) > 0.0052 && side * sp.curvature < 0;
          off = side * (TRACK_HALF_W + (isGravelOut ? 8.2 : wallOffBase));
        }
        pts.push({
          x: sp.x + sp.nx * off,
          z: sp.y + sp.ny * off,
          elev: sp.elev,
          nx: -sp.nx * side,
          nz: -sp.ny * side
        });
      }
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], b = pts[(k + 1) % pts.length];
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        let nx = -(dz / len) * side;
        let nz = (dx / len) * side;
        if (nx * a.nx + nz * a.nz < 0) { nx = -nx; nz = -nz; }
        addWallSegment(a.x, a.z, b.x, b.z, nx, nz, Math.min(a.elev, b.elev), Math.max(a.elev, b.elev) + 2.4, 'BARRIER');
      }
    }

    // Pit Wall divider
    const pStart = Math.floor(pitWallPts.length * 0.2);
    const pEnd = Math.floor(pitWallPts.length * 0.8);
    for (let i = pStart; i < pEnd - 1; i++) {
      const spA = samples[Math.floor(pitWallPts[i].sFrac * samples.length) % samples.length];
      const spB = samples[Math.floor(pitWallPts[i + 1].sFrac * samples.length) % samples.length];
      const ax = spA.x + spA.nx * 8.1, az = spA.y + spA.ny * 8.1;
      const bx = spB.x + spB.nx * 8.1, bz = spB.y + spB.ny * 8.1;
      addWallSegment(ax, az, bx, bz, -spA.nx, -spA.ny, spA.elev, spA.elev + 1.2, 'PIT_WALL');
      addWallSegment(bx, bz, ax, az, spA.nx, spA.ny, spA.elev, spA.elev + 1.2, 'PIT_WALL');
    }

    // Start gantry pillars
    const s0 = samples[0];
    const cosG = Math.cos(-s0.heading), sinG = Math.sin(-s0.heading);
    for (const side of [-1, 1]) {
      const lz = side * (TRACK_HALF_W + 1.2);
      const wx = s0.x - lz * sinG;
      const wz = s0.y + lz * cosG;
      addObstacleBox(wx, wz, 0.35, 0.35, -s0.heading, s0.elev, s0.elev + 7.2, 'GANTRY_PILLAR');
    }

    // Bridge pillars & decks
    for (const bf of activeTrack.bridgeFracs) {
      const sp = sampleAtS(bf * totalLength);
      const cosB = Math.cos(-sp.heading), sinB = Math.sin(-sp.heading);
      for (const side of [-1, 1]) {
        const lz = side * (TRACK_HALF_W + 3.2);
        const wx = sp.x - lz * sinB;
        const wz = sp.y + lz * cosB;
        addObstacleBox(wx, wz, 0.60, 0.60, -sp.heading, sp.elev, sp.elev + 6.5, 'BRIDGE_PILLAR');
      }
      addObstacleBox(sp.x, sp.y, 2.2, TRACK_HALF_W + 4.0, -sp.heading, sp.elev + 5.3, sp.elev + 7.1, 'BRIDGE_DECK');
    }

    // Figure-Eight elevated overpass support piers (clear of underpass)
    if (activeTrack.isFigure8) {
      for (let i = 0; i < samples.length; i += 10) {
        const sp = samples[i];
        if (sp.elev < 2.8) continue;
        if (Math.hypot(sp.x, sp.y - 180) < 26) continue;
        for (const side of [-1, 1]) {
          const px = sp.x + sp.nx * side * (TRACK_HALF_W + 2.2);
          const pz = sp.y + sp.ny * side * (TRACK_HALF_W + 2.2);
          addObstacleBox(px, pz, 0.65, 0.65, -sp.heading, -1.5, sp.elev - 0.5, 'BRIDGE_PILLAR');
        }
      }
    }

    // Grandstands
    for (let sIdx = 0; sIdx < activeTrack.standSpots.length; sIdx++) {
      const sp = sampleAtS(activeTrack.standSpots[sIdx] * totalLength);
      const side = (sIdx === 0 || sIdx >= activeTrack.standSpots.length - 2) ? -1 : 1;
      const gx = sp.x + sp.nx * side * 24, gz = sp.y + sp.ny * side * 24;
      const rotY = -sp.heading + (side > 0 ? Math.PI : 0);
      addObstacleBox(gx, gz, 22.0, 5.8, rotY, sp.elev, sp.elev + 10.2, 'GRANDSTAND');
    }
  }

  function loadTrack(trackCfg) {
    activeTrack = trackCfg || TRACKS[0];
    TRACK_HALF_W = activeTrack.roadHalfWidth || 6.75;
    drsZones = activeTrack.drsZones;
    pitZones = activeTrack.pitZones;
    samples.length = 0;
    minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity;

    const wps = activeTrack.waypoints;
    const n = wps.length;
    const rawPts = [];
    const stepsPerSeg = 34;
    for (let i = 0; i < n; i++) {
      const p0 = wps[(i - 1 + n) % n];
      const p1 = wps[i];
      const p2 = wps[(i + 1) % n];
      const p3 = wps[(i + 2) % n];
      for (let s = 0; s < stepsPerSeg; s++) {
        rawPts.push(catmullRom4(p0, p1, p2, p3, s / stepsPerSeg));
      }
    }

    let rawLen = 0;
    for (let i = 0; i < rawPts.length; i++) {
      const a = rawPts[i], b = rawPts[(i + 1) % rawPts.length];
      rawLen += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const scale = (activeTrack.lengthMeters || 4950) / rawLen;
    for (let i = 0; i < rawPts.length; i++) {
      rawPts[i][0] *= scale;
      rawPts[i][1] *= scale;
    }

    const cum = [0];
    let acc = 0;
    for (let i = 0; i < rawPts.length; i++) {
      const a = rawPts[i], b = rawPts[(i + 1) % rawPts.length];
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      cum.push(acc);
    }
    totalLength = acc;

    const densified = [];
    const targetCount = Math.round(totalLength / 2.6);
    let j = 0;
    for (let k = 0; k < targetCount; k++) {
      const d = (k / targetCount) * totalLength;
      while (j < cum.length - 2 && cum[j + 1] < d) j++;
      const segLen = Math.max(1e-5, cum[j + 1] - cum[j]);
      const f = (d - cum[j]) / segLen;
      const a = rawPts[j], b = rawPts[(j + 1) % rawPts.length];
      densified.push([
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
        a[3] + (b[3] - a[3]) * f
      ]);
    }

    const M = densified.length;
    for (let i = 0; i < M; i++) {
      const prev = densified[(i - 2 + M) % M];
      const curr = densified[i];
      const next = densified[(i + 2) % M];
      const tx0 = next[0] - prev[0], ty0 = next[1] - prev[1];
      const tLen = Math.hypot(tx0, ty0) || 1;
      const tx = tx0 / tLen, ty = ty0 / tLen;
      const nx = -ty, ny = tx;
      const pPrev = densified[(i - 1 + M) % M];
      const pNext = densified[(i + 1) % M];
      const ang1 = Math.atan2(curr[1] - pPrev[1], curr[0] - pPrev[0]);
      const ang2 = Math.atan2(pNext[1] - curr[1], pNext[0] - curr[0]);
      let dAng = ang2 - ang1;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      const ds = Math.hypot(pNext[0] - curr[0], pNext[1] - curr[1]) || 1;
      const curvature = dAng / ds;
      const s = (i / M) * totalLength;
      const frac = i / M;
      let elev = curr[2];
      let bank = curr[3] || 0;
      if (frac < 0.08 || frac > 0.90) { elev = 0; bank = 0; }
      samples.push({
        x: curr[0], y: curr[1], elev, bank,
        tx, ty, nx, ny,
        heading: Math.atan2(ty, tx),
        curvature, s, frac, halfW: TRACK_HALF_W
      });
      if (curr[0] < minX) minX = curr[0];
      if (curr[0] > maxX) maxX = curr[0];
      if (curr[1] < minY) minY = curr[1];
      if (curr[1] > maxY) maxY = curr[1];
    }

    for (let pass = 0; pass < 3; pass++) {
      const tmpE = samples.map(s => s.elev);
      const tmpB = samples.map(s => s.bank);
      for (let i = 0; i < M; i++) {
        const frac = i / M;
        if (frac < 0.07 || frac > 0.91) { samples[i].elev = 0; samples[i].bank = 0; continue; }
        samples[i].elev = (tmpE[(i - 2 + M) % M] + tmpE[(i - 1 + M) % M] + tmpE[i] * 2 + tmpE[(i + 1) % M] + tmpE[(i + 2) % M]) / 6;
        samples[i].bank = (tmpB[(i - 2 + M) % M] + tmpB[(i - 1 + M) % M] + tmpB[i] * 2 + tmpB[(i + 1) % M] + tmpB[(i + 2) % M]) / 6;
      }
    }

    curbRanges = [];
    for (let i = 0; i < M; i++) {
      const c = samples[i].curvature;
      if (Math.abs(c) > 0.0046) curbRanges.push({ idx: i, side: c > 0 ? 1 : -1 });
    }

    computeSpeedProfile();
    buildPitSpline();
    buildHeightField();
    buildCollisions();

    asphaltTex = null; grassTex = null; curbTex = null;
  }

  function buildPitSpline() {
    pitWallPts.length = 0;
    const M = samples.length;
    const startIdx = Math.floor(pitZones.entryStartFrac * M);
    const endIdx = Math.floor(pitZones.exitFrac * M);
    const steps = (M - startIdx) + endIdx;
    for (let k = 0; k <= steps; k++) {
      const idx = (startIdx + k) % M;
      const sp = samples[idx];
      const t = k / steps;
      let offset = 13.5;
      if (t < 0.18) offset = 6.8 + (t / 0.18) * 6.7;
      else if (t > 0.82) offset = 6.8 + ((1 - t) / 0.18) * 6.7;
      pitWallPts.push({
        x: sp.x + sp.nx * offset,
        y: sp.y + sp.ny * offset,
        elev: sp.elev,
        bank: sp.bank,
        tx: sp.tx, ty: sp.ty, nx: sp.nx, ny: sp.ny,
        t, sFrac: sp.frac
      });
    }
  }

  function computeSpeedProfile() {
    const M = samples.length;
    speedProfile = new Float32Array(M);
    const maxSpeed = 91.5;
    for (let i = 0; i < M; i++) {
      const absK = Math.abs(samples[i].curvature);
      if (absK < 0.0012) speedProfile[i] = maxSpeed;
      else {
        const estV = Math.sqrt((CONSTANTS_G * 2.18) / Math.max(0.0005, absK - 0.0014));
        speedProfile[i] = Math.min(maxSpeed, Math.max(17.5, estV));
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = M - 1; i >= 0; i--) {
        const nxt = (i + 1) % M;
        const ds = Math.hypot(samples[nxt].x - samples[i].x, samples[nxt].y - samples[i].y);
        const vNxt = speedProfile[nxt];
        const decel = 33.5 + 0.0022 * vNxt * vNxt;
        const vBrk = Math.sqrt(vNxt * vNxt + 2 * decel * ds);
        if (vBrk < speedProfile[i]) speedProfile[i] = vBrk;
      }
    }
  }
  const CONSTANTS_G = 9.81;

  function sampleAtS(s) {
    const M = samples.length;
    const mod = ((s % totalLength) + totalLength) % totalLength;
    const idxF = (mod / totalLength) * M;
    const i0 = Math.floor(idxF) % M;
    const i1 = (i0 + 1) % M;
    const f = idxF - Math.floor(idxF);
    const a = samples[i0], b = samples[i1];
    const tx = a.tx + (b.tx - a.tx) * f, ty = a.ty + (b.ty - a.ty) * f;
    const len = Math.hypot(tx, ty) || 1;
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      elev: a.elev + (b.elev - a.elev) * f,
      bank: a.bank + (b.bank - a.bank) * f,
      tx: tx / len, ty: ty / len,
      nx: -ty / len, ny: tx / len,
      heading: Math.atan2(ty, tx),
      curvature: a.curvature + (b.curvature - a.curvature) * f,
      s: mod, frac: mod / totalLength,
      halfW: TRACK_HALF_W,
      idx: i0
    };
  }

  function projectPoint(px, py, hintIdx = -1, preferLowest = false) {
    const M = samples.length;
    let bestIdx = 0, bestD2 = Infinity;
    if (hintIdx >= 0 && hintIdx < M) {
      for (let off = -42; off <= 42; off++) {
        const i = (hintIdx + off + M) % M;
        const dx = px - samples[i].x, dy = py - samples[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
    }
    if (bestD2 > 450) {
      let lowestElev = Infinity;
      for (let i = 0; i < M; i++) {
        const dx = px - samples[i].x, dy = py - samples[i].y;
        const d2 = dx * dx + dy * dy;
        if (preferLowest) {
          if (d2 < 320 && samples[i].elev < lowestElev) {
            lowestElev = samples[i].elev;
            bestD2 = d2; bestIdx = i;
          } else if (lowestElev === Infinity && d2 < bestD2) {
            bestD2 = d2; bestIdx = i;
          }
        } else if (d2 < bestD2) {
          bestD2 = d2; bestIdx = i;
        }
      }
    }
    const sp = samples[bestIdx];
    const dx = px - sp.x, dy = py - sp.y;
    const along = dx * sp.tx + dy * sp.ty;
    const lateral = dx * sp.nx + dy * sp.ny;
    const s = ((sp.s + along) % totalLength + totalLength) % totalLength;
    const ref = sampleAtS(s);
    return {
      idx: bestIdx, s, frac: s / totalLength, lateral,
      elev: ref.elev, bank: ref.bank,
      tangentX: ref.tx, tangentY: ref.ty,
      normalX: ref.nx, normalY: ref.ny, curvature: ref.curvature
    };
  }

  function getHeightAt(px, pz, hintIdx = -1) {
    const p = projectPoint(px, pz, hintIdx);
    const absLat = Math.abs(p.lateral);
    const clampedLat = Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, p.lateral));
    const roadBase = p.elev + clampedLat * Math.sin(p.bank);

    const inPitWindow = p.frac > pitZones.entryStartFrac || p.frac < pitZones.exitFrac + 0.01;
    if (inPitWindow && p.lateral > 8.6 && p.lateral < 17.8) {
      return p.elev + TRACK_HALF_W * Math.sin(p.bank) + 0.02;
    }
    if (absLat <= TRACK_HALF_W) return roadBase + 0.02;
    if (absLat <= TRACK_HALF_W + 1.15) {
      if (Math.abs(p.curvature) > 0.0044) return roadBase + 0.05 + 0.008 * Math.sin(p.s * 3.1);
      return roadBase + 0.012;
    }
    if (absLat <= TRACK_HALF_W + 8.5) {
      const t = (absLat - (TRACK_HALF_W + 1.15)) / 7.35;
      const hf = sampleHeightField(px, pz);
      return (roadBase + 0.012) * (1 - t * 0.4) + Math.max(hf, roadBase - 0.12) * (t * 0.4);
    }
    return sampleHeightField(px, pz);
  }

  function getSurfaceAt(px, pz, proj) {
    const absLat = Math.abs(proj.lateral);
    const clampedLat = Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, proj.lateral));
    const roadBase = proj.elev + clampedLat * Math.sin(proj.bank);
    const inPitWindow = proj.frac > pitZones.entryStartFrac || proj.frac < pitZones.exitFrac + 0.01;

    if (inPitWindow && proj.lateral > 8.6 && proj.lateral < 17.8) {
      return { surface: 'PIT', grip: 0.96, drag: 0.0, bump: 0, height: proj.elev + TRACK_HALF_W * Math.sin(proj.bank) + 0.02 };
    }
    if (absLat <= TRACK_HALF_W) {
      return { surface: 'ASPHALT', grip: 1.0, drag: 0.0, bump: 0, height: roadBase + 0.02 };
    }
    if (absLat <= TRACK_HALF_W + 1.15) {
      const isCurb = Math.abs(proj.curvature) > 0.0044;
      if (isCurb) {
        const b = 0.008 * Math.sin(proj.s * 3.1);
        return { surface: 'CURB', grip: 0.92, drag: 40, bump: b, height: roadBase + 0.05 + b };
      }
      return { surface: 'ASPHALT', grip: 0.96, drag: 15, bump: 0, height: roadBase + 0.012 };
    }
    if (absLat <= TRACK_HALF_W + 6.5 && !(inPitWindow && proj.lateral > 0) && Math.abs(proj.curvature) > 0.0052 && proj.lateral * proj.curvature < 0) {
      const b = 0.018 * Math.sin(proj.s * 7.5);
      return { surface: 'GRAVEL', grip: 0.32, drag: 2200, bump: b, height: roadBase + b };
    }
    const hf = sampleHeightField(px, pz);
    return { surface: 'GRASS', grip: 0.40, drag: 950, bump: 0.012 * Math.sin(proj.s * 5.2), height: Math.max(hf, roadBase - 0.14) };
  }

  function raycastWorld(ox, oy, oz, tx, ty, tz) {
    let minT = 1.0;
    const dx = tx - ox, dy = ty - oy, dz = tz - oz;
    const mx = (ox + tx) * 0.5, mz = (oz + tz) * 0.5;
    const allWalls = new Set(getNearbyWalls(mx, mz));
    for (const w of getNearbyWalls(tx, tz)) allWalls.add(w);
    for (const w of getNearbyWalls(ox, oz)) allWalls.add(w);

    for (const seg of allWalls) {
      const sx = seg.bx - seg.ax, sz = seg.bz - seg.az;
      const denom = dx * sz - dz * sx;
      if (Math.abs(denom) < 1e-6) continue;
      const qx = seg.ax - ox, qz = seg.az - oz;
      const t = (qx * sz - qz * sx) / denom;
      const u = (qx * dz - qz * dx) / denom;
      if (t > 0.08 && t < minT && u >= 0 && u <= 1) {
        const hitY = oy + dy * t;
        if (hitY <= seg.yMax + 0.35 && hitY >= seg.yMin - 0.5) minT = t;
      }
    }

    for (let i = 0; i < obstacleBoxes.length; i++) {
      const box = obstacleBoxes[i];
      const r = Math.hypot(box.hx, box.hz) + 1.0;
      if (Math.hypot(box.cx - mx, box.cz - mz) > Math.hypot(dx, dz) * 0.5 + r) continue;
      const relOx = ox - box.cx, relOz = oz - box.cz;
      const lox = relOx * box.cosA - relOz * box.sinA;
      const loz = relOx * box.sinA + relOz * box.cosA;
      const ldx = dx * box.cosA - dz * box.sinA;
      const ldz = dx * box.sinA + dz * box.cosA;

      let t0 = 0.08, t1 = minT;
      const slabs = [
        [lox, ldx, -box.hx - 0.25, box.hx + 0.25],
        [oy, dy, box.yMin - 0.25, box.yMax + 0.25],
        [loz, ldz, -box.hz - 0.25, box.hz + 0.25]
      ];
      let hit = true;
      for (let k = 0; k < 3; k++) {
        const [p, d, bMin, bMax] = slabs[k];
        if (Math.abs(d) < 1e-6) {
          if (p < bMin || p > bMax) { hit = false; break; }
        } else {
          let ta = (bMin - p) / d, tb = (bMax - p) / d;
          if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
          if (ta > t0) t0 = ta;
          if (tb < t1) t1 = tb;
          if (t0 > t1) { hit = false; break; }
        }
      }
      if (hit && t0 < minT) minT = t0;
    }

    return Math.max(0.18, minT * 0.94);
  }

  function isDrsZone(frac) {
    for (let i = 0; i < drsZones.length; i++) {
      if (frac >= drsZones[i].startFrac && frac <= drsZones[i].endFrac) return true;
    }
    return false;
  }

  function isInTunnel(frac) {
    const tr = activeTrack.tunnelRange;
    return !!(tr && frac >= tr.startFrac && frac <= tr.endFrac);
  }

  function getSector(frac) {
    if (frac < 0.3333) return 0;
    if (frac < 0.6666) return 1;
    return 2;
  }

  function makeProceduralTextures() {
    const th = activeTrack.theme;
    const ac = document.createElement('canvas');
    ac.width = 512; ac.height = 512;
    const actx = ac.getContext('2d');
    actx.fillStyle = th.asphalt;
    actx.fillRect(0, 0, 512, 512);
    const img = actx.getImageData(0, 0, 512, 512);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = ((Math.sin(i * 0.13) * 43758.5453) % 1) * 18;
      img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
      img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
      img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
    }
    actx.putImageData(img, 0, 0);
    const grad = actx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0.0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.28, 'rgba(10,12,16,0.38)');
    grad.addColorStop(0.50, 'rgba(8,10,14,0.48)');
    grad.addColorStop(0.72, 'rgba(10,12,16,0.38)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    actx.fillStyle = grad;
    actx.fillRect(0, 0, 512, 512);
    actx.fillStyle = '#f1f5f9';
    actx.fillRect(10, 0, 10, 512);
    actx.fillRect(492, 0, 10, 512);
    asphaltTex = new THREE.CanvasTexture(ac);
    asphaltTex.wrapS = THREE.RepeatWrapping; asphaltTex.wrapT = THREE.RepeatWrapping;
    asphaltTex.encoding = THREE.sRGBEncoding; asphaltTex.anisotropy = 8;

    // Alternating blocks along X (track tangent U) so curb stripes run perpendicular to road!
    const cc = document.createElement('canvas');
    cc.width = 256; cc.height = 64;
    const cctx = cc.getContext('2d');
    for (let x = 0; x < 4; x++) {
      cctx.fillStyle = (x % 2 === 0) ? (th.curbA || '#dc2626') : (th.curbB || '#f8fafc');
      cctx.fillRect(x * 64, 0, 64, 64);
    }
    curbTex = new THREE.CanvasTexture(cc);
    curbTex.wrapS = THREE.RepeatWrapping; curbTex.wrapT = THREE.RepeatWrapping;
    curbTex.encoding = THREE.sRGBEncoding;

    const gc = document.createElement('canvas');
    gc.width = 256; gc.height = 256;
    const gctx = gc.getContext('2d');
    gctx.fillStyle = th.grassBase;
    gctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      gctx.fillStyle = (i % 3 === 0) ? th.grassLight : th.grassDark;
      gctx.fillRect((i * 73) % 256, (i * 137) % 256, 3, 3);
    }
    grassTex = new THREE.CanvasTexture(gc);
    grassTex.wrapS = THREE.RepeatWrapping; grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(110, 110); grassTex.encoding = THREE.sRGBEncoding;

    if (!gravelTex) {
      const vc = document.createElement('canvas');
      vc.width = 128; vc.height = 128;
      const vctx = vc.getContext('2d');
      vctx.fillStyle = '#9e8f75';
      vctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 900; i++) {
        vctx.fillStyle = (i % 2 === 0) ? '#b5a68c' : '#7d705a';
        vctx.fillRect((i * 41) % 128, (i * 89) % 128, 2, 2);
      }
      gravelTex = new THREE.CanvasTexture(vc);
      gravelTex.wrapS = THREE.RepeatWrapping; gravelTex.wrapT = THREE.RepeatWrapping;
      gravelTex.encoding = THREE.sRGBEncoding;
    }

    if (!barrierTex) {
      const bc = document.createElement('canvas');
      bc.width = 128; bc.height = 64;
      const bctx = bc.getContext('2d');
      bctx.fillStyle = '#d1d5db';
      bctx.fillRect(0, 0, 128, 64);
      bctx.fillStyle = '#1e293b';
      for (let x = 0; x < 128; x += 32) {
        bctx.fillRect(x, 0, 16, 12);
        bctx.fillRect(x, 52, 16, 12);
      }
      bctx.fillStyle = 'rgba(0,0,0,0.16)';
      bctx.fillRect(0, 30, 128, 4);
      barrierTex = new THREE.CanvasTexture(bc);
      barrierTex.wrapS = THREE.RepeatWrapping; barrierTex.wrapT = THREE.RepeatWrapping;
      barrierTex.anisotropy = 4;
      barrierTex.encoding = THREE.sRGBEncoding;
    }
  }

  function buildRibbonGeometry(pts, leftOff, rightOff, yOffset, uScale = 1, vScale = 0.05) {
    const n = pts.length;
    const positions = new Float32Array(n * 2 * 3);
    const uvs = new Float32Array(n * 2 * 2);
    const indices = [];
    let distAcc = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      if (i > 0) distAcc += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      const bankSin = Math.sin(p.bank || 0);
      const lx = p.x + p.nx * leftOff, lz = p.y + p.ny * leftOff;
      const rx = p.x + p.nx * rightOff, rz = p.y + p.ny * rightOff;
      const ly = p.elev + Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, leftOff)) * bankSin + yOffset;
      const ry = p.elev + Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, rightOff)) * bankSin + yOffset;
      const idx = i * 6;
      positions[idx] = lx; positions[idx + 1] = ly; positions[idx + 2] = lz;
      positions[idx + 3] = rx; positions[idx + 4] = ry; positions[idx + 5] = rz;
      const uvIdx = i * 4;
      uvs[uvIdx] = 0; uvs[uvIdx + 1] = distAcc * vScale;
      uvs[uvIdx + 2] = uScale; uvs[uvIdx + 3] = distAcc * vScale;
      if (i < n - 1) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function setWetnessVisuals(wetness) {
    if (puddleMesh) {
      puddleMesh.visible = wetness > 0.18;
      puddleMesh.material.opacity = Math.min(0.65, wetness * 0.65);
    }
  }

  function build3DWorld(scene, qualityKey) {
    if (threeGroup) {
      scene.remove(threeGroup);
      threeGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    if (!asphaltTex) makeProceduralTextures();
    const q = ({
      LOW:    { shadows: false, trees: 110, crowd: 150 },
      MEDIUM: { shadows: true,  trees: 220, crowd: 320 },
      HIGH:   { shadows: true,  trees: 360, crowd: 520 }
    })[qualityKey] || { shadows: true, trees: 220, crowd: 320 };

    const th = activeTrack.theme;
    threeGroup = new THREE.Group();
    startBulbs.length = 0;

    scene.background = new THREE.Color(th.fogColor);
    scene.fog = new THREE.FogExp2(th.fogColor, th.isNight ? 0.00088 : 0.00068);

    const M = samples.length;
    const getPitchAtIdx = (idx) => {
      const prev = samples[(idx - 1 + M) % M], next = samples[(idx + 1) % M];
      const ds = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
      return Math.atan2(next.elev - prev.elev, ds);
    };

    // Terrain mesh (push vertices inside road/pit corridor cleanly below apron so triangles never poke through asphalt)
    const spanX = Math.max(1800, (maxX - minX) + 540);
    const spanZ = Math.max(1800, (maxY - minY) + 540);
    const cx = (minX + maxX) * 0.5, cz = (minY + maxY) * 0.5;
    const groundGeo = new THREE.PlaneGeometry(spanX, spanZ, 128, 128);
    groundGeo.rotateX(-Math.PI / 2);
    const gPos = groundGeo.attributes.position;
    for (let i = 0; i < gPos.count; i++) {
      const wx = gPos.getX(i) + cx, wz = gPos.getZ(i) + cz;
      let vy = sampleHeightField(wx, wz);
      const pr = projectPoint(wx, wz, -1, true);
      const inPitWin = pr.frac > pitZones.entryStartFrac || pr.frac < pitZones.exitFrac + 0.01;
      const corrW = (inPitWin && pr.lateral > 0) ? 20.5 : (TRACK_HALF_W + 9.5);
      if (Math.abs(pr.lateral) <= corrW) {
        const edgeY = pr.elev + Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, pr.lateral)) * Math.sin(pr.bank || 0);
        vy = Math.min(vy, edgeY - 0.62);
      }
      gPos.setX(i, wx); gPos.setZ(i, wz); gPos.setY(i, vy);
    }
    groundGeo.computeVertexNormals();
    const groundMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0 });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = q.shadows;
    threeGroup.add(groundMesh);

    // Harbor ocean water plane
    if (activeTrack.scenery === 'harbor') {
      const seaMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3200, 3200),
        new THREE.MeshPhysicalMaterial({ color: 0x0b4f6c, roughness: 0.15, metalness: 0.25, clearcoat: 0.9 })
      );
      seaMesh.rotation.x = -Math.PI * 0.5;
      seaMesh.position.set(cx, -0.55, cz);
      threeGroup.add(seaMesh);
    }

    // Concrete apron (widened slightly so terrain clearance sits cleanly beneath)
    const closedSamples = samples.concat([samples[0]]);
    const apronGeo = buildRibbonGeometry(closedSamples, -TRACK_HALF_W - 4.2, TRACK_HALF_W + 4.2, -0.025, 1, 0.05);
    const apronMesh = new THREE.Mesh(apronGeo, new THREE.MeshStandardMaterial({ color: 0x353c46, roughness: 0.95 }));
    apronMesh.receiveShadow = q.shadows;
    threeGroup.add(apronMesh);

    // Road asphalt (+0.02 m above terrain)
    const roadGeo = buildRibbonGeometry(closedSamples, -TRACK_HALF_W, TRACK_HALF_W, 0.02, 1, 0.08);
    const roadMesh = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({
      map: asphaltTex, roughness: 0.82, metalness: 0.06,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    roadMesh.receiveShadow = q.shadows;
    roadMesh.renderOrder = 1;
    threeGroup.add(roadMesh);

    // Wet puddles overlay (aligned to pitch & banking!)
    const puddleGeo = new THREE.CircleGeometry(2.6, 12);
    puddleGeo.rotateX(-Math.PI * 0.5);
    const puddleMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc, transparent: true, opacity: 0.0,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const puddleCount = 85;
    puddleMesh = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleCount);
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';
    for (let i = 0; i < puddleCount; i++) {
      const idx = (i * 19) % M;
      const sp = samples[idx];
      const lat = ((i % 5) - 2) * 1.9;
      const clampedLat = Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, lat));
      const bankSin = Math.sin(sp.bank || 0);
      dummy.position.set(sp.x + sp.nx * lat, sp.elev + clampedLat * bankSin + 0.036, sp.y + sp.ny * lat);
      dummy.scale.set(0.8 + (i % 3) * 0.35, 1, 1.3 + (i % 2) * 0.4);
      dummy.rotation.set(-(sp.bank || 0), -sp.heading, getPitchAtIdx(idx));
      dummy.updateMatrix();
      puddleMesh.setMatrixAt(i, dummy.matrix);
    }
    puddleMesh.instanceMatrix.needsUpdate = true;
    puddleMesh.visible = false;
    puddleMesh.renderOrder = 2;
    threeGroup.add(puddleMesh);

    // Gravel traps (excluding pit lane overlap + flushing final segment)
    const gravelMat = new THREE.MeshStandardMaterial({
      map: gravelTex, roughness: 0.96,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    let seg = [];
    const flushGravel = () => {
      if (seg.length > 4) {
        const mid = seg[Math.floor(seg.length / 2)];
        const side = mid.curvature > 0 ? -1 : 1;
        const overlapsPit = side === 1 && seg.some(p => p.frac > pitZones.entryStartFrac || p.frac < pitZones.exitFrac);
        if (!overlapsPit) {
          const gGeo = buildRibbonGeometry(seg, side > 0 ? TRACK_HALF_W + 1.2 : -TRACK_HALF_W - 7.5, side > 0 ? TRACK_HALF_W + 7.5 : -TRACK_HALF_W - 1.2, 0.015, 2, 0.14);
          const gM = new THREE.Mesh(gGeo, gravelMat);
          gM.receiveShadow = q.shadows;
          gM.renderOrder = 1;
          threeGroup.add(gM);
        }
      }
      seg = [];
    };
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      if (Math.abs(sp.curvature) > 0.0052) seg.push(sp);
      else flushGravel();
    }
    flushGravel();

    // Curbs (+0.03 m above road, aligned to slope pitch and banking)
    const curbGeo = new THREE.BoxGeometry(2.3, 0.06, 1.15);
    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex, roughness: 0.72,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const curbMesh = new THREE.InstancedMesh(curbGeo, curbMat, Math.max(1, curbRanges.length));
    for (let i = 0; i < curbRanges.length; i++) {
      const cr = curbRanges[i];
      const sp = samples[cr.idx];
      const off = cr.side * (TRACK_HALF_W + 0.55);
      const bankY = cr.side * TRACK_HALF_W * Math.sin(sp.bank || 0);
      dummy.position.set(sp.x + sp.nx * off, sp.elev + bankY + 0.025, sp.y + sp.ny * off);
      dummy.rotation.set(-(sp.bank || 0), -sp.heading, getPitchAtIdx(cr.idx));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      curbMesh.setMatrixAt(i, dummy.matrix);
    }
    curbMesh.count = curbRanges.length;
    curbMesh.instanceMatrix.needsUpdate = true;
    curbMesh.frustumCulled = false;
    curbMesh.renderOrder = 2;
    threeGroup.add(curbMesh);

    // Pit lane
    const pitGeo = buildRibbonGeometry(pitWallPts, -4.4, 4.4, 0.02, 1, 0.1);
    const pitMesh = new THREE.Mesh(pitGeo, new THREE.MeshStandardMaterial({
      color: 0x2a2f3a, roughness: 0.85,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    pitMesh.receiveShadow = q.shadows;
    pitMesh.renderOrder = 1;
    threeGroup.add(pitMesh);

    // Pit wall
    const pitDivGeo = new THREE.BoxGeometry(2.7, 0.95, 0.45);
    const pitDivMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.7 });
    const pitWallCount = Math.floor(pitWallPts.length * 0.6);
    const pitWallInst = new THREE.InstancedMesh(pitDivGeo, pitDivMat, Math.max(1, pitWallCount));
    let pwi = 0;
    for (let i = Math.floor(pitWallPts.length * 0.2); i < Math.floor(pitWallPts.length * 0.8) && pwi < pitWallCount; i++) {
      const idx = Math.floor((pitWallPts[i].sFrac) * M) % M;
      const sp = samples[idx];
      const bankY = TRACK_HALF_W * Math.sin(sp.bank || 0);
      dummy.position.set(sp.x + sp.nx * 8.1, sp.elev + bankY + 0.47, sp.y + sp.ny * 8.1);
      dummy.rotation.set(-(sp.bank || 0), -sp.heading, getPitchAtIdx(idx));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pitWallInst.setMatrixAt(pwi++, dummy.matrix);
    }
    pitWallInst.count = pwi;
    pitWallInst.instanceMatrix.needsUpdate = true;
    pitWallInst.frustumCulled = false;
    threeGroup.add(pitWallInst);

    // Start/Finish line + Grid boxes (+0.025m over road, aligned to car grid spawns)
    const sfCan = document.createElement('canvas');
    sfCan.width = 256; sfCan.height = 64;
    const sfCtx = sfCan.getContext('2d');
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 16; c++) {
        sfCtx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
        sfCtx.fillRect(c * 16, r * 16, 16, 16);
      }
    }
    const sfTex = new THREE.CanvasTexture(sfCan); sfTex.encoding = THREE.sRGBEncoding;
    const sfLine = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK_HALF_W * 2, 2.2),
      new THREE.MeshStandardMaterial({ map: sfTex, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
    );
    const s0 = samples[0];
    sfLine.rotation.order = 'YXZ';
    sfLine.rotation.y = -s0.heading + Math.PI * 0.5;
    sfLine.rotation.x = -Math.PI * 0.5;
    sfLine.position.set(s0.x, s0.elev + 0.045, s0.y);
    sfLine.renderOrder = 2;
    threeGroup.add(sfLine);

    const gbCan = document.createElement('canvas');
    gbCan.width = 128; gbCan.height = 128;
    const gbCtx = gbCan.getContext('2d');
    gbCtx.strokeStyle = '#f8fafc'; gbCtx.lineWidth = 10;
    gbCtx.beginPath(); gbCtx.moveTo(18, 124); gbCtx.lineTo(18, 16); gbCtx.lineTo(110, 16); gbCtx.lineTo(110, 124); gbCtx.stroke();
    const gbTex = new THREE.CanvasTexture(gbCan); gbTex.encoding = THREE.sRGBEncoding;
    const boxGeo = new THREE.PlaneGeometry(2.3, 4.6); boxGeo.rotateX(-Math.PI * 0.5);
    const boxMat = new THREE.MeshBasicMaterial({ map: gbTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    for (let g = 0; g < 20; g++) {
      const gp = sampleAtS(totalLength - 12 - g * 7.2);
      const lat = (g % 2 === 0) ? -3.1 : 3.1;
      const slot = new THREE.Mesh(boxGeo, boxMat);
      slot.rotation.order = 'YXZ';
      slot.rotation.y = -gp.heading - Math.PI * 0.5;
      slot.position.set(gp.x + gp.nx * lat, gp.elev + lat * Math.sin(gp.bank || 0) + 0.045, gp.y + gp.ny * lat);
      slot.renderOrder = 2;
      threeGroup.add(slot);
    }

    // Start Gantry
    const gantry = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.2, 0.6), postMat); postL.position.set(0, 3.6, -TRACK_HALF_W - 1.2);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.2, 0.6), postMat); postR.position.set(0, 3.6, TRACK_HALF_W + 1.2);
    const truss = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, TRACK_HALF_W * 2 + 3.0), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
    truss.position.set(0, 6.8, 0);
    gantry.add(postL, postR, truss);
    for (let i = 0; i < 5; i++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x111827 }));
      pod.position.set(-0.62, 6.65, (i - 2) * 1.4);
      gantry.add(pod);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0x330808, emissive: 0x000000, roughness: 0.3 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), bulbMat);
      bulb.position.set(-0.82, 6.5, (i - 2) * 1.4);
      gantry.add(bulb);
      startBulbs.push(bulbMat);
    }
    gantry.position.set(s0.x, s0.elev, s0.y);
    gantry.rotation.y = -s0.heading;
    threeGroup.add(gantry);

    // Pit Garages
    const garageColors = [0x0d47a1, 0xd50000, 0x121c3a, 0xff6d00, 0x1b2430, 0x005b4f, 0xd81b60, 0x1565c0, 0x283593, 0x1c1f26];
    for (let g = 0; g < 10; g++) {
      const gs = (totalLength - 120 + g * 19.5) % totalLength;
      const sp = sampleAtS(gs);
      const gar = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(15.5, 4.6, 8.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
      body.position.y = 2.3;
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.9, 0.35), new THREE.MeshStandardMaterial({ color: garageColors[g % garageColors.length] }));
      fascia.position.set(0, 4.2, -4.12);
      gar.add(body, fascia);
      gar.position.set(sp.x + sp.nx * 22.5, sp.elev, sp.y + sp.ny * 22.5);
      gar.rotation.y = -sp.heading;
      threeGroup.add(gar);
    }

    // Continuous Sloped Tunnel Architecture (for Harbor #2 & Alpine #10)
    if (activeTrack.tunnelRange) {
      const tr = activeTrack.tunnelRange;
      const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9, side: THREE.DoubleSide });
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xffb74d });
      const df = 5.4 / totalLength;
      let segIdx = 0;
      for (let f = tr.startFrac; f <= tr.endFrac; f += df) {
        const sp = sampleAtS(f * totalLength);
        const pitch = getPitchAtIdx(sp.idx);
        const arch = new THREE.Group();
        const wallL = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.8, 0.7), tunnelMat); wallL.position.set(0, 2.3, -TRACK_HALF_W - 2.1);
        const wallR = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.8, 0.7), tunnelMat); wallR.position.set(0, 2.3, TRACK_HALF_W + 2.1);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.65, TRACK_HALF_W * 2 + 4.9), tunnelMat); roof.position.set(0, 5.2, 0);
        arch.add(wallL, wallR, roof);
        if (segIdx % 2 === 0) {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.42), lightMat); lamp.position.set(0, 4.82, 0);
          arch.add(lamp);
        }
        arch.position.set(sp.x, sp.elev, sp.y);
        arch.rotation.order = 'YXZ';
        arch.rotation.set(-(sp.bank || 0), -sp.heading, pitch);
        threeGroup.add(arch);
        segIdx++;
      }
    }

    // Figure-Eight Concrete Bridge Underside Deck, Parapets & Support Piers
    if (activeTrack.isFigure8) {
      const bridgeSeg = [];
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
      const parapetMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75 });
      const flushBridgeSeg = () => {
        if (bridgeSeg.length > 2) {
          const underGeo = buildRibbonGeometry(bridgeSeg, -TRACK_HALF_W - 1.8, TRACK_HALF_W + 1.8, -1.15, 1, 0.08);
          threeGroup.add(new THREE.Mesh(underGeo, deckMat));
          const skirtL = buildRibbonGeometry(bridgeSeg, -TRACK_HALF_W - 1.8, -TRACK_HALF_W - 1.4, -0.02, 1, 0.08);
          const skirtR = buildRibbonGeometry(bridgeSeg, TRACK_HALF_W + 1.4, TRACK_HALF_W + 1.8, -0.02, 1, 0.08);
          threeGroup.add(new THREE.Mesh(skirtL, parapetMat), new THREE.Mesh(skirtR, parapetMat));
        }
        bridgeSeg.length = 0;
      };
      for (let i = 0; i < samples.length; i++) {
        if (samples[i].elev > 1.8) bridgeSeg.push(samples[i]);
        else flushBridgeSeg();
      }
      flushBridgeSeg();

      for (let i = 0; i < samples.length; i += 10) {
        const sp = samples[i];
        if (sp.elev < 2.8) continue;
        if (Math.hypot(sp.x, sp.y - 180) < 26) continue;
        const pierH = sp.elev + 1.2;
        const pierGeo = new THREE.BoxGeometry(1.3, pierH, 1.3);
        for (const side of [-1, 1]) {
          const pier = new THREE.Mesh(pierGeo, deckMat);
          pier.position.set(sp.x + sp.nx * side * (TRACK_HALF_W + 2.2), sp.elev - pierH * 0.5 - 0.5, sp.y + sp.ny * side * (TRACK_HALF_W + 2.2));
          pier.rotation.y = -sp.heading;
          threeGroup.add(pier);
        }
      }
    }

    // Instanced Barriers & Fences (aligned to slope pitch and banking)
    const barrierIndices = [];
    for (let i = 0; i < samples.length; i += 2) barrierIndices.push(i);
    const barGeo = new THREE.BoxGeometry(4.8, 0.95, 0.42);
    const barMat = new THREE.MeshStandardMaterial({ map: barrierTex, color: 0xffffff, roughness: 0.65 });
    const barInst = new THREE.InstancedMesh(barGeo, barMat, barrierIndices.length * 2);
    const fenceGeo = new THREE.BoxGeometry(4.8, 2.0, 0.05);
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.28, roughness: 0.8 });
    const fenceInst = new THREE.InstancedMesh(fenceGeo, fenceMat, barrierIndices.length * 2);
    const colA = new THREE.Color(th.curbA || 0xdc2626), colWhite = new THREE.Color(0xf1f5f9), colBlue = new THREE.Color(0x2563eb);
    const wallOffBase = activeTrack.scenery === 'harbor' || activeTrack.scenery === 'castle' ? 2.8 : 5.2;
    let bi = 0;
    for (let k = 0; k < barrierIndices.length; k++) {
      const idx = barrierIndices[k];
      const sp = samples[idx];
      const pitch = getPitchAtIdx(idx);
      const roll = -(sp.bank || 0);
      const bankSin = Math.sin(sp.bank || 0);
      const inPit = sp.frac > pitZones.entryStartFrac || sp.frac < pitZones.exitFrac;
      for (const side of [-1, 1]) {
        const off = (side === 1 && inPit) ? 18.6 : side * (TRACK_HALF_W + (Math.abs(sp.curvature) > 0.0052 && side * sp.curvature < 0 ? 8.2 : wallOffBase));
        const bankY = side * TRACK_HALF_W * bankSin;
        dummy.position.set(sp.x + sp.nx * off, sp.elev + bankY + 0.48, sp.y + sp.ny * off);
        dummy.rotation.set(roll, -sp.heading, pitch);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        barInst.setMatrixAt(bi, dummy.matrix);
        barInst.setColorAt(bi, (k % 2 === 0) ? colWhite : (Math.abs(sp.curvature) > 0.0048 ? colA : colBlue));
        dummy.position.y += 1.4;
        dummy.updateMatrix();
        fenceInst.setMatrixAt(bi, dummy.matrix);
        bi++;
      }
    }
    barInst.count = bi; fenceInst.count = bi;
    barInst.instanceMatrix.needsUpdate = true;
    if (barInst.instanceColor) barInst.instanceColor.needsUpdate = true;
    fenceInst.instanceMatrix.needsUpdate = true;
    barInst.frustumCulled = false; fenceInst.frustumCulled = false;
    threeGroup.add(barInst, fenceInst);

    // Instanced Apex & Pit Entry Cones
    const coneGeo = new THREE.ConeGeometry(0.18, 0.55, 8);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    const coneCount = 24;
    const coneInst = new THREE.InstancedMesh(coneGeo, coneMat, coneCount);
    for (let c = 0; c < coneCount; c++) {
      const sp = samples[Math.floor((c / coneCount) * samples.length)];
      const off = (TRACK_HALF_W + 1.8) * (c % 2 === 0 ? 1 : -1);
      dummy.position.set(sp.x + sp.nx * off, sp.elev + 0.28, sp.y + sp.ny * off);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      coneInst.setMatrixAt(c, dummy.matrix);
    }
    coneInst.instanceMatrix.needsUpdate = true;
    coneInst.frustumCulled = false;
    threeGroup.add(coneInst);

    // Grandstands + Instanced Crowd
    const standSpots = activeTrack.standSpots;
    const spectatorPalette = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf8fafc, 0xf97316, 0xa855f7];
    const specGeo = new THREE.BoxGeometry(0.45, 0.85, 0.45);
    const specMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const specInst = new THREE.InstancedMesh(specGeo, specMat, q.crowd);
    let si = 0;
    for (let sIdx = 0; sIdx < standSpots.length; sIdx++) {
      const sp = sampleAtS(standSpots[sIdx] * totalLength);
      const side = (sIdx === 0 || sIdx >= standSpots.length - 2) ? -1 : 1;
      const stand = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(44, 7.5, 11), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
      base.position.y = 3.75;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(45, 0.5, 12.5), new THREE.MeshStandardMaterial({ color: th.isNight ? 0x38bdf8 : 0xe2e8f0, metalness: 0.4 }));
      roof.position.set(0, 9.6, 0.4);
      stand.add(base, roof);
      stand.position.set(sp.x + sp.nx * side * 24, sp.elev, sp.y + sp.ny * side * 24);
      stand.rotation.y = -sp.heading + (side > 0 ? Math.PI : 0);
      threeGroup.add(stand);

      const perStand = Math.floor(q.crowd / standSpots.length);
      for (let c = 0; c < perStand && si < q.crowd; c++) {
        const lx = ((c * 1.37) % 40) - 20;
        const tier = (c % 5);
        const lz = -3.8 + tier * 1.4;
        const ly = 2.0 + tier * 1.1;
        const wp = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), stand.rotation.y).add(stand.position);
        dummy.position.copy(wp); dummy.rotation.set(0, stand.rotation.y, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        specInst.setMatrixAt(si, dummy.matrix);
        specInst.setColorAt(si, new THREE.Color(spectatorPalette[(si * 7) % spectatorPalette.length]));
        si++;
      }
    }
    specInst.count = si; specInst.instanceMatrix.needsUpdate = true;
    if (specInst.instanceColor) specInst.instanceColor.needsUpdate = true;
    specInst.frustumCulled = false;
    threeGroup.add(specInst);

    // City Skyline / Mountain Peaks / Light Towers based on circuit scenery
    if (activeTrack.scenery === 'harbor' || activeTrack.scenery === 'castle' || activeTrack.scenery === 'desert_night') {
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      const bMat = new THREE.MeshStandardMaterial({ color: th.isNight ? 0x1e293b : 0x64748b, emissive: th.isNight ? 0x0f172a : 0x000000, roughness: 0.5 });
      const bCount = 60;
      const bInst = new THREE.InstancedMesh(bGeo, bMat, bCount);
      for (let b = 0; b < bCount; b++) {
        const ang = (b / bCount) * Math.PI * 2;
        const dist = 340 + (b % 5) * 85;
        const bx = cx + Math.cos(ang) * dist, bz = cz + Math.sin(ang) * dist;
        const h = 24 + (b * 17) % 62;
        dummy.position.set(bx, h * 0.5, bz);
        dummy.scale.set(16 + (b % 3) * 8, h, 16 + ((b + 1) % 3) * 8);
        dummy.rotation.set(0, ang, 0);
        dummy.updateMatrix();
        bInst.setMatrixAt(b, dummy.matrix);
      }
      bInst.instanceMatrix.needsUpdate = true;
      threeGroup.add(bInst);
    }

    // Bridges + Floodlight Towers
    for (const bf of activeTrack.bridgeFracs) {
      const sp = sampleAtS(bf * totalLength);
      const br = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.5, TRACK_HALF_W * 2 + 8), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
      deck.position.y = 6.2;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.45, TRACK_HALF_W * 2 + 7.6), new THREE.MeshStandardMaterial({ color: th.curbA || 0xe10600 }));
      stripe.position.y = 6.2;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), postMat); pL.position.set(0, 3.2, -TRACK_HALF_W - 3.2);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.4, 1.1), postMat); pR.position.set(0, 3.2, TRACK_HALF_W + 3.2);
      br.add(deck, stripe, pL, pR);
      br.position.set(sp.x, sp.elev, sp.y); br.rotation.y = -sp.heading;
      threeGroup.add(br);
    }

    const towerCount = th.isNight ? 28 : 12;
    for (let k = 0; k < towerCount; k++) {
      const sp = sampleAtS((k / towerCount) * totalLength);
      const tower = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 18, 8), postMat); pole.position.y = 9;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 2.8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: th.isNight ? 0xe0f2fe : 0x334155 }));
      head.position.set(0, 18.1, 0);
      tower.add(pole, head);
      tower.position.set(sp.x - sp.nx * 19, sp.elev, sp.y - sp.ny * 19);
      tower.rotation.y = -sp.heading;
      threeGroup.add(tower);
    }

    // Instanced Trees (hidden in pure desert night)
    if (activeTrack.scenery !== 'desert_night') {
      const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.0, 6);
      const crownGeo = new THREE.ConeGeometry(2.6, 7.5, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x1d4d23, roughness: 0.85 });
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, q.trees);
      const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, q.trees);
      let ti = 0;
      for (let t = 0; t < q.trees * 2 && ti < q.trees; t++) {
        const sp = samples[(t * 17) % samples.length];
        const side = (t % 2 === 0) ? 1 : -1;
        const dist = 32 + ((t * 37) % 140);
        const wx = sp.x + sp.nx * side * dist, wz = sp.y + sp.ny * side * dist;
        const pr = projectPoint(wx, wz, -1, true);
        if (Math.abs(pr.lateral) < 25) continue;
        const wy = sampleHeightField(wx, wz);
        const sc = 0.8 + ((t * 13) % 10) * 0.07;
        dummy.position.set(wx, wy + 2.0 * sc, wz);
        dummy.rotation.set(0, (t * 0.7) % Math.PI, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(ti, dummy.matrix);
        dummy.position.y = wy + 6.5 * sc;
        dummy.updateMatrix();
        crownInst.setMatrixAt(ti, dummy.matrix);
        crownInst.setColorAt(ti, new THREE.Color().setHSL(0.32 + ((t % 5) * 0.015), 0.48, 0.18 + (t % 3) * 0.04));
        ti++;
      }
      dummy.scale.set(1, 1, 1);
      trunkInst.count = ti; crownInst.count = ti;
      trunkInst.instanceMatrix.needsUpdate = true; crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      trunkInst.frustumCulled = false; crownInst.frustumCulled = false;
      threeGroup.add(trunkInst, crownInst);
    }

    // Off-line rubber marbles
    const marbleCount = 420;
    const mGeo = new THREE.BoxGeometry(0.24, 0.025, 0.24);
    const mMat = new THREE.MeshStandardMaterial({ color: 0x0f1116, roughness: 0.9 });
    rubberMarbles = new THREE.InstancedMesh(mGeo, mMat, marbleCount);
    for (let m = 0; m < marbleCount; m++) {
      const sp = samples[(m * 4) % samples.length];
      const side = (m % 2 === 0 ? 1 : -1) * (3.4 + ((m * 19) % 24) * 0.10);
      const clampedLat = Math.max(-TRACK_HALF_W, Math.min(TRACK_HALF_W, side));
      const yBase = sp.elev + clampedLat * Math.sin(sp.bank || 0) + 0.032;
      dummy.position.set(sp.x + sp.nx * side, yBase, sp.y + sp.ny * side);
      dummy.rotation.set(0, m * 0.5, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      rubberMarbles.setMatrixAt(m, dummy.matrix);
    }
    rubberMarbles.instanceMatrix.needsUpdate = true;
    rubberMarbles.frustumCulled = false;
    threeGroup.add(rubberMarbles);

    // Sky Dome + Clouds / Stars
    const skyCan = document.createElement('canvas');
    skyCan.width = 4; skyCan.height = 256;
    const sk = skyCan.getContext('2d');
    const sg = sk.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0.0, th.skyTop); sg.addColorStop(0.45, th.skyMid);
    sg.addColorStop(0.68, th.skyBot); sg.addColorStop(1.0, th.skyBot);
    sk.fillStyle = sg; sk.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCan); skyTex.encoding = THREE.sRGBEncoding;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(2800, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    skyDome.position.set(cx, 0, cz);
    threeGroup.add(skyDome);

    if (!th.isNight) {
      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85, fog: false });
      for (let c = 0; c < 18; c++) {
        const cl = new THREE.Group();
        const ang = (c / 18) * Math.PI * 2;
        const dist = 780 + (c % 3) * 260;
        for (let p = 0; p < 4; p++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(24 + (p % 2) * 12, 8, 8), cloudMat);
          puff.position.set((p - 1.5) * 22, (p % 2) * 6, (p % 3) * 8);
          puff.scale.set(1.4, 0.65, 1.0);
          cl.add(puff);
        }
        cl.position.set(cx + Math.cos(ang) * dist, 185 + (c % 4) * 32, cz + Math.sin(ang) * dist);
        threeGroup.add(cl);
      }
    }

    scene.add(threeGroup);
  }

  function setStartLights(redCount) {
    for (let i = 0; i < startBulbs.length; i++) {
      const on = i < redCount;
      startBulbs[i].color.setHex(on ? 0xff2222 : 0x330808);
      startBulbs[i].emissive.setHex(on ? 0xff1111 : 0x000000);
    }
  }

  loadTrack(TRACKS[0]);

  return {
    get activeTrack() { return activeTrack; },
    get samples() { return samples; },
    get totalLength() { return totalLength; },
    get speedProfile() { return speedProfile; },
    get bounds() { return { minX, maxX, minY, maxY }; },
    get pitZones() { return pitZones; },
    get wallSegments() { return wallSegments; },
    get obstacleBoxes() { return obstacleBoxes; },
    get halfWidth() { return TRACK_HALF_W; },
    loadTrack,
    sampleAtS,
    projectPoint,
    getHeightAt,
    sampleHeightField,
    getSurfaceAt,
    getNearbyWalls,
    raycastWorld,
    isDrsZone,
    isInTunnel,
    getSector,
    build3DWorld,
    setWetnessVisuals,
    setStartLights
  };
})();
