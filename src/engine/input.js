// Touch (floating joystick + action buttons) and desktop (WASD + mouse) input.
import { G } from './state.js';
import { getLayout, inRect } from '../ui/layout.js';

export const input = {
  attack: false, // attack button / mouse button held
  manualAim: null, // angle chosen by dragging the attack button
  mouse: { active: false, x: 0, y: 0, down: false },
  queue: [], // one-shot actions: spell ids, 'dash', 'potion'
  joy: { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 },
  keys: {},
  pressed: {}, // button id -> highlight timer
  onKey: null, // callback for menu hotkeys
  onTap: null, // callback for HUD widgets: 'map' | 'mapclose' | 'tracker'
};

let attackPid = -1;
let attackOx = 0;
let attackOy = 0;

export function resetInput() {
  input.attack = false;
  input.manualAim = null;
  input.mouse.down = false;
  input.queue.length = 0;
  input.joy.active = false;
  input.joy.id = -1;
  input.keys = {};
  attackPid = -1;
}

/** Normalised movement vector (length <= 1). */
export function getMove() {
  let x = 0, y = 0;
  const j = input.joy;
  if (j.active) {
    const max = 54 * G.view.ui;
    x = (j.x - j.ox) / max;
    y = (j.y - j.oy) / max;
  }
  const k = input.keys;
  if (k.KeyA || k.ArrowLeft) x -= 1;
  if (k.KeyD || k.ArrowRight) x += 1;
  if (k.KeyW || k.ArrowUp) y -= 1;
  if (k.KeyS || k.ArrowDown) y += 1;
  const m = Math.hypot(x, y);
  if (m < 0.16) return { x: 0, y: 0, m: 0 };
  if (m > 1) { x /= m; y /= m; }
  return { x, y, m: Math.min(1, m) };
}

export function initInput(canvas) {
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (G.mode === 'map') { if (input.onTap) input.onTap('mapclose'); return; }
    if (G.mode !== 'play' || G.fade) return;
    const [x, y] = pos(e);
    if (e.pointerType !== 'mouse') input.mouse.active = false;
    const L = getLayout();
    if (inRect(L.minimap, x, y, 4)) { if (input.onTap) input.onTap('map'); return; }
    if (inRect(L.tracker, x, y, 2)) { if (input.onTap) input.onTap('tracker'); return; }
    if (G.interact && inRect(L.interact, x, y, 4)) { input.queue.push('interact'); input.pressed.interact = 0.18; return; }
    for (const b of L.buttons) {
      if (Math.hypot(x - b.x, y - b.y) <= b.r * 1.18) {
        if (b.id === 'attack') {
          attackPid = e.pointerId;
          attackOx = x; attackOy = y;
          input.attack = true;
          input.manualAim = null;
        } else {
          input.queue.push(b.id);
        }
        input.pressed[b.id] = 0.18;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        return;
      }
    }
    if (e.pointerType === 'mouse') {
      if (e.button === 0) { input.mouse.down = true; input.mouse.active = true; input.mouse.x = x; input.mouse.y = y; }
      return;
    }
    const j = input.joy;
    if (!j.active && x < G.view.w * 0.55) {
      j.active = true; j.id = e.pointerId;
      j.ox = j.x = x; j.oy = j.y = y;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e);
    if (e.pointerType === 'mouse') { input.mouse.active = true; input.mouse.x = x; input.mouse.y = y; }
    const j = input.joy;
    if (j.active && e.pointerId === j.id) {
      const max = 54 * G.view.ui;
      let dx = x - j.ox, dy = y - j.oy;
      const d = Math.hypot(dx, dy);
      if (d > max) {
        // the joystick base follows the thumb when dragged past its rim
        j.ox += (dx / d) * (d - max);
        j.oy += (dy / d) * (d - max);
      }
      j.x = x; j.y = y;
    }
    if (e.pointerId === attackPid && e.pointerType !== 'mouse') {
      const dx = x - attackOx, dy = y - attackOy;
      input.manualAim = Math.hypot(dx, dy) > 20 * G.view.ui ? Math.atan2(dy, dx) : null;
    }
  });

  const release = (e) => {
    if (e.pointerId === input.joy.id) { input.joy.active = false; input.joy.id = -1; }
    if (e.pointerId === attackPid) { attackPid = -1; input.attack = false; input.manualAim = null; }
    if (e.pointerType === 'mouse') input.mouse.down = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (G.mode === 'play') {
      input.keys[e.code] = true;
      if (e.code === 'Space') { input.queue.push('dash'); e.preventDefault(); }
      else if (e.code === 'KeyQ') input.queue.push('potion');
      else if (e.code === 'KeyZ') input.queue.push('manapotion');
      else if (e.code === 'KeyE') input.queue.push('interact');
      else if (e.code === 'KeyR') input.queue.push('pet');
      else if (e.code === 'KeyG') input.queue.push('comp');
      else if (e.code === 'KeyV') input.queue.push('scroll');
      else if (e.code === 'Digit1') input.queue.push('lightning');
      else if (e.code === 'Digit2') input.queue.push('frost');
      else if (e.code === 'Digit3') input.queue.push('hellfire');
      else if (e.code === 'Digit4') input.queue.push('vortex');
      else if (e.code === 'Digit5') input.queue.push('ascend');
    }
    if (input.onKey) input.onKey(e.code);
  });
  window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
  window.addEventListener('blur', resetInput);

  // Block browser gestures that would break a touch game.
  document.addEventListener('touchmove', (e) => { if (!e.target.closest || !e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

export const attackHeld = () => input.attack || input.mouse.down || !!input.keys.KeyF;
