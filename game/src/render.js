// Drawing only: the world's state and the current screen in, pixels out. The 1280x800
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Canvas shapes and text only: every plant, the gardener, the watering can and the
// panels are drawn, so the game needs no image files at all.

import {
  CROPS, DAYS_TOTAL, DAY_SECONDS, FIELD, FONT, GRID, LEVEL_XP, PALETTE, SEASONS,
} from './config.js';
import { seasonOf, sellPrice } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_HOE = 'hoe';

const SHOP = { x: 8, y: 96, w: 208, rowH: 106, gap: 6 };
const RIGHT = { x: 1040, y: 96, w: 232 };
const BOTTOM = { x: 232, y: 720, w: 792, h: 72 };
const TOOL_BUTTONS = [
  { tool: TOOL_SEED, label: 'Benih [1-6]' },
  { tool: TOOL_WATER, label: 'Siram [Q]' },
  { tool: TOOL_HARVEST, label: 'Panen [E]' },
  { tool: TOOL_HOE, label: 'Cangkul [X]' },
];
const CROP_COLORS = ['#e8734a', '#d9382b', '#f2c230', '#c22e2e', '#e07b1f', '#7fb069'];
const CROP_LEAF = ['#4d9e4d', '#3f8f3f', '#4d8f4d', '#3f7f3f', '#4a8a3a', '#5a9e4a'];

function plotRect(col, row) {
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gapX),
    y: GRID.y + row * (GRID.plotH + GRID.gapY),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

function shopRowRect(index) {
  return { x: SHOP.x, y: SHOP.y + 34 + index * (SHOP.rowH + SHOP.gap), w: SHOP.w, h: SHOP.rowH };
}

function toolButtonRect(index) {
  return { x: RIGHT.x + 8, y: RIGHT.y + 366 + index * 44, w: RIGHT.w - 16, h: 38 };
}

function sellButtonRect() {
  return { x: RIGHT.x + 8, y: RIGHT.y + 234, w: RIGHT.w - 16, h: 40 };
}

function wellButtonRect() {
  return { x: RIGHT.x + 8, y: RIGHT.y + 592, w: RIGHT.w - 16, h: 40 };
}

