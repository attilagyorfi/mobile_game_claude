// Chapter atmosphere (v6): drifting dust on the waste, fog banks, spores and
// water glints on the marsh, embers and ash in the capital, dust in the
// torch light of the caves. Everything is cosmetic and scales with quality.
import { G } from '../engine/state.js';
import { makeCanvas, rand } from '../engine/utils.js';
import { emit } from '../engine/particles.js';
import { world, lightOn } from '../world/world.js';
import { Q } from '../engine/quality.js';
import { thunder } from '../audio/audio.js';

const THEMES = {
  waste: { tint: '150,84,34', edge: 0.1, fog: '150,130,105', fogA: 0.05, fogMin: 2 },
  marsh: { tint: '40,110,80', edge: 0.12, fog: '120,165,140', fogA: 0.1, fogMin: 1 },
  capital: { tint: '120,40,150', edge: 0.1, fog: '95,80,105', fogA: 0.06, fogMin: 2 },
  peak: { tint: '70,120,170', edge: 0.11, fog: '190,210,230', fogA: 0.07, fogMin: 1 },
  cave: { tint: '0,0,0', edge: 0.3, fog: '90,90,110', fogA: 0.04, fogMin: 2 },
};
export const themeId = () => (world.kind === 'cave' ? 'cave' : THEMES[world.id] ? world.id : 'waste');

