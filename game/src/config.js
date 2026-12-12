// Emberwick Labyrinth — tuning numbers and the five gardens.
// The keeper carries a lantern through hedge mazes that grow larger,
// darker and better guarded the deeper the run goes.

export const VIEW = { width: 1280, height: 720, mazeWidth: 896, panelX: 896 };

export const LEVELS = [
  { name: 'Mossgate',    cols: 21, rows: 15, keys: 1, gems: 6,  wisps: 1, braid: 0.16, par: 75,  bramble: 3,  oil: 1 },
  { name: 'Ember Hollow', cols: 25, rows: 17, keys: 2, gems: 8,  wisps: 2, braid: 0.12, par: 110, bramble: 5,  oil: 1 },
  { name: 'Glassbriar',  cols: 27, rows: 19, keys: 2, gems: 10, wisps: 3, braid: 0.10, par: 140, bramble: 8,  oil: 2 },
  { name: 'Moonwell',    cols: 31, rows: 21, keys: 3, gems: 12, wisps: 3, braid: 0.08, par: 180, bramble: 11, oil: 2 },
  { name: 'Starvault',   cols: 33, rows: 21, keys: 3, gems: 14, wisps: 4, braid: 0.06, par: 210, bramble: 14, oil: 2 },
];

export const PLAYER = {
  speed: 5.4,          // cells per second
  sprintSpeed: 7.8,
  staminaMax: 100,
  staminaDrain: 34,    // per second while sprinting
  staminaRegen: 22,    // per second while not sprinting
  hearts: 3,
  lightRadius: 4.6,    // cells of full lantern light
  oilRadius: 7.2,      // while lantern oil burns bright
  oilSeconds: 14,
  invulnerableSeconds: 1.6,
  hurtTimePenalty: 5,  // seconds added to the clock when a wisp catches you
};

export const TOOLS = {
  chalkPerLevel: 14,
  pingsPerLevel: 3,
  pingSeconds: 3.2,
};

export const SCORE = {
  gem: 100,
  key: 250,
  heart: 150,
  levelClear: 500,
  parBonusPerSecond: 4,
  exploredBonusPerPercent: 3,
};

export const COLORS = {
  ink: '#0a0f14',
  panel: '#101a22',
  panelEdge: '#2a3d47',
  parchment: '#e8dcc0',
  dimText: '#9db4b5',
  gold: '#f2c14e',
  ember: '#ff9a3c',
  teal: '#3fd9c0',
  wisp: '#7fd4ff',
  danger: '#ff6b6b',
  hedgeTop: '#2e5d43',
  hedgeSide: '#1d4030',
  stone: '#33424e',
};
