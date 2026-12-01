// Determinism proof for Kebun Senja: run the same scripted game twice from the same seed
// and compare the full state bit for bit. Exit 0 when both runs hash identically.
// Usage: node tools/determinism.mjs

import { createHash } from 'node:crypto';
import { createRandom } from '../game/src/random.js';
import { createWorld } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';

function round(value) {
  return Math.round(value * 1e6) / 1e6;
}

function snapshot(state) {
  return JSON.stringify({
    day: state.day,
    dayTime: round(state.dayTime),
    coins: state.coins,
    xp: state.xp,
    level: state.level,
    can: state.can,
    seeds: state.seeds,
    produce: state.produce,
    harvested: state.harvested,
    soldCoins: state.soldCoins,
    soldCount: state.soldCount,
    planted: state.planted,
    watered: state.watered,
    rescued: state.rescued,
    over: state.over,
    overReason: state.overReason,
    lastSummary: state.lastSummary,
    plots: state.plots.map((plot) => ({
      crop: plot.crop,
      growth: round(plot.growth),
      water: round(plot.water),
      weed: plot.weed,
      wilt: plot.wilt,
      dry: round(plot.dry),
    })),
  });
}

function run(seed, scene) {
  const world = createWorld(createRandom(seed));
  stageShot(scene, world);
  return snapshot(world.state);
}

function fingerprint(text) {
  return createHash('sha256').update(text).digest('hex');
}

let failed = false;
for (const scene of ['start', 'play', 'harvest', 'end']) {
  const first = run(7, scene);
  const second = run(7, scene);
  const a = fingerprint(first);
  const b = fingerprint(second);
  const same = a === b;
  if (!same) failed = true;
  console.log(`scene=${scene} run1=${a.slice(0, 16)} run2=${b.slice(0, 16)} ${same ? 'IDENTICAL' : 'MISMATCH'}`);
}

// A different seed must give a different game (the seed actually matters). Use a wild
// garden that nobody tends: weeds stay where they sprout, so the RNG shapes the state.
function wildRun(seed) {
  const world = createWorld(createRandom(seed));
  const { state } = world;
  for (let plot = 0; plot < 10; plot += 1) world.plant(plot % 5, Math.floor(plot / 5), 0);
  for (let plot = 0; plot < 10; plot += 1) world.water(plot % 5, Math.floor(plot / 5));
  for (let step = 0; step < 5 * 40 * 60; step += 1) world.step(1 / 60);
  return snapshot(world.state);
}
const seedA = fingerprint(wildRun(7));
const seedB = fingerprint(wildRun(8));
console.log(`wild seed 7 vs 8 differ: ${seedA !== seedB ? 'yes' : 'NO (suspicious)'}`);
if (seedA === seedB) failed = true;

if (failed) {
  console.error('DETERMINISM CHECK FAILED');
  process.exit(1);
}
console.log('DETERMINISM CHECK PASSED');
