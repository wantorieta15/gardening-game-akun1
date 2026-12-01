// Keyboard and pointer input. One-shot presses (confirm, pause, tool keys, sell) are queued
// as bit flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Pointer clicks are queued with their logical field position; the main
// loop asks the renderer which garden bed, shop row or button a click landed on. Keyboard and
// mouse do the same things in the same frame: a tool key and a click act together.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SELL = 4;
export const ACTION_REFILL = 8;
export const ACTION_RESTART = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TOOL_KEYS = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5,
  Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5,
};

export function createInput(target, toLogical) {
  let actions = 0;
  let toolKey = -1;
  let seedKey = -1;
  const clicks = [];
  const mouse = { x: -1, y: -1, inside: false };

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_REFILL;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) toolKey = 'water';
    } else if (event.code === 'KeyE') {
      if (!event.repeat) toolKey = 'harvest';
    } else if (event.code === 'KeyX') {
      if (!event.repeat) toolKey = 'hoe';
    } else if (TOOL_KEYS[event.code] !== undefined) {
      if (!event.repeat) seedKey = TOOL_KEYS[event.code];
    } else return;
    event.preventDefault();
  });

  function track(event) {
    const point = toLogical(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  }

  target.addEventListener('pointermove', track);
  target.addEventListener('pointerdown', (event) => {
    track(event);
    clicks.push({ x: mouse.x, y: mouse.y, button: event.button });
    event.preventDefault();
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());
  target.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call ('water' | 'harvest' | 'hoe'), or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = -1;
      return taken === -1 ? null : taken;
    },
    /** The seed number key pressed since the last call (0..5), or -1. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = -1;
      return taken;
    },
    /** The pointer clicks since the last call, in logical field coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
