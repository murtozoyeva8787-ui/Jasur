// =============================================================================
// teams.js — 10 Fictional F1 Constructors with Physics Stats & 3D Variations
// =============================================================================

export const TEAMS = [
  {
    id: 'valiant',
    name: 'Valiant GP',
    shortName: 'VAL',
    country: 'GBR',
    color: '#0d47a1',
    accent: '#ff1744',
    sponsorText: 'VALIANT TECH',
    powerUnit: 'Valiant V6-H',
    stats: {
      enginePower: 93, topSpeed: 91, aeroDownforce: 95, dragEfficiency: 92,
      mechanicalGrip: 93, brakePower: 94, tireWearFactor: 90, reliability: 92,
      coolingEfficiency: 91, drsEffectiveness: 94
    },
    modelSpec: {
      noseStyle: 'long', sidepodStyle: 'downwash', wingStyle: 'swept',
      engineCover: 'sharkfin', airbox: 'oval', liveryPattern: 'stripe'
    }
  },
  {
    id: 'veloce',
    name: 'Veloce Corsa',
    shortName: 'VEL',
    country: 'ITA',
    color: '#d50000',
    accent: '#ffd600',
    sponsorText: 'CORSA ENERGIA',
    powerUnit: 'Corsa Scuderia V6',
    stats: {
      enginePower: 96, topSpeed: 95, aeroDownforce: 93, dragEfficiency: 91,
      mechanicalGrip: 92, brakePower: 95, tireWearFactor: 88, reliability: 87,
      coolingEfficiency: 88, drsEffectiveness: 92
    },
    modelSpec: {
      noseStyle: 'long', sidepodStyle: 'wide', wingStyle: 'spoon',
      engineCover: 'slim', airbox: 'triangular', liveryPattern: 'stripe'
    }
  },
  {
    id: 'aether',
    name: 'Aether Dynamics',
    shortName: 'AET',
    country: 'AUT',
    color: '#121c3a',
    accent: '#f5c518',
    sponsorText: 'AETHER AERO',
    powerUnit: 'Aether Works V6',
    stats: {
      enginePower: 95, topSpeed: 96, aeroDownforce: 97, dragEfficiency: 96,
      mechanicalGrip: 95, brakePower: 94, tireWearFactor: 93, reliability: 94,
      coolingEfficiency: 92, drsEffectiveness: 97
    },
    modelSpec: {
      noseStyle: 'short', sidepodStyle: 'undercut', wingStyle: 'swept',
      engineCover: 'cannon', airbox: 'oval', liveryPattern: 'chevron'
    }
  },
  {
    id: 'solstice',
    name: 'Solstice Works',
    shortName: 'SOL',
    country: 'GBR',
    color: '#ff6d00',
    accent: '#14171d',
    sponsorText: 'SOLSTICE CLOUD',
    powerUnit: 'Nordic E-Tech',
    stats: {
      enginePower: 94, topSpeed: 93, aeroDownforce: 96, dragEfficiency: 94,
      mechanicalGrip: 94, brakePower: 93, tireWearFactor: 94, reliability: 95,
      coolingEfficiency: 94, drsEffectiveness: 95
    },
    modelSpec: {
      noseStyle: 'long', sidepodStyle: 'downwash', wingStyle: 'highDf',
      engineCover: 'sharkfin', airbox: 'wide', liveryPattern: 'split'
    }
  },
  {
    id: 'nordic',
    name: 'Nordic Motorsport',
    shortName: 'NOR',
    country: 'GER',
    color: '#1b2430',
    accent: '#00e5ff',
    sponsorText: 'NORDIC QUANTUM',
    powerUnit: 'Nordic E-Tech',
    stats: {
      enginePower: 94, topSpeed: 92, aeroDownforce: 91, dragEfficiency: 89,
      mechanicalGrip: 92, brakePower: 94, tireWearFactor: 91, reliability: 93,
      coolingEfficiency: 93, drsEffectiveness: 91
    },
    modelSpec: {
      noseStyle: 'short', sidepodStyle: 'undercut', wingStyle: 'spoon',
      engineCover: 'slim', airbox: 'oval', liveryPattern: 'gradient'
    }
  },
  {
    id: 'borealis',
    name: 'Borealis Racing',
    shortName: 'BOR',
    country: 'GBR',
    color: '#005b4f',
    accent: '#c6ff00',
    sponsorText: 'BOREALIS MOTORS',
    powerUnit: 'Nordic E-Tech',
    stats: {
      enginePower: 91, topSpeed: 89, aeroDownforce: 88, dragEfficiency: 86,
      mechanicalGrip: 89, brakePower: 90, tireWearFactor: 87, reliability: 90,
      coolingEfficiency: 89, drsEffectiveness: 89
    },
    modelSpec: {
      noseStyle: 'thumb', sidepodStyle: 'downwash', wingStyle: 'highDf',
      engineCover: 'cannon', airbox: 'wide', liveryPattern: 'stripe'
    }
  },
  {
    id: 'kuroshio',
    name: 'Kuroshio GP',
    shortName: 'KUR',
    country: 'JPN',
    color: '#d81b60',
    accent: '#29b6f6',
    sponsorText: 'KUROSHIO AI',
    powerUnit: 'Kuroshio Turbo',
    stats: {
      enginePower: 89, topSpeed: 90, aeroDownforce: 87, dragEfficiency: 88,
      mechanicalGrip: 88, brakePower: 89, tireWearFactor: 86, reliability: 86,
      coolingEfficiency: 85, drsEffectiveness: 88
    },
    modelSpec: {
      noseStyle: 'short', sidepodStyle: 'wide', wingStyle: 'swept',
      engineCover: 'sharkfin', airbox: 'triangular', liveryPattern: 'blocks'
    }
  },
  {
    id: 'titan',
    name: 'Titan Aero',
    shortName: 'TIT',
    country: 'USA',
    color: '#1565c0',
    accent: '#e0f2fe',
    sponsorText: 'TITAN LOGISTICS',
    powerUnit: 'Aether Works V6',
    stats: {
      enginePower: 90, topSpeed: 94, aeroDownforce: 84, dragEfficiency: 93,
      mechanicalGrip: 86, brakePower: 88, tireWearFactor: 85, reliability: 88,
      coolingEfficiency: 87, drsEffectiveness: 92
    },
    modelSpec: {
      noseStyle: 'thumb', sidepodStyle: 'undercut', wingStyle: 'spoon',
      engineCover: 'slim', airbox: 'oval', liveryPattern: 'chevron'
    }
  },
  {
    id: 'helios',
    name: 'Helios Racing',
    shortName: 'HEL',
    country: 'FRA',
    color: '#283593',
    accent: '#ff4081',
    sponsorText: 'HELIOS ENERGY',
    powerUnit: 'Corsa Scuderia V6',
    stats: {
      enginePower: 87, topSpeed: 88, aeroDownforce: 85, dragEfficiency: 85,
      mechanicalGrip: 86, brakePower: 87, tireWearFactor: 84, reliability: 83,
      coolingEfficiency: 82, drsEffectiveness: 86
    },
    modelSpec: {
      noseStyle: 'long', sidepodStyle: 'wide', wingStyle: 'highDf',
      engineCover: 'sharkfin', airbox: 'triangular', liveryPattern: 'split'
    }
  },
  {
    id: 'apex_eng',
    name: 'Apex Engineering',
    shortName: 'APX',
    country: 'SUI',
    color: '#1c1f26',
    accent: '#00e676',
    sponsorText: 'APEX PRECISION',
    powerUnit: 'Valiant V6-H',
    stats: {
      enginePower: 86, topSpeed: 87, aeroDownforce: 84, dragEfficiency: 84,
      mechanicalGrip: 85, brakePower: 86, tireWearFactor: 86, reliability: 89,
      coolingEfficiency: 88, drsEffectiveness: 85
    },
    modelSpec: {
      noseStyle: 'thumb', sidepodStyle: 'downwash', wingStyle: 'swept',
      engineCover: 'cannon', airbox: 'wide', liveryPattern: 'blocks'
    }
  }
];

export function getTeamById(id) {
  return TEAMS.find(t => t.id === id) || TEAMS[0];
}
