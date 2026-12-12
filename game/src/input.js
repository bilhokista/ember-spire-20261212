// Keyboard and pointer input: mouse position is tracked every move (for hover
// lift on cards), clicks go to a one-shot queue, and keys queue their codes so
// a press between frames is never lost. Coordinates are converted to the
// 1280x720 logical field by the caller's transform callback.

export function createInput(getLogical) {
  let mouseX = -99, mouseY = -99;
  const clicks = [];
  const keys = [];
  window.addEventListener('pointermove', (e) => { const p = getLogical(e.clientX, e.clientY); mouseX = p.x; mouseY = p.y; });
  window.addEventListener('pointerdown', (e) => { const p = getLogical(e.clientX, e.clientY); clicks.push(p); mouseX = p.x; mouseY = p.y; });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['Space', 'Enter', 'Escape'].includes(e.code) || e.code.startsWith('Digit') || ['KeyE', 'KeyQ', 'KeyD', 'KeyP'].includes(e.code)) {
      keys.push(e.code); e.preventDefault();
    }
  });
  return {
    get mouse() { return { x: mouseX, y: mouseY }; },
    takeClicks() { const c = clicks.splice(0); return c; },
    takeKeys() { const k = keys.splice(0); return k; },
  };
}
