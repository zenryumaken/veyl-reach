// Veyl Reach — surveyConfig: every tuning number and colour in one place.
// Nothing here is read from the network; the whole game is deterministic
// from the seed in surveyRandom.

export const SURVEY_CONFIG = {
  viewWidth: 1280,
  viewHeight: 720,
  worldWidth: 3600,
  worldHeight: 2600,
  defaultSeed: 7,

  // Ship flight model: thrust + drift, no friction brake.
  shipRadius: 14,
  thrustAccel: 300,
  maxSpeed: 430,
  velocityDamping: 0.996,
  turnRate: 5.2,
  thrustFuelPerSecond: 3.0,
  mouseThrustAccel: 300,

  // Mission budget: fuel and time make every route a decision.
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
  maxHull: 100,
  missionSeconds: 300,
  fuelCacheBonus: 35,
  iceMoonFuelBonus: 25,

  // Scanning: hold near a site until the ring closes.
  scanRange: 170,
  scanSeconds: 1.4,
  scanFuelCost: 1.5,

  // The star at the middle of the map pulls and burns.
  starX: 1800,
  starY: 1300,
  starRadius: 110,
  gravityRadius: 1050,
  gravityAccel: 95,
  flareWarnSeconds: 3,
  flareSeconds: 2.5,
  flareCycleSeconds: 26,
  flareRadius: 560,
  flareHullPerSecond: 12,

  // Asteroid belt: a ring of drifting rock between the inner and outer sites.
  asteroidBeltInner: 1180,
  asteroidBeltOuter: 1420,
  asteroidCount: 42,
  asteroidHitHull: 12,
  asteroidBounce: 0.55,

  // Discovery rewards (credits / science) per site kind.
  rewardByKind: {
    rockyWorld: { credits: 40, science: 60 },
    fuelCache: { credits: 30, science: 40 },
    wreck: { credits: 80, science: 20 },
    gasGiant: { credits: 20, science: 60 },
    iceMoon: { credits: 30, science: 40 },
    anomaly: { credits: 60, science: 150 },
    comet: { credits: 30, science: 50 },
    vault: { credits: 300, science: 100 },
  },

  palette: {
    spaceTop: '#04060f',
    spaceBottom: '#0a1030',
    starCore: '#fff3c4',
    starGlow: '#ffb347',
    hudPanel: 'rgba(6, 18, 34, 0.82)',
    hudBorder: 'rgba(126, 231, 255, 0.45)',
    hudText: '#d9f6ff',
    hudDim: '#8fb8cc',
    hudAccent: '#7ee7ff',
    hudGold: '#ffd166',
    hudGreen: '#7dffa8',
    hudRed: '#ff6b6b',
    hudViolet: '#c792ff',
    logLine: '#bfe9ff',
    banner: '#ffe9a8',
  },
};

// The eight survey sites of the Veyl Reach system, in order of distance
// from the star. Angle jitter and the comet's orbit come from the seed;
// the vault stays hidden until the anomaly's artifact reveals it.
export const SURVEY_SITE_DEFS = [
  { id: 'tarn', name: 'TARN', kind: 'rockyWorld', subtitle: 'Rust-red terrestrial world', distance: 540, angleDeg: 205, radius: 58 },
  { id: 'cinder', name: 'CINDER MOON', kind: 'fuelCache', subtitle: 'Fuel cache in a crater field', distance: 800, angleDeg: 315, radius: 40 },
  { id: 'marrow', name: 'MARROW DERELICT', kind: 'wreck', subtitle: 'Silent freighter, holds intact', distance: 1060, angleDeg: 95, radius: 46 },
  { id: 'brumal', name: 'BRUMAL', kind: 'gasGiant', subtitle: 'Banded gas giant, storm science', distance: 1360, angleDeg: 250, radius: 84 },
  { id: 'halcyon', name: 'HALCYON', kind: 'iceMoon', subtitle: 'Ice moon, water and fuel ice', distance: 1620, angleDeg: 30, radius: 44 },
  { id: 'whisper', name: 'THE WHISPER', kind: 'anomaly', subtitle: 'Anomaly singing in the dark', distance: 1880, angleDeg: 160, radius: 52 },
  { id: 'longtail', name: 'LONGTAIL COMET', kind: 'comet', subtitle: 'Ancient comet on a long orbit', distance: 2050, angleDeg: 75, radius: 36, orbitSpeed: 0.021 },
  { id: 'vault', name: 'VAULT OF ECHOES', kind: 'vault', subtitle: 'Hidden vault, revealed by the artifact', distance: 2250, angleDeg: 285, radius: 48, hidden: true },
];

export const SURVEY_TOTAL_SITES = SURVEY_SITE_DEFS.length;
