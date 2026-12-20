// input.js — keyboard and mouse flight controls. Keys give direct pitch,
// bank and throttle; moving the mouse steers toward the pointer and the
// wheel works the throttle, so either hand can fly the whole course.

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, lastMove: -10 };

  addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!keys.has(key)) onAction(key);
    keys.add(key);
  });
  addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
    mouse.lastMove = performance.now() / 1000;
  });
  canvas.addEventListener('pointerdown', () => onAction('click'));
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    onAction(event.deltaY < 0 ? 'throttle-up' : 'throttle-down');
  }, { passive: false });

  // Reads the held controls as -1..1 axes for the flight model.
  function axes(now) {
    const held = (...names) => names.some((n) => keys.has(n)) ? 1 : 0;
    let pitch = held('arrowup', 'w') - held('arrowdown', 's');
    let bank = held('arrowright', 'd') - held('arrowleft', 'a');
    const throttle = held('shift', '+', '=') - held('control', '-', '_');
    // Mouse steering only while the pointer has moved recently, so a parked
    // cursor never fights the keyboard.
    if (mouse.active && now - mouse.lastMove < 2.5 && pitch === 0 && bank === 0) {
      bank = Math.max(-1, Math.min(1, mouse.x * 1.5));
      pitch = Math.max(-1, Math.min(1, -mouse.y * 1.25));
    }
    return { pitch, bank, throttle, brake: held(' ') > 0, gear: held('g') > 0 };
  }

  return { axes, keys };
}
