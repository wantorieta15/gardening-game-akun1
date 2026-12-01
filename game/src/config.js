// Every tuning number, crop, season and colour in one place. The playfield is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Kebun Senja: a 20-day season (4 seasons x 5 days) in a twilight garden.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in one garden day. */
export const DAY_SECONDS = 40;
export const DAYS_PER_SEASON = 5;
export const SEASON_COUNT = 4;
export const DAYS_TOTAL = DAYS_PER_SEASON * SEASON_COUNT;

export const SEASONS = [
  { name: 'Semi', color: '#7ec850', sky: '#ffd9a0', ground: '#6b8f4e' },
  { name: 'Panas', color: '#f2c230', sky: '#ffe9a8', ground: '#8a7a3a' },
  { name: 'Gugur', color: '#e07b1f', sky: '#f7c489', ground: '#7a5a34' },
  { name: 'Dingin', color: '#7fb3e0', sky: '#cfe4f7', ground: '#5a6b7a' },
];

/** Crops: cost to buy one seed, sell price of one fruit, days of watered growth to mature,
 * favourite season (grows faster and sells for more there), and the level that unlocks it. */
export const CROPS = [
  { id: 'wortel', name: 'Wortel', cost: 5, sell: 12, growDays: 2, season: 0, unlock: 1 },
  { id: 'tomat', name: 'Tomat', cost: 10, sell: 26, growDays: 3, season: 1, unlock: 1 },
  { id: 'matahari', name: 'Matahari', cost: 8, sell: 18, growDays: 2, season: 1, unlock: 2 },
  { id: 'cabai', name: 'Cabai', cost: 14, sell: 40, growDays: 4, season: 0, unlock: 3 },
  { id: 'labu', name: 'Labu', cost: 18, sell: 55, growDays: 5, season: 2, unlock: 4 },
  { id: 'kubis', name: 'Kubis', cost: 12, sell: 30, growDays: 3, season: 3, unlock: 5 },
];

export const GRID = { cols: 5, rows: 4, x: 232, y: 104, plotW: 152, plotH: 146, gapX: 8, gapY: 8 };

export const CAN_MAX = 12;
export const START_COINS = 40;
export const START_SEEDS = [3, 2, 0, 0, 0, 0];

export const XP_PLANT = 5;
export const XP_WATER = 1;
export const XP_HARVEST = 8;
/** XP needed to reach each next level (level 1 needs 0). */
export const LEVEL_XP = [0, 80, 200, 350, 550, 800];
export const MAX_LEVEL = 6;

export const WEED_EMPTY_CHANCE = 0.1;
export const WEED_CROP_CHANCE = 0.05;
export const IN_SEASON_GROWTH = 1.3;
export const OUT_SEASON_GROWTH = 0.85;
export const WINTER_GROWTH = 0.55;
export const IN_SEASON_PRICE = 1.25;
export const WEED_GROWTH = 0.5;
/** Seconds of dry soil before a crop wilts. */
export const WILT_SECONDS = DAY_SECONDS;
/** How long one full watering keeps soil moist, in days. */
export const MOIST_DAYS = 1.2;

export const RESCUE_COINS = 25;

export const PALETTE = {
  backdrop: '#1d2433',
  panel: '#232c3d',
  panelEdge: '#39445c',
  text: '#f4efe4',
  muted: '#a8b0c0',
  gold: '#f2c230',
  soilDry: '#8a6b48',
  soilMoist: '#5d4128',
  soilEdge: '#4a3421',
  plotHover: '#ffe9a8',
  button: '#3a5f8a',
  buttonEdge: '#2c4a6e',
  danger: '#e5534b',
  good: '#7ec850',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'kebun-senja.best';
