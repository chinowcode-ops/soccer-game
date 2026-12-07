// Keyboard and mouse input. Held keys steer; one-shot presses (shoot, pass,
// start, pause, rematch) are queued as flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_REMATCH = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const REMATCH = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let shoot = false;
  let pass = false;
  let passPoint = null;

  function press(code) {
    if (SHOOT.has(code)) shoot = true;
    else if (PASS.has(code)) pass = true;
    else if (CONFIRM.has(code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (REMATCH.has(code)) actions |= ACTION_REMATCH;
    else if (MUTE.has(code)) actions |= 8;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (press(event.code) && !event.repeat) event.preventDefault();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());

  // Click on the pitch: pass toward that spot (or just start the game).
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    passPoint = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
    pass = true;
    actions |= ACTION_CONFIRM;
  });

  const has = (set) => [...set].some((code) => keys.has(code));

  return {
    /** Steering vector for this frame, -1..1 on each axis. */
    vector() {
      const mx = (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0);
      const my = (has(DOWN) ? 1 : 0) - (has(UP) ? 1 : 0);
      return { mx, my, sprint: has(SPRINT) };
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Shoot / pass presses since the last call, with the clicked point. */
    takeShots() {
      const taken = { kick: shoot, pass, passPoint };
      shoot = false;
      pass = false;
      passPoint = null;
      return taken;
    },
  };
}
