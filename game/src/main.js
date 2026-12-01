// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between five screens: title, play, paused, day summary and game over.
//
// ?seed=N fixes the garden's weeds and weather. ?shot=start|play|harvest|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, CROPS, GRID, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_DAY, EVENT_LEVELUP, EVENT_OVER, EVENT_RESCUE, EVENT_WEED, EVENT_WILT,
  seasonOf,
} from './world.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_REFILL, ACTION_RESTART, ACTION_SELL, createInput } from './input.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE,
  TOOL_HARVEST, TOOL_HOE, TOOL_SEED, TOOL_WATER,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const particles = createParticles(createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();
const renderer = createRenderer(canvas);

const view = {
  tool: TOOL_SEED,
  seed: 0,
  mouse: { x: -1, y: -1, inside: false },
  hover: null,
  log: ['Selamat datang di Kebun Senja!', 'Beli benih, tanam, siram, panen.'],
  message: '',
  muted: false,
  summary: { harvested: 0, sold: 0, weeds: 0, wilted: 0 },
  finalScore: 0,
  time: 6.5,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function say(message) {
  view.log.push(message);
  if (view.log.length > 2) view.log.shift();
  status.textContent = message;
}

function plotCentre(col, row) {
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gapX) + GRID.plotW / 2,
    y: GRID.y + row * (GRID.plotH + GRID.gapY) + GRID.plotH - 30,
  };
}

function applyTool(col, row) {
  const state = world.state;
  if (view.tool === TOOL_SEED) {
    const crop = CROPS[view.seed];
    if (state.seeds[view.seed] <= 0) {
      view.message = `Tidak ada benih ${crop.name} — beli dulu.`;
      audio.error();
      return;
    }
    const events = world.plant(col, row, view.seed);
    if (!events) {
      view.message = 'Bedeng ini sudah terisi.';
      audio.error();
      return;
    }
    const centre = plotCentre(col, row);
    particles.burstLeaf(centre.x, centre.y);
    audio.plant();
    say(`Menanam ${crop.name}.`);
    if (events & EVENT_LEVELUP) {
      audio.levelUp();
      say(`Naik ke level ${state.level}! Benih baru terbuka.`);
    }
    return;
  }
  if (view.tool === TOOL_WATER) {
    if (state.can <= 0) {
      view.message = 'Ember kosong — isi di sumur [F].';
      audio.error();
      return;
    }
    const events = world.water(col, row);
    if (!events) return;
    const centre = plotCentre(col, row);
    particles.burstWater(centre.x, centre.y - 20);
    audio.water();
    if (events & EVENT_LEVELUP) {
      audio.levelUp();
      say(`Naik ke level ${state.level}! Benih baru terbuka.`);
    }
    return;
  }
  if (view.tool === TOOL_HARVEST) {
    const events = world.harvest(col, row);
    if (!events) {
      view.message = 'Belum ada yang bisa dipanen di sini.';
      audio.error();
      return;
    }
    const centre = plotCentre(col, row);
    const crop = CROPS[state.lastHarvest];
    particles.burstSparkle(centre.x, centre.y - 30, '#f2c230');
    particles.floatText(centre.x, centre.y - 50, `+1 ${crop.name}`, '#f2c230');
    audio.harvest();
    say(`Panen ${crop.name}!`);
    if (events & EVENT_LEVELUP) {
      audio.levelUp();
      say(`Naik ke level ${state.level}! Benih baru terbuka.`);
    }
    return;
  }
  if (world.clear(col, row)) {
    const centre = plotCentre(col, row);
    particles.burstLeaf(centre.x, centre.y);
    audio.plant();
    say('Bedeng dibersihkan.');
  } else {
    view.message = 'Tidak ada yang perlu dicangkul di sini.';
    audio.error();
  }
}

function sellBasket() {
  const earned = world.sellAll();
  if (earned <= 0) {
    view.message = 'Keranjang kosong — panen dulu.';
    audio.error();
    return;
  }
  audio.coin();
  say(`Menjual panen: +${earned} koin.`);
}

