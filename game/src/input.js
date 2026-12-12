// Keyboard and mouse, translated into plain intents the world understands.
// Held keys steer the keeper; taps trigger tools; a click on the maze asks
// for a walk to that cell, and clicks on the side panel press its buttons.

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
};

export function createInput(canvas, handlers) {
  const held = [];
  const state = {
    heldDir: null,
    sprint: false,
    pointer: null,
  };

  const refreshDir = () => {
    state.heldDir = held.length > 0 ? KEY_DIRS[held[held.length - 1]] : null;
  };

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    if (KEY_DIRS[event.code]) {
      held.push(event.code);
      refreshDir();
      handlers.onSteer?.(KEY_DIRS[event.code]);
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      state.sprint = true;
    } else if (event.code === 'Space') {
      handlers.onChalk?.();
    } else if (event.code === 'KeyE' || event.code === 'KeyQ') {
      handlers.onPing?.();
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      handlers.onConfirm?.();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      handlers.onPause?.();
    } else if (event.code === 'KeyR') {
      handlers.onRestart?.();
    } else if (event.code === 'KeyM') {
      handlers.onMute?.();
    }
  });

  window.addEventListener('keyup', (event) => {
    const at = held.indexOf(event.code);
    if (at >= 0) held.splice(at, 1);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') state.sprint = false;
    refreshDir();
  });

  window.addEventListener('blur', () => {
    held.length = 0;
    state.sprint = false;
    refreshDir();
  });

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('pointermove', (event) => { state.pointer = toCanvas(event); });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toCanvas(event);
    state.pointer = point;
    handlers.onClick?.(point);
  });

  return state;
}
