// input.js — keyboard and mouse wishes, translated into flight controls.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys, mouseSteer: null, pressedOnce: new Set(),
    readControls() {
      const has = (...codes) => codes.some((c) => keys.has(c));
      let pitch = 0, roll = 0, throttleDelta = 0;
      if (has('ArrowUp')) pitch += 1;          // stick back: climb
      if (has('ArrowDown')) pitch -= 1;
      if (has('ArrowLeft', 'KeyA')) roll -= 1;
      if (has('ArrowRight', 'KeyD')) roll += 1;
      if (has('KeyW', 'ShiftLeft', 'ShiftRight')) throttleDelta += 0.55;
      if (has('KeyS', 'ControlLeft', 'ControlRight')) throttleDelta -= 0.55;
      if (input.mouseSteer) {                  // held mouse: steer toward the pointer
        roll += input.mouseSteer.x;
        pitch += -input.mouseSteer.y;
      }
      const clamp = (v) => Math.max(-1, Math.min(1, v));
      return { pitch: clamp(pitch), roll: clamp(roll), throttleDelta };
    },
    takePress(code) {
      const had = input.pressedOnce.has(code);
      input.pressedOnce.delete(code);
      return had;
    },
  };

  addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressedOnce.add(event.code);
    keys.add(event.code);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => { keys.clear(); input.mouseSteer = null; });

  const steerFromPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseSteer = {
      x: Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2.4)),
      y: Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2.4)),
    };
  };
  canvas.addEventListener('pointerdown', steerFromPointer);
  canvas.addEventListener('pointermove', (event) => { if (event.buttons) steerFromPointer(event); });
  addEventListener('pointerup', () => { input.mouseSteer = null; });
  return input;
}
