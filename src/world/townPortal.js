// Scroll of homecoming ("Hazatérés tekercse"): a short channel opens a portal
// to the camp of the region; a second portal waits there and leads back to
// the very spot the scroll was read at. The pending way back lives in
// G.flags.tp = { a, x, y, home, px, py } so it survives a reload.
import { G, toast, banner } from '../engine/state.js';
import { TAU, rand } from '../engine/utils.js';
import { emit, burst, drawGlow } from '../engine/particles.js';
import { world, areas, surfaceOf, inCamp, freeSpot, pointBlocked } from './world.js';
import { sfx } from '../audio/audio.js';

export const RECALL_TIME = 1.6;
export const SCROLL_PRICE = 60;

/** Start reading a scroll (called from the HUD button / hotkey). */
export function useScroll() {
  const p = G.player;
  if (p.recall || p.dead) return;
  if (p.scrolls <= 0) { toast('Nincs nálad Hazatérés tekercse'); sfx('deny'); return; }
  if (world.camp && inCamp(p.x, p.y)) { toast('Már a táborban vagy'); return; }
  if (G.boss && !G.boss.dead) { toast('Harc közben nem nyílik meg a portál'); sfx('deny'); return; }
  p.recall = { t: RECALL_TIME };
  p.cast = null;
  sfx('portal');
  toast('Portál nyílik… maradj mozdulatlan', RECALL_TIME);
}

/** Channel: moving or being hit breaks it and the scroll is kept. */
export function updateRecall(dt, moving) {
  const p = G.player, r = p.recall;
  if (!r) return;
  if (moving || p.hurt > 0.3 || p.dead) { p.recall = null; toast('A portál összeomlott'); return; }
  r.t -= dt;
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * TAU, d = 34 * (r.t / RECALL_TIME) + 10;
    emit('frost', p.x + Math.cos(a) * d, p.y - rand(0, 50), -Math.cos(a) * 30, -rand(20, 70), 0.5, rand(3, 6));
  }
  if (r.t > 0) return;
  p.recall = null;
  p.scrolls--;
  const home = surfaceOf();
  G.flags.tp = { a: world.id, x: p.x, y: p.y, home: home.id };
  burst('frost', p.x, p.y - 26, 26, 240, 0.7, 8);
  G.hooks.travel(home.id, home.start.x, home.start.y);
}

/** A clear spot near the camp's arrival point, away from everything else that can be used. */
function gateSpot(a) {
  const busy = [...a.npcs, ...a.chests, ...a.portals, ...(a.waypoint ? [a.waypoint] : []), ...(a.riftGate ? [a.riftGate] : [])];
  for (let d = 90; d <= 330; d += 40) {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * TAU + d * 0.01, x = a.start.x + Math.cos(ang) * d, y = a.start.y + Math.sin(ang) * d * 0.8;
      if (a.camp && !inCamp(x, y)) continue;
      if (pointBlocked(x, y, 34) || busy.some((o) => Math.hypot(o.x - x, o.y - y) < 125)) continue;
      return [x, y];
    }
  }
  return freeSpot(a.start.x + 74, a.start.y - 8, 26, 18);
}

/** The waiting portal in the camp, if any, for the interaction system. */
export function townPortalHere() {
  const t = G.flags.tp;
  if (!t || t.home !== world.id || !areas[t.a]) return null;
  if (t.px === undefined) [t.px, t.py] = gateSpot(world);
  return t;
}

export function enterTownPortal() {
  const t = G.flags.tp;
  if (!t) return;
  delete G.flags.tp;
  banner('Vissza a portálon', areas[t.a].name, 2.4, '#9fe6ff');
  G.hooks.travel(t.a, t.x, t.y, true);
}

/** Additive pass: the swirling oval of the waiting portal and the channel ring. */
export function drawTownPortal(ctx, time) {
  const t = townPortalHere();
  if (t) {
    const x = t.px, y = t.py - 34;
    drawGlow(ctx, 'frost', x, y, 54 + Math.sin(time * 3) * 4, 0.75);
    drawGlow(ctx, 'white', x, y, 16, 0.6);
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.9 + i / 3) % 1;
      ctx.strokeStyle = `rgba(150,225,255,${0.7 * (1 - k)})`;
      ctx.beginPath(); ctx.ellipse(x, y, 10 + k * 20, 18 + k * 34, 0, 0, TAU); ctx.stroke();
    }
    if (Math.random() < 0.3) emit('frost', x + rand(-14, 14), y + rand(-30, 30), 0, -rand(10, 40), 0.6, rand(3, 5));
  }
  const p = G.player;
  if (p && p.recall) {
    const k = 1 - p.recall.t / RECALL_TIME;
    ctx.strokeStyle = `rgba(150,225,255,${0.4 + k * 0.5})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 44 - k * 18, (44 - k * 18) * 0.5, 0, 0, TAU * k); ctx.stroke();
    drawGlow(ctx, 'frost', p.x, p.y - 26, 40 + k * 50, 0.3 + k * 0.5);
  }
}
