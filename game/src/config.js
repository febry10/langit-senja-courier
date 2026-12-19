// Langit Senja — Island Courier: every tuning number and colour in one place.
// The renderer draws to whatever canvas size the browser gives it; no rule here
// depends on the screen size, so the same world renders at 1280x480 and fullscreen.
export const STEP = 1 / 60;

/** The mission: three legs, six rings each, then a landing on the home runway. */
export const MISSION = {
  legs: 3,
  ringsPerLeg: 6,
  ringRadius: 20,
  ringSpacing: 265,
  firstRingZ: 420,
  runwayZ: 5450,
  timeLimit: 360,
};

export const PLANE = {
  /** Cruise speed at full throttle, metres per second. */
  maxSpeed: 96,
  /** Speed the plane settles toward with the throttle closed. */
  minSpeed: 34,
  /** How fast the speed chases its throttle target (per second). */
  speedResponse: 0.55,
  /** Bank angle at full stick, degrees. */
  maxBank: 55,
  /** Climb/descent angle at full stick, degrees. */
  maxPitch: 21,
  /** Turn rate per radian of bank at cruise speed, radians per second. */
  turnPerBank: 0.008,
  /** Fuel units burned per second at idle, plus this per unit of throttle. */
  fuelIdle: 0.14,
  fuelThrottle: 0.5,
  fuelStart: 100,
  /** Below this speed the wing stops flying and the nose drops. */
  stallSpeed: 30,
  /** Height above the sea the plane starts at. */
  startAltitude: 130,
};

export const SCORE = {
  ring: 100,
  deliveryRing: 250,
  nearMiss: 25,
  landing: 500,
  /** Bonus per second left under the time limit when the mission completes. */
  timeBonusPerSecond: 4,
};

/** Dusk over the archipelago: deep violet sky, a low amber sun, teal sea. */
export const PALETTE = {
  skyTop: '#241a4d',
  skyMid: '#6b2d6e',
  skyLow: '#e2683c',
  horizonGlow: '#ffb347',
  sunCore: '#fff3c4',
  sunDisc: '#ff9d45',
  seaDeep: '#123a5c',
  seaNear: '#1e6f8e',
  seaGlitter: '#ffd27a',
  islandSand: '#e8c98a',
  islandGrass: '#2f7a4e',
  islandGrassLit: '#5aa864',
  islandRock: '#4a3a5c',
  palmTrunk: '#6b4a2f',
  palmLeaf: '#2e8b57',
  cloudLit: '#ffb98a',
  cloudShade: '#7a4a8a',
  ringNext: '#ffc23d',
  ringPassed: '#7ee787',
  ringDelivery: '#ff5f7a',
  planeBody: '#f4ede0',
  planeStripe: '#e2543e',
  planeWing: '#efe6d2',
  hudText: '#fff7e8',
  hudDim: '#ffd9a0',
  hudPanel: 'rgba(24, 12, 48, 0.55)',
  hudAccent: '#ffc23d',
  danger: '#ff5f5f',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'langit-senja.best';
