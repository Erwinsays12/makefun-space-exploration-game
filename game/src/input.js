// Astral Tide — keyboard and mouse. WASD or arrows steer, Shift boosts, E scans,
// F surveys or docks, P pauses, M mutes, R restarts, Enter starts. A mouse click
// sets a navigation waypoint the ship can autopilot toward.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false, boost: false,
    // A waypoint in world coordinates, or null. Set by click, cleared on arrival.
    waypoint: null,
    // Edge-triggered actions, consumed by the game loop once each.
    pressedScan: false,
    pressedInteract: false,
    pressedPause: false,
    pressedMute: false,
    pressedStart: false,
    pressedRestart: false,
    // The mouse in screen coordinates, for hover hints.
    mouseX: 0, mouseY: 0,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'boost', ShiftRight: 'boost',
  };

  function refresh() {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault(); // keep the page from scrolling under the game
    }
    if (event.repeat) return;
    keys.add(event.code);
    refresh();
    if (event.code === 'KeyE' || event.code === 'Space') input.pressedScan = true;
    if (event.code === 'KeyF') input.pressedInteract = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pressedPause = true;
    if (event.code === 'KeyM') input.pressedMute = true;
    if (event.code === 'Enter') input.pressedStart = true;
    if (event.code === 'KeyR') input.pressedRestart = true;
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refresh();
  });

  window.addEventListener('blur', () => {
    keys.clear();
    refresh();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });

  // Click: set a waypoint (the game converts screen to world coordinates).
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.waypoint = { screenX: input.mouseX, screenY: input.mouseY };
  });

  // Consume the edge-triggered flags after the loop has read them.
  input.consumeEdges = () => {
    input.pressedScan = false;
    input.pressedInteract = false;
    input.pressedPause = false;
    input.pressedMute = false;
    input.pressedStart = false;
    input.pressedRestart = false;
  };

  return input;
}
