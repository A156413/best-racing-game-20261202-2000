// Keyboard and mouse input. Keys are read every frame into a steering/throttle
// state; discrete presses (confirm, pause, restart, mute, boost) are queued as
// actions and taken once by the main loop.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  const down = (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyR') actions |= ACTION_RESTART;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  };
  const up = (event) => {
    keys.delete(event.code);
  };
  const blur = () => {
    keys.clear();
  };
  const mouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', mouse);

  return {
    /** Current driving state: steer -1..1, throttle 0..1, brake 0..1, boost pressed. */
    drive() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      const upKey = keys.has('ArrowUp') || keys.has('KeyW');
      const downKey = keys.has('ArrowDown') || keys.has('KeyS');
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        throttle: upKey ? 1 : 0,
        brake: downKey ? 1 : 0,
        boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
