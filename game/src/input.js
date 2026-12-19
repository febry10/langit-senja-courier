// Keyboard and mouse input. Arrows/WASD fly the plane, W/S (and the mouse
// button) work the throttle, P pauses, R restarts, Enter confirms, M mutes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, active: false, boost: false };

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === 'Enter' || key === ' ') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'P' || key === 'Escape') actions |= ACTION_PAUSE;
    if (key === 'r' || key === 'R') actions |= ACTION_RESTART;
    if (key === 'm' || key === 'M') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width - 0.5;
    mouse.y = (event.clientY - rect.top) / rect.height - 0.5;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse.boost = true;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('pointerup', () => {
    mouse.boost = false;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.active = false;
  });

  function down(...names) {
    return names.some((name) => keys.has(name));
  }

  return {
    /** Stick for this frame: roll/pitch in [-1, 1], throttle delta per second. */
    stick() {
      let roll = 0;
      let pitch = 0;
      if (down('ArrowLeft', 'a')) roll -= 1;
      if (down('ArrowRight', 'd')) roll += 1;
      if (down('ArrowUp')) pitch += 1;
      if (down('ArrowDown')) pitch -= 1;
      // The mouse steers gently: hold the pointer off-centre to bank and climb.
      if (mouse.active && !mouse.boost) {
        roll += Math.max(-1, Math.min(1, mouse.x * 2.4));
        pitch += Math.max(-1, Math.min(1, -mouse.y * 2.2));
      }
      let throttle = 0;
      if (down('w')) throttle += 0.55;
      if (down('s')) throttle -= 0.55;
      if (down('Shift')) throttle += 0.55;
      if (down('Control')) throttle -= 0.55;
      if (mouse.boost) throttle += 0.7;
      return {
        roll: Math.max(-1, Math.min(1, roll)),
        pitch: Math.max(-1, Math.min(1, pitch)),
        throttle,
      };
    },
    /** One-shot actions since the last call; each is reported once. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
