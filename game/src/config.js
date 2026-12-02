// Every tuning number and colour for Ember Ridge Grand Prix, in one place.
// The world is a fixed 2000x1400 metre-ish plane; the renderer scales the 1280x800
// viewport around the player's car, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Logical viewport size the renderer lays the HUD out in. */
export const VIEW = { width: 1280, height: 800 };

export const RACE = {
  laps: 3,
  cars: 6,
  /** Seconds of countdown before the lights go out. */
  countdown: 3,
  /** Best lap / race time storage key (this browser only). */
  bestKey: 'ember-ridge.best',
};

export const TRACK = {
  /** Half the asphalt width, in world units. */
  halfWidth: 62,
  /** How many samples the closed centreline is resampled to. */
  samples: 840,
  /** Control points of the closed loop: x, y and elevation in metres. */
  points: [
    { x: 320, y: 330, elev: 0 },
    { x: 720, y: 190, elev: 14 },
    { x: 1160, y: 230, elev: 34 },
    { x: 1520, y: 360, elev: 18 },
    { x: 1710, y: 620, elev: 0 },
    { x: 1640, y: 960, elev: -6 },
    { x: 1390, y: 1160, elev: 8 },
    { x: 1090, y: 1060, elev: 26 },
    { x: 950, y: 1270, elev: 44 },
    { x: 640, y: 1210, elev: 16 },
    { x: 390, y: 1010, elev: 0 },
    { x: 250, y: 700, elev: -4 },
  ],
  /** Oil slicks: progress fractions along the lap where a slick sits, and its lateral offset. */
  oil: [
    { at: 0.16, off: -28 },
    { at: 0.47, off: 30 },
    { at: 0.63, off: -24 },
    { at: 0.88, off: 26 },
  ],
  /** Boost pads: progress fractions, lateral offset. */
  boost: [
    { at: 0.08, off: 0 },
    { at: 0.38, off: 0 },
    { at: 0.74, off: 0 },
  ],
  /** Tyre-wall stacks guarding the three tightest corners: progress fraction, side (-1 left, 1 right). */
  walls: [
    { at: 0.30, side: 1 },
    { at: 0.55, side: -1 },
    { at: 0.83, side: 1 },
  ],
};

export const CAR = {
  length: 44,
  width: 22,
  /** Top speed on asphalt, world units per second. */
  topSpeed: 430,
  /** Acceleration, world units per second squared. */
  accel: 300,
  braking: 520,
  /** Natural drag, per second. */
  drag: 0.35,
  /** Extra drag while on grass. */
  grassDrag: 1.6,
  /** Steering rate at low speed, radians per second; falls off as speed rises. */
  steerRate: 2.6,
  /** Uphill costs this fraction of top speed per 10 m of elevation gain. */
  hillCost: 0.012,
};

export const BOOST = {
  /** Extra acceleration while a boost is active. */
  accel: 420,
  /** Seconds a pad boost lasts. */
  padSeconds: 1.6,
  /** Seconds a manual (Space) boost lasts. */
  manualSeconds: 1.2,
  /** Charge spent by one manual boost, of 1.0. */
  cost: 0.5,
  /** Charge regained per second of racing. */
  recharge: 0.06,
};

export const SPIN = {
  /** Seconds a car spins after hitting oil above the speed threshold. */
  seconds: 0.9,
  /** Speed (world units/s) above which oil spins the car. */
  minSpeed: 140,
};

/** The six drivers. The player is index 0; the rest are AI rivals. */
export const DRIVERS = [
  { name: 'YOU', color: '#e5383b', dark: '#8f1d20', skill: 1.0 },
  { name: 'MARA', color: '#2f9e44', dark: '#1d5c29', skill: 0.985 },
  { name: 'JUNO', color: '#1971c2', dark: '#0f4a80', skill: 0.97 },
  { name: 'KIP', color: '#f08c00', dark: '#96590a', skill: 0.955 },
  { name: 'ROSA', color: '#9c36b5', dark: '#5f1f70', skill: 0.94 },
  { name: 'THEO', color: '#12b886', dark: '#0a6b4e', skill: 0.925 },
];

export const PALETTE = {
  grass: '#3d7a34',
  grassDark: '#356b2d',
  grassLight: '#478a3c',
  asphalt: '#3a3f47',
  asphaltHill: '#464b55',
  edge: '#e8e4d8',
  centreDash: '#f2c94c',
  dirt: '#8a6d3b',
  panel: 'rgba(12, 16, 24, 0.78)',
  panelBorder: 'rgba(255, 255, 255, 0.16)',
  text: '#f2f4f6',
  muted: '#aab3bd',
  accent: '#ffb703',
  red: '#e5383b',
  boost: '#22d3ee',
  oil: '#15181d',
  sky: '#0e1420',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
