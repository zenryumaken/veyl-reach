// Veyl Reach — surveyInput: keyboard and mouse, one place.
// Thrust: WASD or arrows (and hold the mouse to thrust toward the cursor).
// Scan: hold E, or hold the on-screen SCAN button. Enter starts, P pauses,
// M mutes, R restarts after a mission ends.

export function createSurveyInput(canvas) {
  const keys = new Set();
  const state = {
    thrustX: 0,
    thrustY: 0,
    mouseThrust: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    scanHeld: false,
    scanButtonHeld: false,
    pressed: new Set(),
  };

  function recomputeThrust() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    state.thrustX = x;
    state.thrustY = y;
    state.scanHeld = keys.has('KeyE') || state.scanButtonHeld;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      state.pressed.add(event.code);
      keys.add(event.code);
    }
    recomputeThrust();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    recomputeThrust();
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = event.clientX - rect.left;
    state.mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    state.mouseDown = true;
    onMouseMove(event);
  }

  function onMouseUp() {
    state.mouseDown = false;
    state.mouseThrust = false;
  }

  function onBlur() {
    keys.clear();
    state.mouseDown = false;
    state.mouseThrust = false;
    recomputeThrust();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);

  return {
    state,
    // True once for the frame in which the key went down; main.js drains it.
    wasPressed(code) {
      if (state.pressed.has(code)) {
        state.pressed.delete(code);
        return true;
      }
      return false;
    },
    drainPressed() {
      state.pressed.clear();
    },
    setScanButtonHeld(held) {
      state.scanButtonHeld = held;
      recomputeThrust();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