function muteButtonRect() {
  return { x: FIELD.width - 52, y: 10, w: 40, h: 36 };
}

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    const key = `${size}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function circle(x, y, r) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function leaf(x, y, len, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** One crop plant at its stage of growth, rooted at (x, y) = soil line centre. */
  function drawCrop(cropIndex, growth, wilt, x, y, t, scale) {
    const s = scale ?? 1;
    context.save();
    context.translate(x, y);
    context.scale(s, s);
    context.translate(-x, -y);
    drawCropInner(cropIndex, growth, wilt, x, y, t);
    context.restore();
  }

  function drawCropInner(cropIndex, growth, wilt, x, y, t) {
    const color = CROP_COLORS[cropIndex];
    const leafColor = CROP_LEAF[cropIndex];
    const sway = wilt ? 0 : Math.sin(t * 1.6 + x * 0.05) * 2;
    if (growth < 0.12) {
      context.fillStyle = '#5a4632';
      circle(x - 8, y - 4, 3);
      circle(x + 6, y - 6, 3);
      circle(x, y - 3, 3);
      return;
    }
    if (growth < 0.45) {
      const s = 0.6 + growth;
      leaf(x - 4, y - 6 * s, 20 * s, -0.7, wilt ? '#8a7a3a' : leafColor);
      leaf(x + 4, y - 6 * s, 20 * s, 0.7, wilt ? '#8a7a3a' : leafColor);
      context.strokeStyle = wilt ? '#8a7a3a' : leafColor;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + sway, y - 14 * s);
      context.stroke();
      return;
    }
    const stemH = 26 + growth * 26;
    const stemColor = wilt ? '#8a7a3a' : leafColor;
    context.strokeStyle = stemColor;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + sway, y - stemH * 0.6, x + sway * 1.4, y - stemH);
    context.stroke();
    const topX = x + sway * 1.4;
    const topY = y - stemH;
    if (growth < 0.85) {
      leaf(topX - 6, topY + 6, 24, -0.9, stemColor);
      leaf(topX + 6, topY + 6, 24, 0.9, stemColor);
      leaf(topX, topY + 2, 22, -1.8, stemColor);
      return;
    }
    // Mature: the crop itself, drawn per kind.
    leaf(topX - 8, topY + 8, 26, -0.9, stemColor);
    leaf(topX + 8, topY + 8, 26, 0.9, stemColor);
    const pulse = 1 + Math.sin(t * 3 + x) * 0.04;
    context.save();
    context.translate(topX, topY - 6);
    context.scale(pulse, pulse);
    if (cropIndex === 0) {
      // Wortel: orange root shoulders above the soil.
      context.fillStyle = wilt ? '#a8763e' : color;
      context.beginPath();
      context.moveTo(-13, 2);
      context.lineTo(13, 2);
      context.lineTo(0, 18);
      context.closePath();
      context.fill();
      context.fillStyle = stemColor;
      context.beginPath();
      context.moveTo(-8, 0);
      context.lineTo(-16, -14);
      context.lineTo(-4, -6);
      context.moveTo(8, 0);
      context.lineTo(16, -14);
      context.lineTo(4, -6);
      context.fill();
    } else if (cropIndex === 1) {
      context.fillStyle = wilt ? '#a8763e' : color;
      circle(-10, 2, 9);
      circle(10, 2, 9);
      circle(0, -6, 10);
      context.fillStyle = '#ffd9a0';
      circle(-10, 2, 2);
      circle(10, 2, 2);
      circle(0, -6, 2);
    } else if (cropIndex === 2) {
      // Bunga Matahari: tall yellow head.
      context.fillStyle = '#f2c230';
      for (let p = 0; p < 8; p += 1) {
        const a = (p / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(Math.cos(a) * 15, Math.sin(a) * 15, 8, 4, a, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#6b4a1f';
      circle(0, 0, 11);
      context.fillStyle = '#8a6a2f';
      circle(-3, -3, 2);
      circle(4, 2, 2);
      circle(1, 5, 2);
    } else if (cropIndex === 3) {
      context.fillStyle = wilt ? '#a8763e' : color;
      context.beginPath();
      context.ellipse(-9, 4, 5, 11, 0.4, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(9, 4, 5, 11, -0.4, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(0, -4, 5, 11, 0, 0, Math.PI * 2);
      context.fill();
    } else if (cropIndex === 4) {
      context.fillStyle = wilt ? '#a8763e' : color;
      context.beginPath();
      context.ellipse(0, 2, 20, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b25a10';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-8, -11);
      context.quadraticCurveTo(-10, 2, -8, 15);
      context.moveTo(8, -11);
      context.quadraticCurveTo(10, 2, 8, 15);
      context.stroke();
      context.strokeStyle = stemColor;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, -12);
      context.quadraticCurveTo(4, -20, 10, -20);
      context.stroke();
    } else {
      context.fillStyle = wilt ? '#a8763e' : color;
      context.beginPath();
      context.ellipse(0, 0, 17, 14, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#9dc08a';
      context.beginPath();
      context.ellipse(0, -3, 11, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    if (growth >= 1 && !wilt) {
      // A gentle ready ring, so mature beds read at a glance.
      context.strokeStyle = `rgba(242, 194, 48, ${0.5 + 0.4 * Math.sin(t * 3 + x)})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y - 14, 30, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawWeed(x, y) {
    context.strokeStyle = '#2f6b2f';
    context.lineWidth = 3;
    for (let index = -2; index <= 2; index += 1) {
      context.beginPath();
      context.moveTo(x + index * 6, y);
      context.quadraticCurveTo(x + index * 9, y - 16, x + index * 12, y - 26 - Math.abs(index) * 2);
      context.stroke();
    }
  }

  function drawWateringCan(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = '#7fb3e0';
    roundRect(-16, -14, 30, 24, 5);
    context.fill();
    context.fillStyle = '#5a8fc0';
    context.beginPath();
    context.moveTo(14, -8);
    context.lineTo(34, -20);
    context.lineTo(36, -12);
    context.lineTo(16, 2);
    context.closePath();
    context.fill();
    context.fillStyle = '#9ecdf0';
    circle(37, -18, 5);
    context.strokeStyle = '#5a8fc0';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(-20, -2, 10, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.fillStyle = '#2c4a6e';
    context.fillRect(-12, -18, 8, 5);
    context.restore();
  }

  function drawGardener(x, y, tool, seed) {
    // A small gardener with a straw hat, standing in the bottom strip, holding the tool.
    context.fillStyle = '#3f6fb5';
    roundRect(x - 14, y + 8, 28, 34, 8);
    context.fill();
    context.fillStyle = '#7ec850';
    context.fillRect(x - 14, y + 8, 28, 10);
    context.fillStyle = '#f2c9a0';
    circle(x, y, 13);
    context.fillStyle = '#f2c230';
    context.beginPath();
    context.ellipse(x, y - 8, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8b800';
    context.beginPath();
    context.arc(x, y - 10, 10, Math.PI, 0);
    context.fill();
    context.fillStyle = '#2c2c2c';
    circle(x - 5, y - 1, 1.6);
    circle(x + 5, y - 1, 1.6);
    context.strokeStyle = '#2c2c2c';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x, y + 3, 4, 0.2, Math.PI - 0.2);
    context.stroke();
    // Arms + the tool in hand.
    context.strokeStyle = '#f2c9a0';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 12, y + 16);
    context.lineTo(x + 30, y + 26);
    context.stroke();
    if (tool === TOOL_WATER) drawWateringCan(x + 44, y + 22, 0.8);
    else if (tool === TOOL_HARVEST) {
      context.strokeStyle = '#8a6b48';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x + 44, y + 22, 11, 0, Math.PI, false);
      context.stroke();
      context.beginPath();
      context.moveTo(x + 33, y + 22);
      context.lineTo(x + 55, y + 22);
      context.stroke();
      context.fillStyle = '#d9382b';
      circle(x + 40, y + 16, 4);
      circle(x + 48, y + 18, 4);
    } else if (tool === TOOL_HOE) {
      context.strokeStyle = '#8a6b48';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 34, y + 34);
      context.lineTo(x + 52, y + 8);
      context.stroke();
      context.fillStyle = '#9aa4b0';
      context.beginPath();
      context.moveTo(x + 52, y + 8);
      context.lineTo(x + 60, y + 2);
      context.lineTo(x + 58, y + 12);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = '#f4efe4';
      context.save();
      context.translate(x + 44, y + 20);
      context.rotate(0.3);
      context.fillRect(-9, -12, 18, 24);
      context.fillStyle = CROP_COLORS[seed];
      circle(-4, -4, 3);
      circle(4, 0, 3);
      circle(0, 5, 3);
      context.restore();
    }
  }

  function drawTopBar(state, view2) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 56, FIELD.width, 2);
    text('KEBUN SENJA', 16, 38, 26, PALETTE.gold, 'left');
    text('kebun musiman 20 hari', 190, 38, 15, PALETTE.muted, 'left');
    const season = SEASONS[seasonOf(state.day)];
    text(`Hari ${state.day}/${DAYS_TOTAL}`, 470, 38, 22, PALETTE.text, 'left');
    context.fillStyle = season.color;
    circle(640, 30, 9);
    text(`Musim ${season.name}`, 656, 38, 22, season.color, 'left');
    // Coins.
    context.fillStyle = PALETTE.gold;
    circle(880, 30, 11);
    context.fillStyle = '#8a6a10';
    text('$', 880, 38, 18, '#8a6a10', 'center');
    text(`${state.coins}`, 898, 38, 24, PALETTE.text, 'left');
    // Level + XP bar.
    text(`Lv ${state.level}`, 990, 38, 22, PALETTE.text, 'left');
    const xpNow = state.xp;
    const xpNext = state.level >= 6 ? null : LEVEL_XP[state.level];
    const xpPrev = state.level <= 1 ? 0 : LEVEL_XP[state.level - 1];
    const frac = xpNext === null ? 1 : Math.min(1, Math.max(0, (xpNow - xpPrev) / (xpNext - xpPrev)));
    context.fillStyle = '#39445c';
    roundRect(1050, 20, 120, 16, 8);
    context.fill();
    context.fillStyle = '#7ec850';
    roundRect(1050, 20, Math.max(8, 120 * frac), 16, 8);
    context.fill();
    text(xpNext === null ? 'MAX' : `${xpNow}/${xpNext} XP`, 1110, 50, 12, PALETTE.muted, 'center');
    // Mute button.
    const mute = muteButtonRect();
    context.fillStyle = '#39445c';
    roundRect(mute.x, mute.y, mute.w, mute.h, 6);
    context.fill();
    text(view2.muted ? 'hening' : 'suara', mute.x + mute.w / 2, mute.y + 24, 14, PALETTE.text, 'center');
  }

  function drawCalendar(state) {
    const x0 = GRID.x;
    const cellW = 40;
    const y = 62;
    text('Kalender musim', 16, 82, 16, PALETTE.muted, 'left');
    for (let day = 1; day <= DAYS_TOTAL; day += 1) {
      const season = SEASONS[seasonOf(day)];
      const x = x0 + (day - 1) * cellW;
      context.fillStyle = season.color;
      context.globalAlpha = day < state.day ? 0.35 : day === state.day ? 1 : 0.55;
      roundRect(x + 1, y, cellW - 2, 24, 4);
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = '#1d2433';
      text(`${day}`, x + cellW / 2, y + 17, 12, '#1d2433', 'center');
      if (day === state.day) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 2;
        roundRect(x + 1, y, cellW - 2, 24, 4);
        context.stroke();
      }
    }
  }

  function drawShop(state, view2) {
    context.fillStyle = PALETTE.panel;
    roundRect(SHOP.x, SHOP.y, SHOP.w, 696, 10);
    context.fill();
    text('BIBIT BENIH', SHOP.x + 12, SHOP.y + 24, 18, PALETTE.gold, 'left');
    text('klik untuk beli', SHOP.x + 12, SHOP.y + 44, 12, PALETTE.muted, 'left');
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const rect = shopRowRect(index);
      const locked = state.level < crop.unlock;
      const selected = view2.tool === TOOL_SEED && view2.seed === index;
      context.fillStyle = selected ? '#33415c' : '#2b3547';
      roundRect(rect.x + 6, rect.y, rect.w - 12, rect.h, 8);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 2;
        roundRect(rect.x + 6, rect.y, rect.w - 12, rect.h, 8);
        context.stroke();
      }
      drawCrop(index, 1, false, rect.x + 34, rect.y + 62, 0, 0.55);
      context.globalAlpha = locked ? 0.45 : 1;
      text(crop.name, rect.x + 62, rect.y + 26, 17, PALETTE.text, 'left');
      const season = SEASONS[crop.season];
      text(`musim ${season.name}`, rect.x + 62, rect.y + 46, 12, season.color, 'left');
      text(`${crop.growDays} hari · jual ${sellPrice(index, seasonOf(state.day))}`, rect.x + 62, rect.y + 64, 12, PALETTE.muted, 'left');
      text(`${crop.cost} koin`, rect.x + 62, rect.y + 86, 15, PALETTE.gold, 'left');
      text(`x${state.seeds[index]}`, rect.x + rect.w - 22, rect.y + 86, 16, PALETTE.text, 'right');
      context.globalAlpha = 1;
      if (locked) {
        context.fillStyle = 'rgba(29, 36, 51, 0.72)';
        roundRect(rect.x + 6, rect.y, rect.w - 12, rect.h, 8);
        context.fill();
        text(`Terkunci · Lv ${crop.unlock}`, rect.x + rect.w / 2, rect.y + 56, 16, PALETTE.text, 'center');
      }
      text(`[${index + 1}]`, rect.x + rect.w - 22, rect.y + 26, 12, PALETTE.muted, 'right');
    }
  }

  function drawGarden(state, view2, t) {
    context.fillStyle = '#4a7a3a';
    roundRect(GRID.x - 8, GRID.y - 8, 808, 624, 12);
    context.fill();
    // A winding path stone strip along the bottom of the garden.
    context.fillStyle = '#9a8a6a';
    for (let index = 0; index < 12; index += 1) {
      circle(GRID.x + 30 + index * 64, GRID.y + 604, 7);
    }
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const plot = state.plots[row * GRID.cols + col];
        const rect = plotRect(col, row);
        const hovered = view2.hover !== null && view2.hover.col === col && view2.hover.row === row;
        context.fillStyle = plot.water > 0.05 ? PALETTE.soilMoist : PALETTE.soilDry;
        roundRect(rect.x, rect.y, rect.w, rect.h, 10);
        context.fill();
        context.strokeStyle = hovered ? PALETTE.plotHover : PALETTE.soilEdge;
        context.lineWidth = hovered ? 3 : 2;
        roundRect(rect.x, rect.y, rect.w, rect.h, 10);
        context.stroke();
        // Furrow lines.
        context.strokeStyle = 'rgba(0, 0, 0, 0.18)';
        context.lineWidth = 2;
        for (let line = 1; line <= 3; line += 1) {
          context.beginPath();
          context.moveTo(rect.x + 12, rect.y + line * 34);
          context.lineTo(rect.x + rect.w - 12, rect.y + line * 34);
          context.stroke();
        }
        const cx = rect.x + rect.w / 2;
        const soilY = rect.y + rect.h - 34;
        if (plot.weed) drawWeed(cx + 34, soilY + 6);
        if (plot.crop !== -1) {
          drawCrop(plot.crop, plot.growth, plot.wilt, cx - (plot.weed ? 12 : 0), soilY, t);
          if (plot.wilt) {
            text('LAYU!', cx, rect.y + 24, 15, '#ffb0a0', 'center');
          } else if (plot.growth >= 1) {
            text('PANEN', cx, rect.y + 24, 15, PALETTE.gold, 'center');
          } else {
            // Growth bar.
            context.fillStyle = 'rgba(0, 0, 0, 0.35)';
            roundRect(cx - 34, rect.y + 14, 68, 8, 4);
            context.fill();
            context.fillStyle = '#7ec850';
            roundRect(cx - 34, rect.y + 14, 68 * plot.growth, 8, 4);
            context.fill();
          }
        } else if (plot.weed) {
          text('gulma!', cx, rect.y + 24, 14, '#c9e0a0', 'center');
        }
        if (plot.water > 0.05 && plot.crop !== -1) {
          context.fillStyle = '#7fb3e0';
          circle(rect.x + rect.w - 16, rect.y + 16, 5);
          context.fillStyle = '#9ecdf0';
          circle(rect.x + rect.w - 16, rect.y + 14, 2);
        }
      }
    }
  }

  function drawRightPanel(state, view2) {
    context.fillStyle = PALETTE.panel;
    roundRect(RIGHT.x, RIGHT.y, RIGHT.w, 696, 10);
    context.fill();
    text('KERANJANG PANEN', RIGHT.x + 12, RIGHT.y + 24, 18, PALETTE.gold, 'left');
    let y = RIGHT.y + 44;
    for (let index = 0; index < CROPS.length; index += 1) {
      if (state.produce[index] === 0) continue;
      drawCrop(index, 1, false, RIGHT.x + 26, y + 18, 0, 0.45);
      text(CROPS[index].name, RIGHT.x + 48, y + 16, 14, PALETTE.text, 'left');
      text(`x${state.produce[index]}`, RIGHT.x + RIGHT.w - 16, y + 16, 15, PALETTE.text, 'right');
      y += 30;
    }
    if (y === RIGHT.y + 44) {
      text('Belum ada panen.', RIGHT.x + 12, y + 14, 14, PALETTE.muted, 'left');
      y += 30;
    }
    const sell = sellButtonRect();
    const total = state.produce.reduce((sum, count, index) => sum + count * sellPrice(index, seasonOf(state.day)), 0);
    context.fillStyle = total > 0 ? '#3a7a3a' : '#39445c';
    roundRect(sell.x, sell.y, sell.w, sell.h, 8);
    context.fill();
    text(`JUAL SEMUA [M] · +${total}`, sell.x + sell.w / 2, sell.y + 26, 16, total > 0 ? '#ffffff' : PALETTE.muted, 'center');
    // Day progress.
    text(`Sisa hari ini`, RIGHT.x + 12, RIGHT.y + 294, 14, PALETTE.muted, 'left');
    const frac = Math.min(1, state.dayTime / DAY_SECONDS);
    context.fillStyle = '#39445c';
    roundRect(RIGHT.x + 12, RIGHT.y + 304, RIGHT.w - 24, 14, 7);
    context.fill();
    context.fillStyle = SEASONS[seasonOf(state.day)].color;
    roundRect(RIGHT.x + 12, RIGHT.y + 304, Math.max(6, (RIGHT.w - 24) * (1 - frac)), 14, 7);
    context.fill();
    text('Spasi: akhiri hari.', RIGHT.x + 12, RIGHT.y + 332, 12, PALETTE.muted, 'left');
    // Tools.
    text('ALAT', RIGHT.x + 12, RIGHT.y + 356, 16, PALETTE.gold, 'left');
    for (let index = 0; index < TOOL_BUTTONS.length; index += 1) {
      const button = TOOL_BUTTONS[index];
      const rect = toolButtonRect(index);
      const selected = view2.tool === button.tool;
      context.fillStyle = selected ? '#3a5f8a' : '#2b3547';
      roundRect(rect.x, rect.y, rect.w, rect.h, 8);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 2;
        roundRect(rect.x, rect.y, rect.w, rect.h, 8);
        context.stroke();
      }
      text(button.label, rect.x + 12, rect.y + 25, 15, selected ? '#ffffff' : PALETTE.text, 'left');
    }
    // Watering can meter + well.
    const canFrac = state.can / 12;
    text(`Ember siram: ${state.can}/12`, RIGHT.x + 12, RIGHT.y + 560, 14, PALETTE.text, 'left');
    context.fillStyle = '#39445c';
    roundRect(RIGHT.x + 12, RIGHT.y + 570, RIGHT.w - 24, 12, 6);
    context.fill();
    context.fillStyle = '#7fb3e0';
    roundRect(RIGHT.x + 12, RIGHT.y + 570, Math.max(4, (RIGHT.w - 24) * canFrac), 12, 6);
    context.fill();
    const well = wellButtonRect();
    context.fillStyle = '#2c5f7a';
    roundRect(well.x, well.y, well.w, well.h, 8);
    context.fill();
    text('ISI ULANG DI SUMUR [F]', well.x + well.w / 2, well.y + 26, 15, '#ffffff', 'center');
    // Log.
    text('CATATAN KEBUN', RIGHT.x + 12, RIGHT.y + 652, 14, PALETTE.gold, 'left');
    for (let index = 0; index < view2.log.length; index += 1) {
      text(view2.log[index], RIGHT.x + 12, RIGHT.y + 674 + index * 18, 12, PALETTE.muted, 'left');
    }
  }

  function drawBottom(state, view2) {
    context.fillStyle = PALETTE.panel;
    roundRect(BOTTOM.x, BOTTOM.y, BOTTOM.w, BOTTOM.h, 10);
    context.fill();
    drawGardener(BOTTOM.x + 40, BOTTOM.y + 14, view2.tool, view2.seed);
    const hints = {
      [TOOL_SEED]: `Menanam ${CROPS[view2.seed].name} — klik bedeng kosong.`,
      [TOOL_WATER]: 'Menyiram — klik bedeng. Tanaman tumbuh di tanah basah.',
      [TOOL_HARVEST]: 'Memanen — klik tanaman matang (cincin emas).',
      [TOOL_HOE]: 'Mencangkul — klik gulma atau tanaman layu.',
    };
    text(hints[view2.tool], BOTTOM.x + 132, BOTTOM.y + 30, 16, PALETTE.text, 'left');
    text('Klik kanan = siram cepat · R = mulai ulang · P = jeda', BOTTOM.x + 132, BOTTOM.y + 54, 13, PALETTE.muted, 'left');
    if (view2.message !== '') {
      text(view2.message, BOTTOM.x + BOTTOM.w - 16, BOTTOM.y + 30, 15, PALETTE.gold, 'right');
    }
  }

  function drawCursor(view2) {
    if (!view2.mouse.inside) return;
    const { x, y } = view2.mouse;
    if (view2.tool === TOOL_WATER) drawWateringCan(x + 10, y - 6, 0.9);
    else if (view2.tool === TOOL_HARVEST) {
      context.strokeStyle = '#f2c230';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, 14, 0, Math.PI * 2);
      context.stroke();
    } else if (view2.tool === TOOL_HOE) {
      context.strokeStyle = '#e8e8e8';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - 8, y + 8);
      context.lineTo(x + 8, y - 8);
      context.stroke();
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 26, 38, 0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = accent ?? PALETTE.gold;
    context.lineWidth = 3;
    roundRect(x, y, width, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 42, accent ?? PALETTE.gold, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 112 + index * 32, 19, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.muted, 'center');
  }

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, view2, best) {
    const t = view2.time;
    context.setTransform(1, 0, 0, 1, 0, 0);
    // Sky: the season's colour, deepening toward dusk as the day runs out.
    const season = SEASONS[seasonOf(state.day)];
    const dusk = Math.min(1, state.dayTime / DAY_SECONDS);
    context.fillStyle = season.sky;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = `rgba(40, 30, 70, ${dusk * 0.28})`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTopBar(state, view2);
    drawCalendar(state);
    drawShop(state, view2);
    drawGarden(state, view2, t);
    drawRightPanel(state, view2);
    drawBottom(state, view2);
    drawCursor(view2);
    if (screen === SCREEN_TITLE) {
      drawPanel('KEBUN SENJA', [
        'Tanam, siram, dan panen selama 20 hari, empat musim.',
        'Tanaman musimnya tumbuh lebih cepat dan laku lebih mahal.',
        'Jaga tanah tetap basah — tanaman layu kalau kering seharian.',
        `Skor terbaik: ${best}`,
      ], 'Tekan Spasi atau klik untuk mulai berkebun', PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', ['Kebunmu menunggu dengan sabar.'], 'Tekan P untuk lanjut', PALETTE.text);
    } else if (screen === SCREEN_SUMMARY) {
      const lines = [
        `Hari ${state.day - 1} selesai: panen ${view2.summary.harvested} buah, jual ${view2.summary.sold} koin.`,
        view2.summary.weeds > 0 ? `${view2.summary.weeds} gulma baru tumbuh semalam.` : 'Tidak ada gulma baru semalam.',
        view2.summary.wilted > 0 ? `${view2.summary.wilted} tanaman layu — siram untuk menyelamatkannya.` : 'Tidak ada tanaman yang layu.',
        `Musim ${SEASONS[seasonOf(state.day)].name} · Hari ${state.day} dari ${DAYS_TOTAL}`,
      ];
      drawPanel(`Hari ${state.day - 1} Selesai`, lines, 'Tekan Spasi untuk lanjut ke hari berikutnya', PALETTE.good);
    } else if (screen === SCREEN_OVER) {
      const finalScore = view2.finalScore;
      const stars = finalScore >= 900 ? '★★★' : finalScore >= 550 ? '★★☆' : finalScore >= 300 ? '★☆☆' : '☆☆☆';
      const reason = state.overReason === 'season'
        ? 'Musim berakhir — kebunmu sudah melewati 20 hari.'
        : 'Kebun bangkrut — tidak ada koin, benih, atau tanaman tersisa.';
      drawPanel('Panen Raya Selesai!', [
        reason,
        `Skor akhir: ${finalScore}  ·  ${stars}`,
        `Koin ${state.coins} · Panen ${state.harvested} buah · Terjual ${state.soldCoins} koin · Level ${state.level}`,
        `Skor terbaik: ${best}`,
      ], 'Tekan R atau Spasi untuk berkebun lagi', PALETTE.gold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    toLogical(clientX, clientY) {
      const ratio = window.devicePixelRatio || 1;
      return {
        x: (clientX * ratio - view.x) / view.scale,
        y: (clientY * ratio - view.y) / view.scale,
      };
    },
    plotAtPoint(x, y) {
      for (let row = 0; row < GRID.rows; row += 1) {
        for (let col = 0; col < GRID.cols; col += 1) {
          if (inside(plotRect(col, row), x, y)) return { col, row };
        }
      }
      return null;
    },
    shopRowAtPoint(x, y) {
      for (let index = 0; index < CROPS.length; index += 1) {
        if (inside(shopRowRect(index), x, y)) return index;
      }
      return -1;
    },
    toolButtonAtPoint(x, y) {
      for (let index = 0; index < TOOL_BUTTONS.length; index += 1) {
        if (inside(toolButtonRect(index), x, y)) return TOOL_BUTTONS[index].tool;
      }
      return null;
    },
    sellButtonAtPoint(x, y) {
      return inside(sellButtonRect(), x, y);
    },
    wellButtonAtPoint(x, y) {
      return inside(wellButtonRect(), x, y);
    },
    muteButtonAtPoint(x, y) {
      return inside(muteButtonRect(), x, y);
    },
  };
}
