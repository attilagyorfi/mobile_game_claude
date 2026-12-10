// Transient world-space visual effects (v6): ground decals, shock rings,
// death puffs and short-lived dynamic lights. Fixed-size pools, no gameplay.
import { G } from '../engine/state.js';
import { TAU } from '../engine/utils.js';
import { drawGlow, emit } from '../engine/particles.js';
import { Q } from '../engine/quality.js';

const MAX_DECALS = 48, MAX_RINGS = 24, MAX_LIGHTS = 24, MAX_DEATHS = 20;
const decals = [], rings = [], lights = [], deaths = [];

const push = (list, max, o) => { if (list.length >= max) list.shift(); list.push(o); return o; };

/** kind: 'scorch' | 'frost' | 'crater'. Skipped entirely on low quality. */
export function addDecal(kind, x, y, r, life = 2.6, rgb = null) {
  if (!Q().decals) return;
  const d = push(decals, MAX_DECALS, { kind, x, y, r, rgb, t: 0, life, rot: Math.random() * TAU, cracks: null });
  if (kind === 'frost') {
    // a handful of jagged cracks radiating from the centre
    d.cracks = [];
    const n = 7 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      let a = (i / n) * TAU + Math.random() * 0.5, px = 0, py = 0;
      const pts = [[0, 0]];
      const steps = 3 + Math.floor(Math.random() * 3);
      for (let s = 0; s < steps; s++) { a += (Math.random() - 0.5) * 0.9; px += Math.cos(a) * (r / steps) * 0.95; py += Math.sin(a) * (r / steps) * 0.85; pts.push([px, py]); }
      d.cracks.push(pts);
    }
  }
}

/** Expanding ring. color is "r,g,b"; ground rings are flattened ellipses under the actors. */
export function addRing(x, y, r0, r1, life, color, width = 6, ground = true) {
  push(rings, MAX_RINGS, { x, y, r0, r1, t: 0, life, color, width, ground });
}

/** A light that punches a hole into the darkness for a moment. */
export function addLight(x, y, r, life = 0.3, strength = 0.8) {
  if (!Q().dynLights) return;
  push(lights, MAX_LIGHTS, { x, y, r, t: 0, life, strength });
}

/** Dissolving silhouette left where an enemy died. */
export function addDeath(e) {
  push(deaths, MAX_DEATHS, { x: e.x, y: e.y, r: e.r, h: e.h, t: 0, life: e.boss ? 1.1 : 0.55, dark: e.type !== 'skeleton' });
  const n = Q().id === 'low' ? 2 : 5;
  for (let i = 0; i < n; i++) emit('smoke', e.x + (Math.random() - 0.5) * e.r, e.y - Math.random() * e.h * 0.7, (Math.random() - 0.5) * 30, -20 - Math.random() * 50, 0.7 + Math.random() * 0.4, e.r * 0.5, e.r * 0.9, 1, 0, 0.45);
}

export function updateFx(dt) {
  for (const list of [decals, rings, lights, deaths]) {
    for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; o.t += dt; if (o.t >= o.life) list.splice(i, 1); }
  }
}

export function clearFx() {
  decals.length = 0; rings.length = 0; lights.length = 0; deaths.length = 0;
}

/** Lights for the darkness pass: callback(x, y, radius, strength). */
export function eachFxLight(fn) {
  for (const l of lights) { const k = 1 - l.t / l.life; fn(l.x, l.y, l.r * (0.7 + 0.3 * k), l.strength * k); }
}

/** Under the actors: decals, ground rings, death shadows. */
export function drawFxGround(ctx) {
  for (const d of decals) {
    const k = d.t / d.life, a = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.55) / 0.45);
    if (d.kind === 'frost') {
      ctx.fillStyle = `rgba(${d.rgb ? d.rgb[0] : '170,225,255'},${0.06 * a})`;
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.88, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(${d.rgb ? d.rgb[1] : '215,245,255'},${0.55 * a})`; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (const c of d.cracks) { ctx.moveTo(d.x, d.y); for (let i = 1; i < c.length; i++) ctx.lineTo(d.x + c[i][0], d.y + c[i][1]); }
      ctx.stroke();
      continue;
    }
    const gr = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
    if (d.kind === 'crater') {
      const hot = Math.max(0, 1 - k * 1.6);
      gr.addColorStop(0, `rgba(${Math.round(60 + 195 * hot)},${Math.round(20 + 90 * hot)},10,${0.75 * a})`);
      gr.addColorStop(0.45, `rgba(14,8,6,${0.7 * a})`);
      gr.addColorStop(1, 'rgba(14,8,6,0)');
    } else {
      gr.addColorStop(0, `rgba(10,6,4,${0.6 * a})`);
      gr.addColorStop(0.6, `rgba(30,12,6,${0.35 * a})`);
      gr.addColorStop(1, 'rgba(30,12,6,0)');
    }
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.82, d.rot, 0, TAU); ctx.fill();
  }
  for (const o of deaths) {
    const k = o.t / o.life;
    ctx.fillStyle = `rgba(8,5,8,${0.5 * (1 - k)})`;
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r * (1.2 + k * 0.9), o.r * 0.5 * (1.2 + k * 0.9), 0, 0, TAU); ctx.fill();
    // the body collapses into the ground
    ctx.fillStyle = o.dark ? `rgba(24,12,30,${0.7 * (1 - k)})` : `rgba(200,190,170,${0.6 * (1 - k)})`;
    ctx.beginPath(); ctx.ellipse(o.x, o.y - o.h * 0.45 * (1 - k), o.r * (1 - k * 0.5), o.h * 0.5 * (1 - k), 0, 0, TAU); ctx.fill();
  }
  for (const r of rings) {
    if (!r.ground) continue;
    const k = r.t / r.life, R = r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k));
    ctx.strokeStyle = `rgba(${r.color},${0.85 * (1 - k)})`; ctx.lineWidth = r.width * (1 - k * 0.7) + 0.5;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, R, R * 0.9, 0, 0, TAU); ctx.stroke();
  }
}

/** Additive pass above the darkness: glowing rings and crater embers. */
export function drawFxAir(ctx) {
  for (const r of rings) {
    const k = r.t / r.life, R = r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k));
    ctx.strokeStyle = `rgba(${r.color},${(r.ground ? 0.35 : 0.8) * (1 - k)})`; ctx.lineWidth = (r.ground ? r.width * 1.8 : r.width) * (1 - k * 0.6) + 0.5;
    ctx.beginPath(); ctx.ellipse(r.x, r.y - (r.ground ? 0 : 10), R, R * (r.ground ? 0.9 : 1), 0, 0, TAU); ctx.stroke();
  }
  for (const d of decals) {
    if (d.kind !== 'crater') continue;
    const hot = 1 - d.t / d.life * 1.4;
    if (hot > 0) drawGlow(ctx, 'ember', d.x, d.y, d.r * 0.7, hot * 0.6);
  }
  for (const l of lights) drawGlow(ctx, 'white', l.x, l.y, l.r * 0.12, (1 - l.t / l.life) * 0.25 * l.strength);
}