function runShot(name) {
  const scene = stageShot(name, world);
  view.tool = TOOL_WATER;
  view.seed = CROPS.findIndex((crop) => crop.season === seasonOf(world.state.day));
  if (view.seed < 0) view.seed = 0;
  view.summary = world.state.lastSummary;
  if (scene.screen === SCREEN_OVER) view.finalScore = world.score();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, view, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Stage a lively garden behind the title panel, as the start screenshot shows.
  stageShot('start', world);

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    view.tool = TOOL_SEED;
    view.seed = 0;
    view.message = '';
    view.log = ['Selamat datang di Kebun Senja!', 'Beli benih, tanam, siram, panen.'];
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Bermain. Tanam benih pertamamu.');
  }

  function endGame(reason) {
    screen = SCREEN_OVER;
    view.finalScore = world.score();
    if (view.finalScore > best) {
      best = view.finalScore;
      saveBest(best);
    }
    audio.gameOver();
    announce(reason === 'season'
      ? `Musim berakhir. Skor akhir ${view.finalScore}.`
      : `Kebun bangkrut. Skor akhir ${view.finalScore}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_WILT) {
      audio.wilt();
      say('Ada tanaman layu — siram untuk menyelamatkannya!');
    }
    if (events & EVENT_WEED) say('Gulma tumbuh semalam — cangkul bedengnya.');
    if (events & EVENT_RESCUE) {
      audio.coin();
      say('Nenek memberi 25 koin — jangan disia-siakan!');
    }
    if (events & EVENT_DAY) {
      view.summary = world.state.lastSummary;
      if (events & EVENT_OVER) endGame(world.state.overReason);
      else {
        screen = SCREEN_SUMMARY;
        audio.dayEnd();
        announce(`Hari ${world.state.day - 1} selesai.`);
      }
    } else if (events & EVENT_OVER) {
      endGame(world.state.overReason);
    }
  }

  function endDayEarly() {
    const events = world.endDay();
    handleEvents(events);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (renderer.muteButtonAtPoint(click.x, click.y)) {
        view.muted = audio.toggleMute();
        continue;
      }
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      if (screen === SCREEN_SUMMARY) {
        screen = SCREEN_PLAY;
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const shopRow = renderer.shopRowAtPoint(click.x, click.y);
      if (shopRow >= 0) {
        const crop = CROPS[shopRow];
        if (world.state.level < crop.unlock) {
          view.message = `${crop.name} terbuka di level ${crop.unlock}.`;
          audio.error();
        } else if (world.buySeed(shopRow)) {
          view.seed = shopRow;
          view.tool = TOOL_SEED;
          audio.buy();
          say(`Membeli benih ${crop.name} (${crop.cost} koin).`);
        } else {
          view.message = 'Koin tidak cukup untuk benih itu.';
          audio.error();
        }
        continue;
      }
      const tool = renderer.toolButtonAtPoint(click.x, click.y);
      if (tool !== null) {
        view.tool = tool;
        continue;
      }
      if (renderer.sellButtonAtPoint(click.x, click.y)) {
        sellBasket();
        continue;
      }
      if (renderer.wellButtonAtPoint(click.x, click.y)) {
        world.refill();
        audio.water();
        say('Ember diisi penuh di sumur.');
        continue;
      }
      const plot = renderer.plotAtPoint(click.x, click.y);
      if (plot !== null) {
        if (click.button === 2) {
          const saved = view.tool;
          view.tool = TOOL_WATER;
          applyTool(plot.col, plot.row);
          view.tool = saved;
        } else {
          applyTool(plot.col, plot.row);
        }
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    const seedKey = input.takeSeedKey();
    if (seedKey >= 0) {
      const crop = CROPS[seedKey];
      if (world.state.level < crop.unlock) {
        view.message = `${crop.name} terbuka di level ${crop.unlock}.`;
        audio.error();
      } else {
        view.seed = seedKey;
        view.tool = TOOL_SEED;
      }
    }
    if (toolKey !== null) view.tool = toolKey;
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    if (actions & ACTION_SELL && screen === SCREEN_PLAY) sellBasket();
    if (actions & ACTION_REFILL && screen === SCREEN_PLAY) {
      world.refill();
      audio.water();
      say('Ember diisi penuh di sumur.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_SUMMARY) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) endDayEarly();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Bermain.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_PLAY) {
      const events = world.step(STEP);
      handleEvents(events);
    }
    particles.step(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    view.time += dt;
    view.mouse = input.mouse;
    view.hover = renderer.plotAtPoint(view.mouse.x, view.mouse.y);
    handleClicks();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_TITLE) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, view, best);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Kebun Senja. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
