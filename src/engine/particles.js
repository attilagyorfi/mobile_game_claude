// Pooled particle system. Every particle is a pre-rendered soft sprite, so a
// few hundred of them cost only cheap drawImage calls per frame.
import { makeCanvas } from './utils.js';

const MAX = 1100; // hard pool size; the active limit depends on the graphics quality
let limit = 720;
const pool = [];
let count = 0;
let cursor = 0;

function glowSprite(r, g, b, core = 0.3) {
  const c = makeCanvas(64, 64);
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(core, `rgba(${r},${g},${b},0.55)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return c;
}

// kind -> { img, add } ; "add" particles are drawn with additive blending
// after the darkness pass so they glow in the dark.
export const KINDS = {
  fire: { img: glowSprite(255, 150, 40), add: true },
  ember: { img: glowSprite(255, 70, 20), add: true },
  spark: { img: glowSprite(150, 190, 255, 0.2), add: true },
  frost: { img: glowSprite(150, 225, 255), add: true },
  dark: { img: glowSprite(160, 70, 230), add: true },
  gold: { img: glowSprite(255, 215, 110), add: true },
  heal: { img: glowSprite(255, 70, 70), add: true },
  mana: { img: glowSprite(80, 130, 255), add: true },
  white: { img: glowSprite(255, 255, 255, 0.2), add: true },
  blood: { img: glowSprite(120, 12, 12, 0.6), add: false },
  smoke: { img: glowSprite(38, 33, 30, 0.5), add: false },
  dust: { img: glowSprite(150, 130, 100, 0.4), add: false },
  bone: { img: glowSprite(220, 210, 185, 0.7), add: false },
  shadow: { img: glowSprite(20, 12, 30, 0.6), add: false },
  poison: { img: glowSprite(120, 220, 70), add: true },
  // guild elements
  moon: { img: glowSprite(170, 210, 255), add: true },
  violet: { img: glowSprite(215, 150, 255), add: true },
  amber: { img: glowSprite(255, 175, 80), add: true },
  jade: { img: glowSprite(60, 210, 150), add: true },
  bloom: { img: glowSprite(240, 255, 170), add: true },
};

export function emit(kind, x, y, vx, vy, life, size, grow = 0, drag = 0, grav = 0, alpha = 1) {
  let p;
  if (count < limit) {
    p = pool[count] || (pool[count] = {});
    count++;
  } else {
    p = pool[cursor++ % limit];
  }
  p.k = KINDS[kind];
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.t = 0; p.life = life; p.size = size; p.grow = grow; p.drag = drag; p.grav = grav; p.a = alpha;
}

/** Radial burst helper. */
export function burst(kind, x, y, n, speed, life, size, grow = 0, drag = 2, grav = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    emit(kind, x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.4), size * (0.7 + Math.random() * 0.6), grow, drag, grav);
  }
}

export function updateParticles(dt) {
  for (let i = 0; i < count; i++) {
    const p = pool[i];
    p.t += dt;
    if (p.t >= p.life) {
      // swap-remove keeps the live range dense
      count--;
      pool[i] = pool[count];
      pool[count] = p;
      i--;
      continue;
    }
    if (p.drag) {
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vy *= k;
    }
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function drawParticles(ctx, additive) {
  for (let i = 0; i < count; i++) {
    const p = pool[i];
    if (p.k.add !== additive) continue;
    const f = p.t / p.life;
    const s = p.size + p.grow * p.t;
    if (s <= 0) continue;
    ctx.globalAlpha = (1 - f) * p.a;
    ctx.drawImage(p.k.img, p.x - s, p.y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}

/** Quality switch: shrink or grow the live particle budget (the pool itself is reused). */
export function setParticleLimit(n) {
  limit = Math.max(60, Math.min(MAX, n));
  if (count > limit) count = limit;
  cursor = 0;
}
export const particleCount = () => count;

export function clearParticles() {
  count = 0;
}

/** Draw a single glow sprite (used for lights, hand glows, orbs). */
export function drawGlow(ctx, kind, x, y, size, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(KINDS[kind].img, x - size, y - size, size * 2, size * 2);
  ctx.globalAlpha = 1;
}
