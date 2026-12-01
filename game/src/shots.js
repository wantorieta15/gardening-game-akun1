// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a scripted gardener
// (buy and plant in-season seeds, water every bed, harvest what ripens, sell the basket), so
// the frame is what a real game looks like and the same seed always gives the same frame.

import { CROPS, DAY_SECONDS, GRID, STEP } from './config.js';
import { seasonOf } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLOT_COUNT = GRID.cols * GRID.rows;
const DAY_STEPS = DAY_SECONDS / STEP;

/** Crop order for planting: the season's favourite first, then the cheapest. */
function plantingOrder(season) {
  const order = [];
  for (let index = 0; index < CROPS.length; index += 1) order.push(index);
  order.sort((a, b) => {
    const aSeason = CROPS[a].season === season ? 0 : 1;
    const bSeason = CROPS[b].season === season ? 0 : 1;
    if (aSeason !== bSeason) return aSeason - bSeason;
    return CROPS[a].cost - CROPS[b].cost;
  });
  return order;
}

function colOf(plot) {
  return plot % GRID.cols;
}

function rowOf(plot) {
  return Math.floor(plot / GRID.cols);
}

function waterAll(world) {
  const { state } = world;
  for (let plot = 0; plot < PLOT_COUNT; plot += 1) {
    const bed = state.plots[plot];
    if (bed.crop !== -1 && bed.water < 0.6) {
      if (state.can <= 0) world.refill();
      world.water(colOf(plot), rowOf(plot));
    }
  }
}

function harvestMature(world) {
  const { state } = world;
  for (let plot = 0; plot < PLOT_COUNT; plot += 1) {
    const bed = state.plots[plot];
    if (bed.crop !== -1 && bed.growth >= 1) world.harvest(colOf(plot), rowOf(plot));
  }
}

function clearWeeds(world) {
  const { state } = world;
  for (let plot = 0; plot < PLOT_COUNT; plot += 1) {
    if (state.plots[plot].weed) world.clear(colOf(plot), rowOf(plot));
  }
}

function morningRoutine(world) {
  const { state } = world;
  world.refill();
  clearWeeds(world);
  for (let index = 0; index < CROPS.length; index += 1) {
    while (state.seeds[index] < 2 && world.buySeed(index)) {
      // Top each unlocked crop up to two seeds while the coins last.
    }
  }
  const order = plantingOrder(seasonOf(state.day));
  for (let plot = 0; plot < PLOT_COUNT; plot += 1) {
    const bed = state.plots[plot];
    if (bed.crop !== -1 || bed.weed) continue;
    for (const crop of order) {
      if (state.seeds[crop] > 0) {
        world.plant(colOf(plot), rowOf(plot), crop);
        break;
      }
    }
  }
  waterAll(world);
}

/** Play one whole day: morning chores, then the day's steps with mid-day tending. */
function playDay(world, doHarvest) {
  morningRoutine(world);
  for (let step = 0; step < DAY_STEPS; step += 1) {
    world.step(STEP);
    if (world.state.over) break;
    if (step % 600 === 300) {
      waterAll(world);
      if (doHarvest) harvestMature(world);
    }
  }
  if (doHarvest) {
    harvestMature(world);
    let total = 0;
    for (const count of world.state.produce) total += count;
    if (total >= 3) world.sellAll();
  }
}

/** Play `days` whole days, then a half day of tending without harvesting. */
function playDays(world, days) {
  for (let day = 0; day < days; day += 1) {
    if (world.state.over) break;
    playDay(world, true);
  }
  if (world.state.over) return;
  morningRoutine(world);
  for (let step = 0; step < DAY_STEPS / 2; step += 1) {
    world.step(STEP);
    if (world.state.over) break;
    if (step % 400 === 200) waterAll(world);
  }
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'end') {
    for (let day = 0; day < 20; day += 1) {
      if (world.state.over) break;
      playDay(world, true);
    }
    return { screen: SCREEN_OVER };
  }
  if (name === 'harvest') {
    playDays(world, 12);
    // One last ripening day with no harvest, so the beds stand full and golden.
    if (!world.state.over) {
      morningRoutine(world);
      for (let step = 0; step < DAY_STEPS * 0.9; step += 1) {
        world.step(STEP);
        if (world.state.over) break;
        if (step % 400 === 200) waterAll(world);
      }
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'play') {
    playDays(world, 6);
    return { screen: SCREEN_PLAY };
  }
  playDays(world, 3);
  return { screen: SCREEN_TITLE };
}
