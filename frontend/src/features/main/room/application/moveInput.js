/**
 * Shared movement intent, written by DOM input (keyboard, joystick) and read
 * by the player controller every frame. Camera-relative: +y = forward.
 */
export const moveInput = {
  keys: { x: 0, y: 0 },
  stick: { x: 0, y: 0 },
  /** Combined, clamped to unit length. */
  read() {
    const x = this.keys.x + this.stick.x;
    const y = this.keys.y + this.stick.y;
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len, active: true } : { x, y, active: len > 0.08 };
  },
};

const KEY_DIRS = {
  w: [0, 1], arrowup: [0, 1],
  s: [0, -1], arrowdown: [0, -1],
  a: [-1, 0], arrowleft: [-1, 0],
  d: [1, 0], arrowright: [1, 0],
};

/** Returns a disposer. `isBlocked()` lets panels (piano, forms) take the keyboard. */
export const bindMovementKeys = (isBlocked) => {
  const held = new Set();
  const sync = () => {
    let x = 0;
    let y = 0;
    held.forEach((k) => { x += KEY_DIRS[k][0]; y += KEY_DIRS[k][1]; });
    moveInput.keys.x = Math.max(-1, Math.min(1, x));
    moveInput.keys.y = Math.max(-1, Math.min(1, y));
  };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (!KEY_DIRS[k] || e.metaKey || e.ctrlKey || e.altKey || isBlocked(e)) return;
    e.preventDefault();
    held.add(k);
    sync();
  };
  const up = (e) => {
    const k = e.key.toLowerCase();
    if (held.delete(k)) sync();
  };
  const clear = () => { held.clear(); sync(); };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    clear();
  };
};
