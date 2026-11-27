// Keyboard and mouse input for Turkey Run. Jump is an edge (a press, not a
// hold), duck is a hold; mouse clicks are reported with canvas coordinates
// so the title and end screens can offer clickable buttons.
export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since the last consume
  let click = null; // {x, y} in canvas pixels, consumed on read

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.key.toLowerCase());
    keys.add(event.key.toLowerCase());
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function onMouseDown(event) {
    click = toCanvas(event);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    keys.clear();
  });

  function held(...names) {
    return names.some((n) => keys.has(n));
  }

  return {
    // True once per physical press of a jump key (Space, W, ArrowUp).
    jumpPressed() {
      const hit = [' ', 'w', 'arrowup'].some((k) => pressed.has(k));
      if (hit) pressed.clear();
      return hit;
    },
    // True while a duck key (S, ArrowDown) is held.
    duckHeld() {
      return held('s', 'arrowdown');
    },
    // True once per press of R or Enter (restart / confirm).
    confirmPressed() {
      const hit = ['r', 'enter'].some((k) => pressed.has(k));
      if (hit) pressed.clear();
      return hit;
    },
    // True once per press of any key at all.
    anyPressed() {
      const hit = pressed.size > 0;
      if (hit) pressed.clear();
      return hit;
    },
    // The latest mouse click in canvas pixels, or null; consumed on read.
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    // Forget stale presses (e.g. after a screen change).
    clear() {
      pressed.clear();
      click = null;
    },
  };
}
