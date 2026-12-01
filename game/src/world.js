// The game's rules and state, with no drawing and no browser in it: the garden beds, the
// crops at their stages of growth, soil moisture, weeds and wilt, the seed and harvest
// inventories, coins, level and the season's calendar. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns, and nothing here reads
// Math.random, Date.now or performance.now: every chance comes from the seeded RNG.

import {
  CAN_MAX, CROPS, DAYS_PER_SEASON, DAYS_TOTAL, DAY_SECONDS, GRID, IN_SEASON_GROWTH,
  IN_SEASON_PRICE, LEVEL_XP, MAX_LEVEL, MOIST_DAYS, OUT_SEASON_GROWTH, RESCUE_COINS,
  START_COINS, START_SEEDS, WEED_CROP_CHANCE, WEED_EMPTY_CHANCE, WEED_GROWTH,
  WILT_SECONDS, WINTER_GROWTH, XP_HARVEST, XP_PLANT, XP_WATER,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;
export const EVENT_LEVELUP = 64;
export const EVENT_WILT = 128;
export const EVENT_WEED = 256;
export const EVENT_RESCUE = 512;
export const EVENT_BUY = 1024;

export const PLOT_COUNT = GRID.cols * GRID.rows;

export function seasonOf(day) {
  return Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** Growth multiplier for a crop in a season: favourite season grows fastest, winter is harsh. */
export function growthFactor(cropIndex, season) {
  const crop = CROPS[cropIndex];
  if (season === 3) return crop.id === 'kubis' ? IN_SEASON_GROWTH : WINTER_GROWTH;
  return crop.season === season ? IN_SEASON_GROWTH : OUT_SEASON_GROWTH;
}

/** Coins one fruit sells for today (in-season fruit pays a premium). */
export function sellPrice(cropIndex, season) {
  const crop = CROPS[cropIndex];
  const price = crop.season === season ? crop.sell * IN_SEASON_PRICE : crop.sell;
  return Math.round(price);
}

export function levelFor(xp) {
  let level = 1;
  for (let index = 1; index < LEVEL_XP.length; index += 1) {
    if (xp >= LEVEL_XP[index]) level = index + 1;
  }
  return Math.min(MAX_LEVEL, level);
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < PLOT_COUNT; index += 1) {
    plots.push({ crop: -1, growth: 0, water: 0, weed: false, wilt: false, dry: 0 });
  }
  const state = {
    plots,
    seeds: START_SEEDS.slice(),
    produce: [0, 0, 0, 0, 0, 0],
    coins: START_COINS,
    xp: 0,
    level: 1,
    day: 1,
    dayTime: 0,
    can: CAN_MAX,
    harvested: 0,
    soldCoins: 0,
    soldCount: 0,
    planted: 0,
    watered: 0,
    lastHarvest: -1,
    rescued: false,
    over: false,
    overReason: '',
    dayHarvested: 0,
    daySold: 0,
    dayWeeds: 0,
    dayWilted: 0,
    lastSummary: { harvested: 0, sold: 0, weeds: 0, wilted: 0 },
  };

  function reset() {
    for (const plot of plots) {
      plot.crop = -1;
      plot.growth = 0;
      plot.water = 0;
      plot.weed = false;
      plot.wilt = false;
      plot.dry = 0;
    }
    state.seeds = START_SEEDS.slice();
    state.produce = [0, 0, 0, 0, 0, 0];
    state.coins = START_COINS;
    state.xp = 0;
    state.level = 1;
    state.day = 1;
    state.dayTime = 0;
    state.can = CAN_MAX;
    state.harvested = 0;
    state.soldCoins = 0;
    state.soldCount = 0;
    state.planted = 0;
    state.watered = 0;
    state.lastHarvest = -1;
    state.rescued = false;
    state.over = false;
    state.overReason = '';
    state.dayHarvested = 0;
    state.daySold = 0;
    state.dayWeeds = 0;
    state.dayWilted = 0;
    state.lastSummary = { harvested: 0, sold: 0, weeds: 0, wilted: 0 };
  }

  function addXp(amount) {
    const before = state.level;
    state.xp += amount;
    state.level = levelFor(state.xp);
    return state.level > before;
  }

  function plotAt(col, row) {
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
    return plots[row * GRID.cols + col];
  }

  /** Buy one seed of a crop: false when locked or unaffordable. Returns true on success. */
  function buySeed(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.level < crop.unlock || state.coins < crop.cost) return false;
    state.coins -= crop.cost;
    state.seeds[cropIndex] += 1;
    return true;
  }

  /** Plant the seed on a plot: false when the bed is busy or there is no seed. */
  function plant(col, row, cropIndex) {
    const plot = plotAt(col, row);
    if (plot === null || plot.crop !== -1 || plot.weed) return false;
    if (state.seeds[cropIndex] <= 0) return false;
    state.seeds[cropIndex] -= 1;
    plot.crop = cropIndex;
    plot.growth = 0;
    plot.water = 0;
    plot.wilt = false;
    plot.dry = 0;
    state.planted += 1;
    return addXp(XP_PLANT) ? EVENT_PLANT | EVENT_LEVELUP : EVENT_PLANT;
  }

  /** Water a plot: false when the can is empty. */
  function water(col, row) {
    const plot = plotAt(col, row);
    if (plot === null || state.can <= 0) return false;
    state.can -= 1;
    plot.water = 1;
    if (plot.wilt) {
      plot.wilt = false;
      plot.dry = 0;
    }
    state.watered += 1;
    return addXp(XP_WATER) ? EVENT_WATER | EVENT_LEVELUP : EVENT_WATER;
  }

  /** Harvest a mature crop into the basket. Returns EVENT_HARVEST (0 when not ready). */
  function harvest(col, row) {
    const plot = plotAt(col, row);
    if (plot === null || plot.crop === -1 || plot.growth < 1) return 0;
    const cropIndex = plot.crop;
    plot.crop = -1;
    plot.growth = 0;
    plot.wilt = false;
    plot.dry = 0;
    state.produce[cropIndex] += 1;
    state.harvested += 1;
    state.dayHarvested += 1;
    state.lastHarvest = cropIndex;
    return addXp(XP_HARVEST) ? EVENT_HARVEST | EVENT_LEVELUP : EVENT_HARVEST;
  }

  /** Clear weeds (or a wilted crop) from a plot with the hoe. */
  function clear(col, row) {
    const plot = plotAt(col, row);
    if (plot === null) return false;
    if (plot.weed) {
      plot.weed = false;
      return true;
    }
    if (plot.crop !== -1 && plot.wilt) {
      plot.crop = -1;
      plot.growth = 0;
      plot.wilt = false;
      plot.dry = 0;
      return true;
    }
    return false;
  }

  /** Refill the watering can at the well. */
  function refill() {
    state.can = CAN_MAX;
  }

  /** Sell every fruit in the basket at today's prices. Returns coins earned. */
  function sellAll() {
    const season = seasonOf(state.day);
    let earned = 0;
    let count = 0;
    for (let index = 0; index < CROPS.length; index += 1) {
      if (state.produce[index] === 0) continue;
      earned += state.produce[index] * sellPrice(index, season);
      count += state.produce[index];
      state.produce[index] = 0;
    }
    if (count === 0) return 0;
    state.coins += earned;
    state.soldCoins += earned;
    state.soldCount += count;
    state.daySold += earned;
    return earned;
  }

  function totalSeeds() {
    let total = 0;
    for (const count of state.seeds) total += count;
    return total;
  }

  function growingCrops() {
    let total = 0;
    for (const plot of plots) if (plot.crop !== -1) total += 1;
    return total;
  }

  function produceValue() {
    const season = seasonOf(state.day);
    let total = 0;
    for (let index = 0; index < CROPS.length; index += 1) total += state.produce[index] * sellPrice(index, season);
    return total;
  }

  /** Final score: coins in hand, fruit in the basket, and the gardener's level. */
  function score() {
    return state.coins + produceValue() + state.level * 25 + state.harvested * 2;
  }

  function endDay() {
    let events = EVENT_DAY;
    const summary = {
      harvested: state.dayHarvested,
      sold: state.daySold,
      weeds: 0,
      wilted: state.dayWilted,
    };
    state.dayHarvested = 0;
    state.daySold = 0;
    state.dayWeeds = 0;
    state.dayWilted = 0;
    if (state.day >= DAYS_TOTAL) {
      state.over = true;
      state.overReason = 'season';
      state.lastSummary = summary;
      return events | EVENT_OVER;
    }
    state.day += 1;
    state.dayTime = 0;
    for (const plot of plots) {
      const chance = plot.crop === -1 ? WEED_EMPTY_CHANCE : WEED_CROP_CHANCE;
      if (!plot.weed && random() < chance) {
        plot.weed = true;
        state.dayWeeds += 1;
        events |= EVENT_WEED;
      }
    }
    summary.weeds = state.dayWeeds;
    state.lastSummary = summary;
    // One rescue from grandmother when the garden goes broke mid-season.
    if (!state.rescued && state.coins < 5 && totalSeeds() === 0 && growingCrops() === 0 && produceValue() === 0) {
      state.coins += RESCUE_COINS;
      state.rescued = true;
      events |= EVENT_RESCUE;
    }
    return events;
  }

  /**
   * One fixed step. Crops drink and grow only on watered soil; dry soil wilts them after a
   * day; the day ends when its timer runs out. `harmless` is the title screen's backdrop: the
   * day never ends and nothing wilts there.
   */
  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    const season = seasonOf(state.day);
    state.dayTime += dt;
    for (const plot of plots) {
      if (plot.water > 0) plot.water = Math.max(0, plot.water - dt / (DAY_SECONDS * MOIST_DAYS));
      if (plot.crop === -1) continue;
      const crop = CROPS[plot.crop];
      if (plot.water > 0.05 && !plot.wilt) {
        let rate = growthFactor(plot.crop, season) / (crop.growDays * DAY_SECONDS);
        if (plot.weed) rate *= WEED_GROWTH;
        plot.growth = Math.min(1, plot.growth + rate * dt);
        plot.dry = 0;
      } else {
        plot.dry += dt;
        if (!plot.wilt && plot.dry >= WILT_SECONDS) {
          plot.wilt = true;
          state.dayWilted += 1;
          events |= EVENT_WILT;
        }
      }
    }
    if (!state.over && state.dayTime >= DAY_SECONDS - 1e-9) {
      events |= endDay();
    }
    return events;
  }

  reset();
  return {
    state, reset, step, buySeed, plant, water, harvest, clear, refill, sellAll,
    endDay, score, produceValue, totalSeeds, growingCrops, plotAt,
  };
}
