// Starlight Expedition — input: keyboard thrust and actions, mouse nav
// targets, and touch drag-to-thrust, all read fresh every frame.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

/** Fresh input state, read by the loop and cleared of edge triggers each frame. */
export function createInput(canvas) {
  const input = {
    thrustX: 0,
    thrustY: 0,
    pointerThrust: false,
    pointerX: 0,
    pointerY: 0,
    scanPressed: false,
    pressed: new Set(),   // actions pressed this frame
    keys: new Set(),
    // world-space pointer, filled in by main.js from the camera each frame
    worldX: 0,
    worldY: 0,
  };

  const KEY_ACTIONS = {
    Enter: ACTION_CONFIRM,
    ' ': ACTION_CONFIRM,
    p: ACTION_PAUSE,
    P: ACTION_PAUSE,
    Escape: ACTION_PAUSE,
    e: ACTION_SCAN,
    E: ACTION_SCAN,
    m: ACTION_MUTE,
    M: ACTION_MUTE,
    r: ACTION_RESTART,
    R: ACTION_RESTART,
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.key);
    const action = KEY_ACTIONS[event.key];
    if (action) input.pressed.add(action);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
    }
    updateThrust();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key);
    updateThrust();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pointerThrust = false;
    updateThrust();
  });

  function updateThrust() {
    const k = input.keys;
    let x = 0;
    let y = 0;
    if (k.has('a') || k.has('A') || k.has('ArrowLeft')) x -= 1;
    if (k.has('d') || k.has('D') || k.has('ArrowRight')) x += 1;
    if (k.has('w') || k.has('W') || k.has('ArrowUp')) y -= 1;
    if (k.has('s') || k.has('S') || k.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    input.thrustX = x;
    input.thrustY = y;
  }

  // Mouse: a click sets (or clears) the autopilot nav target; holding the
  // button steers the ship toward the pointer directly.
  canvas.addEventListener('mousedown', (event) => {
    input.pointerThrust = true;
    trackPointer(event);
  });
  window.addEventListener('mouseup', () => {
    input.pointerThrust = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    if (input.pointerThrust) trackPointer(event);
  });
  canvas.addEventListener('click', (event) => {
    trackPointer(event);
    input.clicked = true;
  });

  // Touch: drag to thrust toward the finger.
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    input.pointerThrust = true;
    trackTouch(event);
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    trackTouch(event);
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    input.pointerThrust = false;
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    input.pointerX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.pointerY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  function trackTouch(event) {
    const touch = event.touches[0];
    if (!touch) return;
    const rect = canvas.getBoundingClientRect();
    input.pointerX = (touch.clientX - rect.left) * (canvas.width / rect.width);
    input.pointerY = (touch.clientY - rect.top) * (canvas.height / rect.height);
  }

  return input;
}

/** Edge triggers are consumed once per frame by the loop. */
export function endFrameInput(input) {
  input.pressed.clear();
  input.scanPressed = false;
  input.clicked = false;
}
