// Visual-only particles: water drops, harvest sparkles, planting leaves and floating coin
// text. The pool is allocated once and every chance comes from the same seeded RNG as the
// world, so a scripted run looks identical every time. Particles never change the rules.

export const KIND_DROP = 0;
export const KIND_SPARKLE = 1;
export const KIND_LEAF = 2;
export const KIND_TEXT = 3;

const POOL_SIZE = 160;

export function createParticles(random) {
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_DROP, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#7fb3e0', text: '' });
  }

  function free() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawn(kind, x, y, vx, vy, life, size, color, text) {
    const item = free();
    if (item === null) return;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.vx = vx;
    item.vy = vy;
    item.life = life;
    item.max = life;
    item.size = size;
    item.color = color;
    item.text = text;
  }

  function burstWater(x, y) {
    for (let index = 0; index < 14; index += 1) {
      spawn(KIND_DROP, x + (random() - 0.5) * 60, y - 10, (random() - 0.5) * 40, 60 + random() * 90, 0.5 + random() * 0.3, 2 + random() * 3, '#7fb3e0', '');
    }
  }

  function burstSparkle(x, y, color) {
    for (let index = 0; index < 12; index += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 30 + random() * 70;
      spawn(KIND_SPARKLE, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 30, 0.6 + random() * 0.4, 2 + random() * 3, color, '');
    }
  }

  function burstLeaf(x, y) {
    for (let index = 0; index < 8; index += 1) {
      spawn(KIND_LEAF, x + (random() - 0.5) * 40, y, (random() - 0.5) * 50, -20 - random() * 40, 0.7 + random() * 0.4, 3 + random() * 3, '#5a9e4a', '');
    }
  }

  function floatText(x, y, text, color) {
    spawn(KIND_TEXT, x, y, 0, -34, 1.1, 20, color, text);
  }

  function step(dt) {
    for (const item of items) {
      if (!item.active) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.active = false;
        continue;
      }
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      if (item.kind === KIND_DROP) item.vy += 260 * dt;
      else if (item.kind === KIND_LEAF) item.vy += 60 * dt;
      else if (item.kind === KIND_SPARKLE) item.vy += 40 * dt;
    }
  }

  return { items, burstWater, burstSparkle, burstLeaf, floatText, step };
}