// one soft blob per fog colour, rendered once
const fogSprites = {};
function fogSprite(color) {
  if (fogSprites[color]) return fogSprites[color];
  const c = makeCanvas(128, 128), x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.5, `rgba(${color},0.45)`); g.addColorStop(1, `rgba(${color},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return (fogSprites[color] = c);
}
const banks = Array.from({ length: 9 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.55 + Math.random() * 0.5, v: 0.006 + Math.random() * 0.012, par: 0.25 + (i % 3) * 0.2, ph: Math.random() * 6 }));

// ---------- day and night (v15) ----------
// Under the open sky the darkness breathes on an eight-minute cycle: by day the gloom thins and the
// hero sees farther, at night only the light sources hold it back. Caves and rifts never change.
const DAY_LEN = 480;
/** 0 = deep night, 1 = midday. */
export const dayLevel = () => (world.kind === 'cave' || G.mode === 'title' ? 0 : 0.5 - 0.5 * Math.cos((G.time / DAY_LEN) * Math.PI * 2 + 1.2));
/** Multipliers for the darkness layer: its opacity and the reach of the hero's own light. */
export function skyLight() {
  const d = dayLevel(), w = weather.k * (weather.kind === 'ash' ? 0.5 : 1);
  return { dark: 1 - 0.34 * d * (1 - 0.6 * w), reach: 1 + 0.3 * d - 0.12 * w };
}

// ---------- weather (v15) ----------
// Every outdoor region has its own spell of bad weather that comes and goes: rain with thunder
// on the marsh, a dust storm on the waste, an ash fall over the capital. Cosmetic only.
const WEATHER = { waste: 'storm', marsh: 'rain', capital: 'ash', peak: 'snow' };
export const WEATHER_NAMES = { storm: 'Porvihar', rain: 'Eső', ash: 'Hamueső', snow: 'Hóvihar' };
const weather = { kind: null, on: false, t: rand(40, 80), k: 0, flash: 0, boltT: 8, area: '' };
/** Test mode: flip the weather of the region at once. */
export function toggleWeather() { weather.t = 0; }
export const weatherNow = () => (weather.k > 0.3 ? weather.kind : null);

function updateWeather(dt, x0, y0, x1, y1) {
  const kind = world.kind === 'cave' ? null : WEATHER[world.id] || null;
  if (weather.area !== world.id) {
    // a new region starts dry, with its own timer
    weather.area = world.id; weather.on = false; weather.k = 0; weather.t = rand(35, 75); weather.flash = 0;
  }
  weather.kind = kind;
  if (!kind) { weather.k = 0; return; }
  weather.t -= dt;
  if (weather.t <= 0) { weather.on = !weather.on; weather.t = weather.on ? rand(40, 65) : rand(80, 140); }
  weather.k += ((weather.on ? 1 : 0) - weather.k) * Math.min(1, dt * 0.35);
  if (weather.k < 0.02) return;
  const k = weather.k * Q().ambient, rx = () => rand(x0, x1), ry = () => rand(y0, y1);
  if (kind === 'rain') {
    // splashes where the drops land
    for (let i = 0, n = Math.floor(dt * 46 * k + Math.random()); i < n; i++) emit('frost', rx(), ry(), rand(-14, 14), -rand(18, 46), rand(0.18, 0.3), rand(1.4, 2.4), 0, 1, 220, 0.55);
    weather.boltT -= dt;
    if (weather.boltT <= 0 && weather.k > 0.6) { weather.boltT = rand(9, 22); weather.flash = 1; thunder(); }
  } else if (kind === 'snow') {
    for (let i = 0, n = Math.floor(dt * 26 * k + Math.random()); i < n; i++) emit('white', rx(), y0 - 10, rand(-90, -30), rand(60, 120), rand(2.4, 3.6), rand(1.6, 3), 0, 0, 0, 0.75);
  } else if (kind === 'storm') {
    for (let i = 0, n = Math.floor(dt * 30 * k + Math.random()); i < n; i++) emit('dust', x0 - 30, ry(), rand(260, 420), rand(-20, 30), rand(1.1, 1.9), rand(3, 6), 0, 0, 0, 0.5);
  } else {
    for (let i = 0, n = Math.floor(dt * 22 * k + Math.random()); i < n; i++) emit('bone', rx(), y0 - 10, rand(-30, -6), rand(30, 60), rand(3, 4.5), rand(1.6, 2.8), 0, 0, 0, 0.5);
    if (Math.random() < dt * 5 * k) emit('ember', rx(), y0 - 10, rand(-30, 0), rand(60, 110), rand(1.6, 2.4), rand(2, 3.4), 0, 0, 0, 0.9);
  }
  if (weather.flash > 0) weather.flash = Math.max(0, weather.flash - dt * 2.6);
}

/** Screen-space streaks of the weather and its veil over the scene. */
function drawWeather(ctx, w, h, time) {
  const k = weather.k;
  if (k < 0.02 || !weather.kind) return;
  const q = Q().ambient;
  if (weather.kind === 'rain') {
    ctx.fillStyle = `rgba(20,34,44,${0.16 * k})`; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = `rgba(185,212,232,${0.55 * k})`; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0, n = Math.round(110 * k * q); i < n; i++) {
      // each streak has its own lane and speed; positions follow from the time alone
      const sp = 1.5 + (i % 7) * 0.13, y = ((i * 0.377 + time * sp) % 1) * (h + 60) - 30, x = ((i * 0.6180339) % 1) * (w + 120) - 20 - y * 0.22;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 30);
    }
    ctx.stroke();
    if (weather.flash > 0) { ctx.fillStyle = `rgba(210,225,255,${0.3 * weather.flash * weather.flash})`; ctx.fillRect(0, 0, w, h); }
  } else if (weather.kind === 'snow') {
    ctx.fillStyle = `rgba(190,210,230,${0.13 * k})`; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(240,248,255,${0.75 * k})`;
    for (let i = 0, n = Math.round(90 * k * q); i < n; i++) {
      // flakes driven sideways by the wind, each with its own speed and size
      const sp = 0.22 + (i % 7) * 0.035, y = ((i * 0.377 + time * sp) % 1) * (h + 20) - 10;
      const x = (((i * 0.6180339 - time * sp * 0.6 + Math.sin(time * 1.3 + i) * 0.01) % 1) + 1) % 1 * (w + 40) - 20;
      const s = 1.5 + (i % 3);
      ctx.fillRect(x, y, s, s);
    }
  } else if (weather.kind === 'storm') {
    ctx.fillStyle = `rgba(150,110,70,${0.17 * k})`; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = `rgba(215,180,130,${0.2 * k})`; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0, n = Math.round(34 * k * q); i < n; i++) {
      const sp = 0.9 + (i % 5) * 0.17, x = ((i * 0.377 + time * sp) % 1) * (w + 160) - 80, y = ((i * 0.6180339) % 1) * h + Math.sin(time * 2 + i) * 6;
      ctx.moveTo(x, y); ctx.lineTo(x + 46 + (i % 4) * 14, y + 3);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = `rgba(60,30,40,${0.15 * k})`; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(190,185,190,${0.5 * k})`;
    for (let i = 0, n = Math.round(46 * k * q); i < n; i++) {
      const sp = 0.07 + (i % 6) * 0.012, y = ((i * 0.377 + time * sp) % 1) * (h + 20) - 10, x = ((i * 0.6180339 + Math.sin(time * 0.6 + i) * 0.012) % 1) * w;
      ctx.fillRect(x, y, 2 + (i % 3), 1.5 + (i % 2));
    }
  }
}

let stepPhase = 0, glintT = 0;

/** Ambient emitters inside the view rectangle and the hero's footsteps. */
export function updateAtmosphere(dt, x0, y0, x1, y1) {
  const q = Q(), id = themeId(), p = G.player, k = q.ambient;
  const rx = () => rand(x0, x1), ry = () => rand(y0, y1);
  updateWeather(dt, x0, y0, x1, y1);
  if (id === 'waste') {
    if (Math.random() < dt * 7 * k) emit('dust', x0 - 20, ry(), rand(40, 95), rand(-8, 8), rand(2.2, 3.4), rand(2, 4), 0, 0, 0, 0.4);
  } else if (id === 'marsh') {
    if (Math.random() < dt * 8 * k) emit('poison', rx(), ry(), rand(-8, 8), -rand(6, 20), rand(2.4, 3.6), rand(1.8, 3.2), 0, 0, 0, 0.6);
    glintT -= dt;
    if (glintT <= 0 && world.pools) {
      glintT = 0.16 / k;
      const pool = world.pools[Math.floor(Math.random() * world.pools.length)];
      if (pool && pool.x > x0 - pool.r && pool.x < x1 + pool.r && pool.y > y0 - pool.r && pool.y < y1 + pool.r) {
        const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * pool.r * 0.8;
        emit('white', pool.x + Math.cos(a) * d, pool.y + Math.sin(a) * d * 0.85, 0, 0, rand(0.35, 0.7), rand(1.5, 3), 0, 0, 0, 0.55);
      }
    }
  } else if (id === 'peak') {
    // a few flakes always drift across the mountain
    if (Math.random() < dt * 9 * k) emit('white', rx(), y0 - 10, rand(-50, -10), rand(30, 70), rand(3, 4.5), rand(1.2, 2.4), 0, 0, 0, 0.55);
  } else if (id === 'capital') {
    if (Math.random() < dt * 8 * k) emit('ember', rx(), rand(y0 + (y1 - y0) * 0.3, y1), rand(-12, 12), -rand(28, 70), rand(1.6, 2.6), rand(1.6, 3.2), 0, 0, 0, 0.8);
    if (Math.random() < dt * 5 * k) emit('bone', rx(), y0 - 10, rand(-18, 6), rand(14, 34), rand(3, 4.5), rand(1.2, 2.2), 0, 0, 0, 0.35);
  } else if (Math.random() < dt * 6 * k) {
    // caves: motes of dust hanging in the cones of the torches
    const ls = world.lights;
    const l = ls[Math.floor(Math.random() * ls.length)];
    if (l && lightOn(l) && l.x > x0 - 80 && l.x < x1 + 80 && l.y > y0 - 80 && l.y < y1 + 120) emit('gold', l.x + rand(-90, 90), l.y + rand(-70, 60), rand(-5, 5), rand(-6, 3), rand(1.8, 3), rand(1.2, 2.2), 0, 0, 0, 0.3);
  }

  // footsteps: a puff every time a foot lands
  if (p && !p.dead && p.moving && p.dashT <= 0 && G.mode === 'play') {
    const ph = Math.floor(p.walk / Math.PI);
    if (ph !== stepPhase) {
      stepPhase = ph;
      const fx = p.x + (ph % 2 ? 4 : -4), fy = p.y - 1;
      if (p.wade > 0) { for (let i = 0; i < 4; i++) emit('frost', fx, fy, rand(-45, 45), -rand(30, 80), 0.4, rand(2, 3.5), 0, 1, 260, 0.7); emit('white', fx, fy, 0, 0, 0.3, 7, 16, 0, 0, 0.25); }
      else if (id === 'capital') { emit('smoke', fx, fy, rand(-10, 10), -8, 0.5, 4, 9, 1, 0, 0.35); if (Math.random() < 0.5) emit('ember', fx, fy, rand(-30, 30), -rand(20, 60), 0.5, 2, 0, 1, 120); }
      else emit('dust', fx, fy, rand(-14, 14), -rand(4, 14), 0.5, 4, 10, 1.5, 0, 0.5);
    }
  }
}

/** Screen-space layers drawn over the lit scene: fog banks and the chapter's edge tint. */
export function drawAtmosphere(ctx, w, h, time, cx, cy) {
  const q = Q(), id = themeId(), T = THEMES[id];
  ctx.globalCompositeOperation = 'source-over';
  drawWeather(ctx, w, h, time);
  {
    // dawn and dusk warm the sky for a little while
    const d = dayLevel(), glow = world.kind === 'cave' ? 0 : Math.max(0, 1 - Math.abs(d - 0.35) / 0.2);
    if (glow > 0) { ctx.fillStyle = `rgba(255,150,70,${0.07 * glow})`; ctx.fillRect(0, 0, w, h); }
  }
  if (q.fog >= T.fogMin || (id === 'marsh' && q.fog >= 1)) {
    const img = fogSprite(T.fog), n = q.fog >= 2 ? banks.length : 5;
    const R = Math.max(w, h) * 0.55;
    for (let i = 0; i < n; i++) {
      const b = banks[i], size = R * b.s;
      // world-anchored with parallax, drifting slowly to the right
      const span = w + size * 2;
      let x = ((b.x * span - cx * b.par + time * b.v * span) % span + span) % span - size;
      let y = ((b.y * (h + size) - cy * b.par * 0.6) % (h + size) + (h + size)) % (h + size) - size * 0.5;
      y += Math.sin(time * 0.3 + b.ph) * 10;
      ctx.globalAlpha = T.fogA * (0.7 + 0.3 * Math.sin(time * 0.4 + b.ph));
      ctx.drawImage(img, x - size, y - size * 0.5, size * 2, size);
    }
    ctx.globalAlpha = 1;
  }
  // tinted edge vignette; in the capital it pulses from the direction of the throne
  const diag = Math.hypot(w, h) / 2;
  let ex = w / 2, ey = h / 2, a = T.edge;
  if (id === 'capital' && world.arena && G.player) {
    const dx = world.arena.x - G.player.x, dy = world.arena.y - G.player.y, d = Math.hypot(dx, dy) || 1;
    ex -= (dx / d) * w * 0.22; ey -= (dy / d) * h * 0.22;
    a = T.edge + 0.05 + Math.sin(time * 1.7) * 0.05;
  }
  const g = ctx.createRadialGradient(ex, ey, diag * 0.5, ex, ey, diag * 1.15);
  g.addColorStop(0, `rgba(${T.tint},0)`);
  g.addColorStop(1, `rgba(${T.tint},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
